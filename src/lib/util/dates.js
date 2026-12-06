const ymd = (d) => d.toLocaleDateString('en-CA')

/* Jam "HH:MM" dari jam perangkat. Sengaja tidak memakai `toLocaleTimeString`:
   di sebagian perangkat locale Indonesia tengah malam bisa muncul "24.00",
   padahal format yang dipakai di sini selalu 24 jam 00–23. */
export const clock = (d = new Date()) =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

/* "14:30" dari nilai kolom `time` Postgres ("14:30:00"). Kosong bila tidak ada. */
export const timeLabel = (t) => (t ? String(t).slice(0, 5) : '')

/* Urutan transaksi terbaru: tanggal, lalu jam (baris berjam lebih dulu), lalu
   `created_at`. Transaksi lama tanpa jam tetap memakai urutan lamanya. */
export const newestFirst = (a, b) =>
  b.occurred_on.localeCompare(a.occurred_on) ||
  (b.occurred_time ? 1 : 0) - (a.occurred_time ? 1 : 0) ||
  String(b.occurred_time ?? '').localeCompare(String(a.occurred_time ?? '')) ||
  String(b.created_at).localeCompare(String(a.created_at))

export const dayLabel = (d) => {
  if (d === ymd(new Date())) return 'Hari ini'
  if (d === ymd(new Date(Date.now() - 86400000))) return 'Kemarin'
  const [y, m, x] = d.split('-').map(Number)
  const opt = y === new Date().getFullYear() ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long', year: 'numeric' }
  return new Date(y, m - 1, x).toLocaleDateString('id-ID', opt)
}

export function groupByDay(rows) {
  const groups = []
  for (const x of rows) {
    const last = groups[groups.length - 1]
    if (last && last.date === x.occurred_on) last.rows.push(x)
    else groups.push({ date: x.occurred_on, rows: [x] })
  }
  return groups
}

/* Tanggal (YYYY-MM-DD) `n` bulan dari `from`. Hari dijepit ke akhir bulan
   tujuan: 31 Agustus + 6 bulan = 28/29 Februari, bukan 3 Maret. */
export function addMonths(n, from = new Date()) {
  const m = from.getMonth() + n
  const last = new Date(from.getFullYear(), m + 1, 0).getDate()
  return ymd(new Date(from.getFullYear(), m, Math.min(from.getDate(), last)))
}
