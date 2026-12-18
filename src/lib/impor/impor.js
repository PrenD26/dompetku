/* Impor transaksi dari berkas e-statement bank: CSV, XLSX, dan PDF.
   Fungsi di berkas ini sengaja murni (tanpa DOM) supaya mudah diuji:
   hanya `extractPdfPages` dan `parseImportFile` yang menyentuh berkas.
   Pembacaan XLSX dibungkus `imporXlsx.js` (dimuat saat dibutuhkan). */

import { kategoriPilihan } from '../finance/kategoriSistem.js'

const pad = (n) => String(n).padStart(2, '0')

const MONTHS = {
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

/* ---------------- CSV ---------------- */

function countDelim(line, ch) {
  let n = 0, q = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (c === '"') q = !q
    else if (!q && c === ch) n++
  }
  return n
}

export function detectDelimiter(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim()).slice(0, 8)
  const chars = [';', ',', '\t', '|']
  let best = ',', max = 0
  for (const ch of chars) {
    const total = lines.reduce((s, l) => s + countDelim(l, ch), 0)
    if (total > max) { max = total; best = ch }
  }
  return best
}

export function splitDelimited(text, delim = ',') {
  const rows = []
  let row = [], field = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++ }
        else q = false
      } else field += c
    } else if (c === '"') q = true
    else if (c === delim) { row.push(field); field = '' }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = '' }
    else if (c !== '\r') field += c
  }
  row.push(field)
  rows.push(row)
  return rows.map((r) => r.map((f) => f.trim()))
}

const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/* Sidik susunan: huruf saja dari baris judul tabel ("Tanggal & Jam | Nominal" → "tanggaljamnominal").
   Sama untuk semua pemilik rekening, karena nama dan angka tidak ikut. */
export const letterKey = (s) => String(s ?? '').toLowerCase().replace(/[^a-z]+/g, '')

const COLUMNS = [
  ['date', ['tanggal', 'tgl', 'date', 'tanggal transaksi', 'tgl transaksi', 'waktu', 'waktu transaksi', 'transaction date', 'posting date', 'hari']],
  ['note', ['keterangan', 'deskripsi', 'description', 'uraian', 'memo', 'berita', 'detail', 'note', 'catatan', 'keterangan transaksi', 'narasi', 'transaksi', 'uraian transaksi']],
  ['debit', ['debit', 'debet', 'keluar', 'pengeluaran', 'uang keluar', 'withdrawal', 'db', 'out', 'mutasi debit', 'transaksi keluar', 'mutasi keluar', 'nominal keluar', 'jumlah keluar']],
  ['credit', ['kredit', 'masuk', 'pemasukan', 'uang masuk', 'deposit', 'cr', 'in', 'mutasi kredit', 'transaksi masuk', 'mutasi masuk', 'nominal masuk', 'jumlah masuk']],
  ['amount', ['jumlah', 'nominal', 'amount', 'nilai', 'mutasi', 'total', 'nominal transaksi', 'nilai transaksi', 'jumlah transaksi']],
  ['kind', ['jenis', 'tipe', 'type', 'jenis transaksi', 'tipe transaksi', 'arah', 'arah transaksi', 'direction']],
  ['category', ['kategori', 'category', 'kategori transaksi']],
  ['wallet', ['wallet', 'dompet', 'akun', 'account', 'rekening', 'sumber', 'sumber dana', 'bank']],
  ['balance', ['saldo', 'balance', 'sisa', 'saldo akhir']],
]

const KIND_WORDS = [
  ['pemasukan', ['masuk', 'pemasukan', 'kredit', 'credit', 'cr', 'in', 'income', 'penerimaan', 'deposit', 'top up', 'topup', 'refund']],
  ['pengeluaran', ['keluar', 'pengeluaran', 'debit', 'debet', 'expense', 'spending', 'withdrawal', 'db', 'out', 'belanja', 'pembayaran']],
  ['transfer', ['transfer', 'pindah', 'pemindahan', 'transfer antar']],
]

const NOISE = /^(total|subtotal|jumlah|saldo awal|saldo akhir|saldo|grand total|ending balance|beginning balance|posisi|rekap|ringkasan)\b/i

/* Kata kunci dicocokkan per kata utuh: "banking" jangan dianggap "in". */
function kindOfText(text) {
  const s = norm(text)
  if (!s) return null
  const words = s.split(' ')
  const padded = ` ${s} `
  for (const [kind, list] of KIND_WORDS) {
    for (const w of list) {
      const nw = norm(w)
      if (!nw) continue
      if (nw.includes(' ') ? padded.includes(` ${nw} `) : words.includes(nw)) return kind
    }
  }
  return null
}

/* Mencari baris judul kolom di antara baris-baris awal berkas. */
const ID_HEAD = /\b(tanggal|keterangan|jumlah|masuk|keluar|saldo|kategori|dompet|rekening|pengeluaran|pemasukan)\b/
const EN_HEAD = /\b(date|description|amount|balance|debit|credit|withdrawal|deposit|expense|income)\b/

export function findHeader(rows, max = 25) {
  let best = null
  for (let i = 0; i < Math.min(rows.length, max); i++) {
    const map = {}
    let score = 0
    rows[i].forEach((cell, idx) => {
      const c = norm(cell)
      if (!c) return
      const hit = COLUMNS.find(([, names]) => names.includes(c))
      if (hit && map[hit[0]] == null) { map[hit[0]] = idx; score++ }
    })
    if (map.date == null || score < 2) continue
    if (!best || score > best.score) best = { index: i, map, score }
  }
  if (!best) return null
  // Berkas berbahasa Inggris hampir selalu mm/dd; berkas Indonesia dd/mm
  const title = rows[best.index].join(' ').toLowerCase()
  best.dayFirst = !(EN_HEAD.test(title) && !ID_HEAD.test(title))
  return best
}

export function kindFromColumn(value) {
  return kindOfText(value)
}

/* ---------------- Saldo berjalan ---------------- */

const amountOf = (r) => Math.round(Number(r?.amount) || 0)

/* Efek satu baris impor terhadap saldo wallet pemiliknya, mengikuti rumus
   yang dipakai `account_balances`: masuk +, keluar −, transfer keluar −.
   Transfer berpasangan memakai arah pasangannya (dari → tujuan). */
export function rowEffect(r) {
  const a = amountOf(r)
  if (!r) return 0
  if (r.kind === 'transfer') {
    if (r.pair && r.pair.toAccountId === r.account_id) return a
    return -a
  }
  return r.kind === 'pemasukan' ? a : -a
}

/* Memvalidasi kolom Saldo berjalan: selisih saldo antar baris harus sama
   dengan nominal baris itu. Statement ada yang urut naik, ada yang turun,
   jadi kedua arah diterima. */
export function withSaldoChain(rows) {
  const out = rows.map((r) => ({ ...r }))
  let tidakCocok = 0
  for (let i = 0; i < out.length; i++) {
    const cur = out[i]
    if (cur.saldo == null) { cur.saldoOk = null; continue }
    const prev = out[i - 1]
    if (!prev || prev.saldo == null) { cur.saldoOk = null; continue }
    if (prev.wallet_name && cur.wallet_name && norm(prev.wallet_name) !== norm(cur.wallet_name)) {
      cur.saldoOk = null
      continue
    }
    const d = Math.round(cur.saldo - prev.saldo)
    let ok
    if (cur.kind === 'transfer' || prev.kind === 'transfer') {
      ok = Math.abs(d) === amountOf(cur) || Math.abs(d) === amountOf(prev)
    } else {
      ok = d === rowEffect(cur) || d === -rowEffect(prev)
    }
    cur.saldoOk = ok
    if (!ok) tidakCocok++
  }
  return { rows: out, tidakCocok }
}

