/* Impor: membaca tabel CSV/XLSX (pemisah kolom, judul kolom, jenis, baris transaksi). */

import {
  amountSign, cellText, cleanNote, dateText, letterKey, norm, parseAmount, parseDate, parseTime,
} from './nilai.js'
import { saldoMeta, withSaldoChain } from './saldo.js'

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
export const COLUMNS = [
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
export const NOISE = /^(total|subtotal|jumlah|saldo awal|saldo akhir|saldo|grand total|ending balance|beginning balance|posisi|rekap|ringkasan)\b/i
/* Kata kunci dicocokkan per kata utuh: "banking" jangan dianggap "in". */
export function kindOfText(text) {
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
