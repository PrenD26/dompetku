/* Pos tahunan: jadwal pengeluaran tahunan yang dicicil lewat tujuan tabungan.
   Kaitannya { [idJadwal]: idTujuan } disimpan di metadata akun (`avara_pos`), jadi tidak butuh kolom baru.
   Semua fungsi di sini murni. */
import { cadenceOf } from './recurring.js'
import { targetInfo } from '../data/groups.js'

const num = (v) => Number(v) || 0

/* Jatuh tempo yang lebih jauh dari ini sesudah target tujuan berarti tagihannya sudah maju ke periode
   berikutnya. Selisih kecil (tanggal jadwal digeser) tidak dianggap periode baru. */
const BATAS_PERIODE = 180 * 86400000

export const periodeLewat = (goal, item) =>
  Boolean(goal?.target_date && item?.next_due) && new Date(item.next_due) - new Date(goal.target_date) > BATAS_PERIODE

export const jadwalTahunan = (recurring = []) => recurring
  .filter((r) => r && r.active !== false && r.kind === 'pengeluaran' && num(r.amount) > 0 && cadenceOf(r).freq === 'tahunan')
  .sort((a, b) => String(a.next_due).localeCompare(String(b.next_due)))

/* Satu baris per jadwal tahunan. `status`: belum (belum punya pos), nabung, siap, lewat (periode baru). */
export function daftarPos({ recurring = [], goals = [], links = {}, categories = [] } = {}) {
  const nama = Object.fromEntries(categories.map((c) => [c.id, c.name]))
  return jadwalTahunan(recurring).map((item) => {
    const goal = goals.find((g) => g.id === links?.[item.id]) ?? null
    const amount = num(item.amount)
    const saved = num(goal?.saved)
    const lewat = periodeLewat(goal, item)
    const status = !goal ? 'belum' : lewat ? 'lewat' : saved >= amount ? 'siap' : 'nabung'
    const info = targetInfo({ target_date: item.next_due, target_amount: amount }, goal && !lewat ? saved : 0)
    /* Jatuh tempo sudah dekat (kurang dari sebulan): seluruh sisanya perlu disiapkan sekarang. */
    const perBulan = status === 'siap' || status === 'lewat' ? 0 : info?.perMonth || Math.max(0, amount - saved)
    return {
      item, goal, amount, saved, status, perBulan,
      label: String(item.note || nama[item.category_id] || 'Tagihan tahunan').slice(0, 60),
    }
  })
}

/* Untuk Uang Aman: dana pos yang sudah disisihkan tidak ditagih lagi dari uang bebas. Hanya alokasi di
   wallet yang dihitung Uang Aman (`walletIds`) yang mengurangi tagihan. */
export function kurangiTagihan(recurring = [], { goals = [], goalEntries = [], links = {}, walletIds = new Set() } = {}) {
  return recurring.map((item) => {
    const goal = goals.find((g) => g.id === links?.[item.id])
    if (!goal || goal.account_id || periodeLewat(goal, item)) return item
    const saved = goalEntries
      .filter((e) => e.goal_id === goal.id && walletIds.has(e.account_id))
      .reduce((s, e) => s + num(e.amount), 0)
    return saved > 0 ? { ...item, amount: Math.max(0, num(item.amount) - saved) } : item
  })
}
