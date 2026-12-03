/* Aturan kategori otomatis — fungsi murni, tanpa jaringan dan tanpa jam.

   Satu mesin untuk tiga jalur: impor e-statement, catat cepat, dan chat.
   Aturannya belajar dari transaksi yang SUDAH punya kategori: keterangan
   seperti "INDOMARET 1234" dinormalisasi menjadi token merchant, lalu
   kategori yang paling sering dipakai untuk merchant itu disarankan.

   Sengaja konservatif:
   - minimal `min` kemunculan (bawaan 2) sebelum sebuah aturan dipakai,
   - kategori harus dominan (>= 60% riwayat merchant itu) dan tidak seri,
   - saran hanya dipakai kalau satu aturan menang jelas; kalau seri, `null`.
   Lebih baik kategori kosong daripada kategori salah.

   Bentuk aturan sengaja JSON biasa supaya bisa disimpan di localStorage
   klien maupun dihitung ulang di Edge Function:
     { kind: 'pengeluaran', key: 'indomaret', categoryId: '...', count: 3 } */

/* Kata yang muncul di hampir semua mutasi dan tidak menunjukkan merchant. */
const NOISE = new Set([
  'dan', 'dengan', 'untuk', 'dari', 'pada', 'yang', 'ini', 'itu', 'via', 'ref', 'no', 'nomor',
  'trx', 'transaksi', 'transfer', 'pembayaran', 'pembelian', 'bayar', 'belanja', 'debit', 'kredit',
  'tanggal', 'tgl', 'idr', 'rp', 'fee', 'biaya', 'admin', 'kartu', 'rekening', 'akun', 'saldo',
  'qris', 'va', 'virtual', 'account', 'payment', 'purchase', 'transaction', 'the', 'and',
  'trsf', 'trf', 'tfr', 'tt', 'setor', 'tarik', 'tunai',
])

export const RULES_MIN = 2
const DOMINANCE = 0.6

/* Token merchant: huruf kecil, angka/referensi/tanggal dibuang. */
export function noteTokens(note) {
  return String(note ?? '')
    .toLowerCase()
    .replace(/\b\d[\d.,:/\\-]*\b/g, ' ')
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !NOISE.has(w))
}

/* Kunci merchant: token unik yang diurutkan supaya urutan kata tidak
   mengubah identitas ("INDOMARET JAKARTA" = "JAKARTA INDOMARET"). */
export function merchantKey(note) {
  return [...new Set(noteTokens(note))].sort().join(' ')
}

/* `txs`: [{ kind, note, category_id }]. → array aturan, terkuat lebih dulu. */
export function learnRules(txs = [], { min = RULES_MIN } = {}) {
  const groups = new Map()
  for (const t of txs) {
    if (!t || !t.category_id) continue
    if (t.kind !== 'pengeluaran' && t.kind !== 'pemasukan') continue
    const key = merchantKey(t.note)
    if (!key) continue
    const id = t.kind + '|' + key
    let g = groups.get(id)
    if (!g) groups.set(id, (g = { kind: t.kind, key, total: 0, byCat: new Map() }))
    g.total++
    g.byCat.set(t.category_id, (g.byCat.get(t.category_id) ?? 0) + 1)
  }

  const out = []
  for (const g of groups.values()) {
    const ranked = [...g.byCat].sort((a, b) => b[1] - a[1])
    const [categoryId, count] = ranked[0]
    const runnerUp = ranked[1]?.[1] ?? 0
    if (count < Math.max(1, min)) continue
    if (count <= runnerUp) continue
    if (count < g.total * DOMINANCE) continue
    out.push({ kind: g.kind, key: g.key, categoryId, count })
  }
  out.sort((a, b) => b.count - a.count)
  return out
}

/* Saran untuk satu keterangan. Aturan dengan kunci lebih panjang (lebih
   spesifik) menang; kalau dua kategori berbeda seri, hasilnya `null`. */
export function suggestCategory(note, kind, rules = []) {
  if (!note || !Array.isArray(rules) || !rules.length) return null
  const tokens = new Set(noteTokens(note))
  if (!tokens.size) return null

  const hits = []
  for (const r of rules) {
    if (!r || r.kind !== kind || !r.categoryId || !r.key) continue
    const parts = String(r.key).split(' ')
    if (!parts.length || !parts.every((p) => tokens.has(p))) continue
    hits.push({ categoryId: r.categoryId, score: parts.length * 1000 + (Number(r.count) || 0) })
  }
  if (!hits.length) return null

  hits.sort((a, b) => b.score - a.score)
  if (hits.length > 1 && hits[0].score === hits[1].score
    && hits[0].categoryId !== hits[1].categoryId) return null
  return hits[0].categoryId
}

/* Gabungkan aturan lama dan baru tanpa duplikat (kunci + jenis sama).
   Dipakai klien kalau ingin menyimpan hasil belajar antar sesi; jumlah
   kemunculan dijumlahkan supaya aturan yang sering menang. */
export function mergeRules(a = [], b = []) {
  const map = new Map()
  for (const r of [...a, ...b]) {
    if (!r?.key || !r?.kind || !r?.categoryId) continue
    const id = r.kind + '|' + r.key + '|' + r.categoryId
    const prev = map.get(id)
    if (prev) prev.count += Number(r.count) || 0
    else map.set(id, { kind: r.kind, key: r.key, categoryId: r.categoryId, count: Number(r.count) || 0 })
  }
  return [...map.values()].sort((x, y) => y.count - x.count)
}
