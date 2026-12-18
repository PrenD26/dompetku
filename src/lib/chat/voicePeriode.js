/* Pertanyaan suara: membaca rentang waktu ("bulan ini", "bulan kemarin", tanggal) menjadi periode. */

import { cycleFor } from '../finance/budget.js'
import { findDatePhrase, monthNumber, parseDateQuery } from '../finance/cariTanggal.js'
import { dayLabel, MONTHS, words } from './voiceDasar.js'

/* Siklus sebelumnya = siklus yang berakhir sehari sebelum siklus ini mulai. */
export function prevCycle(payday, cycle) {
  const d = new Date(cycle.start + 'T00:00:00')
  d.setDate(d.getDate() - 1)
  return cycleFor(payday, d)
}
const pad2 = (n) => String(n).padStart(2, '0')
export function startOfMonth(ymd, delta) {
  return new Date(Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1 + delta, 1)).toISOString().slice(0, 10)
}
export function monthKeys(from, to) {
  const out = []
  let y = +from.slice(0, 4)
  let m = +from.slice(5, 7)
  const ey = +to.slice(0, 4)
  const em = +to.slice(5, 7)
  while ((y < ey || (y === ey && m <= em)) && out.length < 12) {
    out.push(`${y}-${pad2(m)}`)
    m += 1
    if (m === 13) { m = 1; y += 1 }
  }
  return out
}
function specLabel(spec) {
  if (!spec) return 'semua waktu'
  if (spec.label) return spec.label
  if (spec.from) return `${dayLabel(spec.from)} – ${dayLabel(spec.to)}`
  const month = spec.m ? MONTHS[spec.m - 1] : ''
  if (spec.d) return `${spec.d} ${month}${spec.y ? ` ${spec.y}` : ''}`.trim()
  if (spec.m) return `${month}${spec.y ? ` ${spec.y}` : ''}`.trim()
  if (spec.y) return `tahun ${spec.y}`
  return 'semua waktu'
}
/* "november", "nov 2026", "bulan 11" → rentang bulan penuh. Tanpa tahun, bulan yang
   belum lewat dipetakan ke tahun berjalan, bulan yang sudah lewat tetap tahun berjalan,
   dan bulan depan berarti tahun lalu — kejadian terdekat yang masuk akal. */
function monthSpan(w, today) {
  for (let i = 0; i < w.length; i += 1) {
    const withWord = w[i] === 'bulan' && (monthNumber(w[i + 1]) || /^\d{1,2}$/.test(w[i + 1] ?? ''))
    const m = withWord ? monthNumber(w[i + 1]) ?? Number(w[i + 1]) : monthNumber(w[i])
    if (!m || m < 1 || m > 12) continue
    const at = i + (withWord ? 2 : 1)
    const year = /^\d{4}$/.test(w[at] ?? '') ? Number(w[at]) : null
    const nowY = Number(today.slice(0, 4))
    const nowM = Number(today.slice(5, 7))
    const y = year ?? (m > nowM ? nowY - 1 : nowY)
    const b = boundsOf({ y, m }, today)
    return {
      test: (d) => d >= b.from && d <= b.to,
      label: specLabel({ y, m }),
      phrase: w.slice(i, at + (year ? 1 : 0)).join(' '),
      from: b.from,
      to: b.to,
    }
  }
  return null
}
/* "bulan ini/lalu" mengikuti siklus gajian seperti jawaban anggaran; tanggal lain
   (kemarin, minggu ini, nama bulan) memakai pembaca tanggal yang sama dengan Cari. */
export function periodFor(raw, data, today) {
  const n = ' ' + words(raw).join(' ') + ' '
  if (/\b(?:bulan|siklus)\s+ini\b/.test(n)) {
    return { test: data.cycle.inCycle, label: data.cycle.label, phrase: 'bulan ini', from: data.cycle.start, to: data.cycle.end }
  }
  if (/\b(?:bulan|siklus)\s+(?:lalu|kemarin)\b/.test(n)) {
    const c = prevCycle(data.payday, data.cycle)
    return { test: c.inCycle, label: c.label, phrase: 'bulan lalu', from: c.start, to: c.end }
  }
  const q = parseDateQuery(raw, today)
  const w = words(raw)
  const hit = findDatePhrase(w, today)
  /* Frasa tanggal yang hanya menyebut bulan ("bulan november") belum punya tahun;
     pin ke kejadian terdekat supaya tidak mencampur November beberapa tahun. */
  const onlyMonth = q.test && q.date?.m != null && q.date.y == null && q.date.d == null && !q.date.from
  if (!q.test || onlyMonth) {
    const month = monthSpan(w, today)
    if (month) return month
  }
  const b = boundsOf(q.date, today)
  return {
    test: q.test,
    label: specLabel(q.date),
    phrase: hit ? w.slice(hit.i, hit.i + hit.len).join(' ') : null,
    from: b?.from,
    to: b?.to,
  }
}
/* Batas tanggal untuk pengelompokan bulanan (tren). */
function boundsOf(spec, today) {
  if (!spec) return null
  if (spec.from) return { from: spec.from, to: spec.to }
  const [ty, tm] = today.split('-').map(Number)
  const y = spec.y ?? ty
  const pad = (n) => String(n).padStart(2, '0')
  if (spec.d != null) {
    const m = spec.m ?? tm
    const day = `${y}-${pad(m)}-${pad(spec.d)}`
    return { from: day, to: day }
  }
  if (spec.m != null) {
    const end = new Date(Date.UTC(y, spec.m, 0)).getUTCDate()
    return { from: `${y}-${pad(spec.m)}-01`, to: `${y}-${pad(spec.m)}-${pad(end)}` }
  }
  if (spec.y != null) return { from: `${spec.y}-01-01`, to: `${spec.y}-12-31` }
  return null
}
/* Periode untuk jawaban total/rincian: tanggal yang disebut, atau siklus berjalan. */
export function spanFor(raw, data, today) {
  const p = periodFor(raw, data, today)
  if (p.test) return p
  return {
    test: data.cycle.inCycle,
    label: data.cycle.label,
    phrase: 'bulan ini',
    from: data.cycle.start,
    to: data.cycle.end,
  }
}
