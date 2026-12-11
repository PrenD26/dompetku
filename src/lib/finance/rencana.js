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
    limit,
    used,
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

/* Keterangan di bawah nama kategori pada kartu "Perlu perhatian dulu":
   lewat batas → "Lewat Rp 250 rb" (merah), 80% ke atas → "Hampir habis · sisa 300 rb" (kuning),
   selain itu "Aman · sisa 350 rb" (polos). `tone` = 'bad' | 'warn' | 'ok'. */
export function rowNote({ used, limit }) {
  const over = (Number(used) || 0) - (Number(limit) || 0)
  const st = statusOf(limit > 0 ? ((Number(used) || 0) / limit) * 100 : 0)
  if (st === 'bad') return { tone: 'bad', text: over > 0 ? `Lewat Rp ${ringkas(over)}` : 'Anggaran habis' }
  const left = ringkas(-over)
  return st === 'warn'
    ? { tone: 'warn', text: `Hampir habis · sisa ${left}` }
    : { tone: 'ok', text: `Aman · sisa ${left}` }
}

/* Pil status di kartu sisa anggaran. `sisa` = hasil `sisaSiklus`; `perDay` sudah berupa teks rupiah.
   Lewat batas → merah, 80% ke atas → kuning, selain itu hijau "Aman Rp 123.157/hari". */
export function sisaPill(sisa, perDay) {
  if (sisa.over || sisa.pct >= 100) return { tone: 'bad', text: 'Lewat batas siklus ini' }
  return statusOf(sisa.pct) === 'warn'
    ? { tone: 'warn', text: `Hati-hati ${perDay}/hari` }
    : { tone: 'ok', text: `Aman ${perDay}/hari` }
}

/* Keterangan tujuan tabungan: "Rp 3,1 jt dari 5 jt · 51 hari lagi". `days` = sisa hari ke tanggal target
   (null bila tujuan tanpa tanggal). Tujuan yang sudah tercapai ditulis "tercapai", bukan sisa hari. */
export function goalNote({ saved, target, days = null }) {
  const base = `Rp ${ringkas(saved)} dari ${ringkas(target)}`
  if (Number(target) > 0 && (Number(saved) || 0) >= Number(target)) return `${base} · tercapai`
  if (days == null) return base
  if (days > 0) return `${base} · ${days} hari lagi`
  return days === 0 ? `${base} · target hari ini` : `${base} · terlewat ${-days} hari`
}

/* Persen progres tujuan untuk tampilan: dibulatkan, tapi tidak pernah "100%" sebelum benar-benar tercapai. */
export function goalPct(saved, target) {
  const t = Number(target) || 0
  if (t <= 0) return 0
  /* Kali 100 dulu baru dibagi: 1,15 jt dari 2 jt tepat 57,5 (bukan 57,4999…) dan dibulatkan ke 58. */
  const raw = ((Number(saved) || 0) * 100) / t
  return raw >= 100 ? 100 : Math.min(99, Math.round(raw))
}

/* Ukuran huruf angka besar menurut panjang tulisannya, supaya angka panjang (mis. "Rp 123.400.000") tidak
   melewati kartu. `tiers` = [[panjangMaks, kelas], ...] dari yang terbesar; yang terakhir dipakai bila lebih panjang. */
export function fitSize(text, tiers) {
  const len = String(text ?? '').length
  for (const [max, cls] of tiers) if (len <= max) return cls
  return tiers[tiers.length - 1][1]
}
