/* Rekap akhir perjalanan (kartu ala Wrapped). Murni, tanpa React/DOM; dites `npm run test:rekap-perjalanan`.
   Angka mengikuti `totalTrip`: hanya pengeluaran yang dicentang pada perjalanan itu. */
import { totalTrip } from './perjalanan.js'
import { tglIndo } from './wrapped.js'

const nf = new Intl.NumberFormat('id-ID')
const DAY = 86400000
const hariKe = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10))

export function rekapPerjalanan(trip, txs = []) {
  const { rows, categories, total, personal } = totalTrip(trip, txs)
  const lama = Math.max(1, Math.round((hariKe(trip.end) - hariKe(trip.start)) / DAY) + 1)
  const budget = Math.max(0, Number(trip.budget) || 0)

  const perHari = new Map()
  for (const r of rows) {
    const d = String(r.tx.occurred_on || '').slice(0, 10)
    if (d) perHari.set(d, (perHari.get(d) || 0) + r.amount)
  }
  let hariTermahal = null
  for (const [date, amount] of perHari) {
    if (!hariTermahal || amount > hariTermahal.amount) hariTermahal = { date, amount, label: tglIndo(date).replace(/ \d{4}$/, '') }
  }
  const terbesar = rows.reduce((m, r) => (!m || r.amount > m.amount ? r : m), null)

  const kategori = Object.entries(categories)
    .sort((a, b) => b[1] - a[1])
    .map(([name, amount]) => ({ name, amount, pct: total ? Math.round((amount / total) * 100) : 0 }))

  const harian = []
  if (lama <= 12) {
    for (let i = 0; i < lama; i++) {
      const d = new Date(hariKe(trip.start) + i * DAY).toISOString().slice(0, 10)
      harian.push({ label: String(Number(d.slice(8, 10))), amount: perHari.get(d) || 0 })
    }
  }

  return {
    nama: trip.name, tujuan: trip.destination, mulai: trip.start, selesai: trip.end,
    lama, totalTx: rows.length, total, personal, rataHari: Math.round(total / lama),
    budget, selisih: budget ? budget - total : null, pakaiPct: budget ? Math.round((total / budget) * 100) : null,
    hariTermahal, kategori, harian,
    terbesar: terbesar && { amount: terbesar.amount, catatan: String(terbesar.tx.note || terbesar.tx.description || '').trim() || 'Tanpa catatan' },
  }
}

export function slidePerjalanan(s, { masked = false } = {}) {
  const rp = (n) => (masked ? 'Rp ••••••' : `${n < 0 ? '-' : ''}Rp ${nf.format(Math.round(Math.abs(n)))}`)
  const rentang = s.mulai === s.selesai ? tglIndo(s.mulai) : `${tglIndo(s.mulai)} – ${tglIndo(s.selesai)}`
  const slides = [{
    id: 'tbuka', title: s.nama, big: s.tujuan,
    note: `${s.lama} hari · ${nf.format(s.totalTx)} pengeluaran dicatat. ${rentang}`,
  }, {
    id: 'tbiaya', title: 'Total biaya perjalananmu', big: rp(s.total),
    rows: [['Tanggunganmu', rp(s.personal)], ['Rata-rata per hari', rp(s.rataHari)]],
  }]
  if (s.kategori.length) {
    const [top] = s.kategori
    slides.push({
      id: 'tkategori', title: 'Paling banyak habis untuk', big: top.name,
      note: `${top.pct}% dari total, ${rp(top.amount)}`,
      rank: s.kategori.slice(0, 5).map((c) => ({ name: c.name, value: `${c.pct}%`, ratio: c.amount / top.amount })),
    })
  }
  if (s.hariTermahal) {
    const max = Math.max(...s.harian.map((h) => h.amount), 1)
    slides.push({
      id: 'thari', title: 'Hari paling boros', big: s.hariTermahal.label, note: `${rp(s.hariTermahal.amount)} keluar dalam sehari`,
      ...(s.harian.length ? { bars: s.harian.map((h) => ({ label: h.label, ratio: h.amount / max })) } : {}),
      rows: [['Pengeluaran terbesar', rp(s.terbesar.amount)], ['Catatannya', s.terbesar.catatan]],
    })
  }
  if (s.budget) {
    const lebih = s.selisih < 0
    slides.push({
      id: lebih ? 'tlebih' : 'tbudget', title: lebih ? 'Melewati budget' : 'Masih di bawah budget',
      big: rp(Math.abs(s.selisih)), note: lebih ? 'lebih dari budget yang kamu atur' : 'tersisa dari budget yang kamu atur',
      rows: [['Budget', rp(s.budget)], ['Terpakai', `${s.pakaiPct}%`]],
    })
  }
  slides.push({
    id: 'trekap', title: 'Rekap perjalananmu', big: rp(s.total), note: 'total biaya',
    rows: [
      ['Tujuan', s.tujuan], ['Lama', `${s.lama} hari`],
      ['Kategori teratas', s.kategori[0]?.name ?? '-'],
      ['Budget', !s.budget ? 'Tidak diatur' : s.selisih < 0 ? 'Terlewati' : 'Aman'],
    ],
  })
  return slides
}
