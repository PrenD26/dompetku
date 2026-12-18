/* Impor PDF: baris teks, peran kolom, periode, ringkasan rekening, dan pembersih keterangan. */

import { COLUMNS, NOISE } from './tabel.js'
import { cellText, cleanNote, isoDate, MONTHS, norm, parseAmountCents, parseDate } from './nilai.js'

/* ---------------- PDF ---------------- */

/* Mengelompokkan potongan teks PDF menjadi baris, lalu menjadi sel. */
export function linesFromItems(items) {
  const clean = items
    .filter((it) => it && typeof it.str === 'string' && it.str.trim())
    .map((it) => ({ str: it.str, x: it.x, y: it.y, w: it.w || 0, h: it.h || 10 }))
  if (!clean.length) return []

  clean.sort((a, b) => b.y - a.y || a.x - b.x)

  const lines = []
  let cur = null
  for (const it of clean) {
    const tol = Math.max(1.5, it.h * 0.45)
    if (!cur || Math.abs(cur.y - it.y) > tol) {
      cur = { y: it.y, items: [it] }
      lines.push(cur)
    } else {
      cur.items.push(it)
    }
  }

  return lines.map((line) => {
    const items = line.items.sort((a, b) => a.x - b.x)
    const cells = []
    let cell = null
    for (const it of items) {
      const gap = cell ? it.x - (cell.x + cell.w) : 0
      const breakGap = Math.max(5, (it.h || 10) * 0.75)
      if (!cell || gap > breakGap) {
        cell = { x: it.x, w: it.w, text: it.str }
        cells.push(cell)
      } else {
        const needsSpace = gap > (it.h || 10) * 0.18 && !/\s$/.test(cell.text) && !/^\s/.test(it.str)
        cell.text += (needsSpace ? ' ' : '') + it.str
        cell.w = Math.max(cell.w, it.x + it.w - cell.x)
      }
    }
    return {
      y: line.y,
      cells: cells.map((c) => ({ ...c, text: c.text.replace(/\s+/g, ' ').trim() })).filter((c) => c.text),
    }
  }).filter((l) => l.cells.length)
}
/* ---------------- Judul kolom: label bank bebas, peran yang penting ----------------
   Bank menulis judul sesukanya: "TGL.", "TANGGAL TRANSAKSI", "KELUAR (IDR)",
   "MUTASI", "SALDO AKHIR". Yang kita butuhkan bukan namanya, melainkan peran
   kolom itu. Cocokkan per kata utuh supaya "TRANSAKSI KELUAR" tidak jadi
   keterangan hanya karena mengandung kata "transaksi". */

const CURRENCY_TOKEN = /\b(idr|rp|usd|sgd|myr|eur|jpy|cny|aud|gbp)\b/g
/* Alias terpanjang lebih dulu: "saldo akhir" harus menang atas "saldo". */
const ALIASES = COLUMNS
  .flatMap(([role, names]) => names.map((name) => ({ role, name })))
  .sort((a, b) => b.name.length - a.name.length)
export function roleOfLabel(text) {
  let s = norm(text)
  if (!s) return null
  s = s.replace(CURRENCY_TOKEN, ' ').replace(/\s+/g, ' ').trim()
  if (!s) return null
  if (/\bsaldo awal\b/.test(s)) return 'opening'
  if (/\bsaldo akhir\b/.test(s)) return 'balance'
  for (const a of ALIASES) if (a.name === s) return a.role
  const words = s.split(' ')
  for (const a of ALIASES) if (!a.name.includes(' ') && words.includes(a.name)) return a.role
  return null
}
/* Setiap sel judul menyimpan rentang x-nya. Sel angka pada baris data sering
   tidak sejajar dengan judulnya (judul rata kiri, angka rata kanan), jadi
   batas kolom diambil dari titik tengah antar-judul, bukan dari lebar judul. */
