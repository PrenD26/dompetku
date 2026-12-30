/* Jadwal berulang dan frekuensinya (docs/peningkatan-kualitas.md, fase 3).

   Satu jadwal punya `freq` (mingguan, dua_mingguan, bulanan, kuartalan, tahunan) dan `interval` (kelipatan,
   bawaan 1). Baris lama tanpa kolom itu dibaca sebagai bulanan tiap 1 kali, jadi data lama tidak berubah.

   - Mingguan dan dua mingguan berjalan dari `next_due` (hari dalam pekannya ikut `next_due`).
   - Bulanan, kuartalan, tahunan memakai `day_of_month` (tanggal 29-31 menyesuaikan bulan yang lebih pendek)
     dan bulannya ikut `next_due`. Tahunan jatuh di bulan dan tanggal yang sama tiap tahun. */

import { merchantKey } from './rules.js'

export const FREQS = {
  mingguan: { label: 'Mingguan', days: 7, perYear: 52 },
  dua_mingguan: { label: 'Dua mingguan', days: 14, perYear: 26 },
  bulanan: { label: 'Bulanan', months: 1, perYear: 12 },
  kuartalan: { label: 'Kuartalan', months: 3, perYear: 4 },
  tahunan: { label: 'Tahunan', months: 12, perYear: 1 },
}
export const FREQ_KEYS = Object.keys(FREQS)

