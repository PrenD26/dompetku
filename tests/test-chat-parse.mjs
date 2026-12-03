/* Uji parser chat tanpa browser, jaringan, atau kredensial:
   `node tests/test-chat-parse.mjs`.

   Ini kontrak yang dipakai bot Telegram/WhatsApp dan halaman bantuan. Yang
   dijaga bukan hanya "kalimat contoh bisa", tetapi juga penolakan: tanpa
   tanda +/-, wallet yang tidak ada, nominal ganda, dan transfer yang tidak
   lengkap harus gagal dengan pesan yang bisa ditindaklanjuti. */

import { helpText, parseAmount, parseChat } from '../supabase/functions/_shared/chat/parse.js'
import { TOKEN_LENGTH, isToken, newToken } from '../supabase/functions/_shared/chat/token.js'

let fails = 0
const check = (ok, label, got) => {
  if (ok) console.log(`ok   ${label}`)
  else { fails++; console.log(`FAIL ${label}: ${JSON.stringify(got)}`) }
}
const eq = (a, b, label) => check(JSON.stringify(a) === JSON.stringify(b), label, a)

const T = { id: 'a-tunai', name: 'Tunai', kind: 'tunai' }
const BCA = { id: 'a-bca', name: 'BCA', kind: 'bank' }
const DANA = { id: 'a-dana', name: 'DANA', kind: 'ewallet' }
const GOPAY = { id: 'a-gopay', name: 'GoPay', kind: 'ewallet' }
const NEO = { id: 'a-neo', name: 'Bank Neo', kind: 'bank' }
const accounts = [T, BCA, DANA, GOPAY, NEO]
const categories = [
  { id: 'c-makan', name: 'Makan', kind: 'pengeluaran' },
  { id: 'c-gaji', name: 'Gaji', kind: 'pemasukan' },
  { id: 'c-transport', name: 'Transportasi', kind: 'pengeluaran' },
]
const ctx = { accounts, categories, lastAccountId: BCA.id }

const tx = (text, c = ctx) => parseChat(text, c)
const code = (text, c = ctx) => parseChat(text, c).code

// ---- nominal ----
eq(parseAmount('6000'), 6000, 'nominal polos')
eq(parseAmount('6.000'), 6000, 'titik ribuan')
eq(parseAmount('1.250.000'), 1250000, 'dua titik ribuan')
eq(parseAmount('6rb'), 6000, 'singkatan rb')
eq(parseAmount('6ribu'), 6000, 'singkatan ribu')
eq(parseAmount('6k'), 6000, 'singkatan k')
eq(parseAmount('2jt'), 2000000, 'singkatan jt')
eq(parseAmount('1,5jt'), 1500000, 'desimal koma')
eq(parseAmount('0,5rb'), 500, 'setengah ribu')
eq(parseAmount('Rp2.000'), 2000, 'awalan Rp')
eq(parseAmount('idr 15.000'), 15000, 'awalan idr dan spasi')
eq(parseAmount('6,000'), null, 'koma tiga angka ditolak (ambigu)')
eq(parseAmount('6.5'), null, 'titik desimal ditolak (ambigu)')
eq(parseAmount('enam ribu'), null, 'kata bukan nominal')
eq(parseAmount(''), null, 'kosong bukan nominal')

// ---- pemasukan / pengeluaran ----
let r = tx('+6000 gaji tunai')
eq(r.type, 'transaction', 'pemasukan terbaca')
eq(r.kind, 'pemasukan', 'jenis pemasukan')
eq(r.amount, 6000, 'nominal pemasukan')
eq(r.note, 'gaji', 'catatan dipisah dari wallet')
eq(r.accountId, T.id, 'wallet tunai')
eq(r.categoryId, 'c-gaji', 'kategori Gaji cocok dari catatan')

r = tx('-2000 makan dana')
eq(r.kind, 'pengeluaran', 'jenis pengeluaran')
eq(r.note, 'makan', 'catatan pengeluaran')
eq(r.accountId, DANA.id, 'wallet DANA huruf besar/kecil')
eq(r.categoryId, 'c-makan', 'kategori Makan cocok')

r = tx('-Rp2.000 makan DANA')
eq(r.amount, 2000, 'awalan Rp di pesan')
eq(r.accountId, DANA.id, 'wallet tetap terbaca')

eq(tx('-6rb kopi dana').amount, 6000, 'nominal rb di pesan')
eq(tx('-6k kopi dana').amount, 6000, 'nominal k di pesan')
eq(tx('-2jt beli laptop bca').amount, 2000000, 'nominal jt di pesan')
eq(tx('-1,5jt sewa bca').amount, 1500000, 'nominal desimal di pesan')
eq(tx('-12.500 makan bca').amount, 12500, 'nominal bertitik di pesan')

