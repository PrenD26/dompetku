/* Simulasi pelunasan hutang (murni, tanpa React/Supabase). Diuji lewat
   `node tests/test-simulasi-utang.mjs`.

   Memakai model yang sama dengan `debts.js`: bunga sederhana per bulan dari sisa
   pokok, pelunasan membayar bunga lebih dulu, lalu pokok. Cicilan tercatat menjadi
   pembayaran minimum; `extra` diarahkan ke satu hutang sesuai strategi. Setelah
   satu hutang lunas, cicilannya ikut pindah ke hutang berikutnya. */

import { owed, rateOf } from './debts.js'

const num = (v) => Number(v) || 0

export const hutangAktif = (debts = [], now = new Date()) =>
  (debts || []).filter((d) => d?.type === 'hutang' && d.status !== 'paid' && owed(d, now) > 0)

export const cicilanMinimum = (debts = [], now = new Date()) =>
  hutangAktif(debts, now).reduce((sum, d) =>
    sum + Math.min(Math.max(0, Math.round(num(d.installment_amount))), owed(d, now)), 0)

const sortStrategy = (list, strategy) => {
  const out = [...list]
  if (strategy === 'snowball') {
    out.sort((a, b) => a.awal - b.awal || b.rate - a.rate || a.idx - b.idx)
  } else {
    out.sort((a, b) => b.rate - a.rate || a.awal - b.awal || a.idx - b.idx)
  }
  return out
}

const urutanHasil = (list) =>
  list.map((d) => ({ id: d.id, nama: d.nama, awal: d.awal, rate: d.rate, bulan: d.bulan }))

export function simulasiPelunasan(debts = [], { extra = 0, strategy = 'avalanche', now = new Date(), maxBulan = 600 } = {}) {
  const awal = hutangAktif(debts, now).map((d, idx) => {
    const pokok = Math.max(0, Math.round(num(d.remaining)))
    const total = owed(d, now)
    return {
      idx,
      id: d.id,
      nama: d.contact_name || '-',
      rate: rateOf(d),
      pokok,
      bunga: Math.max(0, Math.round(total - pokok)),
      awal: total,
      min: Math.max(0, Math.round(num(d.installment_amount))),
      bulan: null,
    }
  })
  const totalAwal = awal.reduce((sum, d) => sum + d.awal, 0)
  if (awal.length === 0) return { total: 0, bulan: 0, bunga: 0, dibayar: 0, sisa: 0, urutan: [] }

  const list = sortStrategy(awal, strategy)
  const bayarBulanan = cicilanMinimum(debts, now) + Math.max(0, Math.round(num(extra)))
  if (bayarBulanan <= 0) {
    return { total: totalAwal, bulan: null, bunga: 0, dibayar: 0, sisa: totalAwal, urutan: urutanHasil(list) }
  }

  let totalBunga = 0
  let totalDibayar = 0

  const bayar = (d, amount) => {
    const amt = Math.max(0, Math.min(Math.round(amount), d.pokok + d.bunga))
    if (amt <= 0) return 0
    const bunga = Math.min(amt, d.bunga)
    d.bunga -= bunga
    d.pokok -= Math.min(amt - bunga, d.pokok)
    totalBunga += bunga
    totalDibayar += amt
    return amt
  }

  for (let bulan = 1; bulan <= maxBulan; bulan++) {
    for (const d of list) {
      if (d.pokok + d.bunga <= 0 || d.rate <= 0) continue
      const acc = Math.round(d.pokok * (d.rate / 100))
      if (acc > 0) d.bunga += acc
    }

    let funds = bayarBulanan
    for (const d of list) {
      if (funds <= 0 || d.pokok + d.bunga <= 0) continue
      const amount = Math.min(d.min, d.pokok + d.bunga, funds)
      funds -= bayar(d, amount)
    }
    for (const d of list) {
      if (funds <= 0) break
      if (d.pokok + d.bunga <= 0) continue
      const amount = Math.min(funds, d.pokok + d.bunga)
      funds -= bayar(d, amount)
    }

    let semuaLunas = true
    for (const d of list) {
      if (d.pokok + d.bunga <= 0) {
        if (d.bulan == null) d.bulan = bulan
      } else {
        semuaLunas = false
      }
    }
    if (semuaLunas) {
      return {
        total: totalAwal,
        bulan,
        bunga: totalBunga,
        dibayar: totalDibayar,
        sisa: 0,
        urutan: urutanHasil(list),
      }
    }
  }

  return {
    total: totalAwal,
    bulan: null,
    bunga: totalBunga,
    dibayar: totalDibayar,
    sisa: list.reduce((sum, d) => sum + d.pokok + d.bunga, 0),
    urutan: urutanHasil(list),
  }
}
