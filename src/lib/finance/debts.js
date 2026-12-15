/* Helper murni untuk Hutang & Piutang (tanpa React/Supabase, supaya bisa diuji
   lewat Node: `npm run test:debts`).

   Istilah: `piutang` = orang lain berhutang ke saya (uang saya keluar saat
   dicatat, masuk saat dilunasi); `hutang` = saya berhutang (kebalikannya). */

export const parseMoney = (value) => Math.round(Number(String(value ?? '').replace(/\./g, ''))) || 0

import { nextDate } from './recurring.js'
import { clock } from '../util/dates.js'

const pad = (n) => String(n).padStart(2, '0')

/* Tanggal LOKAL hari ini (YYYY-MM-DD). Dulu memakai `toISOString()` yang UTC,
   sehingga catatan yang dibuat antara 00.00 dan 07.00 WIB bertanggal kemarin. */
export const today = (now = new Date()) =>
  `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`

const parts = (iso) => {
  const [y, m, d] = String(iso ?? '').split('-').map(Number)
  return y && m && d ? { y, m, d } : null
}

/* "15 Des 2026". Teks mentah dikembalikan bila formatnya tidak dikenal. */
export const dueLabel = (iso) => {
  if (!iso) return ''
  const p = parts(iso)
  if (!p) return iso
  return new Date(p.y, p.m - 1, p.d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}

/* "15 Des" untuk baris daftar; tahun baru muncul bila bukan tahun ini. */
export const dueShort = (iso, now = new Date()) => {
  const p = parts(iso)
  if (!p) return iso ? String(iso) : ''
  const opts = p.y === now.getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' }
  return new Date(p.y, p.m - 1, p.d).toLocaleDateString('id-ID', opts)
}

export const isOverdue = (iso, now = new Date()) => {
  const p = parts(iso)
  if (!p) return false
  const t = new Date(now)
  t.setHours(0, 0, 0, 0)
  return new Date(p.y, p.m - 1, p.d) < t
}

/* Label + warna chip status. Jatuh tempo mengalahkan Sebagian/Belum lunas;
   Lunas mengalahkan semuanya. Kelas memakai token tema, bukan hex tetap. */
const CHIP = {
  paid: 'bg-[#E3F4EC] text-pos',
  late: 'bg-[var(--alert-bg)] text-neg',
  open: 'bg-[var(--chip)] text-brand-600',
}
export function statusChip(debt, now = new Date()) {
  if (debt.status === 'paid') return { key: 'paid', label: 'Lunas', cls: CHIP.paid }
  if (isUncollectible(debt)) return { key: 'uncollectible', label: 'Tak tertagih', cls: CHIP.open }
  if (isOverdue(debt.due_date, now)) return { key: 'late', label: 'Jatuh tempo', cls: CHIP.late }
  if (debt.status === 'partial') return { key: 'partial', label: 'Sebagian', cls: CHIP.open }
  return { key: 'open', label: 'Belum lunas', cls: CHIP.open }
}

export const typeText = (type) => (type === 'piutang' ? 'Piutang' : 'Hutang')

/* Baris kedua di daftar: "Pinjam modal · 15 Des", atau "Tanpa tenggat". */
export function subLine(debt, now = new Date()) {
  const next = dueOf(debt)
  const due = next ? (installmentOn(debt) ? `Cicilan ${dueShort(next, now)}` : dueShort(next, now)) : 'Tanpa tenggat'
  return debt.description ? `${debt.description} · ${due}` : due
}

/* Wallet yang tersentuh data ini: pencatatan awal + tiap pelunasan yang
   memengaruhi saldo. Dipakai dialog Hapus (teks) dan penghapusan (transaksi
   pembalik), jadi keduanya tidak pernah berbeda pendapat. */
export function cashWalletIds(debt, payments = []) {
  const ids = []
  if (debt.affects_cashflow && debt.wallet_id) ids.push(debt.wallet_id)
  for (const p of payments) if (p.affects_cashflow && p.wallet_id) ids.push(p.wallet_id)
  return [...new Set(ids)]
}

/* Kalimat konsekuensi di dialog Hapus: "Piutang ini dan 1 pelunasannya dihapus.
   Saldo Bank Neo dikembalikan lewat transaksi pembalik." */
export function deleteNote(debt, payments = [], wallets = []) {
  const n = payments.length
  const head = `${typeText(debt.type)} ini${n > 0 ? ` dan ${n} pelunasannya` : ''} dihapus.`
  const ids = cashWalletIds(debt, payments)
  if (ids.length === 0) return `${head} Tidak memengaruhi saldo wallet.`
  const names = ids.map((id) => wallets.find((w) => w.id === id)?.name).filter(Boolean)
  const who = ids.length === 1 && names.length === 1 ? `Saldo ${names[0]}` : 'Saldo wallet terkait'
  return `${head} ${who} dikembalikan lewat transaksi pembalik.`
}

/* Transaksi kas yang menyertai pencatatan/pelunasan/pembatalan. Jam diisi jam
   perangkat karena uangnya bergerak saat dicatat, bukan saat tanggal jatuh tempo. */
export const cashflowTx = ({ userId, walletId, kind, amount, note }) => ({
  id: crypto.randomUUID(),
  user_id: userId,
  kind,
  account_id: walletId,
  to_account_id: null,
  category_id: null,
  amount,
  note: note || null,
  occurred_on: today(),
  occurred_time: clock(),
})

/* ---- Cicilan, bunga, piutang tak tertagih (docs/peningkatan-kualitas.md, fase 4) ----------------------------------------
   Kolom opsional di `debts`; baris lama tanpa kolom itu dibaca sebagai hutang biasa, jadi data lama tidak berubah.

   - `installment_amount` + `installment_next` + `installment_day`: cicilan bulanan. `installment_next` = jatuh tempo
     cicilan berikutnya; tiap pelunasan memajukannya satu bulan per cicilan penuh yang terbayar.
   - `interest_rate` (% per bulan), `interest_from` (awal hitung), `interest_booked` (bunga yang sudah dibukukan dan belum dibayar).
     Bunga sederhana: sisa pokok x tarif x BULAN PENUH sejak `interest_from`. Pelunasan membayar bunga lebih dulu,
     sisanya mengurangi pokok. `remaining` tetap sisa POKOK; yang harus dibayar = `owed()`.
   - `uncollectible`: piutang yang dianggap tak tertagih. Catatannya tetap ada, tetapi tidak dihitung di kekayaan bersih. */

const num = (v) => Number(v) || 0
const toDate = (iso) => { const p = parts(iso); return p ? new Date(p.y, p.m - 1, p.d) : null }
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const lastDay = (y, m0) => new Date(y, m0 + 1, 0).getDate()

export const isUncollectible = (debt) => debt?.type === 'piutang' && debt?.uncollectible === true
export const rateOf = (debt) => Math.max(0, num(debt?.interest_rate))

/* Bulan penuh dari `from` sampai `now`; tanggal 29-31 dijepit ke akhir bulan pendek. */
export function wholeMonths(from, now = new Date()) {
  const p = parts(from)
  if (!p) return 0
  const y = now.getFullYear()
  const m0 = now.getMonth()
  let n = (y - p.y) * 12 + (m0 - (p.m - 1))
  if (now.getDate() < Math.min(p.d, lastDay(y, m0))) n -= 1
  return Math.max(0, n)
}

/* Tanggal `from` dimajukan `k` bulan (hari tetap, dijepit). */
export function addMonthsTo(from, k) {
  const p = parts(from)
  if (!p) return from
  const m0 = p.m - 1 + k
  const y = p.y + Math.floor(m0 / 12)
  const mm = ((m0 % 12) + 12) % 12
  return ymd(new Date(y, mm, Math.min(p.d, lastDay(y, mm))))
}

/* Bunga sampai `now`: `booked` (sudah dibukukan) + `running` (bulan penuh yang belum dibukukan). */
export function interestOf(debt, now = new Date()) {
  const booked = Math.max(0, num(debt?.interest_booked))
  if (!debt || debt.status === 'paid' || rateOf(debt) <= 0 || !debt.interest_from) return { booked, running: 0, total: booked }
  const running = Math.round(Math.max(0, num(debt.remaining)) * (rateOf(debt) / 100) * wholeMonths(debt.interest_from, now))
  return { booked, running, total: booked + running }
}

/* Yang masih harus dibayar: sisa pokok + bunga. 0 bila lunas. */
export const owed = (debt, now = new Date()) =>
  (debt?.status === 'paid' ? 0 : Math.max(0, num(debt?.remaining)) + interestOf(debt, now).total)

/* Bunga yang sudah jatuh dibukukan, anchor maju sebanyak bulan penuhnya. Dipakai pelunasan dan ubah tarif. */
export function settleInterest(debt, now = new Date()) {
  const { booked, running } = interestOf(debt, now)
  if (rateOf(debt) <= 0 || !debt?.interest_from) return { interest_booked: booked, interest_from: debt?.interest_from ?? null }
  return { interest_booked: booked + running, interest_from: addMonthsTo(debt.interest_from, wholeMonths(debt.interest_from, now)) }
}

export const installmentOn = (debt) => debt?.status !== 'paid' && num(debt?.installment_amount) > 0 && !!debt?.installment_next

/* Jatuh tempo yang dipakai pengingat: cicilan berikutnya bila ada jadwal, selain itu tanggal jatuh tempo. */
export const dueOf = (debt) => (installmentOn(debt) ? debt.installment_next : (debt?.due_date || ''))

/* Nominal yang diingatkan: satu cicilan (paling banyak sisa yang harus dibayar), atau seluruh sisa. */
export const dueAmount = (debt, now = new Date()) =>
  (installmentOn(debt) ? Math.min(num(debt.installment_amount), owed(debt, now)) : owed(debt, now))

/* Cicilan dari hari ini sampai `until` (YYYY-MM-DD), jumlah semuanya dijepit ke sisa yang harus dibayar.
   Cicilan yang sudah lewat dihitung satu kejadian hari ini (seperti jadwal berulang). */
export function installmentEvents(debt, today, until, now = new Date()) {
  if (!installmentOn(debt)) return []
  const cfg = { day_of_month: debt.installment_day || Number(String(debt.installment_next).slice(8, 10)) }
  let budget = owed(debt, now)
  const out = []
  let date = String(debt.installment_next).slice(0, 10)
  const step = Math.round(num(debt.installment_amount))
  if (date < today) {
    const amount = Math.min(step, budget)
    if (amount > 0) out.push({ date: today, amount, overdue: true })
    budget -= amount
  }
  for (let i = 0; i < 400 && date <= until && budget > 0; i++) {
    if (date >= today) {
      const amount = Math.min(step, budget)
      out.push({ date, amount, overdue: false })
      budget -= amount
    }
    date = nextDate(date, cfg)
  }
  return out
}

/* Hasil mencatat pelunasan `amount`: bunga dibayar lebih dulu, sisanya mengurangi pokok.
   `update` = kolom `debts` yang berubah; kolom cicilan/bunga hanya ikut bila hutangnya memakainya
   (klien tetap jalan di database yang belum dimigrasi). */
export function applyPayment(debt, amount, now = new Date()) {
  const amt = Math.max(0, Math.round(num(amount)))
  const s = settleInterest(debt, now)
  const interestPart = Math.min(amt, s.interest_booked)
  const principalPart = Math.min(amt - interestPart, Math.max(0, num(debt.remaining)))
  const remaining = Math.max(0, num(debt.remaining) - principalPart)
  const booked = s.interest_booked - interestPart
  const status = remaining === 0 && booked === 0 ? 'paid' : 'partial'
  const update = { remaining, status }
  if (rateOf(debt) > 0 || num(debt.interest_booked) > 0) {
    update.interest_booked = booked
    if (debt.interest_from) update.interest_from = s.interest_from
  }
  if (num(debt.installment_amount) > 0 && debt.installment_next) {
    const steps = status === 'paid' ? 0 : Math.floor(amt / num(debt.installment_amount))
    let next = String(debt.installment_next).slice(0, 10)
    const cfg = { day_of_month: debt.installment_day || Number(next.slice(8, 10)) }
    for (let i = 0; i < steps; i++) next = nextDate(next, cfg)
    update.installment_next = status === 'paid' ? null : next
  }
  return { remaining, status, interestPart, principalPart, update }
}
