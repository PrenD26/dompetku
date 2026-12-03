/* Siklus anggaran mengikuti tanggal gajian.

   Banyak orang menyusun anggaran dari gajian ke gajian, bukan dari tanggal 1
   ke akhir bulan. `profiles.payday_day` menyimpan tanggal itu (NULL/1 =
   bulan kalender, perilaku lama). Modul ini murni tanggal - tidak membaca
   database dan tidak memakai jam.

   Tanggal 29-31 menyesuaikan bulan yang lebih pendek lewat `occurrence()`,
   jadi gajian tanggal 31 tetap punya satu siklus di Februari. */

import { occurrence } from './recurring.js'

const ymd = (d) => d.toLocaleDateString('en-CA')
const parse = (s) => new Date(s + 'T00:00:00')
const DAY = 86400000

/* Selisih hari kalender (b - a), aman terhadap pergantian DST karena kedua
   sisi dinormalkan ke tengah malam lokal. */
const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / DAY)

const shortDate = (s) =>
  parse(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })

function finish(start, end, now) {
  const today = ymd(now)
  const daysLeft = Math.max(1, diffDays(today, end) + 1)
  return {
    start,
    end,
    daysLeft,
    label: `${shortDate(start)} – ${shortDate(end)}`,
    endLabel: shortDate(end),
    inCycle: (day) => !!day && day >= start && day <= end,
  }
}

/* `paydayDay` NULL/1 → bulan kalender. Selain itu siklus berjalan dari
   tanggal gajian terakhir yang sudah lewat sampai sehari sebelum gajian
   berikutnya. */
export function cycleFor(paydayDay, now = new Date()) {
  const day = Math.min(31, Math.max(1, Math.round(Number(paydayDay) || 1)))
  const today = ymd(now)

  if (day === 1) {
    const start = new Date(now.getFullYear(), now.getMonth(), 1)
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0)
    return finish(ymd(start), ymd(end), now)
  }

  let start = occurrence(now.getFullYear(), now.getMonth(), day)
  if (start > today) start = occurrence(now.getFullYear(), now.getMonth() - 1, day)

  /* `start` berformat YYYY-MM-DD; bulan berikutnya = indeks bulan (1-based)
     dari string itu bila dipakai sebagai month0. */
  const [y, m] = start.split('-').map(Number)
  const next = occurrence(y, m, day)
  const end = ymd(new Date(parse(next) - DAY))
  return finish(start, end, now)
}

/* "Aman sekitar Rp X/hari sampai <tanggal>".
   `totalLimit` = jumlah anggaran kategori, `totalSpent` = pengeluaran dalam
   siklus. Tanpa anggaran (limit 0), hasilnya `null` supaya kartu tidak
   menampilkan angka yang tidak berdasar. */
export function safeToSpend(totalLimit, totalSpent, cycle) {
  const limit = Math.max(0, Number(totalLimit) || 0)
  if (!limit) return null
  const spent = Math.max(0, Number(totalSpent) || 0)
  const left = limit - spent
  const days = Math.max(1, Math.round(Number(cycle?.daysLeft) || 1))
  return {
    limit,
    spent,
    left,
    days,
    perDay: left > 0 ? Math.floor(left / days) : 0,
    over: left < 0,
    until: cycle?.endLabel ?? '',
  }
}