export function headerFields(cells) {
  const map = {}
  const spans = []
  for (const c of cells) {
    const role = roleOfLabel(c.text)
    if (!role || role === 'opening') continue
    const span = { role, x0: c.x, x1: c.x + Math.max(c.w, 1) }
    spans.push(span)
    if (!map[role]) map[role] = span
  }
  const bounds = spans
    .slice()
    .sort((a, b) => a.x0 - b.x0)
    .map((s, i, all) => ({
      role: s.role,
      lo: i > 0 ? (all[i - 1].x1 + s.x0) / 2 : -Infinity,
      hi: i < all.length - 1 ? (s.x1 + all[i + 1].x0) / 2 : Infinity,
    }))
  return { map, spans, bounds, score: Object.keys(map).length }
}
export function roleOfCell(bounds, cell) {
  if (!bounds?.length) return null
  const c = cell.x + Math.max(cell.w, 0) / 2
  const hit = bounds.find((b) => c >= b.lo && c <= b.hi)
  if (hit) return hit.role
  let best = null
  for (const b of bounds) {
    const d = c < b.lo ? b.lo - c : c > b.hi ? c - b.hi : 0
    if (!best || d < best.d) best = { d, role: b.role }
  }
  return best && best.d <= 60 ? best.role : null
}
/* Baris jam ("11.04 WIB") bukan keterangan transaksi. */
const TIME_ONLY_RE = /^\d{1,2}[.:]\d{2}\s*(?:WIB|WITA|WIT)?$/i
export const isNoiseLine = (text) =>
  !text || TIME_ONLY_RE.test(text) || /^halaman\b/i.test(text) || /^\d{1,3}$/.test(text) || /dibuat otomatis/i.test(text) || NOISE.test(text)
export const FOOTER_RE = /^(ketentuan umum|syarat (dan ketentuan|layanan)|e-statement ini dibuat|silakan merujuk|info penting|disclaimer|pt bank)\b/i
/* Beberapa bank tidak menulis tahun di kolom tanggal ("01 OCT"); tahunnya
   hanya muncul di baris periode. Ambil periode dari baris "01 OCT 2026
   sampai 31 OCT 2026", atau tahun yang paling sering muncul di dokumen. */
const PERIOD_RE = /(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})\s*(?:sampai|s\/d|s\.d\.|hingga|to|-|–|—)\s*(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})/i
export function findStatementPeriod(linesByPage) {
  for (const lines of linesByPage) {
    for (const line of lines) {
      const text = line.cells.map((c) => c.text).join(' ')
      const m = PERIOD_RE.exec(text)
      if (!m) continue
      const sm = MONTHS[m[2].toLowerCase()]
      const em = MONTHS[m[5].toLowerCase()]
      if (sm && em) return { sy: +m[3], sm, ey: +m[6], em }
    }
  }
  const years = new Map()
  for (const lines of linesByPage) {
    for (const line of lines) {
      for (const m of line.cells.map((c) => c.text).join(' ').matchAll(/\b(20\d{2})\b/g)) {
        years.set(m[1], (years.get(m[1]) || 0) + 1)
      }
    }
  }
  let top = null
  for (const [y, n] of years) if (!top || n > top.n) top = { y: +y, n }
  return top ? { sy: top.y, sm: 1, ey: top.y, em: 12 } : null
}
/* Tanggal tanpa tahun: "01 OCT", "01/10", "1-Okt". Tahun diambil dari periode
   statement (dan naik satu tahun kalau periodenya melewati Desember). */
export function parseStatementDate(raw, dayFirst = true, period = null) {
  const s = String(raw ?? '').replace(/\s+/g, ' ').trim()
  if (!s) return null
  const full = parseDate(s, dayFirst)
  if (full) return full
  if (!period) return null
  const yearOf = (month) => (month >= period.sm ? period.sy : period.ey)
  let m
  if ((m = /^(\d{1,2})[\s./-]+([A-Za-z]{3,9})\.?$/.exec(s))) {
    const month = MONTHS[m[2].toLowerCase()]
    if (month) return isoDate(yearOf(month), month, +m[1])
  }
  if ((m = /^(\d{1,2})[-/.](\d{1,2})$/.exec(s))) {
    const a = +m[1], b = +m[2]
    const [day, month] = dayFirst ? [a, b] : [b, a]
    if (month >= 1 && month <= 12) return isoDate(yearOf(month), month, day)
  }
  return null
}
/* Membaca tabel dari halaman PDF. `pages` = array berisi daftar potongan teks
   { str, x, y, w, h } dengan koordinat asli PDF (y membesar ke atas).

   Susunan tabel bank tidak seragam. Yang dipakai di sini bukan urutan baris,
   melainkan bentuk blok: baris yang memuat tanggal + nominal menjadi jangkar
   satu transaksi, dan baris teks di atas/bawahnya (nama penerima, nomor
   rekening, jenis transaksi) ditempelkan ke jangkar terdekat. Dengan cara ini
   keterangan multi-baris — termasuk yang ditulis SEBELUM baris nominal —
   tetap utuh. */
/* Judul bagian yang bukan nama kantong ("Ringkasan Aset /Asset Summary"). */
export const SECTION_RE = /^(ringkasan|rincian|total|saldo|deposito|info|e-statement|halaman|pemilik|no\.?\s*rek|status|nama)\b/i
/* Label ringkasan rekening. Dipakai sebagai sumber saldo kalau bank tidak
   menulis saldo berjalan per baris (Krom hanya menulis ringkasan per kantong). */
