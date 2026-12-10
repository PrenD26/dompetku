/* Perapi ejaan ucapan tanpa AI: memperbaiki salah dengar dan bentuk bahasa lisan yang membuat pertanyaan
   gagal dikenali, SEBELUM parser pertanyaan (`askVoice`) membacanya. Berjalan di HP, gratis, dan tetap
   bekerja saat offline atau saat Avara AI dimatikan atau terlambat.

   Dua hal yang dibereskan:
   - akhiran milik/penunjuk pada kata kunci pertanyaan: "transaksiku" → "transaksi",
     "terbesarku" → "terbesar", "pengeluarannya" → "pengeluaran". Tanpa ini kata itu dianggap
     NAMA transaksi dan pencarian berakhir "Tidak ada transaksi "transaksiku"".
   - serpihan pengenal suara di sekitar frasa waktu: "ke marin" → "kemarin", dan "ke" yang menempel di
     depan "bulan lalu" ("transaksi terbesar ke bulan lalu") dibuang.

   Murni (tanpa React/DOM/jaringan): `node tests/test-voice-norm.mjs`. */

/* Kata dasar yang boleh kehilangan akhiran -ku/-mu/-nya. Sengaja daftar tertutup: "buku", "tahu",
   "kamu", "itunya" dan nama orang tidak boleh ikut terpotong. */
const BASE = [
  'transaksi', 'pengeluaran', 'pemasukan', 'pendapatan', 'belanja', 'riwayat', 'catatan',
  'saldo', 'anggaran', 'budget', 'tabungan', 'hutang', 'utang', 'piutang', 'dompet', 'rekening', 'kategori',
  'terbesar', 'terkecil', 'terbanyak', 'termahal', 'tertinggi', 'terakhir', 'terbaru',
  'jumlah', 'total', 'nominal', 'investasi', 'kekayaan', 'tagihan', 'cicilan',
]
const POSSESSIVE = new RegExp(`^(${BASE.join('|')})(ku|mu|nya)$`)

/* Awal frasa waktu yang boleh didahului "ke" hasil salah dengar ("ke bulan lalu", "ke hari ini"). */
const TIME_HEAD = new Set(['bulan', 'minggu', 'pekan', 'tahun', 'hari', 'kuartal', 'triwulan', 'siklus'])

/** Ucapan → ucapan dengan ejaan yang bisa dibaca parser. Huruf besar/kecil dan angka dibiarkan. */
export function normalizeAsk(text) {
  const raw = String(text ?? '').trim().split(/\s+/).filter(Boolean)
  const out = []
  for (let i = 0; i < raw.length; i += 1) {
    const w = raw[i]
    const k = w.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '')
    const next = (raw[i + 1] ?? '').toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '')

    /* "ke marin" → "kemarin" */
    if (k === 'ke' && next === 'marin') { out.push('kemarin'); i += 1; continue }
    /* "ke bulan lalu" → "bulan lalu": "ke" hanya serpihan, bukan kata kunci. */
    if (k === 'ke' && TIME_HEAD.has(next)) continue

    const m = POSSESSIVE.exec(k)
    out.push(m ? w.replace(/(ku|mu|nya)([^a-z0-9]*)$/i, '$2') : w)
  }
  return out.join(' ')
}
