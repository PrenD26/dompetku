/* Uji kosakata suara bersama. `node tests/test-voice-kamus.mjs`. Tanpa jaringan dan tanpa AI. */

import { buildKamus, kamusStale, sharedCategory, votePayload, voteTerms, withLearn } from '../src/lib/chat/voiceKamus.js'

let fails = 0
const check = (ok, label, got) => {
  if (ok) console.log(`ok   ${label}`)
  else { fails++; console.log(`FAIL ${label}: ${JSON.stringify(got)}`) }
}
const eq = (a, b, label) => check(JSON.stringify(a) === JSON.stringify(b), label, a)

const TODAY = '2026-12-04'
const CTX = {
  accounts: [
    { id: 'a-tunai', name: 'Tunai', kind: 'tunai' },
    { id: 'a-bca', name: 'BCA', kind: 'bank' },
  ],
  categories: [
    { id: 'c-makan', name: 'Makan & Minum', kind: 'pengeluaran' },
    { id: 'c-trans', name: 'Transportasi', kind: 'pengeluaran' },
    { id: 'c-gaji', name: 'Gaji', kind: 'pemasukan' },
    { id: 'c-cicil', name: 'Cicilan Budi', kind: 'pengeluaran' },
  ],
  debts: [{ id: 'd1', contact_name: 'Budi' }],
}
const rows = [
  { term: 'kopi', kind: 'pengeluaran', category: 'makan minum', voters: 12 },
  { term: 'grab', kind: 'pengeluaran', category: 'transportasi', voters: 9 },
  { term: 'gajian', kind: 'pemasukan', category: 'gaji', voters: 7 },
  { term: 'ferosa', kind: 'pengeluaran', category: 'makan minum', voters: 6 },
  { term: 'ngopi', kind: 'pengeluaran', category: 'hiburan', voters: 5 },
  { term: 'ngopi', kind: 'pengeluaran', category: 'makan minum', voters: 5 },
  { term: 'aneh', kind: 'pengeluaran', category: 'rahasia pribadi', voters: 50 },
  { term: 'Bad1', kind: 'pengeluaran', category: 'makan minum', voters: 50 },
]
const K = buildKamus(rows, 1000)

// ---- membangun kosakata ----
check(!K.terms.aneh && !K.terms.Bad1, 'baris di luar kategori umum / kata tak valid dibuang', Object.keys(K.terms))
eq(K.terms.kopi, [{ kind: 'pengeluaran', cat: 'makan minum', n: 12 }], 'kopi → makan minum')
eq(buildKamus(null).terms, {}, 'null aman')
check(kamusStale(null) && kamusStale(K, 1000 + 25 * 3600e3) && !kamusStale(K, 1000 + 3600e3), 'kedaluwarsa 24 jam')

// ---- suara yang dikirim ----
eq(sharedCategory('Makan & Minum'), 'makan minum', 'nama kategori dibakukan')
eq(sharedCategory('Cicilan Budi'), '', 'kategori buatan sendiri tidak dibagikan')
const said = 'kemarin beli kopi 9000 di kafe ferosa pakai bca bayar budi'
const terms = voteTerms(said, CTX, TODAY)
eq(terms, ['kopi', 'kafe', 'ferosa'], 'kata layak saja: tanpa nominal, tanggal, wallet, kontak, pengisi')
check(voteTerms('x 9000', CTX, TODAY).length === 0 && voteTerms('', CTX, TODAY).length === 0, 'tidak ada kata layak')
check(voteTerms('aaa bbb ccc ddd eee fff ggg hhh iii jjj 9000', CTX, TODAY).length === 8, 'maksimal 8 kata')

const wl = withLearn({ kind: 'pengeluaran' }, said, CTX, TODAY)
eq(wl.learn.terms, terms, 'prefill membawa kata untuk suara')
check(wl.learn.key && withLearn({ a: 1 }, 'kopi', CTX, TODAY).learn === undefined, 'kalimat terlalu pendek → tanpa pola')
eq(withLearn({}, said, CTX, TODAY, { vote: false }).learn.terms, [], 'tanpa suara untuk pelajaran pribadi')

const pay = { kind: 'pengeluaran', category_id: 'c-makan', note: 'Kafe Ferosa' }
eq(votePayload(wl.learn, pay, CTX.categories), { p_terms: terms, p_kind: 'pengeluaran', p_category: 'makan minum' }, 'isi suara hanya kata + jenis + kategori baku')
check(votePayload(wl.learn, pay, CTX.categories, { share: false }) === null, 'dimatikan pengguna → tidak dikirim')
check(votePayload(wl.learn, { ...pay, category_id: 'c-cicil' }, CTX.categories) === null, 'kategori buatan sendiri → tidak dikirim')
check(votePayload(wl.learn, { ...pay, category_id: null }, CTX.categories) === null, 'tanpa kategori → tidak dikirim')
check(votePayload(wl.learn, { ...pay, kind: 'transfer' }, CTX.categories) === null, 'transfer → tidak dikirim')
check(votePayload({ key: 'x', terms: [] }, pay, CTX.categories) === null, 'tanpa kata → tidak dikirim')
check(!JSON.stringify(votePayload(wl.learn, pay, CTX.categories)).match(/9000|bca|Ferosa|Kafe/), 'tidak memuat nominal, wallet, atau catatan')

console.log(fails ? `\n${fails} gagal` : '\nsemua lulus')
process.exit(fails ? 1 : 0)