/* Ringkasan kolom Saldo: saldo awal (baris pertama dikurangi efeknya),
   saldo akhir (baris terakhir menurut tanggal), dan hasil validasi rantai. */
export function saldoMeta(rows) {
  const withSaldo = rows.filter((r) => r.saldo != null && r.date)
  const sorted = [...withSaldo].sort((a, b) => a.date.localeCompare(b.date))
  const first = sorted[0] || null
  const last = sorted[sorted.length - 1] || null
  const wallets = [...new Set(rows.map((r) => r.wallet_name).filter(Boolean))]
  const masuk = withSaldo.reduce((s, r) => s + (r.kind === 'pemasukan' ? amountOf(r) : 0), 0)
  const keluar = withSaldo.reduce((s, r) => s + (r.kind === 'pengeluaran' ? amountOf(r) : 0), 0)
  return {
    awal: first && first.kind !== 'transfer' ? Math.round(first.saldo - rowEffect(first)) : null,
    akhir: last ? Math.round(last.saldo) : null,
    tanggal: last ? last.date : null,
    masuk,
    keluar,
    diperiksa: withSaldo.length,
    tidakCocok: rows.filter((r) => r.saldoOk === false).length,
    valid: !rows.some((r) => r.saldoOk === false),
    walletNames: wallets,
  }
}

/* ---------------- Matriks sel → baris transaksi (CSV & XLSX) ---------------- */

/* Judul kolom CSV/XLSX dari susunan tersimpan: baris judul dicari lewat sidiknya, peran kolom dari
   posisinya (kolom ke-n tersimpan sebagai x = n × 100). */
const MATRIX_ROLES = new Set(['date', 'note', 'amount', 'debit', 'credit', 'balance'])
function headerFromLayout(rows, layout) {
  const index = rows.findIndex((r) => letterKey(r.join(' ')) === layout.fp)
  if (index < 0) return null
  const map = {}
  for (const b of layout.bounds || []) {
    if (MATRIX_ROLES.has(b.role) && map[b.role] == null) map[b.role] = Math.round((b.lo + b.hi) / 2 / 100)
  }
  if (map.date == null || (map.amount == null && map.debit == null && map.credit == null)) return null
  return { index, map, score: Object.keys(map).length, dayFirst: layout.dayFirst ?? true }
}

export function rowsFromMatrix(matrix, opts = {}) {
  const { fallbackKind = 'pengeluaran' } = opts
  const assumePositive = opts.assumePositive || (opts.layout?.src === 'tabel' ? opts.layout.unsigned || '' : '')
  const raw = (matrix || []).map((r) => (Array.isArray(r) ? r : []))
  const rows = raw.map((r) => r.map(cellText))
  const layout = opts.layout?.src === 'tabel' ? opts.layout : null
  const header = layout ? headerFromLayout(rows, layout) : findHeader(rows)
  if (!header) throw new Error('Judul kolom tidak dikenali. Pastikan ada kolom tanggal dan nominal.')

  const { map, index } = header
  const dayFirst = opts.dayFirst ?? header.dayFirst
  const out = []
  const warnings = []

  for (let i = index + 1; i < rows.length; i++) {
    const r = rows[i]
    if (!r.some((c) => c)) continue
    const joined = r.join(' ')
    if (NOISE.test(joined.trim()) && !parseDate(dateText(raw[i]?.[map.date]), dayFirst)) continue
    if (NOISE.test(String(r[map.note] ?? '').trim()) && !parseDate(dateText(raw[i]?.[map.date]), dayFirst)) continue

    const rawDate = map.date != null ? dateText(raw[i]?.[map.date]) : null
    const date = parseDate(rawDate, dayFirst)
    const debit = map.debit != null ? parseAmount(r[map.debit]) : null
    const credit = map.credit != null ? parseAmount(r[map.credit]) : null
    const single = map.amount != null ? parseAmount(r[map.amount]) : null
    const singleSign = map.amount != null ? amountSign(r[map.amount]) : 0
    const saldo = map.balance != null ? parseAmount(r[map.balance]) : null
    let kind = map.kind != null ? kindFromColumn(r[map.kind]) : null
    let amount = 0

    if (debit != null && Math.abs(debit) > 0) { amount = Math.abs(debit); kind = 'pengeluaran' }
    else if (credit != null && Math.abs(credit) > 0) { amount = Math.abs(credit); kind = 'pemasukan' }
    else if (single) {
      amount = Math.abs(single)
      /* Satu kolom "Jumlah" dengan tanda +/− eksplisit: tandanya yang
         menentukan arah, bukan tebakan dari keterangan. */
      if (singleSign < 0) kind = 'pengeluaran'
      else if (singleSign > 0) kind = 'pemasukan'
      else if (single < 0) kind = kind || 'pengeluaran'
      else if (!kind && assumePositive) kind = assumePositive
    }

    if (!date) { warnings.push(`Baris ${i + 1}: tanggal "${rawDate ?? ''}" tidak dikenali`); continue }
    if (!amount) { warnings.push(`Baris ${i + 1}: nominal kosong atau nol`); continue }

    const note = cleanNote(map.note != null ? r[map.note] : '')
    if (!kind) kind = kindOfText(note) || fallbackKind
    /* Jam ikut bila tercetak di sel tanggal ("01/12/2025 14:01") atau di kolom lain. */
    const time = parseTime(rawDate) || parseTime(joined, { dot: false })

    out.push({
      date,
      rawDate,
      time,
      amount,
      kind,
      note,
      kindGuessed: !(map.kind != null || debit || credit) && !(single < 0) && !singleSign,
      category_name: map.category != null ? (r[map.category] || null) : null,
      wallet_name: map.wallet != null ? (r[map.wallet] || null) : null,
      saldo: saldo == null ? null : Math.round(saldo),
      saldoOk: null,
      raw: r,
    })
  }

  if (!out.length) throw new Error('Tidak ada transaksi yang bisa dibaca dari berkas ini.')
  const chained = withSaldoChain(out)
  return {
    rows: chained.rows,
    warnings,
    dayFirst,
    header: index,
    meta: saldoMeta(chained.rows),
  }
}

