/* Logika murni untuk kartu kategori di Riwayat (tanpa React, bisa diuji di Node).

   Dua hal yang dihitung di sini:
   1. `segments` — pecahan proporsi untuk bar bertumpuk: beberapa kategori
      terbesar + satu potongan "Lainnya", supaya bar tetap terbaca walau ada
      belasan kategori.
   2. `withChange` — pembanding tiap kategori terhadap bulan lalu, lengkap
      dengan `topMover` (kategori yang paling berubah) untuk satu kalimat ringkas. */

const keyOf = (id) => String(id ?? '')

/* Berapa potongan yang digambar sebelum sisanya digabung jadi "Lainnya". */
export const MAX_SEGMENTS = 5

/* Perubahan di bawah ini dianggap "sama" supaya baris tidak penuh panah untuk
   selisih receh (mis. Rp500 dari Rp100.000). */
const SAME_BELOW_PCT = 5

/* rows: [{ category_id, name, total }] urut turun. Mengembalikan potongan dengan
   `share` 0–1 (belum dibulatkan, untuk lebar bar) dan `pct` bulat (untuk teks).
   Bila baris > MAX_SEGMENTS, sisanya digabung ke satu potongan `other: true`. */
export function segments(rows, total, max = MAX_SEGMENTS) {
  if (!(total > 0)) return []
  const live = rows.filter((r) => r.total > 0)
  const head = live.length > max ? live.slice(0, max - 1) : live
  const tail = live.length > max ? live.slice(max - 1) : []
  const out = head.map((r) => ({
    key: keyOf(r.category_id) + '|' + r.name,
    name: r.name,
    total: r.total,
    other: false,
  }))
  if (tail.length) {
    out.push({
      key: '__lainnya',
      name: 'Lainnya',
      total: tail.reduce((s, r) => s + r.total, 0),
      other: true,
      count: tail.length,
    })
  }
  return out.map((s) => ({ ...s, share: s.total / total, pct: Math.round((s.total / total) * 100) }))
}

/* prevMap: { [category_id]: total bulan lalu }. `prevTotal` = total semua
   kategori bulan lalu. Kalau bulan lalu kosong, TIDAK ada baris yang ditandai
   "baru": di bulan pertama pemakaian semuanya akan berlabel baru dan itu
   hanya noise.

   Hasilnya: tiap baris dapat `change` { type, diff, pct }.
   type: 'new' | 'up' | 'down' | 'same' | null (null = tidak ada pembanding). */
export function withChange(rows, prevMap = {}, prevTotal = 0) {
  const list = rows.map((r) => {
    if (!(prevTotal > 0)) return { ...r, change: { type: null, diff: 0, pct: 0 } }
    const before = Number(prevMap[keyOf(r.category_id)] ?? 0)
    if (before === 0) return { ...r, change: { type: r.total > 0 ? 'new' : null, diff: r.total, pct: 0 } }
    const diff = r.total - before
    const pct = Math.round((Math.abs(diff) / before) * 100)
    const type = diff === 0 || pct < SAME_BELOW_PCT ? 'same' : diff > 0 ? 'up' : 'down'
    return { ...r, change: { type, diff, pct } }
  })
  return list
}

/* Kategori dengan selisih rupiah terbesar (naik atau turun). Baris 'new' ikut
   dihitung karena kategori yang tiba-tiba muncul sering jadi penjelas utama.
   Null bila tidak ada yang berubah berarti. */
export function topMover(rows) {
  let best = null
  for (const r of rows) {
    const t = r.change?.type
    if (t !== 'up' && t !== 'down' && t !== 'new') continue
    if (!best || Math.abs(r.change.diff) > Math.abs(best.change.diff)) best = r
  }
  return best
}

/* Kalimat untuk pembaca layar dan tooltip bar. */
export function describeSegments(segs) {
  return segs.map((s) => `${s.name} ${s.pct}%`).join(', ')
}
