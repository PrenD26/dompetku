/* Impor: efek tiap baris ke saldo, rantai saldo berjalan, dan rencana penyesuaian saldo. */

import { norm } from './nilai.js'

/* ---------------- Saldo berjalan ---------------- */

const amountOf = (r) => Math.round(Number(r?.amount) || 0)
/* Efek satu baris impor terhadap saldo wallet pemiliknya, mengikuti rumus
   yang dipakai `account_balances`: masuk +, keluar −, transfer keluar −.
   Transfer berpasangan memakai arah pasangannya (dari → tujuan). */
export function rowEffect(r) {
  const a = amountOf(r)
  if (!r) return 0
  if (r.kind === 'transfer') {
    if (r.pair && r.pair.toAccountId === r.account_id) return a
    return -a
  }
  return r.kind === 'pemasukan' ? a : -a
}
/* Memvalidasi kolom Saldo berjalan: selisih saldo antar baris harus sama
   dengan nominal baris itu. Statement ada yang urut naik, ada yang turun,
   jadi kedua arah diterima. */
export function withSaldoChain(rows) {
  const out = rows.map((r) => ({ ...r }))
  let tidakCocok = 0
  for (let i = 0; i < out.length; i++) {
    const cur = out[i]
    if (cur.saldo == null) { cur.saldoOk = null; continue }
    const prev = out[i - 1]
    if (!prev || prev.saldo == null) { cur.saldoOk = null; continue }
    if (prev.wallet_name && cur.wallet_name && norm(prev.wallet_name) !== norm(cur.wallet_name)) {
      cur.saldoOk = null
      continue
    }
    const d = Math.round(cur.saldo - prev.saldo)
    let ok
    if (cur.kind === 'transfer' || prev.kind === 'transfer') {
      ok = Math.abs(d) === amountOf(cur) || Math.abs(d) === amountOf(prev)
    } else {
      ok = d === rowEffect(cur) || d === -rowEffect(prev)
    }
    cur.saldoOk = ok
    if (!ok) tidakCocok++
  }
  return { rows: out, tidakCocok }
}
/* Ringkasan kolom Saldo: saldo awal (baris pertama dikurangi efeknya),
   saldo akhir (baris terakhir menurut tanggal), dan hasil validasi rantai. */
export function saldoMeta(rows) {
  const withSaldo = rows.filter((r) => r.saldo != null && r.date)
  const sorted = [...withSaldo].sort((a, b) => a.date.localeCompare(b.date))
  const first = sorted[0] || null
  const last = sorted[sorted.length - 1] || null
  const wallets = [...new Set(rows.map((r) => r.wallet_name).filter(Boolean))]
  const masuk = withSaldo.reduce((s, r) => s + (r.kind === 'pemasukan' ? amountOf(r) : 0), 0)
  const keluar = withSaldo.reduce((s, r) => s + (r.kind === 'pengeluaran' ? amountOf(r) : 0), 0)
  return {
    awal: first && first.kind !== 'transfer' ? Math.round(first.saldo - rowEffect(first)) : null,
    akhir: last ? Math.round(last.saldo) : null,
    tanggal: last ? last.date : null,
    masuk,
    keluar,
    diperiksa: withSaldo.length,
    tidakCocok: rows.filter((r) => r.saldoOk === false).length,
    valid: !rows.some((r) => r.saldoOk === false),
    walletNames: wallets,
  }
}
/* ---------------- Saldo wallet ---------------- */

/* Jumlah efek semua transaksi & trade pada satu wallet. `upto` membatasi
   tanggal (inklusif) untuk merekonsiliasi statement periode lampau. */
