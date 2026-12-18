/* Impor: memisah kantong (pocket) dan merencanakan saldonya. */

import { exactKey } from './duplikat.js'
import { norm } from './nilai.js'
import { cleanPdfText } from './pdfTeks.js'
import { effectOn, sumWalletEffects } from './saldo.js'

/* ---------------- Kantong: satu kantong = satu wallet ---------------- */

/* Nama wallet untuk sebuah kantong: "Krom · Tumbas Rokok". Tanpa nama bank, nama kantongnya saja. */
export function pocketWalletName(bank, pocket) {
  const p = String(pocket ?? '').replace(/\s+/g, ' ').trim()
  const b = String(bank ?? '').replace(/\s+/g, ' ').trim()
  const name = b && exactKey(p) !== exactKey(b) ? `${b} · ${p}` : p
  return name.slice(0, 30).trim()
}
/* Keterangan baris kantong berbentuk "kantong · merchant · jenis". Begitu tiap kantong jadi wallet sendiri,
   awalan kantongnya tidak perlu lagi. */
function stripPocket(note, pocket) {
  if (!note) return note
  const parts = String(note).split(' · ')
  if (parts.length > 1 && norm(parts[0]) === norm(cleanPdfText(pocket) || pocket)) parts.shift()
  return parts.join(' · ') || null
}
/* Statement yang punya kantong (Krom) dipisah: tiap kantong jadi wallet sendiri, baris diarahkan ke wallet
   kantongnya (dicocokkan persis, `walletExact`). Hanya bila ada dua kantong atau lebih dan ringkasan tiap
   kantong terbaca (`meta.kantong`). Mengembalikan { split, rows, pockets }; `pockets[i].walletName` adalah nama
   wallet, `akhir`/`awal`/`tanggal` ringkasan kantong itu. */
export function splitPockets(rows, meta, { bank = '' } = {}) {
  const kantong = Array.isArray(meta?.kantong) ? meta.kantong : []
  if (kantong.length < 2) return { split: false, rows, pockets: [] }
  const label = (name) => pocketWalletName(bank, name)
  const labels = kantong.map((k) => label(k.name))
  if (new Set(labels.map(exactKey)).size !== labels.length) return { split: false, rows, pockets: [] }
  const names = new Set(kantong.map((k) => k.name))
  const out = rows.map((r) => (
    r.pocket && names.has(r.pocket)
      ? { ...r, wallet_name: label(r.pocket), walletExact: true, note: stripPocket(r.note, r.pocket) }
      : r
  ))
  return { split: true, rows: out, pockets: kantong.map((k, i) => ({ ...k, bank, walletName: labels[i] })) }
}
/* Rencana saldo tiap wallet kantong sebelum menyimpan, dengan tiga cara yang sama seperti `planSaldo`
   ('samakan', 'awal', 'tetap'). `pockets[i].accountId` = wallet kantongnya (boleh wallet baru yang belum dibuat),
   `accounts` = semua wallet termasuk yang baru, `rows` = baris yang mengubah saldo. */
export function planKantong({ mode = 'samakan', pockets = [], rows = [], accounts = [], txs = [], trades = [] } = {}) {
  return pockets.map((p) => {
    const id = p.accountId
    const account = accounts.find((a) => a.id === id)
    const warnings = []
    const akhir = p.akhir ?? null
    const awal = p.awal ?? null
    const cutoff = p.tanggal ?? null
    const openingNow = Math.round(Number(account?.opening_balance) || 0)
    const balanceNow = account && account.balance != null && Number.isFinite(Number(account.balance))
      ? Math.round(Number(account.balance))
      : null
    const effects = rows.map((r) => ({ r, e: effectOn(r, id) })).filter((x) => x.e !== 0)
    const pickedSum = effects.reduce((s, x) => s + x.e, 0)
    const before = balanceNow != null ? balanceNow : openingNow + sumWalletEffects({ accountId: id, txs, trades })

    let opening = openingNow
    if (mode === 'samakan') {
      if (akhir == null) {
        warnings.push(`Saldo akhir ${p.name} tidak terbaca, saldo awalnya tidak diubah.`)
      } else {
        const uptoExisting = sumWalletEffects({ accountId: id, txs, trades, upto: cutoff })
        const uptoPicked = effects
          .filter((x) => cutoff && String(x.r.date || '') <= cutoff)
          .reduce((s, x) => s + x.e, 0)
        opening = Math.round(akhir - uptoExisting - uptoPicked)
      }
    } else if (mode === 'awal') {
      if (awal == null) warnings.push(`Saldo awal ${p.name} tidak terbaca, saldo awalnya tidak diubah.`)
      else opening = Math.round(awal)
    }

    const after = before + (opening - openingNow) + pickedSum
    if (cutoff) {
      const late = effects.filter((x) => String(x.r.date || '') > cutoff).length
      if (late) warnings.push(`${p.name}: ${late} baris bertanggal setelah saldo akhir statement tidak direkonsiliasi.`)
    }
    if (after < 0) warnings.push(`Saldo ${p.name} setelah impor jadi negatif (${after}); periksa baris yang dipilih.`)

    return {
      id,
      name: p.walletName,
      pocket: p.name,
      akhir,
      awal,
      opening,
      openingNow,
      before,
      after,
      delta: after - before,
      selisih: akhir == null ? 0 : after - akhir,
      warnings,
      pending: !!account?.pending,
    }
  })
}
