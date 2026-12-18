/* Impor: pembaca nilai dasar (tanggal, jam, nominal, teks sel). Fungsi murni. */

const pad = (n) => String(n).padStart(2, '0')
export const MONTHS = {
  jan: 1, january: 1, januari: 1,
  feb: 2, february: 2, februari: 2, peb: 2,
  mar: 3, march: 3, maret: 3,
  apr: 4, april: 4,
  mei: 5, may: 5,
  jun: 6, june: 6, juni: 6,
  jul: 7, july: 7, juli: 7,
  agu: 8, agt: 8, agus: 8, agustus: 8, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  okt: 10, oktober: 10, oct: 10, october: 10,
  nov: 11, november: 11, nop: 11,
  des: 12, desember: 12, dec: 12, december: 12,
}
const DAYS = /\b(senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b,?/gi
/* Tanggal yang benar-benar ada (31/02 ditolak, bukan digeser ke 3 Maret). */
export function isoDate(y, m, d) {
  if (!y || !m || !d) return null
  const y2 = y < 100 ? y + 2000 : y
  const dt = new Date(Date.UTC(y2, m - 1, d))
  if (dt.getUTCFullYear() !== y2 || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null
  return `${y2}-${pad(m)}-${pad(d)}`
}
/* Menerima: 2025-01-31, 31/01/2025, 31-01-25, 1 Jan 2025, 01 Januari 2025, Jan 1 2025, 20250131.
   `dayFirst` menentukan arti 03/04/2025 (3 April atau 4 Maret). */
export function parseDate(raw, dayFirst = true) {
  if (!raw) return null
  let s = String(raw).replace(/\s+/g, ' ').trim()
  if (!s) return null
  s = s.replace(DAYS, '').trim()
  s = s.replace(/\s+\d{1,2}:\d{2}(:\d{2})?.*$/, '').trim()
  let m

  if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s))) return isoDate(+m[1], +m[2], +m[3])
  if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(s))) return isoDate(+m[1], +m[2], +m[3])

  if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(s))) {
    const a = +m[1], b = +m[2], y = +m[3]
    if (a > 12 && b <= 12) return isoDate(y, b, a)
    if (b > 12 && a <= 12) return isoDate(y, a, b)
    return dayFirst ? isoDate(y, b, a) : isoDate(y, a, b)
  }

  if ((m = /^(\d{1,2})[- ]([A-Za-z]{3,})\.?[- ](\d{2,4})$/.exec(s))) {
    const mo = MONTHS[m[2].toLowerCase()]
    if (mo) return isoDate(+m[3], mo, +m[1])
  }
  if ((m = /^([A-Za-z]{3,})\.?\s+(\d{1,2}),?\s+(\d{2,4})$/.exec(s))) {
    const mo = MONTHS[m[1].toLowerCase()]
    if (mo) return isoDate(+m[3], mo, +m[2])
  }
  return null
}
/* Jam dari teks berkas: "14:01", "14.01", "14:01:33". Titik hanya diterima bila
   seluruh teks bukan tanggal ("12.05.2025" bukan jam 12:05), dan untuk sel lain
   cukup titik dua supaya angka ribuan tidak terbaca sebagai jam. */
export function parseTime(raw, { dot = true } = {}) {
  const s = String(raw ?? '').trim()
  if (!s) return null
  if (/^\d{1,4}[./-]\d{1,2}[./-]\d{1,4}$/.test(s)) return null
  const colon = /(?:^|\D)([01]?\d|2[0-3]):([0-5]\d)(?!\d)/.exec(s)
  if (colon) return `${colon[1].padStart(2, '0')}:${colon[2]}`
  if (!dot) return null
  const dotted = /(?:^|\D)([01]?\d|2[0-3])\.([0-5]\d)(?!\d)/.exec(s)
  return dotted ? `${dotted[1].padStart(2, '0')}:${dotted[2]}` : null
}
/* "Rp 1.234.567", "1,234,567.89", "(25.000)", "-Rp 25.000", "1.234,56".
   `parseAmountValue` mengembalikan nilai apa adanya (sen tetap utuh) — dipakai
   untuk mencocokkan total ringkasan bank; `parseAmount` membulatkan ke rupiah
   untuk transaksi. */
