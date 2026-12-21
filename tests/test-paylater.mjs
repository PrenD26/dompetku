/* Paylater tanpa browser: `node tests/test-paylater.mjs` */
import assert from 'node:assert/strict'
import {
  PAYLATER, isPaylater, tagihanOf, paylaterBill, cashTotal, cashAccounts, shownAmount, amountLabel,
  kurangSaldo, openingOf, isBayarTagihan, nextKind, paylaterRows, isPaylaterName,
  dayOk, limitOf, sisaLimit, paylaterDue, bisaJadiPaylater,
} from '../src/lib/finance/paylater.js'
import { walletKind } from '../src/lib/util/walletLogo.js'
import { kartuGaya } from '../src/lib/finance/walletKartu.js'
import { groupWallets } from '../src/lib/finance/wealthGroups.js'
import { netWorth } from '../src/lib/finance/networth.js'
import { WALLET_KIND, rupiah } from '../src/lib/util/format.js'
import { parseWalletDraft } from '../src/lib/util/walletDraft.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const w = (id, kind, balance) => ({ id, name: id, kind, balance })

const BCA = w('BCA', 'bank', 1_000_000)
const OVO = w('OVO', 'ewallet', 200_000)
const CASH = w('Tunai', 'tunai', 50_000)
const SPL = w('SPayLater', PAYLATER, -300_000)
const KRD = w('Kredivo', PAYLATER, -100_000)
const LUNAS = w('GoPayLater', PAYLATER, 0)
const LEBIH = w('Akulaku', PAYLATER, 25_000)
const all = [BCA, OVO, CASH, SPL, KRD, LUNAS, LEBIH]

check('isPaylater hanya untuk jenis paylater', () => {
  assert.equal(isPaylater(SPL), true)
  assert.equal(isPaylater(BCA), false)
  assert.equal(isPaylater(null), false)
  assert.equal(isPaylater({}), false)
})

check('tagihan = saldo minus wallet paylater, tidak pernah negatif', () => {
  assert.equal(tagihanOf(SPL), 300_000)
  assert.equal(tagihanOf(LUNAS), 0)
  assert.equal(tagihanOf(LEBIH), 0)
  assert.equal(tagihanOf(w('x', 'bank', -500)), 0, 'wallet bukan paylater yang minus bukan tagihan')
  assert.equal(tagihanOf({ kind: PAYLATER, balance: '-1500' }), 1500, 'saldo berupa teks dari database')
  assert.equal(paylaterBill(all), 400_000)
  assert.equal(paylaterBill([]), 0)
  assert.equal(paylaterBill(undefined), 0)
})

check('saldo uang dipegang tidak memuat tagihan, kelebihan bayar ikut', () => {
  assert.equal(cashTotal(all), 1_000_000 + 200_000 + 50_000 + 25_000)
  assert.equal(cashTotal([SPL]), 0)
  assert.equal(cashTotal([]), 0)
})

check('kekayaan bersih sama dengan jumlah semua saldo (tidak berubah dari sebelum paylater)', () => {
  const sumAll = all.reduce((s, a) => s + a.balance, 0)
  const invest = 500_000
  const wealthTotal = cashTotal(all) + invest - paylaterBill(all)
  assert.equal(wealthTotal, sumAll + invest, 'dasar yang sama dengan grafik harian database')
  const debts = [{ type: 'hutang', remaining: 100_000, status: 'open' }]
  assert.equal(netWorth(wealthTotal, debts).net, sumAll + invest - 100_000)
})

check('angka tampil: tagihan positif untuk paylater, saldo untuk lain', () => {
  assert.equal(shownAmount(SPL), 300_000)
  assert.equal(shownAmount(BCA), 1_000_000)
  assert.equal(shownAmount(LEBIH), -25_000, 'kelebihan bayar tampil minus')
  assert.equal(amountLabel(SPL), 'Tagihan')
  assert.equal(amountLabel(BCA), 'Saldo')
  assert.equal(amountLabel(undefined), 'Saldo')
})

check('paylater tidak pernah saldo kurang, wallet biasa tetap', () => {
  assert.equal(kurangSaldo(SPL, 5_000_000), false)
  assert.equal(kurangSaldo(BCA, 1_000_001), true)
  assert.equal(kurangSaldo(BCA, 1_000_000), false)
  assert.equal(kurangSaldo(undefined, 10), false)
  assert.equal(kurangSaldo(BCA, '2000000'), true)
})

check('saldo awal paylater disimpan minus, jenis lain apa adanya', () => {
  assert.equal(openingOf(PAYLATER, 500_000), -500_000)
  assert.equal(openingOf(PAYLATER, -500_000), -500_000, 'tidak pernah berbalik jadi plus')
  assert.equal(openingOf(PAYLATER, 0) === 0, true)
  assert.equal(openingOf('bank', 150_000), 150_000)
  assert.equal(openingOf('ewallet', ''), 0)
})

check('transfer ke paylater dari wallet biasa = bayar tagihan', () => {
  assert.equal(isBayarTagihan(BCA, SPL), true)
  assert.equal(isBayarTagihan(SPL, BCA), false)
  assert.equal(isBayarTagihan(SPL, KRD), false)
  assert.equal(isBayarTagihan(BCA, OVO), false)
  assert.equal(isBayarTagihan(BCA, undefined), false)
})

check('ketukan jenis berputar bank → e-wallet → paylater → bank', () => {
  assert.equal(nextKind('bank'), 'ewallet')
  assert.equal(nextKind('ewallet'), PAYLATER)
  assert.equal(nextKind(PAYLATER), 'bank')
  assert.equal(nextKind('tunai'), 'ewallet', 'tunai tetap jadi e-wallet seperti dulu')
  assert.equal(nextKind('aneh'), 'ewallet')
})

check('cashAccounts membuang paylater saja', () => {
  assert.deepEqual(cashAccounts(all).map((a) => a.id), ['BCA', 'OVO', 'Tunai'])
  assert.deepEqual(cashAccounts(undefined), [])
})

check('baris tagihan: hanya yang berutang, terbesar dulu', () => {
  const rows = paylaterRows(all)
  assert.deepEqual(rows.map((r) => [r.id, r.amount]), [['SPayLater', 300_000], ['Kredivo', 100_000]])
  assert.deepEqual(paylaterRows([BCA, LUNAS]), [])
})

check('nama paylater dan kartu kredit dikenali', () => {
  for (const name of ['SPayLater', 'Shopee PayLater', 'GoPay Later', 'GoPayLater', 'Traveloka PayLater', 'Kredivo', 'Akulaku', 'Atome',
    'BCA Kartu Kredit', 'kartu kredit mandiri', 'Credit Card BNI', 'Indodana Paylater']) {
    assert.equal(isPaylaterName(name), true, name)
    assert.equal(walletKind(name), PAYLATER, name)
  }
})

check('nama biasa tidak salah dikira paylater', () => {
  for (const name of ['BCA', 'GoPay', 'OVO', 'ShopeePay', 'DANA', 'Dompet', 'Tabungan Darurat', 'Dana Darurat', 'Bayar Cicilan', 'Kredit Rumah', '']) {
    assert.equal(isPaylaterName(name), false, name)
    assert.notEqual(walletKind(name), PAYLATER, name)
  }
  assert.equal(walletKind('GoPay'), 'ewallet')
  assert.equal(walletKind('BCA'), 'bank')
})

check('draf wallet: nama paylater langsung berjenis paylater, bisa ditimpa', () => {
  const [a, b, c] = parseWalletDraft('SPayLater 500rb, BCA, OVO')
  assert.equal(a.kind, PAYLATER)
  assert.equal(a.opening, 500_000)
  assert.equal(b.kind, 'bank')
  assert.equal(c.kind, 'ewallet')
  const [d] = parseWalletDraft('SPayLater', { over: { spaylater: { kind: 'ewallet' } } })
  assert.equal(d.kind, 'ewallet')
})

check('label jenis dan gaya kartu', () => {
  assert.equal(WALLET_KIND.paylater, 'Paylater')
  assert.equal(kartuGaya(SPL), 'ewallet')
  assert.equal(kartuGaya(BCA), 'bank')
})

check('rincian Total Kekayaan: daftar saldo wallet tanpa paylater', () => {
  const groups = groupWallets(all)
  const ids = groups.flatMap((g) => g.items.map((i) => i.id))
  assert.deepEqual(ids.sort(), ['BCA', 'OVO', 'Tunai'])
  assert.equal(groups.reduce((s, g) => s + g.total, 0), 1_250_000)
})

check('rupiah menampilkan angka minus dengan tanda', () => {
  assert.match(rupiah(-25_000), /-|−/)
})

check('alur lengkap: belanja paylater lalu bayar tagihan', () => {
  // saldo = awal + efek transaksi (aturan account_balances): belanja = pengeluaran, bayar = transfer masuk
  let bca = 1_000_000
  let spl = 0
  const accounts = () => [w('BCA', 'bank', bca), w('SPayLater', PAYLATER, spl)]
  spl -= 200_000 // belanja Rp200.000 lewat paylater
  assert.equal(cashTotal(accounts()), 1_000_000, 'uang tunai tidak berkurang saat belanja')
  assert.equal(paylaterBill(accounts()), 200_000, 'tagihan bertambah')
  assert.equal(cashTotal(accounts()) - paylaterBill(accounts()), 800_000)
  bca -= 200_000 // bayar tagihan dari BCA
  spl += 200_000 // transfer masuk ke paylater
  assert.equal(paylaterBill(accounts()), 0, 'tagihan lunas')
  assert.equal(cashTotal(accounts()), 800_000, 'uang berkurang baru saat bayar tagihan')
})

/* ---- Tagihan dan limit (fase 2) ---- */
const pl = (id, balance, extra = {}) => ({ id, name: id, kind: PAYLATER, balance, ...extra })
const buy = (account_id, occurred_on, amount, extra = {}) => ({ account_id, occurred_on, amount, kind: 'pengeluaran', ...extra })

check('dayOk: hanya tanggal 1-31, kosong berarti tidak diatur', () => {
  assert.equal(dayOk('15'), 15)
  assert.equal(dayOk(31), 31)
  for (const v of ['', null, undefined, 0, '0', 32, '32', 'abc', -3]) assert.equal(dayOk(v), null, String(v))
})

check('sisa limit = limit - tagihan, tidak pernah negatif, null tanpa limit', () => {
  assert.equal(limitOf(pl('a', -1, { limit_kredit: '1000000' })), 1_000_000)
  assert.equal(sisaLimit(pl('a', -300_000, { limit_kredit: 1_000_000 })), 700_000)
  assert.equal(sisaLimit(pl('a', -1_200_000, { limit_kredit: 1_000_000 })), 0)
  assert.equal(sisaLimit(pl('a', -300_000)), null)
  assert.equal(sisaLimit(pl('a', -300_000, { limit_kredit: 0 })), null)
  assert.equal(sisaLimit({ ...BCA, limit_kredit: 5_000_000 }), null, 'bukan paylater')
})

check('baris tagihan memuat jatuh tempo dan sisa limit di keterangan', () => {
  const [row] = paylaterRows([pl('SPL', -300_000, { tagihan_tempo: 15, limit_kredit: 1_000_000 })], (v) => `Rp${v}`)
  assert.equal(row.sub, 'Belum dibayar \u00B7 Jatuh tempo tgl 15 \u00B7 Sisa limit Rp700000')
  const [plain] = paylaterRows([pl('SPL', -300_000)])
  assert.equal(plain.sub, 'Belum dibayar')
})

check('jatuh tempo berikutnya: bulan ini bila belum lewat, hari ini ikut, selain itu bulan depan', () => {
  const a = [pl('A', -300_000, { tagihan_tempo: 15 })]
  assert.deepEqual(paylaterDue(a, [], '2026-12-10').map((d) => [d.date, d.days, d.amount]), [['2026-12-15', 5, 300_000]])
  assert.equal(paylaterDue(a, [], '2026-12-15')[0].date, '2026-12-15')
  assert.equal(paylaterDue(a, [], '2026-12-15')[0].days, 0)
  assert.equal(paylaterDue(a, [], '2026-12-16')[0].date, '2027-01-15')
})

check('tanggal 31 menyesuaikan bulan pendek', () => {
  const a = [pl('A', -100_000, { tagihan_tempo: 31 })]
  assert.equal(paylaterDue(a, [], '2027-02-10')[0].date, '2027-02-28')
  assert.equal(paylaterDue(a, [], '2026-12-10')[0].date, '2026-12-31')
})

check('tanpa tanggal tempo, tanpa tagihan, atau bukan paylater: tidak ada jadwal', () => {
  assert.deepEqual(paylaterDue([pl('A', -300_000)], [], '2026-12-10'), [])
  assert.deepEqual(paylaterDue([pl('A', 0, { tagihan_tempo: 15 })], [], '2026-12-10'), [])
  assert.deepEqual(paylaterDue([pl('A', 50_000, { tagihan_tempo: 15 })], [], '2026-12-10'), [])
  assert.deepEqual(paylaterDue([{ ...BCA, balance: -5000, tagihan_tempo: 15 }], [], '2026-12-10'), [])
  assert.deepEqual(paylaterDue([pl('A', -300_000, { tagihan_tempo: 99 })], [], '2026-12-10'), [])
  assert.deepEqual(paylaterDue([pl('A', -300_000, { tagihan_tempo: 15 })], [], ''), [])
})

check('tanggal cetak sudah lewat: belanja sesudahnya tidak ikut tagihan yang jatuh tempo', () => {
  /* cetak 25, tempo 15, hari ini 10 Des: tagihan yang jatuh tempo 15 Des dicetak 25 Nov. */
  const a = [pl('A', -500_000, { tagihan_cetak: 25, tagihan_tempo: 15 })]
  const txs = [
    buy('A', '2026-11-20', 200_000), // sebelum cetak: ikut tagihan 15 Des
    buy('A', '2026-12-01', 100_000), // sesudah cetak: tagihan Januari
    buy('A', '2026-12-05', 200_000),
    buy('B', '2026-12-06', 999_000), // wallet lain
    { account_id: 'A', occurred_on: '2026-12-07', amount: 999_000, kind: 'transfer' },
  ]
  const [d] = paylaterDue(a, txs, '2026-12-10')
  assert.equal(d.date, '2026-12-15')
  assert.equal(d.amount, 200_000)
})

check('tanggal cetak belum tiba: seluruh tagihan berjalan jatuh pada tempo itu', () => {
  /* cetak 5, tempo 25, hari ini 3 Des: tagihan 25 Des dicetak 5 Des (belum tiba). */
  const a = [pl('A', -300_000, { tagihan_cetak: 5, tagihan_tempo: 25 })]
  assert.equal(paylaterDue(a, [buy('A', '2026-12-02', 50_000)], '2026-12-03')[0].amount, 300_000)
  /* hari ini 10 Des: sudah lewat cetak, belanja 8 Des masuk tagihan Januari. */
  assert.equal(paylaterDue(a, [buy('A', '2026-12-08', 80_000)], '2026-12-10')[0].amount, 220_000)
})

check('semua utang terjadi sesudah cetak: tidak ada tagihan di jatuh tempo ini', () => {
  const a = [pl('A', -80_000, { tagihan_cetak: 5, tagihan_tempo: 25 })]
  assert.deepEqual(paylaterDue(a, [buy('A', '2026-12-08', 80_000)], '2026-12-10'), [])
})

check('urutan jadwal: paling dekat dulu', () => {
  const a = [pl('A', -100_000, { tagihan_tempo: 25 }), pl('B', -200_000, { tagihan_tempo: 12 })]
  assert.deepEqual(paylaterDue(a, [], '2026-12-10').map((d) => d.id), ['B', 'A'])
})

check('wallet bersaldo positif tidak bisa dijadikan Paylater; nol atau minus bisa', () => {
  const r = bisaJadiPaylater({ name: 'GoPay', balance: 75000 })
  assert.equal(r.ok, false)
  assert.match(r.reason, /GoPay masih Rp.*75\.000/)
  assert.equal(bisaJadiPaylater({ name: 'GoPay', balance: 0 }).ok, true)
  assert.equal(bisaJadiPaylater({ name: 'GoPay', balance: -300000 }).ok, true)
  assert.equal(bisaJadiPaylater(null).ok, true)
})

console.log(`\n${n} tes lulus`)
