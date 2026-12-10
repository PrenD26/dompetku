/* Perapi ejaan ucapan tanpa AI: memperbaiki salah dengar dan bentuk bahasa lisan yang membuat pertanyaan
   gagal dikenali, SEBELUM parser pertanyaan (`askVoice`) membacanya. Berjalan di HP, gratis, dan tetap
   bekerja saat offline atau saat Avara AI dimatikan atau terlambat.

   Yang dibereskan, berurutan:
   1. serpihan pengenal suara di sekitar frasa waktu: "ke marin" → "kemarin", "bulan lau" → "bulan lalu",
      dan "ke" yang menempel di depan "bulan lalu" dibuang;
   2. bahasa lisan dan singkatan: "kemaren" → "kemarin", "brp" → "berapa", "yg" → "yang",
      "ter besar" → "terbesar";
   3. akhiran milik/penunjuk pada kata kunci pertanyaan: "transaksiku" → "transaksi", "pengeluarannya" →
      "pengeluaran" (tanpa ini kata itu dibaca sebagai NAMA transaksi);
   4. salah ketik/salah dengar satu huruf pada kata perintah yang panjang: "transaksih" → "transaksi",
      "pengeluarn" → "pengeluaran". Kata yang dipakai pengguna sendiri (nama wallet, kategori, catatan)
      lewat `keep` dan tidak pernah diubah.

   Murni (tanpa React/DOM/jaringan): `node tests/test-voice-norm.mjs`. */

import { lev } from '../finance/cari.js'

/* Kata dasar yang boleh kehilangan akhiran -ku/-mu/-nya. Sengaja daftar tertutup: "buku", "tahu",
   "kamu", "itunya" dan nama orang tidak boleh ikut terpotong. */
const BASE = [
  'transaksi', 'pengeluaran', 'pemasukan', 'pendapatan', 'belanja', 'riwayat', 'catatan',
  'saldo', 'anggaran', 'budget', 'tabungan', 'hutang', 'utang', 'piutang', 'dompet', 'rekening', 'kategori',
  'terbesar', 'terkecil', 'terbanyak', 'termahal', 'tertinggi', 'terakhir', 'terbaru',
  'jumlah', 'total', 'nominal', 'investasi', 'kekayaan', 'tagihan', 'cicilan',
]
const POSSESSIVE = new RegExp(`^(${BASE.join('|')})(ku|mu|nya)$`)

/* Kata perintah panjang (≥ 7 huruf) yang boleh diperbaiki bila selisihnya satu huruf. */
const COMMAND = [
  'transaksi', 'pengeluaran', 'pemasukan', 'pendapatan', 'terbesar', 'terakhir', 'terbaru', 'tertinggi', 'termahal',
  'anggaran', 'kategori', 'investasi', 'kekayaan', 'tabungan', 'kemarin', 'riwayat', 'catatan',
]

/* Bentuk lisan/singkatan → bentuk baku. */
const SPOKEN = {
  kemaren: 'kemarin', kmrn: 'kemarin', kemarinn: 'kemarin', brp: 'berapa', berapaa: 'berapa', brapa: 'berapa',
  yg: 'yang', bnyk: 'banyak', trx: 'transaksi', trsaksi: 'transaksi', transaksii: 'transaksi',
  lau: 'lalu', laluu: 'lalu',
}

/* Awal frasa waktu yang boleh didahului "ke" hasil salah dengar ("ke bulan lalu", "ke hari ini"). */
const TIME_HEAD = new Set(['bulan', 'minggu', 'pekan', 'tahun', 'hari', 'kuartal', 'triwulan', 'siklus'])
const bare = (w) => String(w ?? '').toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '')

/* "ter besar" → "terbesar": awalan ter/pe/meng yang terpisah dari kata dasarnya. */
const SPLIT = new Map([
  ['ter besar', 'terbesar'], ['ter akhir', 'terakhir'], ['ter baru', 'terbaru'], ['ter tinggi', 'tertinggi'],
  ['ter mahal', 'termahal'], ['pengeluar an', 'pengeluaran'], ['pemasuk an', 'pemasukan'],
])

/**
 * Ucapan → ucapan dengan ejaan yang bisa dibaca parser. Huruf besar/kecil dan angka dibiarkan.
 * @param {string} text
 * @param {{ keep?: Iterable<string> }} [opt] `keep`: kata milik pengguna (huruf kecil) yang tidak boleh diubah.
 */
export function normalizeAsk(text, { keep = [] } = {}) {
  const own = keep instanceof Set ? keep : new Set(keep)
  const raw = String(text ?? '').trim().split(/\s+/).filter(Boolean)
  const out = []
  for (let i = 0; i < raw.length; i += 1) {
    const w = raw[i]
    const k = bare(w)
    const next = bare(raw[i + 1])

    const pair = SPLIT.get(`${k} ${next}`)
    if (pair && !own.has(k) && !own.has(next)) { out.push(pair); i += 1; continue }
    /* "dibulan november" → "di bulan november" (spasi hilang dari pengenal suara). */
    const glued = /^(di|ke|dari|pada)(bulan|minggu|pekan|tahun|hari|kuartal|triwulan|siklus)$/.exec(k)
    if (glued && !own.has(k)) { out.push(glued[1], glued[2]); continue }
    if (k === 'ke' && next === 'marin') { out.push('kemarin'); i += 1; continue }
    /* "ke bulan lalu" → "bulan lalu": "ke" hanya serpihan, bukan kata kunci. */
    if (k === 'ke' && TIME_HEAD.has(next)) continue
    /* "bulan yang lalu" → "bulan lalu". */
    if (k === 'yang' && bare(raw[i + 1]) === 'lalu' && TIME_HEAD.has(bare(raw[i - 1]))) continue

    if (own.has(k)) { out.push(w); continue }

    /* "lau" hanya serpihan "lalu" setelah kata waktu; di tempat lain bisa kata lain. */
    if (k === 'lau' && !TIME_HEAD.has(bare(raw[i - 1]))) { out.push(w); continue }
    const spoken = SPOKEN[k]
    if (spoken) { out.push(spoken); continue }

    const m = POSSESSIVE.exec(k)
    if (m) { out.push(w.replace(/(ku|mu|nya)([^a-z0-9]*)$/i, '$2')); continue }

    if (k.length >= 7 && !COMMAND.includes(k)) {
      const fix = COMMAND.find((c) => Math.abs(c.length - k.length) <= 1 && lev(k, c, 1) <= 1)
      if (fix) { out.push(fix); continue }
    }
    out.push(w)
  }
  return out.join(' ')
}