export function sumWalletEffects({ accountId, txs = [], trades = [], upto = null } = {}) {
  if (!accountId) return 0
  const inRange = (d) => !upto || String(d || '') <= upto
  let sum = 0

  for (const t of txs || []) {
    if (!inRange(t.occurred_on)) continue
    const a = Math.round(Number(t.amount) || 0)
    if (t.kind === 'transfer') {
      if (!t.to_account_id) {
        if (t.account_id === accountId) sum += t.group_dir === 'in' ? a : -a
      } else {
        if (t.account_id === accountId) sum -= a
        if (t.to_account_id === accountId) sum += a
      }
    } else if (t.kind === 'pemasukan') {
      if (t.account_id === accountId) sum += a
    } else if (t.kind === 'pengeluaran') {
      if (t.account_id === accountId) sum -= a
    }
  }

  for (const t of trades || []) {
    if (!t.account_id || t.account_id !== accountId || !inRange(t.occurred_on)) continue
    const a = Math.round(Number(t.amount) || 0)
    const fee = Math.round(Number(t.fee) || 0)
    sum += t.kind === 'beli' ? -(a + fee) : a - fee
  }
  return sum
}
/* Rencana saldo sebelum menyimpan impor.

   `mode`:
   - 'samakan' (default): geser `opening_balance` supaya saldo wallet pada
     tanggal saldo akhir statement persis sama dengan angka bank.
   - 'awal': pakai saldo awal statement apa adanya.
   - 'tetap': jangan ubah `opening_balance`.

   Rumus 'samakan': opening = akhir − Σ efek (transaksi+trade lama dan baris
   yang akan diimpor) dengan tanggal ≤ saldo akhir. Dengan begitu statement
   periode lampau tetap benar walau transaksi setelahnya sudah tercatat. */
export function planSaldo({
  mode = 'samakan', meta, accountId, account, txs = [], trades = [], rows = [],
} = {}) {
  const warnings = []
  const saldo = meta?.saldo || meta || {}
  const akhir = saldo.akhir ?? null
  const awal = saldo.awal ?? null
  const cutoff = saldo.tanggal ?? null

  const openingNow = Math.round(Number(account?.opening_balance) || 0)
  const balanceNow = account && account.balance != null && Number.isFinite(Number(account.balance))
    ? Math.round(Number(account.balance))
    : null

  const picked = (rows || []).filter((r) => r && r.account_id === accountId)
  const others = (rows || []).filter((r) => r && r.account_id && r.account_id !== accountId)
  const pickedSum = picked.reduce((s, r) => s + rowEffect(r), 0)
  const existingSum = sumWalletEffects({ accountId, txs, trades })
  const before = balanceNow != null ? balanceNow : openingNow + existingSum

  let opening = openingNow
  if (mode === 'samakan') {
    if (akhir == null) {
      warnings.push('Saldo akhir tidak terbaca dari berkas, saldo awal tidak diubah.')
    } else {
      const uptoExisting = sumWalletEffects({ accountId, txs, trades, upto: cutoff })
      const uptoPicked = picked
        .filter((r) => cutoff && String(r.date || '') <= cutoff)
        .reduce((s, r) => s + rowEffect(r), 0)
      opening = Math.round(akhir - uptoExisting - uptoPicked)
    }
  } else if (mode === 'awal') {
    if (awal == null) {
      warnings.push('Saldo awal tidak terbaca dari berkas, saldo awal tidak diubah.')
    } else {
      opening = Math.round(awal)
    }
  }

  const shift = opening - openingNow
  const after = before + shift + pickedSum
  const delta = after - before

  if (cutoff) {
    const late = picked.filter((r) => String(r.date || '') > cutoff).length
    if (late) {
      warnings.push(`${late} baris bertanggal setelah saldo akhir statement ikut diimpor tetapi tidak direkonsiliasi.`)
    }
  }
  if (others.length) {
    warnings.push(`${others.length} baris milik wallet lain; saldo wallet itu tidak disesuaikan.`)
  }
  if (after < 0) warnings.push(`Saldo wallet setelah impor jadi negatif (${after}); periksa baris yang dipilih.`)

  return {
    opening,
    openingNow,
    before,
    after,
    delta,
    cutoff,
    saldoAwal: awal,
    saldoAkhir: akhir,
    warnings,
  }
}
/* Efek satu baris impor pada saldo wallet `accountId`. Transfer dari berkas memengaruhi DUA wallet (asal −,
   tujuan +), baris biasa hanya wallet-nya sendiri. */
export function effectOn(r, accountId) {
  if (!r || !accountId) return 0
  if (r.pair && r.pair.source !== 'existing') {
    const { fromAccountId: from, toAccountId: to } = r.pair
    if (from === to) return 0
    if (to === accountId) return amountOf(r)
    if (from === accountId) return -amountOf(r)
    return 0
  }
  return r.account_id === accountId ? rowEffect(r) : 0
}
