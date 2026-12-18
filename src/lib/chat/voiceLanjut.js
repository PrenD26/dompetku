/* Pertanyaan suara: pertanyaan lanjutan ("kalau bulan lalu?") dan chip saran. */

import { findDatePhrase } from '../finance/cariTanggal.js'
import { words } from './voiceDasar.js'

/* ---- lanjutan percakapan ----
   "kalau bulan lalu?", "yang kopi berapa?", "totalnya?" memakai jawaban sebelumnya.
   Hanya bentuk yang jelas lanjutan yang diambil; kalimat perintah/pertanyaan utuh
   tetap jatuh ke parser biasa. */
const FOLLOW_LEAD = new Set(['kalau', 'kalo', 'gimana', 'bagaimana', 'lalu', 'terus', 'nah', 'yang'])
const FOLLOW_TAIL = new Set(['tadi', 'dong', 'ya', 'sih', 'deh', 'aja', 'saja', 'nya', 'kah', 'nih', 'please'])
const FOLLOW_METRIC = new Map([
  ['terbesar', 'largest'], ['besar', 'largest'], ['tertinggi', 'largest'], ['tinggi', 'largest'],
  ['termahal', 'largest'], ['mahal', 'largest'],
  ['terakhir', 'latest'], ['terbaru', 'latest'], ['baru', 'latest'],
  ['total', 'total'], ['totalnya', 'total'], ['nominal', 'total'], ['sebesar', 'total'],
  ['berapa', 'count'], ['banyak', 'count'], ['banyaknya', 'count'], ['jumlah', 'count'],
  ['jumlahnya', 'count'], ['kali', 'count'],
])
const FOLLOW_KIND = new Map([
  ['pemasukan', 'pemasukan'], ['pendapatan', 'pemasukan'], ['income', 'pemasukan'],
  ['pengeluaran', 'pengeluaran'], ['belanja', 'pengeluaran'], ['spending', 'pengeluaran'],
])
/* Kata yang menandakan pertanyaan/perintah utuh, bukan lanjutan. */
const FOLLOW_ABORT = new Set([
  'riwayat', 'catatan', 'saldo', 'anggaran', 'budget',
  'kategori', 'kategorinya', 'catat', 'tambah', 'bayar', 'lunasi', 'pindah', 'transfer',
])
/* "transaksi" hanya mengingatkan topik yang sedang dibahas. `followText` sudah
   menambahkannya sendiri untuk jawaban transaksi, jadi kata ini bukan kata kunci
   dan bukan tanda pertanyaan baru. */
const METRIC_WORD = { largest: 'terbesar', smallest: 'terkecil', latest: 'terakhir', total: 'total', count: 'berapa' }
export function followSpec(text, today) {
  const raw = words(text)
  if (!raw.length) return null
  const lead = FOLLOW_LEAD.has(raw[0])
  let w = [...raw]
  while (w.length && FOLLOW_LEAD.has(w[0])) w.shift()
  while (w.length && FOLLOW_TAIL.has(w[w.length - 1])) w.pop()
  if (!w.length) return null

  let period = null
  const hit = findDatePhrase(w, today)
  if (hit) {
    const rest = [...w.slice(0, hit.i), ...w.slice(hit.i + hit.len)]
    /* Sisa setelah frasa tanggal harus metrik/pengisi saja; kata lain berarti
       kalimat itu pertanyaan utuh ("pengeluaran bulan ini berapa"). */
    if (rest.some((t) => !FOLLOW_METRIC.has(t) && !FOLLOW_LEAD.has(t) && !FOLLOW_TAIL.has(t))) return null
    period = w.slice(hit.i, hit.i + hit.len).join(' ')
    w = rest
  }

  const rest = w.filter((t) => !FOLLOW_LEAD.has(t) && !FOLLOW_TAIL.has(t))
  if (rest.some((t) => FOLLOW_ABORT.has(t))) return null
  const kind = rest.map((t) => FOLLOW_KIND.get(t)).find(Boolean) ?? null
  const metric = rest.map((t) => FOLLOW_METRIC.get(t)).find(Boolean) ?? null
  const query = rest.filter((t) => !FOLLOW_KIND.has(t) && !FOLLOW_METRIC.has(t)).join(' ')
  if (!period && !metric && !query && !kind) return null
  /* Tanpa kata pembuka, hanya periode dan/atau metrik yang boleh berdiri sendiri;
     kata kunci atau jenis polos tetap pertanyaan/pencarian biasa. */
  if (!lead && (kind || query)) return null
  return { period, metric, query: query || null, kind }
}
export function followText(prev, spec) {
  if (!prev || !spec) return null
  const period = spec.period ?? prev.period
  if (prev.type === 'tx') {
    const parts = ['transaksi']
    const query = spec.query ?? prev.query
    const kind = spec.kind ?? prev.kind
    const metric = spec.metric ?? prev.metric
    if (query) parts.push(query)
    if (kind) parts.push(kind)
    if (metric) parts.push(METRIC_WORD[metric])
    if (period) parts.push(period)
    return parts.join(' ')
  }
  if (prev.type === 'expense') return spec.period ? `berapa ${prev.kind} ${spec.period}` : null
  if (prev.type === 'category') return spec.period ? `kategori terbesar ${spec.period}` : null
  if (prev.type === 'budget') return spec.query ? `sisa anggaran ${spec.query}` : null
  if (prev.type === 'balance') return spec.query ? `saldo ${spec.query}` : null
  return null
}
/* Saran pertanyaan lanjutan di kartu jawaban. Tiap `text` adalah kalimat utuh yang dijawab
   `askVoice` (dijaga `tests/test-voice-ask.mjs`), jadi mengetuk chip selalu menghasilkan jawaban,
   bukan pencarian kosong. `type` = `answer.follow.type`; tanpa itu dipakai saran umum. */
const CHIP_COMPARE = { label: 'Bandingkan bulan lalu', text: 'pengeluaran bulan ini dibanding bulan lalu' }
const CHIP_CATEGORY = { label: 'Kategori terbesar', text: 'kategori terbesar bulan ini' }
const CHIP_TX = { label: 'Transaksi terbesar', text: 'transaksi terbesar bulan ini' }
const CHIP_WEALTH = { label: 'Total kekayaan', text: 'total kekayaan' }
const FOLLOW_CHIPS = {
  compare: [CHIP_CATEGORY, CHIP_TX, CHIP_WEALTH],
  category: [CHIP_COMPARE, { label: 'Bulan lalu', text: 'kategori terbesar bulan lalu' }, CHIP_TX],
  balance: [CHIP_COMPARE, CHIP_CATEGORY, CHIP_WEALTH],
  expense: [CHIP_COMPARE, CHIP_CATEGORY],
  budget: [CHIP_CATEGORY, CHIP_COMPARE],
  tx: [{ label: 'Transaksi terakhir', text: 'transaksi terakhir' }, CHIP_CATEGORY],
}
const DEFAULT_CHIPS = [CHIP_COMPARE, CHIP_CATEGORY, { label: 'Total saldo', text: 'berapa total saldo' }]
export function followChips(type) {
  return FOLLOW_CHIPS[type] ?? DEFAULT_CHIPS
}
