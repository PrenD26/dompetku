/* Uji belajar peran kata: kalimat berbeda tetap dipahami di HP tanpa AI.
   `node tests/test-voice-words.mjs`. Tanpa jaringan, tanpa AI, tanpa localStorage. */

import { buildKamus, voteTerms } from '../src/lib/chat/voiceKamus.js'
import { guessLocal, MAX_WORDS, rememberWords, wordCount } from '../src/lib/chat/voiceWords.js'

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
  ],
}
const g = (text, src = {}, ctx = CTX) => guessLocal(text, src, ctx, TODAY)
const P = (r) => r?.prefill

// ---- tanpa belajar apa pun: kata kunci bawaan + parser ----
let r = P(g('aku beli eskrim momoyo 25 ribu pake bca', { wake: true }))
check(r && r.kind === 'pengeluaran' && r.amount === 25000 && r.accountId === 'a-bca' && r.note === 'Eskrim momoyo', 'beli → pengeluaran, nominal, wallet, catatan bersih', r)
r = P(g('aku habis 20rb buat beli bensin pake tunai', { wake: true }))
check(r && r.kind === 'pengeluaran' && r.amount === 20000 && r.accountId === 'a-tunai' && r.note === 'Bensin', 'kalimat lain: habis/beli → pengeluaran, catatan "Bensin"', r)
r = P(g('kemarin terima gaji 5 juta masuk bca', { wake: true }))
check(r && r.kind === 'pemasukan' && r.amount === 5000000 && r.date === '2026-12-03', 'terima gaji → pemasukan + tanggal', r)

// ---- kapan TIDAK menebak ----
check(g('kopi di ferosa 12 ribu pake bca', { wake: true }) === null, 'tanpa kata penentu jenis → AI')
check(g('beli kopi gaji 9000', { wake: true }) === null, 'jenis bertentangan → AI')
check(g('beli kopi di ferosa', { wake: true }) === null, 'tanpa nominal → AI')
check(g('pindah saldo beli bca 50000', { wake: true }) === null, 'kata pindah/transfer → AI')
check(g('minggu lalu beli kopi 9000', { wake: true }) === null, 'tanggal bukan satu hari → AI')
check(g('beli eskrim 25 ribu pake qris bca', { wake: true }, { ...CTX, accounts: [...CTX.accounts, { id: 'a-qris', name: 'QRIS', kind: 'ewallet' }] }) === null, 'parser menolak (dua wallet) → AI')

// ---- tanpa "Hai Avara": hanya bila aman ----
check(P(g('beli kopi di ferosa 9000 pake bca')) !== undefined && g('beli kopi di ferosa 9000 pake bca') !== null, 'kata jenis di awal kalimat → boleh tanpa Hai Avara')
check(g('transaksi saya beli kopi kemarin 9000') === null, 'kata jenis bukan di awal, tanpa pelajaran → tetap pencarian (mode ketat)')
check(g('transaksi saya beli kopi kemarin 9000', { anywhere: true }) !== null, 'mode longgar (Dashboard, tanpa Hai Avara): kata jenis di mana pun cukup')
check(g('transaksi kopi kemarin 9000', { anywhere: true }) === null, 'mode longgar tetap butuh kata jenis')

// ---- belajar dari kalimat yang disimpan ----
const said1 = 'beli kopi di ferosa pakai bca 12 ribu'
let words = rememberWords(null, voteTerms(said1, CTX, TODAY), 'pengeluaran', 'c-makan')
eq(wordCount(words) > 0, true, 'kata tersimpan')
// "kopi" baru sekali disimpan: kategori sudah dipakai, jenis belum jadi petunjuk (butuh 2x)
r = P(g('kopi susu 15 ribu pake bca', { words }))
check(r == null, 'jenis dari satu simpanan belum cukup sebagai petunjuk', r)
r = P(g('aku beli kopi susu 15 ribu pake bca', { words }))
check(r && r.categoryId === 'c-makan', 'kopi → kategori milikmu sejak simpanan pertama', r)
words = rememberWords(words, voteTerms('kopi hitam 9 ribu tunai', CTX, TODAY), 'pengeluaran', 'c-makan')
r = P(g('kopi susu 15 ribu pake bca', { words }))
check(r && r.kind === 'pengeluaran' && r.categoryId === 'c-makan', 'setelah dua kali, "kopi" cukup sebagai petunjuk jenis tanpa kata kerja', r)
r = P(g('bensin 20rb tunai', { words: rememberWords(rememberWords(words, ['bensin'], 'pengeluaran', 'c-trans'), ['bensin'], 'pengeluaran', 'c-trans') }))
check(r && r.categoryId === 'c-trans' && r.accountId === 'a-tunai', 'kata baru yang diajarkan dua kali bekerja tanpa kata kerja', r)

