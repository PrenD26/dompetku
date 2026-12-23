import { rupiah } from '../../lib/util/format'

export const ymd = (d) => d.toLocaleDateString('en-CA')
export const monthOf = (d) => ymd(d).slice(0, 7) + '-01'
export const shift = (m, n) => {
  const [y, mo] = m.split('-').map(Number)
  return ymd(new Date(y, mo - 1 + n, 1))
}
export const monthsBetween = (a, b) => {
  const [y1, m1] = a.split('-').map(Number)
  const [y2, m2] = b.split('-').map(Number)
  return (y2 - y1) * 12 + (m2 - m1)
}
export const label = (m, opts = { month: 'long', year: 'numeric' }) => {
  const [y, mo] = m.split('-').map(Number)
  return new Date(y, mo - 1, 1).toLocaleDateString('id-ID', opts)
}
/* "21 Desember 2026": judul bulan di Riwayat saat satu tanggal dipilih. */
export const fullDate = (d) => {
  const [y, m, x] = d.split('-').map(Number)
  return new Date(y, m - 1, x).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
}
export const signed = (n) => (n > 0 ? '+ ' : n < 0 ? '- ' : '') + rupiah(Math.abs(n))
export const tone = (n) => (n > 0 ? 'text-pos' : n < 0 ? 'text-neg' : 'text-muted')
export const short = (n) => {
  const a = Math.abs(n)
  const s = a >= 1e9 ? (a / 1e9).toFixed(1).replace('.', ',') + ' M'
    : a >= 1e6 ? (a / 1e6).toFixed(1).replace('.', ',') + ' jt'
    : a >= 1e3 ? Math.round(a / 1e3) + ' rb' : String(a)
  return (n < 0 ? '-' : '') + s
}
/* Angka ringkas: 4,26 jt / 1,2 M / 850 rb. */
export const compact = (n) => {
  const a = Math.abs(n)
  const f = (v) => v.toFixed(2).replace('.', ',').replace(/,?0+$/, '')
  return a >= 1e9 ? f(a / 1e9) + ' M' : a >= 1e6 ? f(a / 1e6) + ' jt' : a >= 1e3 ? Math.round(a / 1e3) + ' rb' : String(a)
}
export const dayLabel = (d) => {
  if (d === ymd(new Date())) return 'Hari ini'
  if (d === ymd(new Date(Date.now() - 86400000))) return 'Kemarin'
  const [y, m, x] = d.split('-').map(Number)
  const opt = y === new Date().getFullYear() ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long', year: 'numeric' }
  return new Date(y, m - 1, x).toLocaleDateString('id-ID', opt)
}
