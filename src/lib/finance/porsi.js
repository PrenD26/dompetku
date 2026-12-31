/* Target porsi aset investasi (persen per jenis), disimpan di metadata akun (`avara_porsi`).
   Aset fisik tidak ikut. Fungsi murni. */
import { groupKeyOf } from './investasi.js'

export const JENIS_PORSI = ['saham', 'emas', 'reksadana', 'crypto', 'deposito', 'lainnya']
/* Selisih sekecil ini (poin persen) dianggap sudah pas. */
export const TOLERANSI = 2

const persen = (v) => Math.min(100, Math.max(0, Math.round(Number(v) || 0)))

export function bersihkanPorsi(target) {
  const out = {}
  for (const k of JENIS_PORSI) {
    const v = persen(target?.[k])
    if (v > 0) out[k] = v
  }
  return out
}

export const totalPorsi = (target) => Object.values(bersihkanPorsi(target)).reduce((s, v) => s + v, 0)

/* { total, rows: [{ k, value, target, actual, diff, status }] }. `diff` positif = perlu ditambah (rupiah)
   supaya pas pada total sekarang. */
export function hitungPorsi(holdings = [], target = {}) {
  const t = bersihkanPorsi(target)
  const value = {}
  for (const h of holdings) {
    const k = groupKeyOf(h)
    if (h.qty > 0 && JENIS_PORSI.includes(k)) value[k] = (value[k] ?? 0) + (Number(h.value) || 0)
  }
  const total = Object.values(value).reduce((s, v) => s + v, 0)
  const rows = JENIS_PORSI.filter((k) => t[k] || value[k]).map((k) => {
    const actual = total > 0 ? ((value[k] ?? 0) / total) * 100 : 0
    const want = t[k] ?? 0
    const status = Math.abs(actual - want) <= TOLERANSI ? 'pas' : actual < want ? 'kurang' : 'lebih'
    return { k, value: value[k] ?? 0, target: want, actual, diff: Math.round((want / 100) * total - (value[k] ?? 0)), status }
  }).sort((a, b) => b.target - a.target || b.actual - a.actual)
  return { total, rows }
}
