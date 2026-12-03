/* Uji pemetaan posisi jari ke titik grafik tanpa browser: `node tests/test-chart.mjs`. */
import { pickIndex, monthSeries, daySeries } from '../src/lib/pasar/chart.js'

let fails = 0
const eq = (a, b, label) => {
  const ok = JSON.stringify(a) === JSON.stringify(b)
  if (!ok) { fails++; console.log(`FAIL ${label}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`) }
  else console.log(`ok   ${label}`)
}

eq(pickIndex(0, 320, 5), 0, 'tepi kiri = titik pertama')
eq(pickIndex(320, 320, 5), 4, 'tepi kanan = titik terakhir')
eq(pickIndex(160, 320, 5), 2, 'tengah = titik tengah')
eq(pickIndex(-40, 320, 5), 0, 'geser melewati kiri tetap di titik pertama')
eq(pickIndex(999, 320, 5), 4, 'geser melewati kanan tetap di titik terakhir')
eq(pickIndex(80, 320, 5), 1, 'seperempat lebar = titik kedua')
eq(pickIndex(39, 320, 5), 0, 'pembulatan ke bawah di bawah ambang')
eq(pickIndex(41, 320, 5), 1, 'pembulatan ke atas di atas ambang')
eq(pickIndex(10, 320, 1), 0, 'satu titik selalu indeks 0')
eq(pickIndex(10, 0, 5), null, 'lebar nol tidak bisa dipetakan')
eq(pickIndex(10, 320, 0), null, 'tanpa titik tidak bisa dipetakan')
eq(pickIndex(Number.NaN, 320, 5), null, 'posisi tidak valid ditolak')
eq(pickIndex(0, 1, 3), 0, 'lebar satu piksel tetap aman')

/* ---- monthSeries: satu titik per bulan untuk hero Investasi ---- */
eq(
  monthSeries([
    { day: '2026-09-03', val: 100 },
    { day: '2026-09-28', val: 120 },
    { day: '2026-10-05', val: 140 },
  ]),
  [
    { month: '2026-09-01', day: '2026-09-28', val: 120 },
    { month: '2026-10-01', day: '2026-10-05', val: 140 },
  ],
  'snapshot terakhir tiap bulan yang menang',
)

eq(
  monthSeries([{ day: '2026-10-05', val: 140 }], { day: '2026-11-12', val: 900 }),
  [
    { month: '2026-10-01', day: '2026-10-05', val: 140 },
    { month: '2026-11-01', day: '2026-11-12', val: 900 },
  ],
  'bulan berjalan ditambahkan dari angka hidup',
)

eq(
  monthSeries([{ day: '2026-11-01', val: 800 }], { day: '2026-11-12', val: 900 }),
  [{ month: '2026-11-01', day: '2026-11-12', val: 900 }],
  'angka hidup menggantikan snapshot bulan yang sama',
)

eq(
  monthSeries([
    { day: '2026-01-05', val: 0 },
    { day: '2026-02-05', val: 0 },
    { day: '2026-03-05', val: 500 },
  ]),
  [
    { month: '2026-02-01', day: '2026-02-05', val: 0 },
    { month: '2026-03-01', day: '2026-03-05', val: 500 },
  ],
  'satu bulan nol tepat sebelum investasi pertama disisakan',
)

eq(
  monthSeries([{ day: '2026-10-05', val: 0 }], { day: '2026-11-12', val: 900 }),
  [
    { month: '2026-10-01', day: '2026-10-05', val: 0 },
    { month: '2026-11-01', day: '2026-11-12', val: 900 },
  ],
  'portofolio baru diisi bulan ini tetap punya dua titik',
)

eq(
  monthSeries([
    { day: '2026-01-05', val: 0 },
    { day: '2026-02-05', val: 0 },
    { day: '2026-03-05', val: 0 },
    { day: '2026-04-05', val: 500 },
  ]).map((r) => r.month),
  ['2026-03-01', '2026-04-01'],
  'hanya SATU bulan nol yang disisakan, bukan semua',
)

eq(
  monthSeries([
    { day: '2026-03-05', val: 500 },
    { day: '2026-04-05', val: 0 },
    { day: '2026-05-05', val: 700 },
  ]).map((r) => r.val),
  [500, 0, 700],
  'nol di tengah riwayat tetap digambar',
)

eq(monthSeries([{ day: '2026-01-05' }, { day: '2026-02-05' }]).length, 2,
  'semua nol tidak dibuang habis')

eq(
  monthSeries([{ day: null, val: 1 }, { day: '2026-09-01', val: 2 }]),
  [{ month: '2026-09-01', day: '2026-09-01', val: 2 }],
  'baris tanpa tanggal dilewati',
)

eq(
  monthSeries([{ day: '2026-10-01', val: 2 }, { day: '2026-09-01', val: 1 }]).map((r) => r.month),
  ['2026-09-01', '2026-10-01'],
  'urutan masukan tidak diasumsikan',
)

eq(monthSeries([]), [], 'tanpa snapshot dan tanpa titik hidup = kosong')

/* ---- daySeries: cadangan harian saat riwayat bulanan belum dua bulan ---- */
const DAYS30 = Array.from({ length: 40 }, (_, i) => ({
  day: `2026-09-${String(i + 1).padStart(2, '0')}`,
  val: i,
})).slice(0, 30)
eq(daySeries(DAYS30).length, 30, 'cadangan harian memakai 30 titik terakhir')
eq(daySeries(DAYS30)[29], { day: '2026-09-30', val: 29 }, 'titik terakhir = hari terbaru')

eq(
  daySeries([{ day: '2026-10-05', val: 100 }], { day: '2026-10-05', val: 250 }),
  [{ day: '2026-10-05', val: 250 }],
  'angka hidup menggantikan snapshot hari yang sama',
)

eq(
  daySeries([{ day: '2026-10-02', val: 2 }, { day: '2026-10-01', val: 1 }]).map((r) => r.day),
  ['2026-10-01', '2026-10-02'],
  'urutan masukan harian tidak diasumsikan',
)

eq(
  daySeries([{ day: null, val: 9 }, { day: '2026-10-01', val: 1 }], { day: '2026-10-02', val: 2 })
    .map((r) => r.val),
  [1, 2],
  'baris harian tanpa tanggal dilewati, titik hidup ikut',
)

eq(daySeries([]), [], 'tanpa snapshot harian dan tanpa titik hidup = kosong')

if (fails > 0) {
  console.log(`\n${fails} pemeriksaan gagal`)
  process.exit(1)
}
console.log('semua pemeriksaan lolos')
