export const DEFAULT_CATS = {
  pemasukan: ['Setoran', 'Lainnya'],
  pengeluaran: ['Makan & Minum', 'Transportasi', 'Kesehatan', 'Tagihan', 'Lainnya'],
}
export const share = (s) => (s ? Number(s.deposits) - Number(s.spent) - Number(s.withdrawn) : 0)
export const when = (iso) =>
  new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })


export function targetInfo(group, balance) {
  if (!group.target_date) return null
  const t0 = new Date(new Date().toLocaleDateString('en-CA') + 'T00:00:00')
  const d = new Date(group.target_date + 'T00:00:00')
  const days = Math.round((d - t0) / 86400000)
  const left = group.target_amount ? Math.max(0, group.target_amount - balance) : 0
  const perMonth = days > 0 && left > 0 ? Math.ceil(left / Math.max(1, days / 30)) : 0
  return {
    days, left, perMonth,
    label: days > 0 ? `Sisa ${days} hari` : days === 0 ? 'Target hari ini' : `Terlewat ${-days} hari`,
    date: d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
  }
}