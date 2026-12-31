/* Bahan tampilan menu Perjalanan. Murni, tanpa React/DOM; dites `npm run test:perjalanan-lihat`. */
import { totalTrip } from './perjalanan.js'

const DAY = 86400000
const utc = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10))

/* Ikon dan warna per kategori perjalanan (nama ikon dan tint sudah ada di aplikasi). */
export const IKON_KATEGORI = {
  Transportasi: ['bus', 'blue'], Makanan: ['utensils', 'green'], Penginapan: ['bed', 'accent'],
  Tiket: ['ticket', 'purple'], Belanja: ['bag-shopping', 'orange'], Lainnya: ['box', 'slate'],
}
export const ikonKategori = (nama) => IKON_KATEGORI[nama] ?? IKON_KATEGORI.Lainnya

export const lamaHari = (trip) => Math.max(1, Math.round((utc(trip.end) - utc(trip.start)) / DAY) + 1)

/* Posisi perjalanan terhadap hari ini: sedang jalan, akan datang, lewat tanggal tapi belum diselesaikan, atau selesai. */
export function fase(trip, today) {
  if (trip.status === 'done') return { kode: 'selesai', label: 'Selesai' }
  if (today < trip.start) {
    const n = Math.round((utc(trip.start) - utc(today)) / DAY)
    return { kode: 'akan', label: n === 1 ? 'Besok berangkat' : `${n} hari lagi` }
  }
  if (today > trip.end) return { kode: 'lewat', label: 'Belum diselesaikan' }
  return { kode: 'jalan', label: `Hari ${Math.round((utc(today) - utc(trip.start)) / DAY) + 1} dari ${lamaHari(trip)}` }
}

/* Satu perjalanan utama (yang sedang jalan, lalu yang paling dekat berangkat, lalu yang belum diselesaikan),
   sisanya yang aktif, lalu riwayat (terbaru dulu). */
export function susun(trips = [], today) {
  const aktif = trips.filter((t) => t.status !== 'done')
  const rank = (t) => ({ jalan: 0, akan: 1, lewat: 2 })[fase(t, today).kode]
  aktif.sort((a, b) => rank(a) - rank(b)
    || (rank(a) === 1 ? a.start.localeCompare(b.start) : b.start.localeCompare(a.start)))
  const riwayat = trips.filter((t) => t.status === 'done').sort((a, b) => b.start.localeCompare(a.start))
  return { utama: aktif[0] ?? null, lainnya: aktif.slice(1), riwayat }
}

/* Cincin budget. `pct` bisa lewat 100; `dash` dibatasi 0–100% dari keliling. */
export const KELILING = 2 * Math.PI * 42
export function cincin(total, budget) {
  const b = Number(budget) || 0
  if (!b) return { ada: false, pct: 0, sisa: null, lebih: false, dash: 0 }
  const pct = Math.round((total / b) * 100)
  return { ada: true, pct, sisa: b - total, lebih: total > b, dash: Math.min(1, Math.max(0, total / b)) * KELILING }
}

export const ringkas = (trip, txs) => {
  const s = totalTrip(trip, txs)
  return { ...s, rataHari: Math.round(s.total / lamaHari(trip)) }
}

/* Transaksi yang bisa dipilih, dikelompokkan per tanggal (terbaru dulu). */
export function perHari(eligible = []) {
  const map = new Map()
  for (const tx of eligible) {
    const d = String(tx.occurred_on).slice(0, 10)
    if (!map.has(d)) map.set(d, [])
    map.get(d).push(tx)
  }
  return [...map].sort((a, b) => b[0].localeCompare(a[0])).map(([tanggal, list]) => ({ tanggal, list }))
}

export const labelHari = (d) =>
  new Date(d + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })
