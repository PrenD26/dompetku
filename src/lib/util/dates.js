const ymd = (d) => d.toLocaleDateString('en-CA')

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