export const SUMMARY_KEYS = [
  ['awal', /saldo sebelumnya|previous balance|saldo awal|beginning balance|opening balance/i],
  ['akhir', /saldo akhir|ending balance|closing balance/i],
  ['masuk', /total pemasukan|total incoming|total masuk|total kredit/i],
  ['keluar', /total pengeluaran|total outgoing|total keluar|total debit/i],
]
/* Sel nominal pada baris ringkasan: "Rp804.070,11", "+Rp3.876.302,88".
   Sel tanggal ("01 OCT") dan nomor rekening panjang tidak dianggap nominal. */
export function isMoneyCell(text) {
  const bare = String(text).replace(/\brp\.?\s*/gi, '').replace(/\bidr\b/gi, '').replace(/[+\-−–—()\s]/g, '')
  if (!/^\d[\d.,]*$/.test(bare)) return false
  if (/^\d{1,2}[./]\d{1,2}$/.test(bare)) return false
  return bare.replace(/[.,]/g, '').length <= 12
}
/* Nilai nominal di sebelah kanan label pada baris yang sama. */
export function valueNear(cells, labelCell) {
  let best = null
  for (const c of cells) {
    if (c === labelCell || !isMoneyCell(c.text)) continue
    const dx = c.x - labelCell.x
    if (dx < -30) continue
    const cents = parseAmountCents(c.text)
    if (cents == null) continue
    if (!best || dx < best.d) best = { d: dx, cents }
  }
  return best ? best.cents : null
}
/* Kode referensi bank ("4004E931792641885691", "QRIS4E9317926420430218",
   "261031075454938PTH") bukan keterangan yang berguna bagi manusia. Nomor
   rekening biasa ("1234567890") tetap dipertahankan. */
export function isRefWord(word) {
  const s = word.replace(/[^A-Za-z0-9]/g, '')
  if (s.length < 8) return false
  const digits = (s.match(/\d/g) || []).length
  const letters = (s.match(/[A-Za-z]/g) || []).length
  return (digits > 0 && letters > 0) || digits >= 12
}
/* Membersihkan keterangan PDF: buang jam ("11.04 WIB") dan kode referensi,
   sisakan nama yang bisa dibaca. */
export function cleanPdfText(raw) {
  let s = cellText(raw).replace(/\b\d{1,2}[.:]\d{2}\s*(?:WIB|WITA|WIT)\b/gi, ' ')
  s = s.replace(/\s*\|\s*/g, ' ').replace(/\s+/g, ' ').trim()
  if (!s) return null
  s = s.split(' ').filter((w) => !isRefWord(w)).join(' ').replace(/\s+/g, ' ').trim()
  return s ? cleanNote(s) : null
}
/* Keterangan satu transaksi. Kalau bank memakai kantong (Krom), bentuknya
   "kantong · merchant · jenis" supaya asal dana tetap terbaca walau semua
   kantong digabung ke satu wallet. Jenis yang sama dengan detail tidak diulang. */
export function composePdfNote(pocket, detail, kindText) {
  const out = []
  for (const part of pocket ? [pocket, detail, kindText] : [detail, kindText]) {
    const t = cleanPdfText(part)
    if (!t) continue
    if (out.some((x) => norm(x) === norm(t))) continue
    out.push(t)
  }
  if (!out.length) return null
  return out.join(pocket ? ' · ' : ' ')
}
/* Ringkasan rekening (saldo awal/akhir, total masuk/keluar) dalam sen, dari baris mana pun di dokumen.
   Dipakai untuk memeriksa hasil bacaan Avara AI. Label boleh berisi nilainya sendiri atau nilainya ada
   di baris berikutnya pada posisi yang sama (kepala statement blu, SeaBank). */
export function findSummary(linesByPage) {
  const summary = {}
  for (const lines of linesByPage || []) {
    let waiting = []
    for (const line of lines) {
      const cells = line.cells || []
      const labels = []
      for (const c of cells) {
        const key = SUMMARY_KEYS.find(([, re]) => re.test(c.text))
        if (key) labels.push({ key: key[0], cell: c })
      }
      if (labels.length) {
        waiting = []
        for (const { key, cell } of labels) {
          if (summary[key] != null) continue
          const cents = valueNear(cells, cell)
          if (cents != null) summary[key] = cents
          else waiting.push({ key, x: cell.x })
        }
        continue
      }
      if (waiting.length) {
        waiting = waiting.filter((w) => {
          if (summary[w.key] != null) return false
          const cents = valueNear(cells, { x: w.x })
          if (cents == null) return true
          summary[w.key] = cents
          return false
        })
      }
    }
  }
  return summary
}