/* Menyusun daftar transaksi dari baris CSV mentah. */
export function rowsFromCsv(text, opts = {}) {
  if (!text || !text.trim()) throw new Error('Berkas CSV kosong.')
  const delim = detectDelimiter(text)
  const matrix = splitDelimited(text.replace(/^\uFEFF/, ''), delim)
  const res = rowsFromMatrix(matrix, opts)
  return { ...res, delimiter: delim }
}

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
function headerFields(cells) {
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

function roleOfCell(bounds, cell) {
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

const FOOTER_RE = /^(ketentuan umum|syarat (dan ketentuan|layanan)|e-statement ini dibuat|silakan merujuk|info penting|disclaimer|pt bank)\b/i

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

const MAX_DESC_GAP = 45

/* Membaca tabel dari halaman PDF. `pages` = array berisi daftar potongan teks
   { str, x, y, w, h } dengan koordinat asli PDF (y membesar ke atas).

   Susunan tabel bank tidak seragam. Yang dipakai di sini bukan urutan baris,
   melainkan bentuk blok: baris yang memuat tanggal + nominal menjadi jangkar
   satu transaksi, dan baris teks di atas/bawahnya (nama penerima, nomor
   rekening, jenis transaksi) ditempelkan ke jangkar terdekat. Dengan cara ini
   keterangan multi-baris — termasuk yang ditulis SEBELUM baris nominal —
   tetap utuh. */
/* Judul bagian yang bukan nama kantong ("Ringkasan Aset /Asset Summary"). */
const SECTION_RE = /^(ringkasan|rincian|total|saldo|deposito|info|e-statement|halaman|pemilik|no\.?\s*rek|status|nama)\b/i

/* Label ringkasan rekening. Dipakai sebagai sumber saldo kalau bank tidak
   menulis saldo berjalan per baris (Krom hanya menulis ringkasan per kantong). */
const SUMMARY_KEYS = [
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
function valueNear(cells, labelCell) {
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
function isRefWord(word) {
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

/* Sel satu baris → nominal, keterangan, dan jenis menurut peran kolomnya.
   Sel tanpa peran yang berisi angka uang tetap dianggap nominal. */
function readCells(cells, dateCell, bounds) {
  const nums = []
  const notes = []
  const kinds = []
  for (const c of cells) {
    if (c === dateCell) continue
    if (/^[-–—]$/.test(c.text)) continue
    const role = bounds ? roleOfCell(bounds, c) : null
    const v = parseAmount(c.text)
    if ((role === 'debit' || role === 'credit' || role === 'amount' || role === 'balance') && v != null) {
      nums.push({ role, cell: c, value: v })
      continue
    }
    if (role === 'kind') { kinds.push(c.text); continue }
    if (role === 'note' || role === 'wallet' || role === 'category') {
      notes.push({ text: c.text, x: c.x, y: c.y })
      continue
    }
    if (v != null && /\d[.,]\d{3}/.test(c.text)) {
      nums.push({ role: null, cell: c, value: v })
      continue
    }
    notes.push({ text: c.text, x: c.x, y: c.y })
  }
  return { nums, notes, kinds }
}

/* Beberapa bank (blu by BCA Digital) menaruh nominal di tengah-tengah tinggi
   baris, sedangkan tanggal di baris teks paling atas. Selisih tingginya cukup
   untuk membuat keduanya terbaca sebagai dua baris: satu bertanggal tanpa
   nominal, satu bernominal tanpa tanggal. Pasangan terdekat (paling jauh
   MAX_PAIR_GAP) digabung menjadi satu jangkar transaksi. Yang tidak punya
   pasangan kembali menjadi teks lepas seperti sebelumnya. */
const MAX_PAIR_GAP = 20

function pairSplitRows(dateOnly, numOnly, anchors, loose) {
  const pairs = []
  for (let i = 0; i < dateOnly.length; i++) {
    for (let j = 0; j < numOnly.length; j++) {
      const d = Math.abs(dateOnly[i].y - numOnly[j].y)
      if (d <= MAX_PAIR_GAP) pairs.push({ d, i, j })
    }
  }
  pairs.sort((a, b) => a.d - b.d)
  const usedD = new Set()
  const usedN = new Set()
  for (const { i, j } of pairs) {
    if (usedD.has(i) || usedN.has(j)) continue
    usedD.add(i)
    usedN.add(j)
    const a = dateOnly[i]
    const n = numOnly[j]
    anchors.push({
      date: a.date, dateCell: a.dateCell, pocket: a.pocket, bounds: a.bounds,
      cells: [...a.cells, ...n.cells],
      nums: n.nums,
      notes: [...a.notes, ...n.notes],
      kinds: [...a.kinds, ...n.kinds],
      text: `${a.text} ${n.text}`,
      y: (a.y + n.y) / 2,
      at: Math.min(a.at, n.at),
    })
  }
  anchors.sort((x, y) => x.at - y.at) // urutan baca dokumen, penting untuk rantai saldo
  dateOnly.forEach((a, i) => { if (!usedD.has(i) && a.notes.length) loose.push({ notes: a.notes, y: a.y }) })
  numOnly.forEach((n, j) => { if (!usedN.has(j) && n.notes.length) loose.push({ notes: n.notes, y: n.y }) })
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

/* Kolom nominal tunggal yang hanya menandai pengeluaran ("- 25.900,00") dan
   menulis pemasukan tanpa tanda ("2.200.000,00", hanya diberi warna hijau).
   Arah baris tanpa tanda dipastikan dari bukti terkuat lebih dulu:
   1. Saldo berjalan: selisih dengan saldo baris sebelumnya (statement urut
      naik) atau sesudahnya (urut turun) sama dengan +nominal atau −nominal.
   2. Konvensi tabel: ada baris bertanda minus dan tidak ada yang bertanda
      plus, berarti baris tanpa tanda adalah pemasukan (kecuali jenisnya sudah
      jelas dari teks). */
function settleUnsignedKinds(rows, signs, fallback = null) {
  const dirOf = (cur, other) => {
    if (!other || cur.saldo == null || other.saldo == null) return 0
    if (cur.wallet_name && other.wallet_name && norm(cur.wallet_name) !== norm(other.wallet_name)) return 0
    const d = cur.saldo - other.saldo
    if (Math.abs(d - cur.amount) <= 1) return 1
    if (Math.abs(d + cur.amount) <= 1) return -1
    return 0
  }
  const minusOnly = signs.minus > 0 && signs.plus === 0
  return rows.map((r, i) => {
    if (!r._unsigned || r.kind === 'transfer') return r
    const ev = [dirOf(r, rows[i - 1]), dirOf(r, rows[i + 1])].filter(Boolean)
    const up = ev.includes(1)
    const down = ev.includes(-1)
    if (up !== down) return { ...r, kind: up ? 'pemasukan' : 'pengeluaran', kindGuessed: false }
    if (minusOnly && !r._textKind) return { ...r, kind: 'pemasukan' }
    if (fallback && !r._textKind) return { ...r, kind: fallback }
    return r
  })
}

const idrCents = (cents) => {
  const [i, f] = (Math.abs(cents) / 100).toFixed(2).split('.')
  return `Rp${i.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${f}`
}

/* Kode referensi pertama di keterangan ("4004E931792641885691"). Pemindahan saldo antar kantong ditulis dua
   kali, di kantong asal dan kantong tujuan, dengan kode yang sama: itulah yang memasangkan keduanya. */
function refOf(detail) {
  const word = String(detail ?? '').split(/\s+/)
    .map((w) => w.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, ''))
    .find((w) => isRefWord(w))
  return word || null
}

/* Ringkasan per kantong (saldo awal/akhir, total masuk/keluar) dari baris "Saldo Sebelumnya … Total Pemasukan …"
   di bawah judul tiap kantong, lalu dicocokkan dengan jumlah baris kantong itu (dalam sen, termasuk transaksi
   di bawah Rp1 yang tidak diimpor). `valid` false bila totalnya tidak sama. */
function buildKantong(sums, rows, skipped) {
  const out = []
  for (const [name, s] of sums) {
    if (s.akhir == null) continue
    let masuk = 0
    let keluar = 0
    let n = 0
    for (const r of rows) {
      if (r.pocket !== name) continue
      n++
      if (r.kind === 'pemasukan') masuk += r._cents
      else if (r.kind === 'pengeluaran') keluar += r._cents
    }
    for (const x of skipped) {
      if (x.pocket !== name) continue
      if (x.kind === 'pemasukan') masuk += x.cents
      else if (x.kind === 'pengeluaran') keluar += x.cents
    }
    const cocok = (key, cents) => s[key] == null || Math.abs(cents - Math.abs(s[key])) <= 1
    out.push({
      name,
      awal: s.awal == null ? null : Math.round(s.awal / 100),
      akhir: Math.round(s.akhir / 100),
      masuk: Math.round((s.masuk == null ? masuk : Math.abs(s.masuk)) / 100),
      keluar: Math.round((s.keluar == null ? keluar : Math.abs(s.keluar)) / 100),
      baris: n,
      tanggal: null,
      valid: cocok('masuk', masuk) && cocok('keluar', keluar),
    })
  }
  return out
}

/* Membaca tabel dari halaman PDF. `pages` = array berisi daftar potongan teks
   { str, x, y, w, h } dengan koordinat asli PDF (y membesar ke atas).

   Susunan tabel bank tidak seragam. Yang dipakai di sini bukan urutan baris,
   melainkan bentuk blok: judul tabel membuka blok (boleh berulang tiap
   kantong/halaman), baris yang memuat tanggal + nominal menjadi jangkar satu
   transaksi, dan baris teks di atas/bawahnya (nama penerima, nomor rekening,
   jenis transaksi) ditempelkan ke jangkar terdekat. Ringkasan rekening dipakai
   sebagai sumber saldo bila bank tidak menulis saldo per baris. */
export function rowsFromPdfPages(pages, opts = {}) {
  const layout = opts.layout?.src === 'pdf' ? opts.layout : null
  const dayFirst = opts.dayFirst ?? layout?.dayFirst ?? true
  const linesByPage = pages.map((p) => linesFromItems(p))
  const period = opts.period || findStatementPeriod(linesByPage)
  const out = []
  const warnings = []
  const summary = {}      // awal/akhir/masuk/keluar dalam sen
  const totals = { masukCents: 0, keluarCents: 0 }
  const signs = { minus: 0, plus: 0 } // tanda eksplisit di kolom nominal tunggal
  const skipped = []      // transaksi < Rp1: tidak diimpor, tetap dipakai validasi total
  const pocketSums = new Map() // nama kantong → { awal, akhir, masuk, keluar } dalam sen
  const pocketSum = (name, key, cents) => {
    const s = pocketSums.get(name) || {}
    if (s[key] == null) s[key] = cents
    pocketSums.set(name, s)
  }
  let pocket = null       // nama kantong berjalan; bertahan lintas halaman
  let pocketCandidate = null
  let bounds = null
  let tableOpen = false
  let found = 0

  for (let p = 0; p < linesByPage.length; p++) {
    const lines = linesByPage[p]
    const anchors = []
    const loose = []
    const dateOnly = []   // baris bertanggal tanpa nominal
    const numOnly = []    // baris bernominal tanpa tanggal
    let waiting = []      // label ringkasan yang nilainya ada di baris berikutnya

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      const cells = line.cells
      const text = cells.map((c) => c.text).join(' ').trim()
      if (!text) continue
      if (FOOTER_RE.test(text)) break

      /* Ringkasan di bawah judul kantong ("Saldo Sebelumnya … Total Pemasukan …") dibaca sebelum disaring sebagai
         baris noise (kata "saldo" dan "total"), dan dicatat untuk kantong itu saja. Hanya saat tabel belum
         terbuka, supaya keterangan transaksi yang kebetulan memuat kata itu tidak ikut terbaca. */
      if (pocket && !tableOpen) {
        let hit = false
        for (const c of cells) {
          const key = SUMMARY_KEYS.find(([, re]) => re.test(c.text))
          const cents = key ? valueNear(cells, c) : null
          if (cents == null) continue
          pocketSum(pocket, key[0], cents)
          hit = true
        }
        if (hit) continue
      }
      if (isNoiseLine(text)) continue

      /* Susunan tersimpan (dipelajari dari bacaan Avara AI yang lolos pemeriksaan): baris judul dikenali dari
         sidiknya, batas kolom dari susunan itu. */
      if (layout && letterKey(text) === layout.fp) {
        bounds = layout.bounds
        tableOpen = true
        waiting = []
        continue
      }

      /* Setiap baris judul tabel membuka blok baru dengan batas kolomnya sendiri. */
      const header = headerFields(cells)
      if (header.map.date && (header.map.balance || header.map.debit || header.map.credit || header.map.amount) && header.score >= 2) {
        if (!layout) {
          bounds = header.bounds
          tableOpen = true
        }
        waiting = []
        continue
      }

      const labels = []
      for (const c of cells) {
        const key = SUMMARY_KEYS.find(([, re]) => re.test(c.text))
        if (key) labels.push({ key: key[0], cell: c })
      }
      if (labels.length) {
        tableOpen = false
        for (const { key, cell } of labels) {
          if (summary[key] != null) continue
          const cents = valueNear(cells, cell)
          if (cents != null) summary[key] = cents
          else waiting.push({ key, x: cell.x })
        }
        waiting = waiting.filter((w) => summary[w.key] == null)
        continue
      }
      if (waiting.length) {
        waiting = waiting.filter((w) => {
          const cents = valueNear(cells, { x: w.x })
          if (cents == null) return true
          summary[w.key] = cents
          return false
        })
        continue
      }

      /* Nama kantong: baris sendiri di kiri halaman, diikuti "No. Rek.".
         Syarat kedua membuat daftar kantong di halaman ringkasan tidak
         dianggap sebagai blok transaksi. Judul bagian ("Ringkasan Aset
         /Asset Summary") bergaris miring dan punya kata kunci sendiri. */
      if (pocketCandidate) {
        const candidate = pocketCandidate
        pocketCandidate = null
        if (/^no\.?\s*rek\b/i.test(text)) {
          pocket = candidate
          tableOpen = false
          continue
        }
      }
      if (cells.length === 1 && cells[0].x < 40 && cells[0].text.length <= 40 &&
          !cells[0].text.includes('/') && !SECTION_RE.test(cells[0].text)) {
        pocketCandidate = cells[0].text
        tableOpen = false
        continue
      }

      if (!tableOpen) continue

      const dateCell = cells.find((c) => parseStatementDate(c.text, dayFirst, period))
      const date = dateCell ? parseStatementDate(dateCell.text, dayFirst, period) : null
      const read = readCells(cells, dateCell, bounds)

      if (date && read.nums.length) {
        anchors.push({ date, dateCell, cells, pocket, bounds, nums: read.nums, notes: read.notes, kinds: read.kinds, text, y: line.y, at: i })
      } else if (date) {
        dateOnly.push({ date, dateCell, cells, pocket, bounds, notes: read.notes, kinds: read.kinds, text, y: line.y, at: i })
      } else if (read.nums.length) {
        numOnly.push({ cells, nums: read.nums, notes: read.notes, kinds: read.kinds, text, y: line.y, at: i })
      } else if (read.notes.length) {
        loose.push({ notes: read.notes, y: line.y })
      }
    }

    pairSplitRows(dateOnly, numOnly, anchors, loose)

    if (!anchors.length) continue

    // Baris teks (di atas maupun di bawah) ditempelkan ke jangkar terdekat.
    for (const item of loose) {
      let best = null
      for (const a of anchors) {
        const d = Math.abs(a.y - item.y)
        if (!best || d < best.d) best = { d, a }
      }
      if (!best || best.d > MAX_DESC_GAP) continue
      best.a.notes.push(...item.notes)
    }

    for (const a of anchors) {
      found++
      let balN = a.nums.find((n) => n.role === 'balance')
      let debitN = a.nums.find((n) => n.role === 'debit')
      let creditN = a.nums.find((n) => n.role === 'credit')
      let singleN = a.nums.find((n) => n.role === 'amount')

      /* Nominal yang tidak masuk kolom mana pun: yang paling kanan saldo,
         sisanya debit/kredit (atau satu nominal bertanda). */
      const spare = a.nums.filter((n) => !n.role).sort((x, y) => x.cell.x - y.cell.x)
      if (spare.length) {
        if (!balN) balN = spare.pop()
        if (!debitN && !creditN && !singleN && spare.length) {
          if (spare.length >= 2) {
            debitN = spare[0]
            creditN = spare[spare.length - 1]
          } else {
            singleN = spare[0]
          }
        }
      }

      const kindText = a.kinds.join(' ').trim()
      const detail = a.notes
        .slice()
        .sort((x, y) => y.y - x.y || x.x - y.x)
        .map((t) => t.text)
        .join(' ')
      const note = composePdfNote(a.pocket, detail, kindText)

      let amount = 0
      let kind = null
      let chosen = null
      let explicitSign = 0
      if (debitN && Math.abs(debitN.value) > 0) { amount = Math.abs(debitN.value); kind = 'pengeluaran'; chosen = debitN }
      else if (creditN && Math.abs(creditN.value) > 0) { amount = Math.abs(creditN.value); kind = 'pemasukan'; chosen = creditN }
      else if (singleN) {
        chosen = singleN
        amount = Math.abs(singleN.value)
        /* Satu kolom "Jumlah" dengan tanda +/−: tandanya arah transaksi. */
        explicitSign = amountSign(singleN.cell.text)
        if (explicitSign < 0) kind = 'pengeluaran'
        else if (explicitSign > 0) kind = 'pemasukan'
        else if (singleN.value < 0) kind = 'pengeluaran'
      }

      const cents = chosen ? Math.abs(parseAmountCents(chosen.cell.text) ?? 0) : 0
      if (singleN && explicitSign < 0) signs.minus++
      if (singleN && explicitSign > 0) signs.plus++
      const unsigned = !!singleN && explicitSign === 0 && singleN.value >= 0
      const textKind = kind ? null : kindOfText(kindText) || kindOfText(note) || null
      if (!kind) kind = textKind
      if (kind === 'pemasukan') totals.masukCents += cents
      else if (kind === 'pengeluaran') totals.keluarCents += cents

      if (!amount) {
        /* Nilai sen tetap dipakai memeriksa total ringkasan bank. */
        if (cents > 0) skipped.push({ date: a.date, note, cents, pocket: a.pocket || null, kind })
        else warnings.push(`Halaman ${p + 1}: nominal tidak terbaca pada "${a.text.slice(0, 60)}"`)
        continue
      }

      out.push({
        date: a.date,
        rawDate: a.dateCell.text,
        time: parseTime(a.dateCell.text) || parseTime(a.text, { dot: false }),
        amount,
        kind: kind || opts.fallbackKind || 'pengeluaran',
        note,
        pocket: a.pocket || null,
        ref: refOf(detail),
        kindGuessed: !debitN && !creditN && explicitSign === 0 && !(singleN && singleN.value < 0),
        category_name: a.cells
          .filter((c) => (a.bounds ? roleOfCell(a.bounds, c) === 'category' : false))
          .map((c) => c.text)
          .join(' ') || null,
        wallet_name: a.cells
          .filter((c) => (a.bounds ? roleOfCell(a.bounds, c) === 'wallet' : false))
          .map((c) => c.text)
          .join(' ') || null,
        saldo: balN ? Math.round(balN.value) : null,
        saldoOk: null,
        raw: a.cells.map((c) => c.text),
        _unsigned: unsigned,
        _textKind: !!textKind,
        _cents: cents,
        _counted: kind,
      })
    }
  }

  for (const s of skipped) {
    warnings.push(`Dilewati ${s.date || 'tanpa tanggal'}: ${s.note || 'tanpa keterangan'} ${idrCents(s.cents)} (di bawah Rp1).`)
  }

  if (!found) {
    throw new Error('Tabel transaksi tidak ditemukan di PDF. Pastikan PDF berisi teks (bukan hasil scan), atau impor lewat CSV.')
  }
  if (!out.length && !skipped.length) throw new Error('Tabel ditemukan, tetapi tidak ada nominal yang bisa dibaca.')

  const directed = settleUnsignedKinds(out, signs, layout?.unsigned || null)
  /* Total pembanding ringkasan bank ikut arah baris yang baru dipastikan. */
  const bucket = (k) => (k === 'pemasukan' ? 'masukCents' : k === 'pengeluaran' ? 'keluarCents' : null)
  for (const r of directed) {
    if (r._counted === r.kind) continue
    const from = bucket(r._counted)
    const to = bucket(r.kind)
    if (from) totals[from] -= r._cents
    if (to) totals[to] += r._cents
  }
  const kantong = buildKantong(pocketSums, directed, skipped)
  const clean = directed.map(({ _unsigned, _textKind, _cents, _counted, ...r }) => r)
  const chained = withSaldoChain(clean)
  let meta = saldoMeta(chained.rows)

  /* Tidak ada saldo per baris: pakai ringkasan rekening (saldo sebelumnya,
     saldo akhir, total masuk/keluar) dan cocokkan totalnya dengan jumlah baris. */
  if (meta.diperiksa === 0 && summary.akhir != null) {
    const dates = out.map((r) => r.date).filter(Boolean).sort()
    const cocok = (key, cents) => summary[key] == null || Math.abs(cents - Math.abs(summary[key])) <= 1
    const totalCocok = cocok('masuk', totals.masukCents) && cocok('keluar', totals.keluarCents)
    if (!totalCocok) {
      warnings.push(
        'Total di ringkasan bank tidak sama dengan jumlah baris: ' +
        `masuk ${idrCents(summary.masuk ?? totals.masukCents)} vs ${idrCents(totals.masukCents)}, ` +
        `keluar ${idrCents(summary.keluar ?? totals.keluarCents)} vs ${idrCents(totals.keluarCents)}.`
      )
    }
    meta = {
      awal: summary.awal == null ? null : Math.round(summary.awal / 100),
      akhir: Math.round(summary.akhir / 100),
      tanggal: dates.length ? dates[dates.length - 1] : null,
      masuk: Math.round(totals.masukCents / 100),
      keluar: Math.round(totals.keluarCents / 100),
      diperiksa: 0,
      tidakCocok: 0,
      valid: totalCocok,
      walletNames: [],
      sumber: 'ringkasan',
    }
  }

  /* Statement dengan kantong (Krom): ringkasan tiap kantong ikut di meta, dipakai memisahkan kantong menjadi
     wallet sendiri (`splitPockets`). Tanggal saldo akhir = hari terakhir statement, sama untuk semua kantong. */
  if (kantong.length) {
    const days = out.map((r) => r.date).filter(Boolean).sort()
    const cutoff = days[days.length - 1] || null
    for (const k of kantong) {
      k.tanggal = cutoff
      if (!k.valid) warnings.push(`Total kantong ${k.name} di ringkasan bank tidak sama dengan jumlah barisnya.`)
    }
    meta = { ...meta, kantong, valid: meta.valid !== false && kantong.every((k) => k.valid) }
  }

  return {
    rows: chained.rows,
    warnings,
    dayFirst,
    period,
    meta,
  }
}

/* Mengambil potongan teks tiap halaman PDF memakai pdf.js (dimuat saat dibutuhkan). */
export async function extractPdfPages(file) {
  const pdfjs = await import('pdfjs-dist')
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

  const data = new Uint8Array(await file.arrayBuffer())
  const doc = await pdfjs.getDocument({ data, isEvalSupported: false, useSystemFonts: true }).promise
  const pages = []
  try {
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p)
      const content = await page.getTextContent()
      const items = []
      for (const it of content.items) {
        if (!it.str || !it.str.trim()) continue
        const tr = it.transform || [1, 0, 0, 1, 0, 0]
        const h = Math.hypot(tr[2], tr[3]) || it.height || 10
        items.push({ str: it.str, x: tr[4], y: tr[5], w: it.width || 0, h })
      }
      pages.push(items)
      page.cleanup()
    }
  } finally {
    doc.destroy()
  }
  if (!pages.some((p) => p.length)) {
    throw new Error('PDF ini tidak berisi teks (kemungkinan hasil scan). Coba fitur Scan struk, atau impor CSV dari bank.')
  }
  return pages
}

/* ---------------- Penyatuan ---------------- */

/* Kunci nama wallet untuk pencocokan persis (sama dengan `walletKey`): "Krom · Tumbas Rokok" bukan wallet "Krom". */
const exactKey = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

export const matchName = (list, name) => {
  if (!name) return null
  const n = norm(name)
  if (!n) return null
  return (
    list.find((x) => norm(x.name) === n) ||
    list.find((x) => n.includes(norm(x.name)) || norm(x.name).includes(n)) ||
    null
  )
}

/* Mengubah hasil parsing menjadi baris siap simpan (id wallet & kategori sudah dicocokkan). */
export function finalizeRows(raw, { accounts = [], categories = [], fallbackAccount = '', fallbackCategory = '' } = {}) {
  return raw.map((r) => {
    /* `accountMatched` = wallet disebut berkas dan cocok namanya. Wallet cadangan (pilihan \"Wallet tujuan\")
       BUKAN kecocokan: baris seperti itu harus ikut berpindah saat pengguna mengganti wallet tujuan. */
    const byName = r.walletExact
      ? accounts.find((a) => exactKey(a.name) === exactKey(r.wallet_name)) || null
      : matchName(accounts, r.wallet_name)
    const wallet = byName || accounts.find((a) => a.id === fallbackAccount) || null
    const byKind = kategoriPilihan(categories, r.kind)
    const catByName = matchName(byKind, r.category_name)
    const guessed = r.note ? matchName(byKind, r.note) : null
    const category = catByName || guessed
    return {
      ...r,
      account_id: wallet?.id || fallbackAccount || '',
      accountMatched: !!byName,
      category_id: category?.id || fallbackCategory || '',
      include: true,
    }
  })
}

/* Setelah Avara AI merapikan keterangan: baris yang keterangan barunya sama persis dengan catatan lama
   (mis. impor ulang statement yang dulu juga dirapikan AI) ditandai duplikat. Hanya dibandingkan dengan
   catatan LAMA, bukan antar baris berkas: dua pembelian kembar dengan kode referensi berbeda tetap sah. */
export function markAiDuplicates(rows, existing) {
  const seen = new Set((existing || []).map(dedupeKey))
  return rows.map((r) => (
    !r.duplicate && r.noteAi && r.include && seen.has(dedupeKey(r)) ? { ...r, duplicate: true, include: false } : r
  ))
}

/* Kunci duplikat ikut menyimpan wallet: nominal sama di dua wallet berbeda
   adalah dua transaksi yang sah. */
export function dedupeKey(t) {
  const acc = t?.account_id || t?.accountId || ''
  return `${acc}|${t?.occurred_on || t?.date}|${Math.round(Number(t?.amount))}|${norm(t?.note || '')}`
}

export function markDuplicates(rows, existing) {
  const seen = new Set((existing || []).map(dedupeKey))
  return rows.map((r) => {
    if (r.pairedInto != null) return r
    const dup = seen.has(dedupeKey(r))
    if (!dup) seen.add(dedupeKey(r))
    return dup ? { ...r, duplicate: true, include: false } : r
  })
}

/* ---------------- Transfer antar wallet sendiri ---------------- */

const TRANSFER_WORDS = /(transfer|trsf|trf|bi[-\s]?fast|pemindahan|remittance|rtgs|skn)/i
const DAY = 86400000

function dayGap(a, b) {
  if (!a || !b) return Infinity
  const ta = Date.parse(`${a}T00:00:00Z`)
  const tb = Date.parse(`${b}T00:00:00Z`)
  if (!Number.isFinite(ta) || !Number.isFinite(tb)) return Infinity
  return Math.abs(ta - tb) / DAY
}

const opposite = (a, b) =>
  (a === 'pemasukan' && b === 'pengeluaran') || (a === 'pengeluaran' && b === 'pemasukan')

/* Mencari pasangan debit/kredit untuk transfer ke rekening sendiri.
   Pasangan bisa berada di berkas yang sama (`source:'file'`) atau sudah
   tercatat sebagai transaksi lama (`source:'existing'`). Baris yang menjadi
   pasangan disembunyikan (`include:false`) supaya tidak dihitung dua kali. */
export function findTransferPairs(rows, existing = [], accounts = []) {
  const out = rows.map((r) => ({ ...r }))
  const nameOf = (id) => accounts.find((a) => a.id === id)?.name || ''
  const usedRow = new Set()
  const usedTx = new Set()

  for (let i = 0; i < out.length; i++) {
    const r = out[i]
    if (!r.include || !r.date || !r.amount) continue
    if (r.kind === 'transfer' || r.pair || usedRow.has(i)) continue
    if (!TRANSFER_WORDS.test(r.note || '')) continue

    // 1) Pasangan di berkas yang sama
    let partner = -1
    for (let j = 0; j < out.length; j++) {
      if (j === i || usedRow.has(j)) continue
      const p = out[j]
      if (!p.include || !p.date || p.amount !== r.amount) continue
      if (p.kind === 'transfer' || p.pair) continue
      if (r.pocket && p.pocket) continue
      if (!opposite(r.kind, p.kind)) continue
      if (p.account_id === r.account_id) continue
      if (dayGap(r.date, p.date) > 1) continue
      if (!TRANSFER_WORDS.test(p.note || '')) continue
      partner = j
      break
    }

    if (partner >= 0) {
      const p = out[partner]
      const outRow = r.kind === 'pengeluaran' ? r : p
      const inRow = r.kind === 'pengeluaran' ? p : r
      r.pair = {
        source: 'file',
        partnerIndex: partner,
        fromAccountId: outRow.account_id,
        toAccountId: inRow.account_id,
      }
      r.kind = 'transfer'
      r.pairedWith = nameOf(inRow.account_id)
      p.include = false
      p.pairedInto = i
      p.pair = r.pair
      usedRow.add(i)
      usedRow.add(partner)
      continue
    }

    // 2) Sudah tercatat di wallet lain (mis. pengeluaran manual di BCA)
    const tx = existing.find((t) => {
      if (!t || !t.id || usedTx.has(t.id) || t.duplicate) return false
      if (t.kind === 'transfer' || t.pending) return false
      if (Math.round(Number(t.amount)) !== r.amount) return false
      if (dayGap(t.occurred_on, r.date) > 1) return false
      if (t.account_id === r.account_id) return false
      if (!opposite(r.kind, t.kind)) return false
      return TRANSFER_WORDS.test(t.note || '')
    })

    if (tx) {
      const from = r.kind === 'pengeluaran' ? r.account_id : tx.account_id
      const to = r.kind === 'pengeluaran' ? tx.account_id : r.account_id
      r.pair = { source: 'existing', txId: tx.id, fromAccountId: from, toAccountId: to }
      r.pairedWith = nameOf(to)
      r.include = false
      usedRow.add(i)
      usedTx.add(tx.id)
    }
  }
  return out
}

/* ---------------- Saldo wallet ---------------- */

/* Jumlah efek semua transaksi & trade pada satu wallet. `upto` membatasi
   tanggal (inklusif) untuk merekonsiliasi statement periode lampau. */
export function sumWalletEffects({ accountId, txs = [], trades = [], upto = null } = {}) {
  if (!accountId) return 0
  const inRange = (d) => !upto || String(d || '') <= upto
  let sum = 0

  for (const t of txs || []) {
    if (!inRange(t.occurred_on)) continue
    const a = Math.round(Number(t.amount) || 0)
    if (t.kind === 'transfer') {
      if (!t.to_account_id) {
        if (t.account_id === accountId) sum += t.group_dir === 'in' ? a : -a
      } else {
        if (t.account_id === accountId) sum -= a
        if (t.to_account_id === accountId) sum += a
      }
    } else if (t.kind === 'pemasukan') {
      if (t.account_id === accountId) sum += a
    } else if (t.kind === 'pengeluaran') {
      if (t.account_id === accountId) sum -= a
    }
  }

  for (const t of trades || []) {
    if (!t.account_id || t.account_id !== accountId || !inRange(t.occurred_on)) continue
    const a = Math.round(Number(t.amount) || 0)
    const fee = Math.round(Number(t.fee) || 0)
    sum += t.kind === 'beli' ? -(a + fee) : a - fee
  }
  return sum
}

/* Rencana saldo sebelum menyimpan impor.

   `mode`:
   - 'samakan' (default): geser `opening_balance` supaya saldo wallet pada
     tanggal saldo akhir statement persis sama dengan angka bank.
   - 'awal': pakai saldo awal statement apa adanya.
   - 'tetap': jangan ubah `opening_balance`.

   Rumus 'samakan': opening = akhir − Σ efek (transaksi+trade lama dan baris
   yang akan diimpor) dengan tanggal ≤ saldo akhir. Dengan begitu statement
   periode lampau tetap benar walau transaksi setelahnya sudah tercatat. */
export function planSaldo({
  mode = 'samakan', meta, accountId, account, txs = [], trades = [], rows = [],
} = {}) {
  const warnings = []
  const saldo = meta?.saldo || meta || {}
  const akhir = saldo.akhir ?? null
  const awal = saldo.awal ?? null
  const cutoff = saldo.tanggal ?? null

  const openingNow = Math.round(Number(account?.opening_balance) || 0)
  const balanceNow = account && account.balance != null && Number.isFinite(Number(account.balance))
    ? Math.round(Number(account.balance))
    : null

  const picked = (rows || []).filter((r) => r && r.account_id === accountId)
  const others = (rows || []).filter((r) => r && r.account_id && r.account_id !== accountId)
  const pickedSum = picked.reduce((s, r) => s + rowEffect(r), 0)
  const existingSum = sumWalletEffects({ accountId, txs, trades })
  const before = balanceNow != null ? balanceNow : openingNow + existingSum

  let opening = openingNow
  if (mode === 'samakan') {
    if (akhir == null) {
      warnings.push('Saldo akhir tidak terbaca dari berkas, saldo awal tidak diubah.')
    } else {
      const uptoExisting = sumWalletEffects({ accountId, txs, trades, upto: cutoff })
      const uptoPicked = picked
        .filter((r) => cutoff && String(r.date || '') <= cutoff)
        .reduce((s, r) => s + rowEffect(r), 0)
      opening = Math.round(akhir - uptoExisting - uptoPicked)
    }
  } else if (mode === 'awal') {
    if (awal == null) {
      warnings.push('Saldo awal tidak terbaca dari berkas, saldo awal tidak diubah.')
    } else {
      opening = Math.round(awal)
    }
  }

  const shift = opening - openingNow
  const after = before + shift + pickedSum
  const delta = after - before

  if (cutoff) {
    const late = picked.filter((r) => String(r.date || '') > cutoff).length
    if (late) {
      warnings.push(`${late} baris bertanggal setelah saldo akhir statement ikut diimpor tetapi tidak direkonsiliasi.`)
    }
  }
  if (others.length) {
    warnings.push(`${others.length} baris milik wallet lain; saldo wallet itu tidak disesuaikan.`)
  }
  if (after < 0) warnings.push(`Saldo wallet setelah impor jadi negatif (${after}); periksa baris yang dipilih.`)

  return {
    opening,
    openingNow,
    before,
    after,
    delta,
    cutoff,
    saldoAwal: awal,
    saldoAkhir: akhir,
    warnings,
  }
}

/* ---------------- Kantong: satu kantong = satu wallet ---------------- */

/* Nama wallet untuk sebuah kantong: "Krom · Tumbas Rokok". Tanpa nama bank, nama kantongnya saja. */
export function pocketWalletName(bank, pocket) {
  const p = String(pocket ?? '').replace(/\s+/g, ' ').trim()
  const b = String(bank ?? '').replace(/\s+/g, ' ').trim()
  const name = b && exactKey(p) !== exactKey(b) ? `${b} · ${p}` : p
  return name.slice(0, 30).trim()
}

/* Keterangan baris kantong berbentuk "kantong · merchant · jenis". Begitu tiap kantong jadi wallet sendiri,
   awalan kantongnya tidak perlu lagi. */
function stripPocket(note, pocket) {
  if (!note) return note
  const parts = String(note).split(' · ')
  if (parts.length > 1 && norm(parts[0]) === norm(cleanPdfText(pocket) || pocket)) parts.shift()
  return parts.join(' · ') || null
}

/* Statement yang punya kantong (Krom) dipisah: tiap kantong jadi wallet sendiri, baris diarahkan ke wallet
   kantongnya (dicocokkan persis, `walletExact`). Hanya bila ada dua kantong atau lebih dan ringkasan tiap
   kantong terbaca (`meta.kantong`). Mengembalikan { split, rows, pockets }; `pockets[i].walletName` adalah nama
   wallet, `akhir`/`awal`/`tanggal` ringkasan kantong itu. */
export function splitPockets(rows, meta, { bank = '' } = {}) {
  const kantong = Array.isArray(meta?.kantong) ? meta.kantong : []
  if (kantong.length < 2) return { split: false, rows, pockets: [] }
  const label = (name) => pocketWalletName(bank, name)
  const labels = kantong.map((k) => label(k.name))
  if (new Set(labels.map(exactKey)).size !== labels.length) return { split: false, rows, pockets: [] }
  const names = new Set(kantong.map((k) => k.name))
  const out = rows.map((r) => (
    r.pocket && names.has(r.pocket)
      ? { ...r, wallet_name: label(r.pocket), walletExact: true, note: stripPocket(r.note, r.pocket) }
      : r
  ))
  return { split: true, rows: out, pockets: kantong.map((k, i) => ({ ...k, bank, walletName: labels[i] })) }
}

/* Pemindahan saldo antar kantong tertulis dua kali (kantong asal dan tujuan) dengan kode referensi yang sama.
   Dua baris itu dijadikan SATU transfer antar wallet, jadi bukan pemasukan dan pengeluaran palsu. Dipanggil
   sebelum `markDuplicates`. Keterangannya dibuat tetap ("Pindah saldo A → B") supaya impor ulang dikenali. */
export function pairByRef(rows, accounts = []) {
  const out = rows.map((r) => ({ ...r }))
  const nameOf = (id) => accounts.find((a) => a.id === id)?.name || ''
  const byRef = new Map()
  out.forEach((r, i) => {
    if (!r.ref) return
    if (!byRef.has(r.ref)) byRef.set(r.ref, [])
    byRef.get(r.ref).push(i)
  })
  for (const idx of byRef.values()) {
    if (idx.length < 2) continue
    for (const i of idx) {
      const r = out[i]
      if (r.pair || r.kind === 'transfer' || !r.include || !r.account_id || !r.amount) continue
      const j = idx.find((k) => {
        if (k === i) return false
        const p = out[k]
        return !p.pair && p.kind !== 'transfer' && p.include && p.account_id && p.account_id !== r.account_id
          && p.amount === r.amount && opposite(r.kind, p.kind)
      })
      if (j == null) continue
      const p = out[j]
      const outRow = r.kind === 'pengeluaran' ? r : p
      const inRow = r.kind === 'pengeluaran' ? p : r
      r.pair = {
        source: 'file',
        by: 'ref',
        partnerIndex: j,
        fromAccountId: outRow.account_id,
        toAccountId: inRow.account_id,
      }
      r.kind = 'transfer'
      r.pairedWith = nameOf(inRow.account_id)
      if (outRow.pocket && inRow.pocket) r.note = `Pindah saldo ${outRow.pocket} → ${inRow.pocket}`
      p.include = false
      p.pairedInto = i
      p.pair = r.pair
    }
  }
  return out
}

/* Impor ulang: transfer dari berkas yang sudah tercatat (wallet asal, wallet tujuan, nominal, dan tanggal sama)
   ditandai duplikat. Perlu dipisah dari `markDuplicates` karena transfer tersimpan di wallet asal saja. */
export function markPairDuplicates(rows, existing = []) {
  const used = new Set()
  return rows.map((r) => {
    if (!r.include || r.kind !== 'transfer' || r.pair?.source !== 'file') return r
    const t = (existing || []).find((x) => x && x.id && !used.has(x.id) && x.kind === 'transfer' && x.to_account_id
      && x.account_id === r.pair.fromAccountId && x.to_account_id === r.pair.toAccountId
      && Math.round(Number(x.amount)) === Math.round(Number(r.amount)) && x.occurred_on === r.date)
    if (!t) return r
    used.add(t.id)
    return { ...r, duplicate: true, include: false }
  })
}

/* Efek satu baris impor pada saldo wallet `accountId`. Transfer dari berkas memengaruhi DUA wallet (asal −,
   tujuan +), baris biasa hanya wallet-nya sendiri. */
export function effectOn(r, accountId) {
  if (!r || !accountId) return 0
  if (r.pair && r.pair.source !== 'existing') {
    const { fromAccountId: from, toAccountId: to } = r.pair
    if (from === to) return 0
    if (to === accountId) return amountOf(r)
    if (from === accountId) return -amountOf(r)
    return 0
  }
  return r.account_id === accountId ? rowEffect(r) : 0
}

/* Rencana saldo tiap wallet kantong sebelum menyimpan, dengan tiga cara yang sama seperti `planSaldo`
   ('samakan', 'awal', 'tetap'). `pockets[i].accountId` = wallet kantongnya (boleh wallet baru yang belum dibuat),
   `accounts` = semua wallet termasuk yang baru, `rows` = baris yang mengubah saldo. */
export function planKantong({ mode = 'samakan', pockets = [], rows = [], accounts = [], txs = [], trades = [] } = {}) {
  return pockets.map((p) => {
    const id = p.accountId
    const account = accounts.find((a) => a.id === id)
    const warnings = []
    const akhir = p.akhir ?? null
    const awal = p.awal ?? null
    const cutoff = p.tanggal ?? null
    const openingNow = Math.round(Number(account?.opening_balance) || 0)
    const balanceNow = account && account.balance != null && Number.isFinite(Number(account.balance))
      ? Math.round(Number(account.balance))
      : null
    const effects = rows.map((r) => ({ r, e: effectOn(r, id) })).filter((x) => x.e !== 0)
    const pickedSum = effects.reduce((s, x) => s + x.e, 0)
    const before = balanceNow != null ? balanceNow : openingNow + sumWalletEffects({ accountId: id, txs, trades })

    let opening = openingNow
    if (mode === 'samakan') {
      if (akhir == null) {
        warnings.push(`Saldo akhir ${p.name} tidak terbaca, saldo awalnya tidak diubah.`)
      } else {
        const uptoExisting = sumWalletEffects({ accountId: id, txs, trades, upto: cutoff })
        const uptoPicked = effects
          .filter((x) => cutoff && String(x.r.date || '') <= cutoff)
          .reduce((s, x) => s + x.e, 0)
        opening = Math.round(akhir - uptoExisting - uptoPicked)
      }
    } else if (mode === 'awal') {
      if (awal == null) warnings.push(`Saldo awal ${p.name} tidak terbaca, saldo awalnya tidak diubah.`)
      else opening = Math.round(awal)
    }

    const after = before + (opening - openingNow) + pickedSum
    if (cutoff) {
      const late = effects.filter((x) => String(x.r.date || '') > cutoff).length
      if (late) warnings.push(`${p.name}: ${late} baris bertanggal setelah saldo akhir statement tidak direkonsiliasi.`)
    }
    if (after < 0) warnings.push(`Saldo ${p.name} setelah impor jadi negatif (${after}); periksa baris yang dipilih.`)

    return {
      id,
      name: p.walletName,
      pocket: p.name,
      akhir,
      awal,
      opening,
      openingNow,
      before,
      after,
      delta: after - before,
      selisih: akhir == null ? 0 : after - akhir,
      warnings,
      pending: !!account?.pending,
    }
  })
}

/* ---------------- Titik masuk ---------------- */

/* Kepala dokumen: teks di atas tabel (judul bank/e-wallet, periode, ringkasan rekening). Dipakai mengenali
   wallet; dipotong dan disamarkan sebelum pernah dikirim ke mana pun (lihat `statementAi.js`). */
export const HEAD_LINES = 18

export function headFromPages(pages) {
  const first = pages?.[0]
  if (!first) return []
  /* Berhenti di judul tabel: nama merchant di baris transaksi ("Gopay") tidak
     boleh terbaca sebagai nama bank pemilik statement. */
  const lines = linesFromItems(first).slice(0, HEAD_LINES)
  const out = []
  for (const l of lines) {
    const h = headerFields(l.cells)
    if (h.map.date && (h.map.balance || h.map.debit || h.map.credit || h.map.amount) && h.score >= 2) break
    out.push(l.cells.map((c) => c.text).join(' '))
  }
  return out
}

export function headFromMatrix(matrix, header = 0) {
  const end = Math.max(1, Math.min(HEAD_LINES, Number.isInteger(header) ? header : 0))
  return (matrix || []).slice(0, end)
    .map((r) => (r || []).map((c) => cellText(c)).filter(Boolean).join(' '))
    .filter(Boolean)
}

/* Berkas → dokumen mentah ({ src: 'pdf', pages } atau { src: 'tabel', matrix, delimiter }). Dipisah dari
   pembacaan baris supaya dokumen yang sama bisa dibaca ulang dengan susunan tersimpan atau Avara AI. */
export async function readImportFile(file) {
  const name = (file?.name || '').toLowerCase()
  const type = file?.type || ''

  if (name.endsWith('.pdf') || type === 'application/pdf') {
    return { src: 'pdf', pages: await extractPdfPages(file) }
  }

  if (name.endsWith('.xlsx') || name.endsWith('.xlsm') || type.includes('spreadsheetml')) {
    const { readXlsxMatrix } = await import('./imporXlsx.js')
    return { src: 'tabel', matrix: await readXlsxMatrix(file) }
  }

  if (name.endsWith('.xls')) {
    throw new Error('Excel lama (.xls) belum didukung. Simpan ulang sebagai .xlsx di Excel, lalu impor lagi.')
  }

  if (name.endsWith('.csv') || name.endsWith('.txt') || type === 'text/csv' || type === 'text/plain') {
    const text = (await file.text()).replace(/^\uFEFF/, '')
    const delimiter = detectDelimiter(text)
    return { src: 'tabel', matrix: splitDelimited(text, delimiter), text, delimiter }
  }

  throw new Error('Format berkas harus .csv, .xlsx, atau .pdf.')
}

/* Dokumen mentah → baris, dengan pembaca lokal (opsional memakai `opts.layout`). */
export function parseDoc(doc, opts = {}) {
  if (doc.src === 'pdf') {
    return { ...rowsFromPdfPages(doc.pages, opts), head: headFromPages(doc.pages) }
  }
  if (doc.text != null && !doc.text.trim()) throw new Error('Berkas CSV kosong.')
  const res = rowsFromMatrix(doc.matrix, opts)
  return { ...res, head: headFromMatrix(doc.matrix, res.header) }
}

export async function parseImportFile(file, opts = {}) {
  return parseDoc(await readImportFile(file), opts)
}
