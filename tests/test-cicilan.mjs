/* Uji cicilan, bunga, dan piutang tak tertagih (fase 4): `node tests/test-cicilan.mjs`. */
import {
  applyPayment, dueAmount, dueOf, installmentEvents, interestOf, owed, settleInterest, statusChip, wholeMonths,
} from '../src/lib/finance/debts.js'
import { debtTotals, netWorth } from '../src/lib/finance/networth.js'
import { forecast } from '../src/lib/finance/cashflow.js'
import { debtSplit } from '../src/lib/finance/tile.js'

let fails = 0
const eq = (a, b, label) => {
  const ok = JSON.stringify(a) === JSON.stringify(b)
  if (!ok) { fails++; console.log(`FAIL ${label}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`) }
  else console.log(`ok   ${label}`)
}

const NOW = new Date(2026, 11, 15, 10, 0, 0) // 15 Des 2026
const base = { id: 'h1', type: 'hutang', status: 'active', amount: 1000000, remaining: 1000000 }

/* Bunga sederhana: bulan penuh saja. */
eq(wholeMonths('2026-09-15', NOW), 3, '15 Sep ke 15 Des = 3 bulan penuh')
eq(wholeMonths('2026-09-16', NOW), 2, 'sehari kurang = belum genap')
eq(wholeMonths('2026-01-31', new Date(2026, 1, 28)), 1, 'tanggal 31 dijepit ke akhir Februari')
const bunga = { ...base, interest_rate: 2, interest_from: '2026-09-15' }
eq(interestOf(bunga, NOW), { booked: 0, running: 60000, total: 60000 }, '2% x 3 bulan x 1 juta = 60 ribu')
eq(owed(bunga, NOW), 1060000, 'owed = pokok + bunga')
eq(owed({ ...bunga, status: 'paid' }, NOW), 0, 'lunas = 0')
eq(owed(base, NOW), 1000000, 'tanpa bunga = sisa pokok (data lama utuh)')

/* Pelunasan membayar bunga dulu, sisanya pokok. */
const p1 = applyPayment(bunga, 100000, NOW)
eq([p1.interestPart, p1.principalPart, p1.remaining, p1.status], [60000, 40000, 960000, 'partial'], 'bayar 100 ribu: 60 bunga + 40 pokok')
eq([p1.update.interest_booked, p1.update.interest_from], [0, '2026-12-15'], 'anchor bunga maju ke bulan terakhir yang dihitung')
const p2 = applyPayment(bunga, 30000, NOW)
eq([p2.remaining, p2.update.interest_booked, p2.status], [1000000, 30000, 'partial'], 'bayar kurang dari bunga: bunga sisa dibukukan')
const p3 = applyPayment(bunga, 1060000, NOW)
eq([p3.remaining, p3.update.interest_booked, p3.status], [0, 0, 'paid'], 'bayar seluruhnya = lunas')
eq(applyPayment(base, 400000, NOW).update, { remaining: 600000, status: 'partial' }, 'hutang biasa: kolom baru tidak ikut dikirim')
eq(settleInterest(bunga, NOW), { interest_booked: 60000, interest_from: '2026-12-15' }, 'ubah tarif membukukan bunga berjalan')

/* Cicilan: jadwal, batas sisa, dan maju per cicilan penuh. */
const cicil = { ...base, amount: 900000, remaining: 900000, installment_amount: 400000, installment_next: '2026-12-20', installment_day: 20 }
eq(installmentEvents(cicil, '2026-12-15', '2027-02-28', NOW).map((e) => [e.date, e.amount]),
  [['2026-12-20', 400000], ['2027-01-20', 400000], ['2027-02-20', 100000]], 'cicilan terakhir dijepit ke sisa')
eq(installmentEvents({ ...cicil, installment_next: '2026-12-10' }, '2026-12-15', '2026-12-31', NOW).map((e) => [e.date, e.overdue]),
  [['2026-12-15', true]], 'cicilan lewat = satu kejadian hari ini')
eq([dueOf(cicil), dueAmount(cicil, NOW)], ['2026-12-20', 400000], 'pengingat memakai cicilan berikutnya')
eq(dueOf(base), '', 'tanpa tenggat tidak diingatkan')
eq(applyPayment(cicil, 400000, NOW).update.installment_next, '2027-01-20', 'bayar satu cicilan: maju satu bulan')
eq(applyPayment(cicil, 250000, NOW).update.installment_next, '2026-12-20', 'bayar kurang dari cicilan: tidak maju')
eq(applyPayment({ ...cicil, installment_day: 31, installment_next: '2027-01-31' }, 400000, NOW).update.installment_next, '2027-02-28', 'tanggal 31 dijepit ke akhir Februari')
eq(applyPayment(cicil, 900000, NOW).update.installment_next, null, 'lunas: jadwal selesai')

/* Prakiraan: cicilan menggantikan satu pelunasan sekaligus. */
const cycle = { start: '2026-12-01', end: '2027-01-24', inCycle: () => false }
const fc = forecast({ balance: 5000000, debts: [cicil, { ...base, id: 'h2', due_date: '2027-01-05', remaining: 200000, interest_rate: 1, interest_from: '2026-11-15', amount: 200000 }], cycle }, NOW)
eq(fc.events.map((e) => [e.date, e.amount]), [['2026-12-20', 400000], ['2027-01-05', 202000], ['2027-01-20', 400000]], 'cicilan per bulan + hutang bertenggat berikut bunga')

/* Piutang tak tertagih: keluar dari kekayaan bersih dan widget, catatan tetap ada. */
const piutang = { id: 'p1', type: 'piutang', status: 'active', amount: 500000, remaining: 500000 }
eq(debtTotals([piutang, { ...piutang, id: 'p2', uncollectible: true }, bunga], NOW), { receivable: 500000, payable: 1060000 }, 'tak tertagih tidak dihitung; bunga ikut hutang')
eq(netWorth(1000000, [{ ...piutang, uncollectible: true }]).net, 1000000, 'kekayaan bersih tanpa piutang tak tertagih')
eq(debtSplit([piutang, { ...piutang, id: 'p2', uncollectible: true }], NOW).piutang, { total: 500000, count: 1 }, 'widget tidak menghitungnya')
eq(statusChip({ ...piutang, uncollectible: true }, NOW).label, 'Tak tertagih', 'chip rincian')
eq(statusChip({ ...base, uncollectible: true }, NOW).label, 'Belum lunas', 'hanya piutang yang bisa tak tertagih')

if (fails) { console.log(`\n${fails} gagal`); process.exit(1) }
console.log('\nsemua lulus')
