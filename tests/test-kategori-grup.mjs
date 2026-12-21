/* Grup kategori. Jalankan: `node tests/test-kategori-grup.mjs` */
import assert from 'node:assert/strict'
import {
  GRUP_BAWAAN, GRUP_MAKS, NO_GRUP, grupBawaanUntuk, kelompokkan, namaGrup, petakanKeGrup, petaGrup, rencanaBenih, totalBulan, validasiGrup,
} from '../src/lib/finance/kategoriGrup.js'

const check = (name, fn) => { fn(); console.log('ok', name) }

check('grupBawaanUntuk: kebutuhan, keinginan, tabungan; sisanya tanpa grup', () => {
  assert.equal(grupBawaanUntuk('Makanan'), 'Kebutuhan')
  assert.equal(grupBawaanUntuk('Transportasi'), 'Kebutuhan')
  assert.equal(grupBawaanUntuk('Tagihan & utilitas'), 'Kebutuhan')
  assert.equal(grupBawaanUntuk('Kesehatan'), 'Kebutuhan')
  assert.equal(grupBawaanUntuk('Belanja bulanan'), 'Kebutuhan')
  assert.equal(grupBawaanUntuk('Belanja'), 'Keinginan')
  assert.equal(grupBawaanUntuk('Hiburan'), 'Keinginan')
  assert.equal(grupBawaanUntuk('Kopi & jajan'), 'Keinginan')
  assert.equal(grupBawaanUntuk('Dana darurat'), 'Tabungan & investasi')
  assert.equal(grupBawaanUntuk('Investasi'), 'Tabungan & investasi')
  assert.equal(grupBawaanUntuk('Lainnya'), null)
  assert.equal(grupBawaanUntuk(''), null)
  assert.equal(grupBawaanUntuk('Gaji', 'pemasukan'), null)
})

check('kata pendek harus persis ("tol" tidak cocok dengan "Total")', () => {
  assert.equal(grupBawaanUntuk('Tol & parkir'), 'Kebutuhan')
  assert.equal(grupBawaanUntuk('Total aneh'), null)
})

check('rencanaBenih: hanya kategori bawaan aktif; tiga grup awal selalu dibuat', () => {
  const cats = [
    { id: 1, kind: 'pengeluaran', name: 'Makanan', user_id: null },
    { id: 2, kind: 'pengeluaran', name: 'Hiburan', user_id: null },
    { id: 3, kind: 'pengeluaran', name: 'Makan siang kantor', user_id: 'u' },
    { id: 4, kind: 'pengeluaran', name: 'Kesehatan', user_id: null, archived_at: '2026-01-01' },
    { id: 5, kind: 'pengeluaran', name: 'Penyesuaian saldo', sistem: 'penyesuaian_saldo' },
    { id: 6, kind: 'pemasukan', name: 'Gaji', user_id: null },
    { id: 7, kind: 'pengeluaran', name: 'Lainnya', user_id: null },
  ]
  const r = rencanaBenih(cats)
  assert.deepEqual(r.groups.map((g) => g.name), GRUP_BAWAAN)
  assert.ok(r.groups.every((g) => g.kind === 'pengeluaran'))
  assert.deepEqual(r.assign, [{ categoryId: 1, groupName: 'Kebutuhan' }, { categoryId: 2, groupName: 'Keinginan' }])
})

const groups = [
  { id: 'g2', kind: 'pengeluaran', name: 'Keinginan', position: 1 },
  { id: 'g1', kind: 'pengeluaran', name: 'Kebutuhan', position: 0 },
  { id: 'g3', kind: 'pemasukan', name: 'Tetap', position: 0 },
]
const map = [{ category_id: 1, group_id: 'g1' }, { category_id: '2', group_id: 'g2' }, { category_id: 9, group_id: 'g3' }]

check('petaGrup menyamakan id angka dan teks', () => {
  assert.equal(petaGrup(map).get('1'), 'g1')
  assert.equal(petaGrup(map).get('2'), 'g2')
})

check('kelompokkan: urut posisi, grup kosong tetap ada, tanpa grup di akhir, beda jenis tidak masuk', () => {
  const items = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }, { id: 3, name: 'C' }, { id: 9, name: 'Z' }]
  const r = kelompokkan({ categories: items, groups, map, kind: 'pengeluaran' })
  assert.deepEqual(r.map((b) => b.group?.name ?? null), ['Kebutuhan', 'Keinginan', null])
  assert.deepEqual(r[0].items.map((c) => c.id), [1])
  assert.deepEqual(r[2].items.map((c) => c.id), [3, 9])
  const kosong = kelompokkan({ categories: [{ id: 3, name: 'C' }], groups, map: [], kind: 'pengeluaran' })
  assert.deepEqual(kosong.map((b) => [b.group?.name ?? null, b.items.length]), [['Kebutuhan', 0], ['Keinginan', 0], [null, 1]])
})

check('totalBulan: hanya bulan itu, tanpa transfer dan tanpa kategori', () => {
  const t = totalBulan([
    { kind: 'pengeluaran', category_id: 1, amount: 100, occurred_on: '2026-12-03' },
    { kind: 'pengeluaran', category_id: '1', amount: 50, occurred_on: '2026-12-20' },
    { kind: 'pengeluaran', category_id: 1, amount: 999, occurred_on: '2026-11-30' },
    { kind: 'transfer', category_id: 1, amount: 5, occurred_on: '2026-12-01' },
    { kind: 'pengeluaran', category_id: null, amount: 7, occurred_on: '2026-12-01' },
  ], '2026-12')
  assert.equal(t.get('1'), 150)
  assert.equal(t.size, 1)
})

check('petakanKeGrup: kunci grup, tanpa grup, transfer tidak disentuh', () => {
  const r = petakanKeGrup([
    { kind: 'pengeluaran', category_id: 1 },
    { kind: 'pengeluaran', category_id: 3 },
    { kind: 'pengeluaran', category_id: null },
    { kind: 'transfer', category_id: null },
  ], map)
  assert.deepEqual(r.map((t) => t.category_id), ['g:g1', NO_GRUP, NO_GRUP, null])
  assert.equal(namaGrup(groups)['g:g1'], 'Kebutuhan')
  assert.equal(namaGrup(groups)[NO_GRUP], 'Tanpa grup')
})

check('validasiGrup: kosong, panjang, kembar (tanpa beda huruf), batas jumlah, ubah nama sendiri', () => {
  assert.equal(validasiGrup('Tabungan', 'pengeluaran', groups), null)
  assert.match(validasiGrup('  ', 'pengeluaran', groups), /Isi nama/)
  assert.match(validasiGrup('x'.repeat(31), 'pengeluaran', groups), /Maksimal 30/)
  assert.match(validasiGrup('kebutuhan', 'pengeluaran', groups), /Sudah ada/)
  assert.equal(validasiGrup('kebutuhan', 'pemasukan', groups), null)
  assert.equal(validasiGrup('Kebutuhan', 'pengeluaran', groups, { ignoreId: 'g1' }), null)
  const banyak = Array.from({ length: GRUP_MAKS }, (_, i) => ({ id: 'x' + i, kind: 'pengeluaran', name: 'G' + i }))
  assert.match(validasiGrup('Baru', 'pengeluaran', banyak), /Maksimal 12/)
})
