/**
 * Hitung data ringkasan Avara Wrapped (Tahunan / Kuartalan)
 * dari daftar transaksi, kategori, dan total kekayaan.
 */
const BULAN_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]

function keTanggalKey(raw) {
  if (!raw) return ''
  return String(raw).slice(0, 10)
}

export function formatTglIndo(key) {
  if (!key || key.length < 10) return '-'
  const [y, m, d] = key.split('-')
  const idx = Number(m) - 1
  return `${Number(d)} ${BULAN_ID[idx] || m} ${y}`
}

export function computeWrappedStats(transactions = [], categories = [], year = new Date().getFullYear(), netWorthNow = 0) {
  const catMap = new Map()
  for (const c of categories) {
    if (c?.id != null) catMap.set(String(c.id), c.name || c.nama || 'Lainnya')
  }

  const txYear = transactions.filter((t) => {
    const d = keTanggalKey(t.date || t.tanggal || t.created_at)
    return d.startsWith(String(year))
  })

  const daysSet = new Set()
  const catCount = new Map()
  const daySpend = new Map()
  const monthAgg = new Map()
  let totalIncome = 0
  let totalExpense = 0

  for (const t of txYear) {
    const dayKey = keTanggalKey(t.date || t.tanggal || t.created_at)
    if (dayKey) daysSet.add(dayKey)
    const amount = Math.abs(Number(t.amount || t.nominal || 0))
    const tipe = String(t.type || t.tipe || '').toLowerCase()
    const isIncome = tipe === 'income' || tipe === 'masuk'
    const monthKey = dayKey.slice(0, 7)

    if (!monthAgg.has(monthKey)) monthAgg.set(monthKey, { income: 0, expense: 0 })
    const m = monthAgg.get(monthKey)

    if (isIncome) {
      totalIncome += amount
      m.income += amount
    } else {
      totalExpense += amount
      m.expense += amount
      daySpend.set(dayKey, (daySpend.get(dayKey) || 0) + amount)
      const cKey = String(t.category_id ?? t.category ?? 'lainnya')
      const cName = catMap.get(cKey) || (typeof t.category === 'string' ? t.category : 'Lainnya')
      catCount.set(cName, (catCount.get(cName) || 0) + 1)
    }
  }

  const totalExpTx = Array.from(catCount.values()).reduce((a, b) => a + b, 0) || 1
  const topCategories = Array.from(catCount.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name, count]) => ({
      name,
      count,
      pct: Math.round((count / totalExpTx) * 100),
    }))

  let biggestDay = { date: '-', amount: 0 }
  for (const [date, amount] of daySpend.entries()) {
    if (amount > biggestDay.amount) biggestDay = { date, amount }
  }

  let bestMonth = { key: '-', label: '-', surplus: 0, pct: 0 }
  for (const [key, val] of monthAgg.entries()) {
    const surplus = val.income - val.expense
    if (bestMonth.key === '-' || surplus > bestMonth.surplus) {
      const [, mm] = key.split('-')
      const pct = val.income > 0 ? Math.round((surplus / val.income) * 100) : 0
      bestMonth = {
        key,
        label: `${BULAN_ID[Number(mm) - 1] || mm} ${year}`,
        surplus,
        pct,
      }
    }
  }

  const netDelta = totalIncome - totalExpense
  const startEstimate = Math.max(0, netWorthNow - netDelta)
  const growthPct = startEstimate > 0 ? Number(((netDelta / startEstimate) * 100).toFixed(1)) : 0

  return {
    year,
    totalTx: txYear.length,
    activeDays: daysSet.size,
    topCategories,
    biggestDay: { ...biggestDay, label: formatTglIndo(biggestDay.date) },
    bestMonth,
    totalIncome,
    totalExpense,
    netWorthStart: startEstimate,
    netWorthEnd: netWorthNow,
    growthPct,
  }
}
