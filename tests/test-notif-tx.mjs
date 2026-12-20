/* Usulan transaksi dari notifikasi tanpa browser: `node tests/test-notif-tx.mjs` */
import assert from 'node:assert/strict'
import { nominalDari, bacaItem, buatUsulan } from '../src/lib/finance/notifTx.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

const T0 = new Date(2026, 11, 18, 0, 15, 30).getTime()
const bayar = 'Pembayaran sebesar Rp18.020 dengan ShopeePay telah berhasil.'
const item = (id, paket, judul, isi, waktu = T0) => ({ id, paket, judul, isi, waktu })

check('nominal format Indonesia', () => {
  assert.equal(nominalDari('Rp18.020'), 18020)
  assert.equal(nominalDari('Rp 1.250.000,50'), 1250000)
  assert.equal(nominalDari('sebesar Rp.5.000.'), 5000)
  assert.equal(nominalDari('tanpa angka'), 0)
  assert.equal(nominalDari(null), 0)
})

check('pembayaran ShopeePay asli dikenali sebagai pengeluaran', () => {
  const r = bacaItem(item('a', 'com.shopeepay.id', bayar, bayar))
  assert.equal(r.kind, 'pengeluaran')
  assert.equal(r.amount, 18020)
})

check('tagihan SPayLater tanpa nominal dibuang', () => {
  const t = 'Selamat! Pembayaran tagihan SPayLater kamu telah diterima dan limit SPayLater kamu akan segera dikembalikan.'
  assert.equal(bacaItem(item('b', 'com.shopee.id', 'SPayLater', t)), null)
})

check('notifikasi kosong, promo, dan OTP dibuang', () => {
  assert.equal(bacaItem(item('c', 'com.shopee.id', null, null)), null)
  assert.equal(bacaItem(item('d', 'com.shopee.id', 'Promo', 'Cashback Rp50.000, pembayaran berhasil!')), null)
  assert.equal(bacaItem(item('e', 'com.shopeepay.id', 'Kode OTP', 'Kode verifikasi Rp12.000 berhasil')), null)
})

check('paket lain diabaikan', () => {
  assert.equal(bacaItem(item('f', 'com.whatsapp', bayar, bayar)), null)
})

check('arah ambigu atau tak dikenal dibuang', () => {
  assert.equal(bacaItem(item('g', 'com.shopeepay.id', 'Info', 'Saldo kamu Rp10.000 berhasil dimuat')), null)
  assert.equal(bacaItem(item('h', 'com.shopeepay.id', 'Info', 'Pembayaran diterima Rp5.000 berhasil')), null)
})

check('dana kembali dikenali sebagai pemasukan', () => {
  const r = bacaItem(item('i', 'com.shopeepay.id', 'Refund', 'Refund sebesar Rp25.000 berhasil dikembalikan ke ShopeePay.'))
  assert.equal(r.kind, 'pemasukan')
  assert.equal(r.amount, 25000)
})

check('notifikasi kembar dari dua paket digabung', () => {
  const items = [
    item('s|1', 'com.shopee.id', bayar, bayar, T0),
    item('p|1', 'com.shopeepay.id', bayar, bayar, T0 + 1000),
    item('x|1', 'com.shopee.id', null, null, T0),
  ]
  const { usulan, buang } = buatUsulan(items, { now: T0 + 60000 })
  assert.equal(usulan.length, 1)
  assert.deepEqual(usulan[0].ids, ['s|1', 'p|1'])
  assert.deepEqual(buang, ['x|1'])
  assert.equal(usulan[0].prefill.amount, 18020)
  assert.equal(usulan[0].prefill.date, '2026-12-18')
  assert.equal(usulan[0].prefill.time, '00:15')
  assert.equal('note' in usulan[0].prefill, false) // usulan ShopeePay tidak mengisi deskripsi
})

check('dua pembayaran sama yang berjauhan tetap dua usulan', () => {
  const items = [item('a', 'com.shopeepay.id', bayar, bayar, T0), item('b', 'com.shopeepay.id', bayar, bayar, T0 + 600000)]
  const { usulan } = buatUsulan(items, { now: T0 + 700000 })
  assert.equal(usulan.length, 2)
  assert.equal(usulan[0].key, 'b') // terbaru dulu
})

check('wallet bernama ShopeePay dipilihkan, selain itu dikosongkan', () => {
  const items = [item('a', 'com.shopeepay.id', bayar, bayar)]
  const ada = buatUsulan(items, { accounts: [{ id: 'w1', name: 'BCA' }, { id: 'w2', name: 'ShopeePay' }], now: T0 + 1000 })
  assert.equal(ada.usulan[0].prefill.accountId, 'w2')
  const tidak = buatUsulan(items, { accounts: [{ id: 'w1', name: 'BCA' }], now: T0 + 1000 })
  assert.equal('accountId' in tidak.usulan[0].prefill, false)
})

check('notifikasi basi (lebih dari 3 hari) dibuang', () => {
  const { usulan, buang } = buatUsulan([item('old', 'com.shopeepay.id', bayar, bayar, T0)], { now: T0 + 4 * 24 * 3600 * 1000 })
  assert.equal(usulan.length, 0)
  assert.deepEqual(buang, ['old'])
})

console.log(`${n} tes lolos`)
