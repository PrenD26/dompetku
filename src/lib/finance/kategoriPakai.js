/* Pemakaian kategori: berapa transaksi dan kapan terakhir dipakai (tanpa React, bisa diuji di Node).

   Dipakai daftar Kategori di Kekayaan untuk keterangan "12 transaksi · terakhir 2 bulan lalu", urutan
   pemakaian, dan saran mengarsipkan kategori buatan yang sudah lama menganggur. Semua hitungan dari transaksi
   yang sudah dimuat aplikasi, tanpa query tambahan. */

const HARI = 86400000
const utc = (ymd) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd ?? ''))
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null
}
export const hariIni = (now = new Date()) => now.toLocaleDateString('en-CA')

/* Batas "menganggur": tidak dipakai selama ini (hari). */
export const HARI_MENGANGGUR = 90

/** txs → Map(String(category_id) → { count, last }) dengan `last` = tanggal terbaru (YYYY-MM-DD). */
export function pemakaian(txs = []) {
  const m = new Map()
  for (const t of txs ?? []) {
    if (t?.category_id == null) continue
    const k = String(t.category_id)
    const cur = m.get(k) ?? { count: 0, last: '' }
    cur.count += 1
    const d = String(t.occurred_on ?? '').slice(0, 10)
    if (d > cur.last) cur.last = d
    m.set(k, cur)
  }
  return m
}

/** Selisih hari antara dua tanggal YYYY-MM-DD (>= 0); null bila salah satunya tidak terbaca. */
export function selisihHari(dari, sampai) {
  const a = utc(dari)
  const b = utc(sampai)
  return a == null || b == null ? null : Math.max(0, Math.round((b - a) / HARI))
}

/** "hari ini", "kemarin", "5 hari lalu", "3 minggu lalu", "4 bulan lalu", "2 tahun lalu"; '' bila tak terbaca. */
export function terakhirLabel(last, today = hariIni()) {
  const d = selisihHari(last, today)
  if (d == null) return ''
  if (d === 0) return 'hari ini'
  if (d === 1) return 'kemarin'
  if (d < 14) return `${d} hari lalu`
  if (d < 60) return `${Math.floor(d / 7)} minggu lalu`
  if (d < 365) return `${Math.floor(d / 30)} bulan lalu`
  return `${Math.floor(d / 365)} tahun lalu`
}

/** Kategori buatan sendiri yang aktif dan menganggur: pernah dipakai tetapi terakhir sudah >= `hari` hari lalu,
 *  atau tidak pernah dipakai padahal dibuat >= `hari` hari lalu (butuh `created_at`; tanpa itu dilewati).
 *  Bawaan, sistem, dan arsip tidak pernah disarankan. Urut dari yang paling lama menganggur. */
export function menganggur(categories = [], usage = new Map(), today = hariIni(), hari = HARI_MENGANGGUR) {
  const out = []
  for (const c of categories ?? []) {
    if (!c || !c.user_id || c.sistem || c.archived_at) continue
    const u = usage.get(String(c.id))
    const ref = u?.count ? u.last : String(c.created_at ?? '').slice(0, 10)
    const d = selisihHari(ref, today)
    if (d != null && d >= hari) out.push({ category: c, days: d })
  }
  return out.sort((a, b) => b.days - a.days).map((x) => x.category)
}
