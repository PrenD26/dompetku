/* Bahan halaman menu Rencana (HP): angka ringkas, kategori yang perlu dilihat dulu, dan urutan tujuan.
   Semua fungsi murni, diuji di tests/test-rencana.mjs. */

/* Pecahan dengan koma desimal, nol di ujung dibuang: 1.50 → "1,5", 450.0 → "450". */
const dec = (v, digits) => v.toFixed(digits).replace(/\.?0+$/, '').replace('.', ',')

/* Nominal ringkas untuk baris daftar: 1450000 → "1,45 jt", 450000 → "450 rb", 2500000000 → "2,5 M".
   Di bawah seribu ditulis apa adanya. Negatif diberi tanda minus (−). */
export function ringkas(n) {
  const value = Number(n) || 0
  const v = Math.abs(value)
  const sign = value < 0 ? '−' : ''
  if (v >= 999995000) return `${sign}${dec(v / 1e9, 2)} M`
  if (v >= 999950) return `${sign}${dec(v / 1e6, 2)} jt`
  if (v >= 1000) return `${sign}${dec(v / 1e3, 1)} rb`
  return `${sign}${Math.round(v)}`
}

/* Penanda baris anggaran: 'bad' (sudah lewat batas), 'warn' (80% atau lebih), selain itu null. */
export const statusOf = (pct) => (pct >= 100 ? 'bad' : pct >= 80 ? 'warn' : null)

/* Kategori yang tampil di halaman utama: `rows` sudah terurut dari yang paling dekat/melewati batas,
   jadi cukup `limit` pertama. `alarming` = ada yang perlu perhatian (80% ke atas), menentukan judul bagian. */
export function topRows(rows = [], limit = 3) {
  return {
    shown: rows.slice(0, limit),
    alarming: rows.some((r) => r.pct >= 80),
  }
}

/* Sisa anggaran siklus ini dari total batas dan total terpakai.
   `perDay` = sisa dibagi hari yang tersisa (dibulatkan ke bawah), 0 bila sudah lewat. */
export function sisaSiklus(totalLimit, totalUsed, daysLeft) {
  const limit = Math.max(0, Number(totalLimit) || 0)
  const used = Math.max(0, Number(totalUsed) || 0)
  const left = limit - used
  const days = Math.max(1, Math.round(Number(daysLeft) || 1))
  return {
    left,
    over: left < 0,
    days,
    perDay: left > 0 ? Math.floor(left / days) : 0,
    pct: limit > 0 ? (used / limit) * 100 : 0,
  }
}

/* Urutan tujuan di halaman utama: yang belum tercapai dulu, tanggal target terdekat lebih dulu
   (tanpa tanggal di belakangnya), yang sudah tercapai paling akhir. Urutan asli dijaga untuk yang setara. */
export function orderGoals(goals = []) {
  const done = (g) => Number(g.target_amount) > 0 && (Number(g.saved) || 0) >= Number(g.target_amount)
  return goals
    .map((g, i) => ({ g, i }))
    .sort((a, b) => {
      const da = done(a.g) ? 1 : 0
      const db = done(b.g) ? 1 : 0
      if (da !== db) return da - db
      const ta = a.g.target_date || '9999-12-31'
      const tb = b.g.target_date || '9999-12-31'
      if (ta !== tb) return ta < tb ? -1 : 1
      return a.i - b.i
    })
    .map((x) => x.g)
}