export function parseAmountValue(raw) {
  if (raw == null) return null
  let s = String(raw).trim()
  if (!s) return null
  if (/^[-–—]$/.test(s)) return null

  let neg = false
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1) }
  if (/(^|[\s(])-/.test(s) || /^-/.test(s)) neg = true
  if (/^\+/.test(s)) s = s.slice(1)

  s = s.replace(/[^\d.,]/g, '')
  if (!/\d/.test(s)) return null

  const comma = s.lastIndexOf(',')
  const dot = s.lastIndexOf('.')
  const decimals = (idx) => (idx >= 0 ? s.length - idx - 1 : -1)
  let dec = -1

  if (comma >= 0 && dot >= 0) {
    // Keduanya ada: pemisah paling kanan adalah desimal
    dec = Math.max(comma, dot)
  } else if (comma >= 0 || dot >= 0) {
    const idx = comma >= 0 ? comma : dot
    const ch = comma >= 0 ? ',' : '.'
    const parts = s.split(ch)
    if (parts.length > 2) dec = -1 // 1.234.567 = ribuan
    else if (decimals(idx) === 3) dec = -1 // 1.234 = seribu (konteks rupiah)
    else if (decimals(idx) > 0 && decimals(idx) <= 2) dec = idx
  }

  let intPart = s
  let frac = ''
  if (dec >= 0) {
    intPart = s.slice(0, dec)
    frac = s.slice(dec + 1)
  }
  intPart = intPart.replace(/[^\d]/g, '')
  if (!intPart) intPart = '0'
  const value = Number(intPart) + (frac ? Number('0.' + frac.replace(/[^\d]/g, '')) : 0)
  if (!Number.isFinite(value)) return null
  return neg ? -value : value
}
export function parseAmount(raw) {
  const v = parseAmountValue(raw)
  return v == null ? null : Math.round(v)
}
/* Nilai dalam sen: pembulatan rupiah membuat total ringkasan bank selisih
   beberapa sen, jadi validasi memakai angka ini. */
export function parseAmountCents(raw) {
  const v = parseAmountValue(raw)
  return v == null ? null : Math.round(v * 100)
}
/* Tanda yang ditulis eksplisit: "+Rp50.000,00" masuk, "-Rp25.920,00" keluar,
   "(25.000)" keluar. Nol berarti bank tidak menulis tanda. */
export function amountSign(raw) {
  const s = String(raw ?? '').trim()
  if (!s) return 0
  if (/^[−–—]/.test(s) || /^-/.test(s) || /^\(.*\)$/.test(s)) return -1
  if (/^\+/.test(s)) return 1
  return 0
}
/* ---------------- Nilai sel (CSV teks maupun XLSX) ---------------- */

/* Sel XLSX bisa berupa Date, angka, atau boolean. Semuanya dijadikan teks
   supaya jalur CSV dan XLSX memakai pembaca kolom yang sama. */
export function cellText(v) {
  if (v == null) return ''
  if (v instanceof Date) return isoDate(v.getUTCFullYear(), v.getUTCMonth() + 1, v.getUTCDate()) || ''
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : ''
  if (typeof v === 'boolean') return v ? 'true' : 'false'
  return String(v).replace(/\u00a0/g, ' ').trim()
}
/* Sel tanggal berupa angka: serial Excel (45931) atau 20251001. */
export function dateText(v) {
  if (typeof v === 'number' && v > 20000 && v < 80000) {
    const dt = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000)
    return isoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()) || String(v)
  }
  return cellText(v)
}
/* Keterangan bank sering membawa kode di ujung ("TRSF E-BANKING DB 500.000",
   "BI-FAST CR 1234 REF#A9"). Buang ekor teknisnya, sisakan yang bisa dibaca. */
export function cleanNote(raw) {
  let s = cellText(raw).replace(/\s+/g, ' ').trim()
  if (!s) return null
  s = s.replace(/\s+(DB|CR|DR)\s*[:#]?\s*[\d.,]+\s*$/i, '').trim()
  s = s.replace(/\s+REF\s*[:#]?\s*[A-Z0-9-]+\s*$/i, '').trim()
  s = s.replace(/[\s,;/-]+$/, '').trim()
  return s || null
}
export const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
/* Sidik susunan: huruf saja dari baris judul tabel ("Tanggal & Jam | Nominal" → "tanggaljamnominal").
   Sama untuk semua pemilik rekening, karena nama dan angka tidak ikut. */
export const letterKey = (s) => String(s ?? '').toLowerCase().replace(/[^a-z]+/g, '')