const ymd = (d) => d.toLocaleDateString('en-CA')
const parse = (s) => {
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const addDays = (s, n) => {
  const d = parse(s)
  d.setDate(d.getDate() + n)
  return ymd(d)
}

// Tanggal jatuh tempo di suatu bulan; tanggal 29-31 menyesuaikan bulan yang lebih pendek
export const occurrence = (year, month0, day) => {
  const last = new Date(year, month0 + 1, 0).getDate()
  return new Date(year, month0, Math.min(day, last)).toLocaleDateString('en-CA')
}

// Jatuh tempo pertama: bulan ini kalau tanggalnya belum lewat, kalau sudah lewat bulan depan
export const firstDue = (day, from = new Date()) => {
  const thisMonth = occurrence(from.getFullYear(), from.getMonth(), day)
  const today = from.toLocaleDateString('en-CA')
  return thisMonth >= today ? thisMonth : occurrence(from.getFullYear(), from.getMonth() + 1, day)
}

/** Frekuensi, kelipatan, dan tanggal dasar satu jadwal, dengan bawaan aman untuk baris lama. */
export function cadenceOf(item = {}) {
  const freq = FREQS[item?.freq] ? item.freq : 'bulanan'
  const interval = Math.min(12, Math.max(1, Math.round(Number(item?.interval)) || 1))
  const fromDue = Number(String(item?.next_due ?? '').slice(8, 10))
  const day = Math.min(31, Math.max(1, Math.round(Number(item?.day_of_month) || fromDue || 1)))
  return { freq, interval, day }
}

/** Tanggal jatuh tempo sesudah `date` menurut frekuensi jadwal. */
export function nextDate(date, item) {
  const { freq, interval, day } = cadenceOf(item)
  const f = FREQS[freq]
  if (f.days) return addDays(date, f.days * interval)
  const [y, m] = String(date).split('-').map(Number)
  return occurrence(y, m - 1 + f.months * interval, day)
}

/** Jatuh tempo pertama yang belum lewat dari `anchor`: `anchor` sendiri bila belum lewat, selain itu maju satu langkah demi satu. */
export function alignDue(anchor, item, from = new Date()) {
  const today = ymd(from)
  let date = anchor
  for (let i = 0; i < 2000 && date < today; i++) date = nextDate(date, item)
  return date
}

/* Kejadian satu jadwal dari hari ini sampai `until`. Satu jadwal bisa muncul beberapa kali dalam satu siklus
   (mingguan, atau siklus lebih panjang dari sebulan), jadi tanggalnya dibangkitkan dari `next_due` maju per frekuensi.
   Yang sudah lewat (`next_due` sebelum hari ini) dianggap satu kejadian hari ini: kartu Tagihan juga menampilkannya
   begitu, dan konfirmasi hanya memajukan satu langkah. */
export function scheduleOf(item, today, until) {
  const due = item?.next_due
  if (!due) return []
  const out = []
  if (due < today) out.push({ date: today, overdue: true })
  let date = due
  for (let i = 0; i < 800 && date <= until; i++) {
    if (date >= today) out.push({ date, overdue: false })
    date = nextDate(date, item)
  }
  return out
}

/** Nominal setara per bulan, untuk menjumlahkan jadwal dengan frekuensi berbeda. */
export function perMonth(item) {
  const { freq, interval } = cadenceOf(item)
  return Math.round((Number(item?.amount) || 0) * (FREQS[freq].perYear / interval) / 12)
}

export const WEEKDAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

/** Jarak antar kejadian dalam satuan awam: { n, unit } ("2 minggu", "3 bulan", "1 tahun"). */
function spanOf(item) {
  const { freq, interval } = cadenceOf(item)
  const f = FREQS[freq]
  if (f.days) return { n: (f.days / 7) * interval, unit: 'minggu' }
  if (f.months % 12 === 0) return { n: (f.months / 12) * interval, unit: 'tahun' }
  return { n: f.months * interval, unit: 'bulan' }
}

/** "Per bulan", "Per 2 minggu", "Per tahun": keterangan nominal di form. */
export function perLabel(item) {
  const { n, unit } = spanOf(item)
  return n === 1 ? `Per ${unit}` : `Per ${n} ${unit}`
}

/** "Tiap tgl 15", "Tiap Jumat", "Tiap 2 minggu · Jumat", "Tiap 3 bulan · tgl 15", "Tiap tahun · 15 Mar". */
export function cadenceLabel(item) {
  const { freq, day } = cadenceOf(item)
  const { n, unit } = spanOf(item)
  const due = item?.next_due ? parse(item.next_due) : null
  if (unit === 'minggu') {
    const wd = due ? WEEKDAYS_ID[due.getDay()] : null
    if (n === 1) return wd ? `Tiap ${wd}` : 'Tiap minggu'
    return wd ? `Tiap ${n} minggu · ${wd}` : `Tiap ${n} minggu`
  }
  if (unit === 'tahun') {
    const head = n === 1 ? 'Tiap tahun' : `Tiap ${n} tahun`
    return due ? `${head} · ${day} ${MONTHS_ID[due.getMonth()]}` : head
  }
  if (freq === 'bulanan' && n === 1) return `Tiap tgl ${day}`
  return `Tiap ${n} bulan · tgl ${day}`
}

/* "2026-11-05" → ["5", "NOV"]. String ISO dari database dipecah manual —
   `new Date('2026-11-05')` dibaca UTC dan bisa mundur sehari di Indonesia. */
const parts = (iso) => {
  const [y, m, d] = String(iso ?? '').split('-').map(Number)
  if (!y || !m || !d) return null
  return { y, m, d, date: new Date(y, m - 1, d) }
}
export const dueBlock = (iso) => {
  const p = parts(iso)
  if (!p) return { day: '', mon: '' }
  return { day: String(p.d), mon: p.date.toLocaleDateString('id-ID', { month: 'short' }).toUpperCase() }
}
export const daysLeft = (iso) => {
  const p = parts(iso)
  if (!p) return null
  const t = new Date(); t.setHours(0, 0, 0, 0)
  return Math.round((p.date - t) / 86400000)
}
export const whenLabel = (n) => (n == null ? '' : n < 0 ? 'Terlewat' : n === 0 ? 'Hari ini' : n === 1 ? 'Besok' : `${n} hari lagi`)

/** Langganan pengeluaran aktif yang tagihannya naik dibanding dua tagihan sebelumnya.
    Transaksi hasil jadwal berulang tidak menyimpan id jadwalnya, jadi dicocokkan lewat
    `merchantKey(note)` (atau kategori bila jadwal tanpa keterangan). Naik berarti minimal
    5% dan Rp1.000; transaksi setelah `now` tidak dihitung. */
export function hargaNaik({ txs = [], recurring = [], categories = [] } = {}, now = new Date()) {
  const today = ymd(now)
  const since = ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 400))
  const catName = Object.fromEntries(categories.map((c) => [c.id, c.name]))
  const out = []
  for (const r of recurring) {
    if (!r || r.active === false || r.kind !== 'pengeluaran' || !(Number(r.amount) > 0)) continue
    const key = merchantKey(r.note)
    if (!key && !r.category_id) continue
    const rows = txs
      .filter((t) => t?.kind === 'pengeluaran' && t.occurred_on >= since && t.occurred_on <= today
        && (key ? merchantKey(t.note) === key : t.category_id === r.category_id))
      .sort((a, b) => String(b.occurred_on).localeCompare(String(a.occurred_on)))
    if (rows.length < 3) continue
    const last = Number(rows[0].amount) || 0
    const base = ((Number(rows[1].amount) || 0) + (Number(rows[2].amount) || 0)) / 2
    if (!(base > 0) || !(last > 0)) continue
    const diff = last - base
    const pct = Math.round((diff / base) * 100)
    if (pct < 5 || diff < 1000) continue
    out.push({
      id: r.id,
      label: r.note || catName[r.category_id] || 'Langganan',
      from: Math.round(base),
      to: Math.round(last),
      diff: Math.round(diff),
      pct,
    })
  }
  return out.sort((a, b) => b.diff - a.diff)
}