// ---- koreksi mengubah yang dipelajari ----
let w2 = rememberWords(null, ['kopi', 'kafe'], 'pengeluaran', 'c-makan')
w2 = rememberWords(w2, ['kopi'], 'pengeluaran', 'c-trans')
w2 = rememberWords(w2, ['kopi'], 'pengeluaran', 'c-trans')
eq(P(g('aku beli kopi 9000', { words: w2 }))?.categoryId, 'c-trans', 'kategori yang lebih sering dipakai menang')
const tie = rememberWords(rememberWords(null, ['kopi'], 'pengeluaran', 'c-makan'), ['kopi'], 'pengeluaran', 'c-trans')
check(P(g('aku beli kopi 9000', { words: tie }))?.categoryId === '', 'seri → kosong, bukan tebakan', P(g('aku beli kopi 9000', { words: tie })))
const gone = P(g('aku beli kopi 9000', { words: rememberWords(null, ['kopi'], 'pengeluaran', 'c-hilang') }))
check(gone && gone.categoryId === '', 'kategori yang sudah dihapus dilewati', gone)

// ---- pemasukan yang diajarkan menimpa dugaan ----
let inc = rememberWords(null, ['arisan'], 'pemasukan', 'c-gaji')
inc = rememberWords(inc, ['arisan'], 'pemasukan', 'c-gaji')
r = P(g('arisan 300 ribu masuk bca', { words: inc }))
check(r && r.kind === 'pemasukan' && r.categoryId === 'c-gaji', 'kata pemasukan yang dipelajari', r)
let mixed = rememberWords(null, ['arisan'], 'pemasukan', null)
mixed = rememberWords(mixed, ['arisan'], 'pengeluaran', null)
check(g('arisan 300 ribu masuk bca', { words: mixed }) === null, 'kata dengan jenis campur bukan petunjuk', g('arisan 300 ribu masuk bca', { words: mixed }))

// ---- kosakata bersama ikut membantu ----
const K = buildKamus([{ term: 'ngopi', kind: 'pengeluaran', category: 'makan minum', voters: 9 }], 1)
r = P(g('ngopi 15 ribu pake bca', { kamus: K }))
check(r && r.kind === 'pengeluaran' && r.categoryId === 'c-makan', 'kosakata bersama menentukan jenis + kategori', r)
const noMatch = { ...CTX, categories: [{ id: 'x', name: 'Jajan', kind: 'pengeluaran' }] }
r = P(g('ngopi 15 ribu pake bca', { kamus: K }, noMatch))
check(r && r.categoryId === '', 'tak ada kategori yang cocok → kosong, tetap dipahami', r)
eq(P(g('ngopi 15 ribu pake bca', { kamus: K, words: rememberWords(null, ['ngopi'], 'pengeluaran', 'c-trans') }))?.categoryId, 'c-trans', 'kebiasaan sendiri mengalahkan kosakata bersama')

// ---- penyimpanan ----
check(rememberWords(null, [], 'pengeluaran', 'c') && wordCount(rememberWords(null, [], 'pengeluaran', 'c')) === 0, 'tanpa kata tidak menyimpan')
check(wordCount(rememberWords(null, ['kopi'], 'transfer', null)) === 0, 'transfer tidak dipelajari')
let big = null
for (let i = 0; i < MAX_WORDS + 30; i += 1) big = rememberWords(big, [`kata${String.fromCharCode(97 + (i % 26))}${i}`], 'pengeluaran', null)
eq(wordCount(big), MAX_WORDS, 'dibatasi MAX_WORDS')

console.log(fails ? `\n${fails} gagal` : '\nsemua lulus')
process.exit(fails ? 1 : 0)
