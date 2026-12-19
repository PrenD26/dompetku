import assert from 'node:assert/strict'
import { buatUsulan } from '../src/lib/finance/notifTx.js'
import { PAKET_BALAS } from '../src/lib/finance/notifBalas.js'
import { bacaCache, perluAi, siapkanAi, SUMBER_AI } from '../src/lib/finance/notifBalasAi.js'

/* Balasan notifikasi yang dipahami Avara AI. `node tests/test-notif-balas-ai.mjs` */
const T = { id: 'a-tunai', name: 'Tunai', kind: 'tunai' }
const BCA = { id: 'a-bca', name: 'BCA', kind: 'bank' }
const accounts = [T, BCA]
const categories = [{ id: 'c-kopi', name: 'Kopi', kind: 'pengeluaran' }]
const NOW = new Date(2026, 11, 19, 10, 21).getTime()
const item = (isi) => ({ id: `${PAKET_BALAS}|${NOW}|${isi}`, paket: PAKET_BALAS, judul: 'Catat cepat', isi, waktu: NOW })
const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) } }
const ctx = { accounts, categories, now: NOW + 60000 }

/* ketikan baku tidak butuh AI */
let { usulan } = buatUsulan([item('-9rb tunai kopi')], ctx)
assert.equal(perluAi(usulan[0]), false)
assert.equal(usulan[0].amount, 9000)

/* ketikan bebas gagal di parser lokal, jadi calon AI */
const bebas = item('kemarin beli kopi 2rb tunai')
;({ usulan } = buatUsulan([bebas], ctx))
assert.equal(perluAi(usulan[0]), true)
assert.equal(usulan[0].date, '2026-12-19')

/* AI dipanggil sekali dengan tanggal ketik sebagai "hari ini", hasilnya diingat */
const storage = mem()
let panggil = 0
let dikirim
const invoke = async (body) => {
  panggil++
  dikirim = body
  return { intent: 'transaction.create', kind: 'pengeluaran', amount: 2000, wallet_id: 'a-tunai', category_id: 'c-kopi', note: 'kopi', date_phrase: 'kemarin' }
}
assert.equal(await siapkanAi(usulan, { userId: 'u1', accounts, categories, invoke, storage }), 1)
assert.equal(panggil, 1)
assert.equal(dikirim.today, '2026-12-19')
assert.equal(dikirim.text, 'kemarin beli kopi 2rb tunai')
assert.ok(!('txs' in dikirim))

/* usulan kini terisi: nominal, wallet, kategori, tanggal kemarin, tetap usulan */
;({ usulan } = buatUsulan([bebas], { ...ctx, aiCache: bacaCache('u1', storage) }))
let u = usulan[0]
assert.equal(u.gagal, undefined)
assert.equal(u.ai, true)
assert.equal(u.sumber, SUMBER_AI)
assert.equal(u.kind, 'pengeluaran')
assert.equal(u.amount, 2000)
assert.equal(u.date, '2026-12-18')
assert.equal(u.bedaHari, true)
assert.equal(u.prefill.date, '2026-12-18')
assert.equal(u.prefill.accountId, 'a-tunai')
assert.equal(u.prefill.categoryId, 'c-kopi')
assert.equal(u.prefill.amount, 2000)
assert.match(u.prefill.hint, /kemarin beli kopi 2rb tunai/)

/* sudah diingat: tidak memanggil AI lagi, cache terpisah per pengguna */
assert.equal(await siapkanAi(usulan, { userId: 'u1', accounts, categories, invoke, storage }), 0)
assert.equal(panggil, 1)
assert.deepEqual(bacaCache('u2', storage), {})

/* wallet tidak disebut AI: pakai wallet cadangan (terakhir dipakai) */
const s2 = mem()
const tanpaWallet = async () => ({ intent: 'transaction.create', kind: 'pengeluaran', amount: 15000, note: 'bakso', date_phrase: '' })
const b2 = item('tadi jajan bakso 15rb')
;({ usulan } = buatUsulan([b2], ctx))
await siapkanAi(usulan, { userId: 'u', accounts, categories, invoke: tanpaWallet, storage: s2 })
u = buatUsulan([b2], { ...ctx, lastAccountId: 'a-bca', aiCache: bacaCache('u', s2) }).usulan[0]
assert.equal(u.prefill.accountId, 'a-bca')
assert.equal(u.date, '2026-12-19')
assert.equal(u.bedaHari, false)

/* gagal/offline/keluaran rusak: tidak diingat (dicoba lagi), usulan tetap "tidak terbaca" */
const s3 = mem()
const b3 = item('asdf qwer')
;({ usulan } = buatUsulan([b3], ctx))
assert.equal(await siapkanAi(usulan, { userId: 'u', accounts, categories, invoke: async () => { throw new Error('offline') }, storage: s3 }), 0)
assert.equal(await siapkanAi(usulan, { userId: 'u', accounts, categories, invoke: async () => ({ ngawur: true }), storage: s3 }), 0)
assert.deepEqual(bacaCache('u', s3), {})
u = buatUsulan([b3], { ...ctx, aiCache: bacaCache('u', s3) }).usulan[0]
assert.ok(u.gagal)
assert.equal(u.prefill.note, 'asdf qwer')

/* AI menjawab "bukan transaksi": diingat, tidak dipanggil ulang, tetap tidak terbaca */
const s4 = mem()
let n4 = 0
const tidak = async () => { n4++; return { intent: 'unsupported' } }
await siapkanAi(usulan, { userId: 'u', accounts, categories, invoke: tidak, storage: s4 })
await siapkanAi(usulan, { userId: 'u', accounts, categories, invoke: tidak, storage: s4 })
assert.equal(n4, 1)
assert.ok(buatUsulan([b3], { ...ctx, aiCache: bacaCache('u', s4) }).usulan[0].gagal)

/* AI mengarang nominal yang tidak ada di ketikan tetap dikoreksi/ditolak oleh validasi niat (nominal tak masuk akal) */
const s5 = mem()
const ngawur = async () => ({ intent: 'transaction.create', kind: 'pengeluaran', amount: 5, wallet_id: 'a-tunai', note: 'kopi' })
const b5 = item('kemarin kopi')
;({ usulan } = buatUsulan([b5], ctx))
await siapkanAi(usulan, { userId: 'u', accounts, categories, invoke: ngawur, storage: s5 })
u = buatUsulan([b5], { ...ctx, aiCache: bacaCache('u', s5) }).usulan[0]
assert.equal(u.amount, 0)
assert.equal(u.gagal, 'Nominal tidak terbaca')
assert.equal(u.prefill.amount, undefined)

/* tanpa invoke atau tanpa penyimpanan tidak error */
assert.equal(await siapkanAi(usulan, { userId: 'u', accounts, categories }), 0)

console.log('test-notif-balas-ai: ok')
