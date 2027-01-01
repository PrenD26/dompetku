import assert from 'node:assert/strict'
import { cekKesehatan, kemajuanTarget, rataTahunLalu, tahunTarget } from '../src/lib/finance/kesehatan.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok -', name) }
const tx = (occurred_on, kind, amount, extra = {}) => ({ occurred_on, kind, amount, ...extra })
const categories = [{ id: 's', sistem: 'penyesuaian_saldo' }]
const txs = ['10', '11', '12'].flatMap((m) => [
  tx(`2026-${m}-01`, 'pemasukan', 10_000_000),
  tx(`2026-${m}-10`, 'pengeluaran', 7_000_000),
  tx(`2026-${m}-11`, 'pengeluaran', 999_999_999, { category_id: 's' }),
  tx(`2026-${m}-12`, 'transfer', 5_000_000),
])

check('empat pemeriksaan dari 3 bulan penuh', () => {
  const k = cekKesehatan({
    txs, categories, saldo: 12_600_000, today: '2027-01-01', kekayaan: 53_000_000,
    debts: [
      { type: 'hutang', status: 'active', installment_amount: 1_800_000, installment_next: '2027-01-05' },
      { type: 'hutang', status: 'paid', installment_amount: 9_000_000, installment_next: '2027-01-05' },
    ],
    snapshots: [{ day: '2026-09-30', saldo: 40_000_000, investasi: 10_000_000 }],
  })
  assert.equal(k.darurat.bulan, 1.8)
  assert.equal(k.darurat.perBulan, 1_050_000)
  assert.equal(k.darurat.sehat, false)
  assert.deepEqual([k.menabung.pct, k.cicilan.pct, k.naik.pct], [30, 18, 6])
  assert.deepEqual([k.sehat, k.jumlah], [3, 4])
})

check('pengguna baru: yang belum bisa dihitung tidak ikut', () => {
  const k = cekKesehatan({ txs: [tx('2027-01-01', 'pengeluaran', 50_000)], saldo: 1_000_000, today: '2027-01-01', snapshots: [{ day: '2026-12-30', saldo: 1 }] })
  assert.equal(k.jumlah, 0)
})

check('bulan sebelum catatan pertama tidak ikut dibagi', () => {
  const k = cekKesehatan({ txs: [tx('2026-12-02', 'pemasukan', 9_000_000), tx('2026-12-03', 'pengeluaran', 3_000_000)], saldo: 9_000_000, today: '2027-01-15' })
  assert.equal(k.darurat.bulan, 3)
  assert.equal(k.darurat.sehat, true)
})

const target = { tabungan: 24_000_000, batas: 72_000_000, kekayaan: 100_000_000, awal: 70_000_000 }

check('hari pertama: semua baru mulai, jatah dibagi 12 bulan', () => {
  const p = kemajuanTarget({ target, txs, categories, bersih: 70_000_000, today: '2027-01-01', tahun: 2027 })
  assert.equal(p.posisi, 0)
  assert.deepEqual([p.tabungan.status, p.batas.status, p.kekayaan.status], ['awal', 'awal', 'awal'])
  assert.equal(p.batas.jatah, 6_000_000)
  assert.equal(p.tabungan.nilai, 0)
})

check('pertengahan tahun: sesuai jalur, boros, tertinggal', () => {
  const t27 = ['01', '02', '03', '04', '05', '06'].flatMap((m) => [tx(`2027-${m}-01`, 'pemasukan', 9_000_000), tx(`2027-${m}-02`, 'pengeluaran', 6_500_000)])
  const p = kemajuanTarget({ target, txs: t27, bersih: 75_000_000, today: '2027-06-30', tahun: 2027 })
  assert.equal(p.tabungan.nilai, 15_000_000)
  assert.equal(p.tabungan.status, 'sesuai')
  assert.equal(p.batas.status, 'boros')
  assert.equal(p.batas.jatah, Math.round(33_000_000 / 7))
  assert.equal(p.kekayaan.status, 'tertinggal')
  assert.equal(p.tabungan.deret.length, 6)
})

check('target kosong tidak dibuatkan kartu; tahun dan rata-rata lalu', () => {
  const p = kemajuanTarget({ today: '2027-03-01', tahun: 2027 })
  assert.deepEqual([p.tabungan, p.batas, p.kekayaan], [null, null, null])
  assert.equal(tahunTarget('2026-12-31'), 2027)
  assert.equal(tahunTarget('2028-05-01'), 2028)
  assert.equal(rataTahunLalu(txs, categories, 2027), 7_000_000)
})

console.log(`\n${n} pemeriksaan kesehatan lolos.`)
