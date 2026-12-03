/* Helper murni untuk Hutang & Piutang (tanpa React/Supabase, supaya bisa diuji
   lewat Node: `npm run test:debts`).

   Istilah: `piutang` = orang lain berhutang ke saya (uang saya keluar saat
   dicatat, masuk saat dilunasi); `hutang` = saya berhutang (kebalikannya). */

export const parseMoney = (value) => Math.round(Number(String(value ?? '').replace(/\./g, ''))) || 0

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
  if (isOverdue(debt.due_date, now)) return { key: 'late', label: 'Jatuh tempo', cls: CHIP.late }
  if (debt.status === 'partial') return { key: 'partial', label: 'Sebagian', cls: CHIP.open }
  return { key: 'open', label: 'Belum lunas', cls: CHIP.open }
}

export const typeText = (type) => (type === 'piutang' ? 'Piutang' : 'Hutang')

/* Baris kedua di daftar: "Pinjam modal · 15 Des", atau "Tanpa tenggat". */
export function subLine(debt, now = new Date()) {
  const due = debt.due_date ? dueShort(debt.due_date, now) : 'Tanpa tenggat'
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

/* Transaksi kas yang menyertai pencatatan/pelunasan/pembatalan. */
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
})
