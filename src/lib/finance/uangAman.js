/* Uang aman bukan saldo: hanya uang di wallet non-PayLater yang belum
   dialokasikan, dibatasi titik terendah proyeksi hingga akhir siklus. */
import { allocatedByWallet } from './goals.js'
import { forecast } from './cashflow.js'
import { kurangiTagihan } from './posTahunan.js'

const num = (v) => Number(v) || 0

export function uangAman({ accounts = [], goals = [], goalEntries = [], posLinks = {}, ...input }, now = new Date()) {
  const wallets = accounts.filter((a) => a.kind !== 'paylater' && !a.archived_at)
  const allocated = allocatedByWallet(goalEntries)
  const legacy = new Set(goals.filter((g) => g.account_id).map((g) => g.account_id))
  const cash = wallets.reduce((s, a) => s + num(a.balance), 0)
  const free = wallets.reduce((s, a) => s + (legacy.has(a.id) ? Math.min(0, num(a.balance)) : num(a.balance) - Math.max(0, num(allocated[a.id]))), 0)
  const recurring = kurangiTagihan(input.recurring, { goals, goalEntries, links: posLinks, walletIds: new Set(wallets.map((a) => a.id)) })
  const projection = forecast({ ...input, recurring, balance: free }, now)
  const low = projection.series.length ? projection.lowCycle : free
  const safe = Math.max(0, Math.floor(Math.min(free, low)))
  const days = Math.max(1, Number(input.cycle?.daysLeft) || 1)
  return { cash, free, reserved: cash - free, safe, daily: Math.floor(safe / days), projection }
}

export function simulatePurchase(plan, amount) {
  const price = Number(amount)
  if (!Number.isSafeInteger(price) || price <= 0) return null
  const low = Math.min(plan.free, plan.projection.series.length ? plan.projection.lowCycle : plan.free) - price
  return { price, low, safe: Math.max(0, Math.floor(low)), daily: Math.max(0, Math.floor(low / Math.max(1, plan.projection.series.length))), within: price <= plan.safe }
}
