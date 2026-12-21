/* Impor: membaca berkas (CSV, XLSX, PDF) menjadi baris siap pratinjau. */

import { headerFields, linesFromItems } from './pdfTeks.js'
import { cellText } from './nilai.js'
import { extractPdfPages, rowsFromPdfPages } from './pdf.js'
import { detectDelimiter, rowsFromMatrix, splitDelimited } from './tabel.js'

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
export const MAX_BERKAS = 25 * 1024 * 1024
export async function readImportFile(file, opts = {}) {
  const name = (file?.name || '').toLowerCase()
  const type = file?.type || ''

  if (file?.size > MAX_BERKAS) {
    throw new Error('Berkas terlalu besar (maks. 25 MB). Pecah per periode lalu impor satu per satu.')
  }

  if (name.endsWith('.pdf') || type === 'application/pdf') {
    return { src: 'pdf', pages: await extractPdfPages(file, { password: opts.password }) }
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
  return parseDoc(await readImportFile(file, { password: opts.password }), opts)
}
