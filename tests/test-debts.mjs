/* Uji helper Hutang & Piutang tanpa browser: `node tests/test-debts.mjs`. */
import {
  cashWalletIds, deleteNote, dueLabel, dueShort, isOverdue, parseMoney, statusChip, subLine, today,
} from '../src/lib/finance/debts.js'

let fails = 0
const eq = (a, b, label) => {
  const ok = JSON.stringify(a) === JSON.stringify(b)
  if (!ok) { fails++; console.log(`FAIL ${label}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`) }
  else console.log(`ok   ${label}`)
}

const NOW = new Date(2026, 10, 30, 10, 0, 0) // 30 Nov 2026

eq(parseMoney('2.000.000'), 2000000, 'parseMoney membuang titik ribuan')
eq(parseMoney(''), 0, 'parseMoney kosong = 0')
eq(parseMoney(undefined), 0, 'parseMoney undefined = 0')

/* 00.30 WIB = 17.30 UTC hari sebelumnya: tanggal harus tetap tanggal lokal. */
eq(today(new Date(2026, 10, 30, 0, 30)), '2026-11-30', 'today memakai tanggal lokal, bukan UTC')
eq(today(new Date(2026, 0, 5)), '2026-01-05', 'today memberi nol di depan')

eq(isOverdue('2026-11-29', NOW), true, 'kemarin = lewat')
eq(isOverdue('2026-11-30', NOW), false, 'hari ini belum lewat')
eq(isOverdue('', NOW), false, 'tanpa tanggal tidak lewat')
eq(isOverdue('bukan-tanggal', NOW), false, 'format salah tidak lewat')

eq(dueShort('2026-12-15', NOW), '15 Des', 'tahun ini tanpa tahun')
eq(dueShort('2027-01-02', NOW).endsWith('2027'), true, 'tahun lain menampilkan tahun')
eq(dueLabel('2026-12-15'), '15 Des 2026', 'dueLabel lengkap')
eq(dueLabel(''), '', 'dueLabel kosong')

eq(statusChip({ status: 'paid', due_date: '2020-01-01' }, NOW).label, 'Lunas', 'Lunas mengalahkan jatuh tempo')
eq(statusChip({ status: 'partial', due_date: '2026-11-01' }, NOW).label, 'Jatuh tempo', 'jatuh tempo mengalahkan sebagian')
eq(statusChip({ status: 'partial', due_date: '2026-12-15' }, NOW).label, 'Sebagian', 'sebagian')
eq(statusChip({ status: 'active', due_date: null }, NOW).label, 'Belum lunas', 'belum lunas')

eq(subLine({ description: 'Pinjam modal', due_date: '2026-12-15' }, NOW), 'Pinjam modal · 15 Des', 'subLine lengkap')
eq(subLine({ description: '', due_date: null }, NOW), 'Tanpa tenggat', 'subLine tanpa apa pun')
eq(subLine({ description: 'Arisan', due_date: null }, NOW), 'Arisan · Tanpa tenggat', 'subLine tanpa tanggal')

const wallets = [{ id: 'w1', name: 'Bank Neo' }, { id: 'w2', name: 'GoPay' }]
const budi = { type: 'piutang', affects_cashflow: true, wallet_id: 'w1' }
eq(cashWalletIds(budi, []), ['w1'], 'wallet dari pencatatan awal')
eq(cashWalletIds(budi, [{ affects_cashflow: true, wallet_id: 'w1' }]), ['w1'], 'wallet sama tidak ganda')
eq(cashWalletIds(budi, [{ affects_cashflow: true, wallet_id: 'w2' }]), ['w1', 'w2'], 'pelunasan di wallet lain ikut')
eq(cashWalletIds({ affects_cashflow: false, wallet_id: null }, [{ affects_cashflow: false, wallet_id: null }]), [], 'tanpa pengaruh kas')

eq(deleteNote(budi, [{ affects_cashflow: true, wallet_id: 'w1' }], wallets),
  'Piutang ini dan 1 pelunasannya dihapus. Saldo Bank Neo dikembalikan lewat transaksi pembalik.', 'teks dialog sesuai mockup')
eq(deleteNote(budi, [], wallets), 'Piutang ini dihapus. Saldo Bank Neo dikembalikan lewat transaksi pembalik.', 'tanpa pelunasan')
eq(deleteNote(budi, [{ affects_cashflow: true, wallet_id: 'w2' }], wallets),
  'Piutang ini dan 1 pelunasannya dihapus. Saldo wallet terkait dikembalikan lewat transaksi pembalik.', 'beberapa wallet')
eq(deleteNote({ type: 'hutang', affects_cashflow: false, wallet_id: null }, [], wallets),
  'Hutang ini dihapus. Tidak memengaruhi saldo wallet.', 'tanpa pengaruh kas')

if (fails) { console.log(`\n${fails} gagal`); process.exit(1) }
console.log('\nsemua lulus')
