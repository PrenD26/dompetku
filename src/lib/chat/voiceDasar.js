/* Pertanyaan suara: pembantu bersama (format rupiah, kata, label hari, hitung pengeluaran, minta klarifikasi). */

const nf = new Intl.NumberFormat('id-ID')
export const rp = (n) => 'Rp\u00A0' + nf.format(Math.round(Number(n) || 0))
/* Angka tanpa "Rp" supaya dibaca wajar oleh TTS ("2.500.000 rupiah"). */
export const say = (n) => nf.format(Math.round(Number(n) || 0)) + ' rupiah'
export const words = (s) => String(s ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
export const spendIn = (txs, cycle, categoryId = null) => {
  let total = 0
  let count = 0
  for (const t of txs) {
    if (t.kind !== 'pengeluaran' || !cycle.inCycle(t.occurred_on)) continue
    if (categoryId !== null && t.category_id !== categoryId) continue
    total += Number(t.amount)
    count += 1
  }
  return { total, count }
}
export const sumKind = (txs, period, kind) => {
  const test = period.test ?? period.inCycle
  let total = 0
  let count = 0
  for (const t of txs) {
    if (t.kind !== kind || !test(t.occurred_on)) continue
    total += Number(t.amount)
    count += 1
  }
  return { total, count }
}
export const pctChange = (cur, prev) => (prev > 0 ? Math.round(((cur - prev) / prev) * 100) : null)
export function describeChange(p) {
  if (p === null) return 'belum ada data bulan lalu'
  if (p === 0) return 'sama dengan bulan lalu'
  return `${p > 0 ? 'naik' : 'turun'} ${Math.abs(p)}% dari bulan lalu`
}
/* Chip klarifikasi. `options` membawa jawaban/prefill pilihan itu, jadi
   mengetuknya tidak menjalankan pencocokan nama lagi. */
export function clarify(title, heard, options) {
  return {
    kind: 'clarify',
    title,
    value: 'Maksudmu?',
    detail: `Terdengar "${heard}".`,
    speak: 'Maksudnya yang mana?',
    heard,
    options,
  }
}
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
export const dayLabel = (ymd) => {
  const [y, m, d] = String(ymd ?? '').slice(0, 10).split('-')
  if (!y || !m || !d) return String(ymd ?? '')
  return `${Number(d)} ${MONTHS[Number(m) - 1] ?? ''} ${y}`.trim()
}
/* Kosakata catatan pengguna (keterangan, nama kategori, nama wallet): kata → jumlah. Dipakai untuk
   membedakan "kata itu ada tetapi bukan di periode ini" dari "kata itu tidak pernah ada" (salah dengar). */
export function vocabOf(data) {
  const m = new Map()
  const add = (text) => { for (const w of words(text)) if (w.length >= 3 && !/^\d+$/.test(w)) m.set(w, (m.get(w) ?? 0) + 1) }
  for (const t of data.txs) add(t.note)
  for (const c of data.categories) if (!c.sistem) add(c.name)
  for (const a of data.accounts) add(a.name)
  return m
}
