/* Peringatan anggaran 80% dan 100% (docs/peningkatan-kualitas.md, fase 5).

   Fungsi murni: dari anggaran (batas efektif) + belanja siklus, hasilkan peringatan yang BELUM pernah dikirim. Tiap
   kategori hanya diperingatkan sekali per tingkat per siklus (kunci `siklus:kategori:tingkat`), jadi membuka ulang
   aplikasi tidak mengulang notifikasi yang sama. Melewati 100% langsung menandai 80% juga sebagai terkirim. */

const LEVELS = [100, 80]

export function pendingAlerts({ budgets = [], spent = {}, categories = [], cycle, seen = [] } = {}) {
  if (!cycle?.start) return { alerts: [], keys: [] }
  const done = new Set(seen)
  const name = Object.fromEntries(categories.map((c) => [c.id, c.name]))
  /* Kategori arsip tidak tampil di daftar anggaran, jadi tidak boleh membunyikan peringatan yang tak bisa dilihat. */
  const arsip = new Set(categories.filter((c) => c.archived_at || c.sistem).map((c) => c.id))
  const alerts = []
  const keys = []
  for (const b of budgets) {
    if (arsip.has(b.category_id)) continue
    const limit = Number(b.amount) || 0
    const used = Number(spent[b.category_id]) || 0
    if (!(limit > 0) || !(used > 0)) continue
    const pct = (used / limit) * 100
    const hit = LEVELS.find((l) => pct >= l)
    if (!hit) continue
    const key = (l) => `${cycle.start}:${b.category_id}:${l}`
    const fresh = !done.has(key(hit))
    for (const l of LEVELS) if (pct >= l && !done.has(key(l))) keys.push(key(l))
    if (fresh) alerts.push({ category_id: b.category_id, name: name[b.category_id] ?? 'Kategori', level: hit, pct: Math.round(pct) })
  }
  /* Yang sudah lewat batas dulu, lalu yang paling tinggi persentasenya. */
  alerts.sort((a, b) => b.level - a.level || b.pct - a.pct)
  return { alerts, keys }
}

/** Satu kalimat untuk semua peringatan sekaligus (maksimal tiga nama). */
export function alertText(alerts) {
  if (!alerts.length) return ''
  const part = (a) => `${a.name} ${a.level >= 100 ? 'melewati batas' : `sudah ${a.pct}%`}`
  const head = alerts.slice(0, 3).map(part).join(', ')
  return alerts.length > 3 ? `${head}, dan ${alerts.length - 3} lainnya` : head
}

/** Siklus lama tidak perlu diingat: simpan hanya kunci siklus yang sedang berjalan. */
export const keepCurrent = (seen = [], cycleStart) => seen.filter((k) => k.startsWith(cycleStart + ':'))
