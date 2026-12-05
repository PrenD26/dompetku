/* Uji insight keuangan layar pembuka. `node tests/test-boot-insight.mjs`. Tanpa jaringan dan tanpa DOM. */

import { computeBootFacts, renderBootInsights } from '../src/lib/view/bootInsight.js'

let fails = 0
const check = (ok, label, got) => {
  if (ok) console.log(`ok   ${label}`)
  else { fails++; console.log(`FAIL ${label}: ${JSON.stringify(got)}`) }
}
const eq = (a, b, label) => check(JSON.stringify(a) === JSON.stringify(b), label, a)
const D = (s) => new Date(s + 'T12:00:00')
const fmt = (n) => 'Rp ' + n.toLocaleString('id-ID')
const tx = (day, cat, amount) => ({ kind: 'pengeluaran', occurred_on: day, category_id: cat, amount })

const cats = [{ id: 'mk', name: 'Makan & Minum' }, { id: 'tr', name: 'Transportasi' }]

// ---- tren: bulan kalender, tanggal 10 Desember (10 hari berjalan) ----
const now = D('2026-12-10')
const txs = [
  tx('2026-11-03', 'mk', 400000), tx('2026-11-08', 'mk', 200000), tx('2026-11-20', 'mk', 900000), // 20 Nov di luar jendela
  tx('2026-12-02', 'mk', 300000), tx('2026-12-09', 'mk', 200000),
]
const f = computeBootFacts({ txs, budgets: [], categories: cats, paydayDay: null }, now)
eq(f.facts[0], { k: 'trend', cat: 'Makan & Minum', pct: 17, dir: 'turun', vs: 'bulan lalu' }, 'tren turun 600rb → 500rb = 17%, hanya jendela yang sama')
eq(renderBootInsights(f, now, fmt), ['Pengeluaran Makan & Minum turun 17% dibanding bulan lalu.'], 'kalimat tren')

const early = computeBootFacts({ txs, budgets: [], categories: cats, paydayDay: null }, D('2026-12-03'))
check(!early.facts.some((x) => x.k === 'trend'), 'kurang dari 5 hari berjalan → tanpa tren', early.facts)

const small = computeBootFacts({ txs: [tx('2026-11-03', 'mk', 50000), tx('2026-12-03', 'mk', 90000)], budgets: [], categories: cats }, now)
check(!small.facts.some((x) => x.k === 'trend'), 'periode lalu < 100rb → tanpa tren (persen menyesatkan)', small.facts)

const flat = computeBootFacts({ txs: [tx('2026-11-03', 'mk', 500000), tx('2026-12-03', 'mk', 520000)], budgets: [], categories: cats }, now)
check(!flat.facts.some((x) => x.k === 'trend'), 'selisih < 15% → tanpa tren', flat.facts)

const up = computeBootFacts({ txs: [tx('2026-11-03', 'tr', 200000), tx('2026-12-03', 'tr', 500000)], budgets: [], categories: cats }, now)
eq(up.facts[0]?.dir + up.facts[0]?.pct, 'naik150', 'tren naik 150%')

// ---- anggaran ----
const b = computeBootFacts({
  txs: [tx('2026-12-02', 'mk', 800000), tx('2026-12-03', 'tr', 100000)],
  budgets: [{ category_id: 'mk', amount: 1000000 }, { category_id: 'tr', amount: 1000000 }],
  categories: cats,
}, now)
eq(b.facts.find((x) => x.k === 'budget'), { k: 'budget', cat: 'Makan & Minum', left: 200000 }, 'anggaran paling terpakai (80%) yang dipilih')
check(renderBootInsights(b, now, fmt).includes('Sisa anggaran Makan & Minum Rp 200.000 untuk 22 hari lagi.'), 'hari tersisa dari hari ini sampai akhir siklus (10–31 Des = 22)', renderBootInsights(b, now, fmt))

const over = computeBootFacts({ txs: [tx('2026-12-02', 'mk', 1200000)], budgets: [{ category_id: 'mk', amount: 1000000 }], categories: cats }, now)
check(!over.facts.some((x) => x.k === 'budget'), 'anggaran sudah lewat → tidak disebut', over.facts)
const low = computeBootFacts({ txs: [tx('2026-12-02', 'mk', 100000)], budgets: [{ category_id: 'mk', amount: 1000000 }], categories: cats }, now)
check(!low.facts.some((x) => x.k === 'budget'), 'terpakai < 50% → tidak disebut', low.facts)

// ---- gajian ----
const p = computeBootFacts({ txs: [], budgets: [], categories: cats, paydayDay: 25 }, now)
check(p.facts.some((x) => x.k === 'payday'), 'gajian tanggal 25 → fakta gajian', p.facts)
eq(renderBootInsights(p, now, fmt), [], 'lebih dari 10 hari → tidak ditampilkan')
eq(renderBootInsights(p, D('2026-12-20'), fmt), ['Gajian 5 hari lagi.'], 'hitung mundur dari hari ini, bukan hari simpan')
eq(renderBootInsights(p, D('2026-12-24'), fmt), ['Gajian besok.'], 'besok')
eq(renderBootInsights(p, D('2026-12-25'), fmt), [], 'hari gajian: siklus baru, ringkasan lama dibuang bagian tren/anggaran; hitung mundur ke gajian berikutnya > 10 hari')
check(!computeBootFacts({ txs: [], budgets: [], categories: cats, paydayDay: null }, now).facts.some((x) => x.k === 'payday'), 'bulan kalender → tanpa gajian')

// ---- kesegaran ----
eq(renderBootInsights(f, D('2026-12-12'), fmt).length, 1, '2 hari lalu masih dipakai')
eq(renderBootInsights(f, D('2026-12-14'), fmt), [], '4 hari lalu → dibuang')
eq(renderBootInsights(f, D('2027-01-02'), fmt), [], 'siklus berganti → dibuang')
eq(renderBootInsights(f, D('2026-12-09'), fmt), [], 'jam perangkat mundur → dibuang')

// ---- aman terhadap data rusak ----
eq(renderBootInsights(null, now, fmt), [], 'null')
eq(renderBootInsights({}, now, fmt), [], 'objek kosong')
eq(renderBootInsights({ at: 'kemarin', facts: [] }, now, fmt), [], 'tanggal rusak')
eq(renderBootInsights({ at: '2026-12-10', start: '2026-12-01', end: '2026-12-31', facts: [{ k: 'trend', cat: '', pct: 0 }, { k: 'aneh' }, null] }, now, fmt), [], 'fakta rusak dilewati')
eq(computeBootFacts({}, now).facts, [], 'tanpa data → tanpa fakta')
eq(computeBootFacts({ txs: [null, { kind: 'pengeluaran' }, tx('x', 'mk', 1)], categories: cats }, now).facts, [], 'transaksi rusak tidak menjatuhkan')

// ---- nominal mengikuti pemformat (mode sembunyikan angka) ----
const masked = renderBootInsights(b, now, (n) => 'Rp ' + String(n).replace(/\d/g, '*'))
check(masked.some((s) => s.includes('Rp ******')), 'pemformat tersamar dipakai', masked)

console.log(fails ? `\n${fails} gagal` : '\nsemua lulus')
process.exit(fails ? 1 : 0)