// ---- wallet cadangan & penolakan ----
eq(tx('-2000 makan').accountId, BCA.id, 'wallet terakhir dipakai bila tidak ditulis')
eq(tx('+6000 gaji tunai').note, 'gaji', 'wallet di akhir tidak ikut catatan')

r = tx('-50000 dana darurat')
eq(r.accountId, DANA.id, 'wallet di awal catatan tetap dikenali')
eq(r.note, 'darurat', 'wallet dikeluarkan dari catatan')

/* Wallet boleh di posisi mana pun, bukan hanya token terakhir. */
r = tx('-5000 tunai makanan')
eq(r.accountId, T.id, 'wallet di tengah pesan dikenali')
eq(r.note, 'makanan', 'wallet di tengah tidak ikut catatan')
eq(tx('-5000 makanan tunai').accountId, T.id, 'urutan terbalik tetap benar')
eq(tx('-5000 makanan tunai').note, 'makanan', 'catatan sama untuk kedua urutan')
eq(tx('-5000 bca makan siang').accountId, BCA.id, 'wallet di awal pesan')
eq(tx('-5000 bca makan siang').note, 'makan siang', 'sisa kata jadi catatan')
eq(tx('-5000 tunai cash makan').accountId, T.id, 'dua alias wallet yang sama tetap satu wallet')
eq(tx('-5000 tunai cash makan').note, 'makan', 'semua alias wallet dikeluarkan dari catatan')
eq(tx('-5000 makan tunai').accountId, T.id, 'wallet di akhir tetap seperti sebelumnya')

eq(code('-5000 tunai dana makan'), 'ambiguous_wallet', 'dua wallet berbeda disebut → tolak')
r = tx('-5000 tunai dana makan')
check(/Tunai/.test(r.message) && /DANA/.test(r.message), 'pesan menyebut kedua wallet', r.message)
eq(code('-5000 makan ovo tunai'), 'wallet_unknown', 'merek asing tetap ditolak walau ada wallet lain')

r = tx('-2000 makan', { accounts, categories, lastAccountId: null })
eq(r.code, 'wallet_required', 'banyak wallet tanpa petunjuk → tanya')
check(/Tunai, BCA/.test(r.message), 'pesan menyebut daftar wallet', r.message)

r = tx('-2000 makan', { accounts: [T], categories })
eq(r.accountId, T.id, 'satu wallet dipakai otomatis')

r = tx('-2000 makan ovo')
eq(r.code, 'wallet_unknown', 'merek dikenal tanpa akun → tolak, bukan tebak')
check(/OVO|ovo/i.test(r.message) || /Wallet:/.test(r.message), 'pesan menuntun ke wallet yang ada', r.message)

r = tx('-2000 makan bca', { accounts: [BCA, { id: 'b2', name: 'BCA', kind: 'bank' }], categories })
eq(r.code, 'ambiguous_wallet', 'dua wallet bernama sama → tolak')

eq(code('-2000 makan', { accounts: [], categories }), 'no_accounts', 'tanpa wallet ditolak')

// ---- kategori tidak ditebak diam-diam ----
eq(tx('-2000 makan bca').categoryId, 'c-makan', 'kategori pengeluaran dipakai')
eq(tx('-2000 gaji bca').categoryId, null, 'kategori beda jenis tidak dipakai')
eq(tx('-2000 transportasi bca').categoryId, 'c-transport', 'kategori dari kata utuh')
eq(tx('-2000 makan', { accounts, categories: [...categories, { id: 'c-makan2', name: 'Makan', kind: 'pengeluaran' }], lastAccountId: BCA.id }).categoryId,
  null, 'kategori ganda tidak dipilih diam-diam')

// ---- transfer ----
r = tx('pindah 50rb tunai>dana')
eq(r.kind, 'transfer', 'pindah terbaca')
eq(r.amount, 50000, 'nominal pindah')
eq(r.accountId, T.id, 'wallet asal')
eq(r.toAccountId, DANA.id, 'wallet tujuan')
eq(r.categoryId, null, 'transfer tanpa kategori')

