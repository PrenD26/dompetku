/* Uji simulasi pelunasan hutang tanpa browser: `node tests/test-simulasi-utang.mjs`. */
import { cicilanMinimum, hutangAktif, simulasiPelunasan } from '../src/lib/finance/simulasiUtang.js'

let fails = 0
const check = (ok, label, detail = '') => {
  if (!ok) { fails++; console.log(`FAIL ${label}${detail ? `: ${detail}` : ''}`) }
  else console.log(`ok   ${label}`)
}
const eq = (a, b, label) => check(JSON.stringify(a) === JSON.stringify(b), label, `got ${JSON.stringify(a)} want ${JSON.stringify(b)}`)

const NOW = new Date(2026, 11, 29, 10, 0, 0)
const debt = (over = {}) => ({
  id: over.id || 'd1', type: 'hutang', contact_name: over.nama || 'Bank',
  status: 'active', remaining: 1000, interest_rate: 0, interest_booked: 0,
  interest_from: null, installment_amount: 100, ...over,
})

const daftar = [
  debt({ id: 'a', nama: 'A', remaining: 1000, type: 'piutang' }),
  debt({ id: 'b', nama: 'B', remaining: 0, status: 'paid' }),
  debt({ id: 'c', nama: 'C', remaining: 500, installment_amount: 100 }),
  debt({ id: 'd', nama: 'D', remaining: 1000, installment_amount: 200 }),
]
eq(hutangAktif(daftar, NOW).map((x) => x.id), ['c', 'd'], 'hanya hutang aktif yang diikutkan')
eq(cicilanMinimum(daftar, NOW), 300, 'cicilanMinimum menjumlah cicilan hutang aktif')

const tanpaCicilan = debt({ id: 'x', remaining: 1000, installment_amount: 0 })
const diam = simulasiPelunasan([tanpaCicilan], { extra: 0, now: NOW })
eq(diam.bulan, null, 'tanpa cicilan dan tanpa tambahan tidak pernah lunas')
eq(diam.sisa, 1000, 'sisa tetap utuh saat tidak ada pembayaran')

const nol = simulasiPelunasan([debt({ id: 'a', remaining: 1000, installment_amount: 100 })], { extra: 200, now: NOW })
eq(nol.bulan, 4, 'tanpa bunga: 1000 dibayar 300 per bulan lunas bulan ke-4')
eq(nol.bunga, 0, 'tanpa bunga tidak ada bunga')
eq(nol.dibayar, 1000, 'total dibayar sama dengan pokok')
eq(nol.urutan[0].bulan, 4, 'urutan mencatat bulan lunas tiap hutang')

const berbunga = simulasiPelunasan([debt({ id: 'b', remaining: 1000, interest_rate: 10, installment_amount: 200 })], { extra: 0, now: NOW })
eq(berbunga.bulan, 8, 'bunga 10% per bulan: lunas bulan ke-8')
eq(berbunga.bunga, 457, 'bunga 10% per bulan: total bunga 457')
eq(berbunga.dibayar, 1457, 'total dibayar = pokok + bunga')

const bungaAwal = simulasiPelunasan([debt({ id: 'c', remaining: 1000, interest_booked: 200, installment_amount: 600 })], { extra: 0, now: NOW })
eq(bungaAwal.bulan, 2, 'bunga yang sudah dibukukan ikut dibayar lebih dulu')
eq(bungaAwal.bunga, 200, 'bunga awal dihitung sebagai bunga terbayar')

const dua = [
  debt({ id: 'kecil', nama: 'Kecil', remaining: 500, interest_rate: 0, installment_amount: 100 }),
  debt({ id: 'besar', nama: 'Besar', remaining: 2000, interest_rate: 5, installment_amount: 100 }),
]
const av = simulasiPelunasan(dua, { extra: 100, strategy: 'avalanche', now: NOW })
const sn = simulasiPelunasan(dua, { extra: 100, strategy: 'snowball', now: NOW })
eq(av.urutan.map((x) => x.id), ['besar', 'kecil'], 'avalanche mendahulukan bunga tertinggi')
eq(sn.urutan.map((x) => x.id), ['kecil', 'besar'], 'snowball mendahulukan saldo terkecil')
check(av.bunga < sn.bunga, 'avalanche lebih hemat bunga daripada snowball', `${av.bunga} vs ${sn.bunga}`)
check(av.bulan != null && sn.bulan != null, 'kedua strategi lunas')

const kosong = simulasiPelunasan([debt({ id: 'p', type: 'piutang' })], { extra: 100, now: NOW })
eq(kosong.bulan, 0, 'tanpa hutang aktif dianggap lunas')
eq(kosong.urutan.length, 0, 'tanpa hutang aktif tidak ada urutan')

if (fails) { console.log(`\n${fails} gagal`); process.exit(1) }
console.log('\nsemua lulus')
