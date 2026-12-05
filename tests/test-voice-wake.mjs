/* Uji kata pemanggil "Hai Avara" (opsional) dan gerbang AvaraAI.
   `node tests/test-voice-wake.mjs`. Tanpa jaringan dan tanpa AI. */

import { aiRoute, splitWake } from '../src/lib/chat/voiceWake.js'

let fails = 0
const check = (ok, label, got) => {
  if (ok) console.log(`ok   ${label}`)
  else { fails++; console.log(`FAIL ${label}: ${JSON.stringify(got)}`) }
}
const eq = (a, b, label) => check(JSON.stringify(a) === JSON.stringify(b), label, a)

// ---- kata pemanggil dibuang ----
eq(splitWake('Hai Avara kemarin beli kopi 9000'), { wake: true, text: 'kemarin beli kopi 9000' }, 'hai avara dibuang')
eq(splitWake('hai avara, kemarin beli kopi 9000'), { wake: true, text: 'kemarin beli kopi 9000' }, 'koma setelahnya ikut dibuang')
eq(splitWake('  Hai, Avara! catat pengeluaran 5000 tunai'), { wake: true, text: 'catat pengeluaran 5000 tunai' }, 'koma di tengah + tanda seru')
eq(splitWake('hi avara beli bensin 20 ribu').wake, true, 'hi avara')
eq(splitWake('halo avara beli bensin 20 ribu').wake, true, 'halo avara')
eq(splitWake('hai avarra beli bensin 20 ribu').wake, true, 'ejaan avarra')
eq(splitWake('hai a vara beli bensin 20 ribu').wake, true, 'ejaan a vara')
eq(splitWake('hai avara'), { wake: true, text: '' }, 'hanya kata pemanggil → teks kosong')

// ---- salah dengar nama ----
eq(splitWake('hai apara kemarin beli kopi 9000'), { wake: true, text: 'kemarin beli kopi 9000' }, 'salah dengar: apara')
eq(splitWake('Hai Afara, beli bensin 20 ribu'), { wake: true, text: 'beli bensin 20 ribu' }, 'salah dengar: afara')
eq(splitWake('hai avera beli bensin 20 ribu').wake, true, 'salah dengar: avera')
eq(splitWake('hai abara beli bensin 20 ribu').wake, true, 'salah dengar: abara')
eq(splitWake('hai avarah beli bensin 20 ribu').wake, true, 'salah dengar: avarah')
eq(splitWake('hai a para beli bensin 20 ribu'), { wake: true, text: 'beli bensin 20 ribu' }, 'terpecah: a para')
eq(splitWake('haiavara beli bensin 20 ribu').wake, true, 'menempel: haiavara')
eq(splitWake('hai vara beli bensin 20 ribu').wake, true, 'salah dengar: vara')

// ---- bukan kata pemanggil ----
eq(splitWake('hai kara beli kopi 9000').wake, false, 'kara terlalu jauh dari avara')
eq(splitWake('hai para teman beli kopi 9000').wake, false, 'para terlalu jauh dari avara')
eq(splitWake('hitung pengeluaran avara bulan ini').wake, false, 'kata berawalan hi bukan sapaan')
eq(splitWake('kemarin beli kopi 9000'), { wake: false, text: 'kemarin beli kopi 9000' }, 'tanpa kata pemanggil')
eq(splitWake('avara kemarin beli kopi 9000').wake, false, 'tanpa sapaan tidak cukup')
eq(splitWake('kemarin hai avara beli kopi').wake, false, 'harus di awal ucapan')
eq(splitWake('hai avaraku beli kopi 9000').wake, false, 'avaraku bukan avara')
eq(splitWake(null), { wake: false, text: '' }, 'null aman')

// ---- gerbang AI ----
const search = { kind: 'search', query: 'kopi' }
const HEARD = 'kemarin beli kopi 9000 di ferosa pake bca'
eq(aiRoute({ wake: false, enabled: true, text: HEARD, result: search }), 'ask', 'tanpa Hai Avara tetap ke AI bila tak dipahami lokal')
eq(aiRoute({ enabled: true, text: HEARD, result: search }), 'ask', 'wake boleh dihilangkan')
eq(aiRoute({ wake: true, enabled: true, text: HEARD, result: search }), 'ask', 'Hai Avara + AI nyala → AI')
eq(aiRoute({ wake: true, enabled: false, text: HEARD, result: search }), 'off', 'Hai Avara + AI mati → pemberitahuan')
eq(aiRoute({ wake: false, enabled: false, text: HEARD, result: search }), 'local', 'tanpa Hai Avara + AI mati → lokal, diam-diam')
eq(aiRoute({ wake: false, enabled: true, text: 'kopi', result: search }), 'local', 'pencarian biasa tanpa nominal tidak memakai token')
eq(aiRoute({ wake: false, enabled: true, text: 'buat kategori hobi gaming', result: search }), 'ask', 'perintah buat data tanpa Hai Avara → AI')
eq(aiRoute({ wake: false, enabled: true, text: 'lunasi hutang budi', result: search }), 'ask', 'kalimat hutang: nominal tidak wajib')
eq(aiRoute({ wake: false, enabled: true, text: 'hutang budi', result: search }), 'local', 'dua kata saja tetap pencarian')
eq(aiRoute({ wake: true, enabled: true, text: 'kopi enak', result: search }), 'ask', 'Hai Avara: nominal tidak wajib')
eq(aiRoute({ wake: true, enabled: true, text: 'cari kopi', result: search }), 'local', 'perintah cari tidak ke AI')
eq(aiRoute({ wake: true, enabled: true, text: HEARD, result: { kind: 'catat' } }), 'local', 'sudah dikenali parser lokal → tanpa AI')
eq(aiRoute({ wake: true, enabled: true, text: '', result: search }), 'local', 'teks kosong tidak ke AI')
eq(aiRoute({ wake: true, enabled: true, text: '12345', result: search }), 'local', 'tanpa huruf tidak ke AI')

console.log(fails ? `\n${fails} gagal` : '\nsemua lulus')
process.exit(fails ? 1 : 0)
