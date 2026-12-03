/* Uji kalkulator panel Catat tanpa browser: `node tests/test-kalkulator.mjs`. */
import { EMPTY, press, valueOf } from '../src/lib/util/kalkulator.js'

let fails = 0
const eq = (a, b, label) => {
  const ok = JSON.stringify(a) === JSON.stringify(b)
  if (!ok) { fails++; console.log(`FAIL ${label}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`) }
  else console.log(`ok   ${label}`)
}
const tap = (...keys) => keys.reduce((s, k) => press(s, k), EMPTY)

eq(valueOf(EMPTY), 0, 'kosong = 0')
eq(valueOf(tap('1', '2', '3')), 123, 'digit menempel')
eq(valueOf(tap('0', '5')), 5, 'nol depan dibuang')
eq(valueOf(tap('0', '0', '0')), 0, 'nol saja tetap 0')
eq(valueOf(tap('5', '000')), 5000, 'tombol 000')
eq(valueOf(tap('0', '000')), 0, '000 pada nol tetap 0')
eq(valueOf(tap('1', '2', '3', 'back')), 12, 'backspace')
eq(valueOf(tap('7', 'back')), 0, 'backspace sampai kosong')

eq(valueOf(tap('1', '2', '3', '+', '5', '0', '0')), 500, 'ekspresi: tampil angka yang diketik')
eq(valueOf(tap('1', '2', '3', '+', '5', '0', '0', '=')), 623, '123 + 500 = 623')
eq(valueOf(tap('9', '−', '1', '2', '=')), 0, 'hasil negatif dijepit 0')
eq(valueOf(tap('2', '×', '3', '+', '4', '=')), 10, 'operator beruntun menghitung kiri dulu')

eq(valueOf(tap('8', '÷', '0')), 0, 'selama mengetik, tampil angka yang diketik')
eq(valueOf(tap('8', '÷', '0', '−')), 8, 'bagi nol tidak mengubah nilai')
eq(valueOf(tap('8', '÷', '0', '=')), 8, 'bagi nol saat = tetap 8')
eq(valueOf(tap('1', '0', '÷', '4', '=')), 3, 'pembagian dibulatkan')

eq(valueOf(tap('1', '2', '3', '+')), 123, 'ekspresi menggantung disimpan sebagai 123')
eq(valueOf(tap('2', '+', '3', '+')), 5, 'operator kedua menggabungkan hasil')

eq(valueOf(tap('2', '+', '2', '=', '5')), 5, 'digit setelah = mengganti hasil')
eq(valueOf(tap('2', '+', '2', '=', '+', '1', '=')), 5, 'lanjut hitung dari hasil =')

eq(valueOf(tap('1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '1', '2', '3', '4')), 123456789012, 'digit dibatasi 12')

if (fails > 0) {
  console.log(`\n${fails} pemeriksaan gagal`)
  process.exit(1)
}
console.log('\nSemua pemeriksaan kalkulator lulus')
