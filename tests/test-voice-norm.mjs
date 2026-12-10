/* Uji perapi ejaan ucapan dan pertanyaan transaksi yang dulu salah dibaca:
   `node tests/test-voice-norm.mjs` */
import assert from 'node:assert/strict'
import { normalizeAsk } from '../src/lib/chat/voiceNorm.js'
import { askVoice } from '../src/lib/chat/voiceAsk.js'
import { needsRapi } from '../src/lib/chat/voiceRapi.js'
import { bunyiCocok, nearWords } from '../src/lib/chat/voiceBunyi.js'
import { nearCandidates } from '../src/lib/chat/voicePick.js'
import { applyAliases, rememberAlias } from '../src/lib/chat/voiceAlias.js'
import { aliasRows } from '../src/lib/chat/voiceMemory.js'

/* Akhiran -ku/-mu/-nya hanya dibuang dari kata dasar yang dikenal. */
assert.equal(normalizeAsk('berapa banyak transaksiku bulan kemarin'), 'berapa banyak transaksi bulan kemarin')
assert.equal(normalizeAsk('apa transaksi terbesarku bulan kemarin'), 'apa transaksi terbesar bulan kemarin')
assert.equal(normalizeAsk('pengeluarannya berapa?'), 'pengeluaran berapa?')
assert.equal(normalizeAsk('beli buku 50rb'), 'beli buku 50rb')
assert.equal(normalizeAsk('hutang ke Budiku'), 'hutang ke Budiku')

/* Serpihan salah dengar di sekitar frasa waktu. */
/* "ke bulan lalu" → "bulan lalu": "ke" hanya serpihan, bukan kata kunci. */
assert.equal(normalizeAsk('transaksi ke marin'), 'transaksi kemarin')
assert.equal(normalizeAsk('transaksi terbesar ke bulan lalu'), 'transaksi terbesar bulan lalu')
assert.equal(normalizeAsk('transaksi terakhir dibulan november'), 'transaksi terakhir di bulan november')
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
    { id: 5, kind: 'pengeluaran', amount: 75000, occurred_on: '2026-12-03', category_id: 'c1', account_id: 'a1', note: 'Shopee' },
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


/* ---- Perapi lokal yang lebih lengkap ---- */
assert.equal(normalizeAsk('transaksih terbesar bulan lau'), 'transaksi terbesar bulan lalu')
assert.equal(normalizeAsk('brp transaksiku kemaren'), 'berapa transaksi kemarin')
assert.equal(normalizeAsk('pengeluar an bulan yang lalu'), 'pengeluaran bulan lalu')
assert.equal(normalizeAsk('berapa pengeluarn bulan ini'), 'berapa pengeluaran bulan ini')
/* Kata milik pengguna tidak disentuh. */
assert.equal(normalizeAsk('transaksih jago', { keep: ['transaksih'] }), 'transaksih jago')
/* "lau" di luar frasa waktu bukan "lalu". */
assert.equal(normalizeAsk('beli lau pauk'), 'beli lau pauk')

/* ---- "Dipahami sebagai" ---- */
{
  const a = askVoice('berapa banyak transaksiku bulan kemarin', CTX, NOW)
  assert.equal(a.understood, 'berapa banyak transaksi bulan kemarin')
  assert.equal(askVoice('berapa banyak transaksi bulan lalu', CTX, NOW).understood, undefined)
  const f = askVoice('kalau bulan ini?', CTX, NOW, { type: 'tx', kind: null, query: '', metric: 'count', period: 'bulan lalu' })
  assert.equal(f.understood, 'transaksi berapa bulan ini')
}

/* ---- Jawaban kosong yang jujur ---- */
{
  /* Salah dengar satu huruf sudah ditangkap pencarian toleran. */
  assert.equal(askVoice('berapa transaksi kopo bulan ini', CTX, NOW).value, '1 transaksi')

  /* Mirip bunyi tetapi jauh secara huruf ("sopy" ~ Shopee): tawarkan kata dari catatan, tiap pilihan sudah
     membawa jawabannya. */
  const a = askVoice('berapa transaksi sopy bulan ini', CTX, NOW)
  assert.equal(a.kind, 'clarify')
  assert.equal(a.heard, 'sopy')
  const shopee = a.options.find((o) => o.label === 'shopee')
  assert.ok(shopee, JSON.stringify(a.options.map((o) => o.label)))
  assert.equal(shopee.kind, 'term')
  assert.equal(shopee.answer.value, '1 transaksi')

  /* Ada di waktu lain: tawarkan "Semua waktu", bukan "Tidak ada" begitu saja. */
  const b = askVoice('berapa transaksi kopi bulan lalu', CTX, NOW)
  assert.equal(b.kind, 'clarify')
  assert.match(b.detail, /ada 1 di waktu lain/)
  assert.equal(b.options[0].kind, 'scope')
  assert.equal(b.options[0].answer.value, '1 transaksi')

  /* Tidak pernah ada dan tak ada yang mirip: katakan terus terang. */
  const c = askVoice('berapa transaksi starbucks bulan lalu', CTX, NOW)
  assert.equal(c.kind, undefined)
  assert.equal(c.value, 'Tidak ada')
  assert.match(c.detail, /tidak ada di catatanmu/)
}

/* ---- Wallet: mirip bunyi ---- */
{
  const ctx = { ...CTX, accounts: [{ id: 'a1', name: 'BCA', kind: 'bank', balance: 1000 }, { id: 'a2', name: 'Tunai', kind: 'tunai', balance: 5 }] }
  const a = askVoice('saldo bisi', ctx, NOW)
  assert.equal(a.kind, 'clarify')
  assert.equal(a.options[0].label, 'BCA')
}

/* ---- Kemiripan bunyi ---- */
assert.equal(bunyiCocok('bisi', 'BCA'), true)
assert.equal(bunyiCocok('beri', 'BRI'), true)
assert.equal(bunyiCocok('mandiri', 'BCA'), false)
assert.deepEqual(nearWords('sopy', ['shopee', 'makan']), ['shopee'])
{
  const acc = [{ name: 'BCA' }, { name: 'Jago' }, { name: 'GoPay' }, { name: 'Tunai' }]
  assert.equal(nearCandidates('be ce a', acc)[0].name, 'BCA')
  assert.equal(nearCandidates('go pay', acc)[0].name, 'GoPay')
  assert.equal(nearCandidates('xyz', acc).length, 0)
}

/* ---- Koreksi kata yang dipelajari (kind term) ---- */
{
  const map = rememberAlias({}, 'sopy', 'term', 'shopee')
  assert.equal(applyAliases('berapa transaksi sopy', map, {}).text, 'berapa transaksi shopee')
  assert.equal(applyAliases('berapa transaksi sopyx', map, {}).text, 'berapa transaksi sopyx')
  const row = aliasRows(map, {})[0]
  assert.deepEqual([row.heard, row.name, row.type, row.stale], ['sopy', 'shopee', 'Kata', false])
}

console.log('test-voice-norm: ok')
