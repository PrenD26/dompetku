import assert from 'node:assert/strict'
import { buatUsulan } from '../src/lib/finance/notifTx.js'
import { PAKET_BALAS } from '../src/lib/finance/notifBalas.js'

/* Balasan notifikasi "Catat cepat" → usulan. `node tests/test-notif-balas.mjs` */
const T = { id: 'a-tunai', name: 'Tunai', kind: 'tunai' }
const BCA = { id: 'a-bca', name: 'BCA', kind: 'bank' }
const LAMA = { id: 'a-lama', name: 'Dana', kind: 'ewallet', archived_at: '2026-01-01' }
const accounts = [T, BCA, LAMA]
const categories = [
  { id: 'c-kopi', name: 'Kopi', kind: 'pengeluaran' },
  { id: 'c-gaji', name: 'Gaji', kind: 'pemasukan' },
  { id: 'c-arsip', name: 'Arsip', kind: 'pengeluaran', archived_at: '2026-01-01' },
]
const NOW = new Date(2026, 11, 19, 10, 21).getTime()
const item = (isi, extra = {}) => ({ id: `${PAKET_BALAS}|${NOW}|${isi}`, paket: PAKET_BALAS, judul: 'Catat cepat', isi, waktu: NOW, ...extra })
const satu = (isi, ctx = {}) => {
  const { usulan, buang } = buatUsulan([item(isi)], { accounts, categories, now: NOW + 60000, ...ctx })
  assert.deepEqual(buang, [])
  assert.equal(usulan.length, 1)
  return usulan[0]
}

/* contoh dari pengguna */
let u = satu('-5000 kopi tunai')
assert.equal(u.kind, 'pengeluaran')
assert.equal(u.amount, 5000)
assert.equal(u.prefill.accountId, 'a-tunai')
assert.equal(u.prefill.note, 'kopi')
assert.equal(u.gagal, undefined)
assert.equal(u.sumber, 'Balasan notifikasi')
assert.equal(u.date, '2026-12-19')
assert.equal(u.time, '10:21')
assert.deepEqual(u.ids, [item('-5000 kopi tunai').id])

/* pemasukan dan satuan nominal */
u = satu('+2jt gaji bca')
assert.equal(u.kind, 'pemasukan')
assert.equal(u.amount, 2000000)
assert.equal(u.prefill.accountId, 'a-bca')
u = satu('-6rb makan')
assert.equal(u.amount, 6000)

/* wallet tidak disebut: wallet terakhir, lalu Tunai, lalu yang pertama */
assert.equal(satu('-1000 parkir', { lastAccountId: 'a-bca' }).prefill.accountId, 'a-bca')
assert.equal(satu('-1000 parkir').prefill.accountId, 'a-tunai')
assert.equal(satu('-1000 parkir', { accounts: [BCA] }).prefill.accountId, 'a-bca')
/* wallet terarsip tidak dipakai sebagai wallet terakhir */
assert.equal(satu('-1000 parkir', { lastAccountId: 'a-lama' }).prefill.accountId, 'a-tunai')

/* kategori: nama utuh di catatan dipakai; kategori terarsip tidak */
assert.equal(satu('-5000 kopi tunai').prefill.categoryId, 'c-kopi')
assert.equal(satu('-5000 arsip tunai').prefill.categoryId, '')

/* teks yang tidak terbaca tidak dibuang: jadi usulan gagal yang bisa diisi manual */
u = satu('5000 kopi')
assert.equal(u.amount, 0)
assert.ok(u.gagal && !u.gagal.includes('\n'))
assert.equal(u.prefill.note, '5000 kopi')
assert.equal(u.prefill.amount, undefined)
assert.equal(u.catatan, '5000 kopi')
u = satu('-5000 kopi tunai', { accounts: [] })
assert.equal(u.amount, 0)
assert.ok(u.gagal)

/* balasan tidak pernah basi, notifikasi ShopeePay lama tetap dibuang */
const tuaId = 'shopee|1|1'
const { usulan, buang } = buatUsulan([
  item('-5000 kopi tunai', { waktu: NOW - 20 * 24 * 3600 * 1000, id: 'avara-balas|tua|1' }),
  { id: tuaId, paket: 'com.shopee.id', judul: 'ShopeePay', isi: 'Pembayaran sebesar Rp18.020 dengan ShopeePay telah berhasil.', waktu: NOW - 20 * 24 * 3600 * 1000 },
], { accounts, categories, now: NOW })
assert.equal(usulan.length, 1)
assert.equal(usulan[0].amount, 5000)
assert.deepEqual(buang, [tuaId])

/* campur dengan notifikasi ShopeePay: urut terbaru dulu, masing-masing id sendiri */
const campur = buatUsulan([
  { id: 'shopee|2|2', paket: 'com.shopee.id', judul: 'ShopeePay', isi: 'Pembayaran sebesar Rp18.020 dengan ShopeePay telah berhasil.', waktu: NOW - 5000 },
  item('-5000 kopi tunai'),
], { accounts, categories, now: NOW + 1000 })
assert.deepEqual(campur.usulan.map((x) => x.amount), [5000, 18020])
assert.deepEqual(campur.buang, [])

/* teks kosong dibuang; item tanpa id diabaikan */
const kosong = buatUsulan([item('   ', { id: 'avara-balas|k|1' }), { paket: PAKET_BALAS, isi: '-5000 x', waktu: NOW }], { accounts, categories, now: NOW })
assert.equal(kosong.usulan.length, 0)
assert.deepEqual(kosong.buang, ['avara-balas|k|1'])

/* minus tipografis dari papan ketik ponsel */
assert.equal(satu('\u22125000 kopi tunai').amount, 5000)

console.log('test-notif-balas: OK')
