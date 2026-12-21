/* Aturan kategori buatan pengguna. Jalankan: `node tests/test-kategori-aturan.mjs` */
import assert from 'node:assert/strict'
import {
  ATURAN_MAKS, aturanDipelajari, aturanKeRules, aturanSendiri, cocokAturan, gabungAturan, hitungTerapan, kataCocok, rapikanKata, validasiAturan,
} from '../src/lib/finance/kategoriAturan.js'
import { learnRules, suggestCategory } from '../src/lib/finance/rules.js'

const check = (name, fn) => { fn(); console.log('ok', name) }

const cats = [
  { id: 1, kind: 'pengeluaran', name: 'Transportasi', user_id: null },
  { id: 2, kind: 'pengeluaran', name: 'Makanan', user_id: null },
  { id: 3, kind: 'pemasukan', name: 'Gaji', user_id: null },
  { id: 4, kind: 'pengeluaran', name: 'Lama', user_id: 'u', archived_at: '2026-01-01' },
  { id: 5, kind: 'pengeluaran', name: 'Penyesuaian saldo', sistem: 'penyesuaian_saldo' },
]
const rows = [{ id: 'a', kind: 'pengeluaran', keyword: 'gojek', category_id: 1 }]

check('rapikanKata: huruf kecil dan spasi rapi', () => {
  assert.equal(rapikanKata('  GoJek   Food '), 'gojek food')
  assert.equal(rapikanKata(null), '')
})

check('kataCocok: angka, kata pendek dan kata umum dibuang', () => {
  assert.deepEqual(kataCocok('Gojek 123'), ['gojek'])
  assert.deepEqual(kataCocok('go'), [])
  assert.deepEqual(kataCocok('transfer'), [])
})

check('validasi: kosong, pendek, kategori salah, kembar', () => {
  const ok = { kind: 'pengeluaran', keyword: 'grab', categoryId: 1 }
  assert.equal(validasiAturan(ok, rows, cats), null)
  assert.match(validasiAturan({ ...ok, keyword: '  ' }, rows, cats), /Isi kata/)
  assert.match(validasiAturan({ ...ok, keyword: 'ab' }, rows, cats), /terlalu pendek/)
  assert.match(validasiAturan({ ...ok, keyword: 'x'.repeat(41) }, rows, cats), /Maksimal 40/)
  assert.match(validasiAturan({ ...ok, categoryId: 99 }, rows, cats), /Pilih kategori/)
  assert.match(validasiAturan({ ...ok, categoryId: 4 }, rows, cats), /Pilih kategori/)
  assert.match(validasiAturan({ ...ok, categoryId: 5 }, rows, cats), /Pilih kategori/)
  assert.match(validasiAturan({ ...ok, categoryId: 3 }, rows, cats), /Pilih kategori/)
  assert.match(validasiAturan({ ...ok, keyword: 'GOJEK' }, rows, cats), /Sudah ada/)
})

check('validasi: mengubah aturan sendiri tidak dianggap kembar; jenis lain boleh kata sama', () => {
  assert.equal(validasiAturan({ kind: 'pengeluaran', keyword: 'gojek', categoryId: 2 }, rows, cats, { ignoreId: 'a' }), null)
  assert.equal(validasiAturan({ kind: 'pemasukan', keyword: 'gojek', categoryId: 3 }, rows, cats), null)
})

check('validasi: batas jumlah aturan hanya untuk aturan baru', () => {
  const banyak = Array.from({ length: ATURAN_MAKS }, (_, i) => ({ id: 'r' + i, kind: 'pengeluaran', keyword: 'kata' + 'abcdefghij'[i % 10] + String.fromCharCode(97 + (i % 26)) + 'zz' + i, category_id: 1 }))
  assert.match(validasiAturan({ kind: 'pengeluaran', keyword: 'baru', categoryId: 1 }, banyak, cats), /Maksimal 200/)
  assert.equal(validasiAturan({ kind: 'pengeluaran', keyword: 'baru', categoryId: 1 }, banyak, cats, { ignoreId: 'r0' }), null)
})

check('aturanKeRules: melewati kategori hilang, arsip, sistem, atau beda jenis', () => {
  const r = aturanKeRules([
    { kind: 'pengeluaran', keyword: 'gojek', category_id: 1 },
    { kind: 'pengeluaran', keyword: 'lama', category_id: 4 },
    { kind: 'pengeluaran', keyword: 'saldo', category_id: 5 },
    { kind: 'pengeluaran', keyword: 'hilang', category_id: 99 },
    { kind: 'pemasukan', keyword: 'salah', category_id: 1 },
    { kind: 'pengeluaran', keyword: 'ab', category_id: 1 },
  ], cats)
  assert.equal(r.length, 1)
  assert.deepEqual({ kind: r[0].kind, key: r[0].key, categoryId: r[0].categoryId, custom: r[0].custom }, { kind: 'pengeluaran', key: 'gojek', categoryId: 1, custom: true })
})

check('aturan buatan sendiri dipakai mesin saran', () => {
  const rules = gabungAturan([], rows, cats)
  assert.equal(suggestCategory('GOJEK 1234 JAKARTA', 'pengeluaran', rules), 1)
  assert.equal(suggestCategory('gojek', 'pemasukan', rules), null)
  assert.equal(suggestCategory('grab', 'pengeluaran', rules), null)
})

