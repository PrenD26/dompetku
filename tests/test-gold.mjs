/* Uji pembaca grafik GoldPedia tanpa browser: `node tests/test-gold.mjs`. */
import { latestOf, parseGoldChart } from '../src/lib/pasar/gold.js'

let fails = 0
const eq = (a, b, label) => {
  const ok = JSON.stringify(a) === JSON.stringify(b)
  if (!ok) { fails++; console.log(`FAIL ${label}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`) }
  else console.log(`ok   ${label}`)
}

/* Bentuk asli berkas GoldPedia: objek `allData` dengan dua larik, titik
   sentinel 2000-01-01, lalu kode grafik setelah objeknya. */
const DIGITAL = `
const allData = {
    jual: [
        { x: new Date('2026-11-07'), y: 2350000 },
    { x: new Date('2026-11-09'), y: 2356328 },
    { x: new Date('2000-01-01'), y: 0 },
    ],
    beli: [
        { x: new Date('2026-11-07'), y: 2432000 },
    { x: new Date('2026-11-09'), y: 2436841 },
    { x: new Date('2000-01-01'), y: 0 },
    ]
};

chart.updateSeries([{ name: 'Jual', data: allData.jual }]);
`

const BATANGAN = `
const allData = {
    jual: [
        { x: new Date('2026-11-09'), y: 2551363 },
    ],
    beli: [
        { x: new Date('2026-11-09'), y: 2350000 },
    ]
};
`

const ONE_SIDED = `
const allData = {
    jual: [
        { x: new Date('2026-11-08'), y: 2400000 },
    ],
    beli: []
};
`

const REVERSED = `
const allData = {
    beli: [
        { x: new Date('2026-11-09'), y: 2436841 },
    ],
    jual: [
        { x: new Date('2026-11-09'), y: 2356328 },
    ]
};
`

eq(parseGoldChart(DIGITAL), [
  { day: '2026-11-07', buy: 2432000, sellback: 2350000 },
  { day: '2026-11-09', buy: 2436841, sellback: 2356328 },
], 'merek digital: label terbalik dinormalkan, sentinel dibuang')

eq(parseGoldChart(BATANGAN), [
  { day: '2026-11-09', buy: 2551363, sellback: 2350000 },
], 'antam: jual memang harga beli')

eq(parseGoldChart(REVERSED), [
  { day: '2026-11-09', buy: 2436841, sellback: 2356328 },
], 'urutan blok beli/jual terbalik tetap terbaca')

eq(parseGoldChart(ONE_SIDED), [
  { day: '2026-11-08', buy: 2400000, sellback: 2400000 },
], 'tanggal yang hanya punya satu sisi tetap dipakai')

eq(parseGoldChart('bukan berkas grafik'), [], 'teks asing tidak menghasilkan titik')
eq(parseGoldChart(''), [], 'teks kosong')
eq(parseGoldChart(null), [], 'bukan string')
eq(latestOf({ rows: parseGoldChart(DIGITAL) }), { day: '2026-11-09', buy: 2436841, sellback: 2356328 }, 'titik terakhir')
eq(latestOf(null), null, 'tanpa data')

if (fails > 0) {
  console.log(`\n${fails} pemeriksaan gagal`)
  process.exit(1)
}
console.log('\nsemua pemeriksaan lolos')
