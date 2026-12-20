/* Aliran uang satu wallet (atau satu kelompok induk + kantongnya): dasar kartu wallet di menu Kekayaan.
   Murni angka, tidak menyentuh database.

   Saldo wallet = saldo awal + efek semua transaksinya, jadi riwayat saldo dibangun MUNDUR dari saldo
   hari ini: tiap transaksi dibatalkan efeknya sampai hari yang diminta. Aturannya sama dengan `TxRow`:
   - pemasukan menambah, pengeluaran mengurangi wallet `account_id`;
   - transfer mengurangi `account_id` dan menambah `to_account_id` (dua-duanya di kelompok yang sama = 0,
     itu "Pindah kantong");
   - transfer tabungan bersama (`group_id`, atau tanpa `to_account_id`): `group_dir = 'in'` menambah, selain itu mengurangi;
   - investasi: beli mengurangi (jumlah + biaya), jual menambah (jumlah − biaya); tanpa wallet = 0.
   `ids` = kumpulan id wallet yang dihitung (Set).

   Trade investasi (`investment_trades`) ikut mengubah saldo wallet tetapi tersimpan di tabel lain, jadi daftar
   transaksi harus digabung dulu dengan `withTrades` sebelum dipakai di sini. Tanpa itu riwayat saldo meleset
   sebesar nilai trade, padahal saldo hari ini (dari database) sudah benar. */

import { newestFirst } from '../util/dates.js'

const num = (v) => Number(v) || 0

/* Transaksi + trade investasi dalam satu daftar terbaru-dulu, bentuk yang dimengerti `txEffect`
   (trade diberi `type: 'investasi'`, sama seperti di Riwayat). Trade tanpa wallet tidak menyentuh saldo, jadi dibuang.
   Daftar asal tidak diubah. */
export function withTrades(txs, trades) {
  const inv = (trades || []).filter((t) => t && t.account_id).map((t) => ({ ...t, type: 'investasi' }))
  if (!inv.length) return txs || []
  return [...(txs || []), ...inv].sort(newestFirst)
}

/* Wallet-wallet dalam satu elemen `groupByInduk` (wallet biasa, atau induk + kantongnya) dan wallet utamanya. */
export const entryWallets = (e) => (e.type === 'wallet' ? [e.wallet] : e.items)
export const entryMain = (e) => (e.type === 'wallet' ? e.wallet : e.main)

/* Efek satu transaksi pada kumpulan wallet `ids`: { inn, out } (keduanya >= 0). */
export function txEffect(x, ids) {
  const mine = (id) => id != null && ids.has(id)
  const amount = num(x.amount)
  if (x.type === 'investasi') {
    if (!mine(x.account_id)) return { inn: 0, out: 0 }
    return x.kind === 'beli' ? { inn: 0, out: amount + num(x.fee) } : { inn: Math.max(0, amount - num(x.fee)), out: 0 }
  }
  if (x.kind === 'transfer') {
    if (x.group_id || !x.to_account_id) {
      if (!mine(x.account_id)) return { inn: 0, out: 0 }
      return x.group_dir === 'in' ? { inn: amount, out: 0 } : { inn: 0, out: amount }
    }
    const from = mine(x.account_id)
    const to = mine(x.to_account_id)
    if (from && to) return { inn: 0, out: 0 }
    return { inn: to ? amount : 0, out: from ? amount : 0 }
  }
  if (!mine(x.account_id)) return { inn: 0, out: 0 }
  return x.kind === 'pemasukan' ? { inn: amount, out: 0 } : { inn: 0, out: amount }
}

/* Perubahan saldo bersih satu transaksi. */
export const txDelta = (x, ids) => {
  const { inn, out } = txEffect(x, ids)
  return inn - out
}

/* Masuk dan keluar sepanjang satu bulan. `month` = 'YYYY-MM'. */
export function monthFlow(txs, ids, month) {
  let inn = 0
  let out = 0
  for (const x of txs || []) {
    if (!x.occurred_on || x.occurred_on.slice(0, 7) !== month) continue
    const e = txEffect(x, ids)
    inn += e.inn
    out += e.out
  }
  return { inn, out }
}

const dayKey = (d) => d.toLocaleDateString('en-CA')

/* Saldo akhir tiap hari selama `days` hari terakhir, terlama dulu: [{ day: 'YYYY-MM-DD', val }].
   Titik terakhir = saldo hari ini (`balance`). Transaksi bertanggal setelah hari ini diabaikan
   (belum berlaku). */
export function balanceSeries(txs, ids, balance, days = 30, now = new Date()) {
  const byDay = new Map()
  for (const x of txs || []) {
    if (!x.occurred_on) continue
    const d = txDelta(x, ids)
    if (d) byDay.set(x.occurred_on, (byDay.get(x.occurred_on) || 0) + d)
  }
  const out = []
  let val = num(balance)
  for (let i = 0; i < days; i += 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
    const key = dayKey(d)
    out.push({ day: key, val })
    val -= byDay.get(key) || 0
  }
  return out.reverse()
}

/* Transaksi terbaru yang menyentuh kumpulan wallet (daftar sudah terurut terbaru dulu). */
export function recentTxs(txs, ids, limit = 3) {
  const out = []
  for (const x of txs || []) {
    const { inn, out: o } = txEffect(x, ids)
    const touches = inn || o || (x.kind === 'transfer' && (ids.has(x.account_id) || ids.has(x.to_account_id)))
    if (!touches) continue
    out.push(x)
    if (out.length >= limit) break
  }
  return out
}
