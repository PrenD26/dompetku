/* Uji perapi ejaan ucapan dan pertanyaan transaksi yang dulu salah dibaca:
   `node tests/test-voice-norm.mjs` */
import assert from 'node:assert/strict'
import { normalizeAsk } from '../src/lib/chat/voiceNorm.js'
import { askVoice } from '../src/lib/chat/voiceAsk.js'
import { needsRapi } from '../src/lib/chat/voiceRapi.js'

/* Akhiran -ku/-mu/-nya hanya dibuang dari kata dasar yang dikenal. */
assert.equal(normalizeAsk('berapa banyak transaksiku bulan kemarin'), 'berapa banyak transaksi bulan kemarin')
assert.equal(normalizeAsk('apa transaksi terbesarku bulan kemarin'), 'apa transaksi terbesar bulan kemarin')
assert.equal(normalizeAsk('pengeluarannya berapa?'), 'pengeluaran berapa?')
assert.equal(normalizeAsk('beli buku 50rb'), 'beli buku 50rb')
assert.equal(normalizeAsk('hutang ke Budiku'), 'hutang ke Budiku')

/* Serpihan salah dengar di sekitar frasa waktu. */
assert.equal(normalizeAsk('transaksi ke marin'), 'transaksi kemarin')
assert.equal(normalizeAsk('transaksi terbesar ke bulan lalu'), 'transaksi terbesar bulan lalu')
assert.equal(normalizeAsk('transfer ke bca'), 'transfer ke bca')

const NOW = new Date(2026, 11, 10, 16, 50)
const CTX = {
  payday: 1,
  accounts: [{ id: 'a1', name: 'BCA', kind: 'bank' }],
  categories: [{ id: 'c1', name: 'Makanan', kind: 'pengeluaran' }, { id: 'c2', name: 'Gaji', kind: 'pemasukan' }],
  txs: [
    { id: 1, kind: 'pengeluaran', amount: 50000, occurred_on: '2026-11-05', category_id: 'c1', account_id: 'a1', note: 'Makan siang' },
    { id: 2, kind: 'pengeluaran', amount: 900000, occurred_on: '2026-11-12', category_id: 'c1', account_id: 'a1', note: 'Belanja bulanan' },
    { id: 3, kind: 'pemasukan', amount: 5000000, occurred_on: '2026-11-01', category_id: 'c2', account_id: 'a1', note: 'Gaji' },
    { id: 4, kind: 'pengeluaran', amount: 20000, occurred_on: '2026-12-02', category_id: 'c1', account_id: 'a1', note: 'Kopi' },
  ],
}

for (const q of [
  'berapa banyak transaksiku bulan kemarin',
  'berapa banyak transaksi bulan lalu',
  'berapa transaksi ke bulan lalu',
  'berapa jumlah transaksi aku bulan kemarin',
]) {
  const a = askVoice(q, CTX, NOW)
  assert.equal(a?.value, '3 transaksi', q)
}
for (const q of ['apa transaksi terbesarku bulan kemarin', 'transaksi terbesar ke bulan lalu', 'apa transaksi terbesar bulan kemarin']) {
  const a = askVoice(q, CTX, NOW)
  assert.equal(a?.value, 'Rp 5.000.000', q)
  assert.match(a.detail, /Gaji/, q)
}

/* Kata kunci sungguhan tetap dicari, dan yang tak ada tetap "Tidak ada". */
assert.equal(askVoice('berapa transaksi kopi bulan ini', CTX, NOW)?.value, '1 transaksi')
assert.equal(askVoice('berapa transaksi starbucks bulan lalu', CTX, NOW)?.value, 'Tidak ada')

/* Kalimat yang sudah jelas setelah dirapikan tidak perlu memanggil AI. */
assert.equal(needsRapi('berapa banyak transaksiku bulan kemarin'), false)
assert.equal(needsRapi('apa transaksi terbesarku bulan kemarin'), false)

console.log('test-voice-norm: ok')
