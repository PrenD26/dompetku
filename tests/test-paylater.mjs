/* Paylater tanpa browser: `node tests/test-paylater.mjs` */
import assert from 'node:assert/strict'
import {
  PAYLATER, isPaylater, tagihanOf, paylaterBill, cashTotal, cashAccounts, shownAmount, amountLabel,
  kurangSaldo, openingOf, isBayarTagihan, nextKind, paylaterRows, isPaylaterName,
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

console.log(`\n${n} tes lulus`)