check('aturan buatan sendiri menang atas aturan yang dipelajari, sekalipun kunci pelajaran lebih panjang', () => {
  const txs = [
    { kind: 'pengeluaran', note: 'gojek food enak', category_id: 2 },
    { kind: 'pengeluaran', note: 'gojek food enak', category_id: 2 },
    { kind: 'pengeluaran', note: 'gojek food enak', category_id: 2 },
  ]
  const learned = learnRules(txs)
  assert.equal(suggestCategory('gojek food enak', 'pengeluaran', learned), 2)
  assert.equal(suggestCategory('gojek food enak', 'pengeluaran', gabungAturan(learned, rows, cats)), 1)
})

check('dua aturan buatan sendiri yang bertabrakan sama kuat → tidak menyarankan apa pun', () => {
  const dua = [
    { kind: 'pengeluaran', keyword: 'kopi', category_id: 1 },
    { kind: 'pengeluaran', keyword: 'senja', category_id: 2 },
  ]
  assert.equal(suggestCategory('kopi senja', 'pengeluaran', gabungAturan([], dua, cats)), null)
  assert.equal(suggestCategory('kopi', 'pengeluaran', gabungAturan([], dua, cats)), 1)
})

check('kata yang lebih spesifik (lebih banyak kata) menang di antara aturan buatan sendiri', () => {
  const dua = [
    { kind: 'pengeluaran', keyword: 'kopi', category_id: 2 },
    { kind: 'pengeluaran', keyword: 'kopi kenangan', category_id: 1 },
  ]
  assert.equal(suggestCategory('kopi kenangan mall', 'pengeluaran', gabungAturan([], dua, cats)), 1)
})

check('aturanSendiri memisahkan bagian buatan sendiri', () => {
  const all = gabungAturan([{ kind: 'pengeluaran', key: 'indomaret', categoryId: 2, count: 3 }], rows, cats)
  assert.equal(all.length, 2)
  assert.equal(aturanSendiri(all).length, 1)
  assert.deepEqual(aturanSendiri(null), [])
})

check('cocokAturan: semua kata harus ada, urutan dan huruf besar bebas, angka diabaikan', () => {
  assert.equal(cocokAturan('GOJEK 1234 JAKARTA', 'gojek'), true)
  assert.equal(cocokAturan('kenangan kopi mall', 'kopi kenangan'), true)
  assert.equal(cocokAturan('kopi senja', 'kopi kenangan'), false)
  assert.equal(cocokAturan('apa saja', 'ab'), false)
  assert.equal(cocokAturan('', 'gojek'), false)
})

check('hitungTerapan: memilah belum berkategori, kategori lain, dan yang sudah benar', () => {
  const txs = [
    { id: 1, kind: 'pengeluaran', note: 'Gojek 1', category_id: null },
    { id: 2, kind: 'pengeluaran', note: 'gojek 2', category_id: '' },
    { id: 3, kind: 'pengeluaran', note: 'gojek 3', category_id: 2 },
    { id: 4, kind: 'pengeluaran', note: 'gojek 4', category_id: 1 },
    { id: 5, kind: 'pengeluaran', note: 'gojek 5', category_id: 5 },
    { id: 6, kind: 'pemasukan', note: 'gojek 6', category_id: null },
    { id: 7, kind: 'transfer', note: 'gojek 7', category_id: null },
    { id: 8, kind: 'pengeluaran', note: '', category_id: null },
    { id: 9, kind: 'pengeluaran', note: 'grab', category_id: null },
  ]
  const h = hitungTerapan({ kind: 'pengeluaran', keyword: 'gojek', categoryId: 1 }, txs, cats)
  assert.deepEqual(h.kosong.map((t) => t.id), [1, 2])
  assert.deepEqual(h.lain.map((t) => t.id), [3])
  assert.equal(h.sudah, 1)
})

check('hitungTerapan: tanpa kategori tujuan atau tanpa data tidak menghasilkan apa pun', () => {
  assert.deepEqual(hitungTerapan({ kind: 'pengeluaran', keyword: 'gojek', categoryId: '' }, [{ kind: 'pengeluaran', note: 'gojek' }], cats), { kosong: [], lain: [], sudah: 0 })
  assert.deepEqual(hitungTerapan({ kind: 'pengeluaran', keyword: 'gojek', categoryId: 1 }, null, cats), { kosong: [], lain: [], sudah: 0 })
})

check('aturanDipelajari: tampil yang dipelajari, kecuali yang sudah punya aturan sendiri atau kategorinya tak valid', () => {
  const note = (n, c, kind = 'pengeluaran') => ({ kind, note: n, category_id: c })
  const txs = [
    note('indomaret 1', 2), note('indomaret 2', 2), note('indomaret 3', 2),
    note('gojek a', 1), note('gojek b', 1),
    note('lama x', 4), note('lama y', 4),
    note('saldo x', 5), note('saldo y', 5),
    note('grab a', 1),
  ]
  const semua = aturanDipelajari(txs, [], cats)
  assert.deepEqual(semua.map((r) => `${r.key}:${r.categoryId}:${r.count}`), ['indomaret:2:3', 'gojek:1:2'])
  const tanpaGojek = aturanDipelajari(txs, [{ kind: 'pengeluaran', keyword: 'Gojek', category_id: 2 }], cats)
  assert.deepEqual(tanpaGojek.map((r) => r.key), ['indomaret'])
  assert.deepEqual(aturanDipelajari(null, null, cats), [])
})