eq(tx('pindah 50rb tunai > dana').toAccountId, DANA.id, 'spasi di sekitar >')
eq(tx('pindah 50rb tunai ke dana').toAccountId, DANA.id, 'bentuk "ke"')
eq(tx('transfer 50rb dari tunai ke dana').accountId, T.id, 'bentuk "dari ... ke ..."')
eq(tx('transfer 50rb dari tunai ke dana').note, null, 'kata "dari" tidak jadi catatan')
eq(tx('pindah 50rb nabung tunai>dana').note, 'nabung', 'catatan sebelum wallet')
eq(tx('pindah 50rb bank neo>dana').accountId, NEO.id, 'alias nama wallet multi-kata')

eq(code('pindah 50rb tunai>tunai'), 'same_wallet', 'transfer ke wallet sama ditolak')
eq(code('pindah 50rb tunai'), 'transfer_format', 'transfer tanpa tujuan ditolak')
eq(code('pindah 50rb tunai>euro'), 'wallet_unknown', 'tujuan tidak dikenal ditolak')
eq(code('pindah seribu tunai>dana'), 'amount', 'nominal transfer tidak terbaca')

// ---- perintah ----
eq(tx('saldo').command, 'saldo', 'perintah saldo')
eq(tx('cek saldo').command, 'saldo', 'perintah cek saldo')
eq(tx('BATAL').command, 'batal', 'perintah batal huruf besar')
eq(tx('bantuan').command, 'bantuan', 'perintah bantuan')
eq(tx('?').command, 'bantuan', 'tanda tanya = bantuan')
check(helpText.includes('pindah 50rb tunai>dana'), 'bantuan memuat contoh transfer', helpText)

// ---- tautan ----
eq(tx('/start ABCDEFGH').token, 'ABCDEFGH', 'token dari /start')
eq(tx('/start@avara_bot abcdefgh').token, 'ABCDEFGH', 'token huruf kecil dinormalkan')
eq(tx('/hubungkan 23456789').token, '23456789', 'perintah hubungkan')
eq(code('/start'), 'token', 'tanpa token ditolak')
eq(code('/start ABCDEFGI'), 'token', 'huruf I tidak ada di alfabet token')
eq(code('/start ABC'), 'token', 'token pendek ditolak')

/* Tautan wa.me mengisi kolom chat dengan kode saja (tanpa perintah). */
eq(tx('K7M2QP9X').token, 'K7M2QP9X', 'token telanjang diterima')
eq(tx('k7m2qp9x').token, 'K7M2QP9X', 'token telanjang huruf kecil dinormalkan')
eq(tx('K7M2QP9X').bare, true, 'token telanjang ditandai bare')
eq(tx('/start K7M2QP9X').bare, undefined, 'perintah /start tidak ditandai bare')
eq(code('K7M2QP9X Y'), 'sign', 'token yang disertai kata lain bukan tautan')

// ---- input rusak ----
eq(code('6000 makan'), 'sign', 'tanpa tanda + / - ditolak')
eq(code('-abc makan'), 'amount', 'nominal huruf ditolak')
eq(code('-0 makan'), 'zero', 'nol ditolak')
eq(code('-2000000001 makan'), 'too_large', 'di atas batas ditolak')
eq(tx('-1000000000 makan').amount, 1000000000, 'batas atas masih diterima')
eq(code(''), 'empty', 'pesan kosong ditolak')
eq(code('   '), 'empty', 'spasi saja ditolak')

// ---- catatan ----
eq(tx('-2000 "makan malam" bca').note, 'makan malam', 'kutip di sekitar catatan dilepas')
const longNote = 'a'.repeat(200)
check(tx(`-2000 ${longNote} bca`).note.length <= 120, 'catatan dibatasi 120 karakter',
  tx(`-2000 ${longNote} bca`).note.length)
eq(tx('-2000   makan\tbca').note, 'makan', 'spasi berlebih dirapikan')
eq(tx('-2000\nmakan bca').amount, 2000, 'hanya baris pertama diproses')

// ---- token generator ----
const tokens = Array.from({ length: 200 }, () => newToken())
check(tokens.every((t) => t.length === TOKEN_LENGTH), 'semua token 8 karakter', tokens.slice(0, 3))
check(tokens.every(isToken), 'semua token cocok alfabet', tokens.slice(0, 3))
check(new Set(tokens).size > 190, 'token tidak berulang', new Set(tokens).size)
eq(isToken('ABCDEFG0'), false, 'angka 0 tidak dipakai')
eq(isToken('ABCDEFGO'), false, 'huruf O tidak dipakai')
eq(newToken(8, (n) => new Uint8Array(n).fill(0)), '22222222', 'byte pertama alfabet dipakai berulang')

if (fails > 0) {
  console.log(`\n${fails} pemeriksaan gagal`)
  process.exit(1)
}
console.log('semua pemeriksaan lolos')
