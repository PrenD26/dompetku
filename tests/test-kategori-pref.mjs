/* Preferensi kategori bawaan (sembunyikan + ikon pengganti). Jalankan: `node tests/test-kategori-pref.mjs` */
import assert from 'node:assert/strict'
import { applyPrefs } from '../src/lib/finance/kategoriPref.js'
import { withBuiltinIcons } from '../src/lib/finance/kategoriIkon.js'
import { findSimilar, mergeTargets } from '../src/lib/finance/kategoriMirip.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

const cats = () => [
  { id: 1, kind: 'pengeluaran', name: 'Makanan', icon: 'utensils', user_id: null },
  { id: 2, kind: 'pengeluaran', name: 'Hiburan', icon: null, user_id: null },
  { id: 3, kind: 'pengeluaran', name: 'Wisuda', icon: 'graduation-cap', user_id: 'u1', archived_at: null },
  { id: 4, kind: 'pemasukan', name: 'Gaji', icon: null, user_id: null },
]

check('tanpa preferensi: daftar tidak berubah', () => {
  for (const prefs of [undefined, null, []]) assert.deepEqual(applyPrefs(cats(), prefs), cats())
  assert.deepEqual(applyPrefs(null, []), [])
})

check('bawaan yang disembunyikan = berstatus arsip (archived_at terisi) dengan penanda arsip_bawaan', () => {
  const out = applyPrefs(cats(), [{ category_id: 1, hidden: true, updated_at: '2026-12-18T01:00:00Z' }])
  assert.equal(out[0].archived_at, '2026-12-18T01:00:00Z')
  assert.equal(out[0].arsip_bawaan, true)
  assert.equal(out[1].archived_at, undefined)
})

check('hidden tanpa updated_at tetap menghasilkan archived_at yang terisi', () => {
  const out = applyPrefs(cats(), [{ category_id: 2, hidden: true }])
  assert.ok(out[1].archived_at)
})

check('hidden false = tetap aktif', () => {
  const out = applyPrefs(cats(), [{ category_id: 1, hidden: false, updated_at: 'x' }])
  assert.deepEqual(out, cats())
})

check('ikon pengganti: simpan ikon asli, tandai kustom', () => {
  const out = applyPrefs(cats(), [{ category_id: 1, icon: 'pizza-slice' }])
  assert.equal(out[0].icon, 'pizza-slice')
  assert.equal(out[0].icon_bawaan, 'utensils')
  assert.equal(out[0].icon_kustom, true)
  assert.equal(out[0].archived_at, undefined)
})

check('hidden dan ikon bisa bersamaan; ikon kosong = ikon asli', () => {
  const out = applyPrefs(cats(), [{ category_id: 1, icon: 'gem', hidden: true }, { category_id: 2, icon: null, hidden: true }])
  assert.equal(out[0].icon, 'gem')
  assert.equal(out[0].arsip_bawaan, true)
  assert.equal(out[1].icon, null)
  assert.equal(out[1].icon_kustom, undefined)
})

check('kategori buatan sendiri tidak pernah disentuh preferensi', () => {
  const out = applyPrefs(cats(), [{ category_id: 3, hidden: true, icon: 'gem' }])
  assert.deepEqual(out[2], cats()[2])
})

check('id angka dan teks dianggap sama; preferensi kategori yang tak ada diabaikan', () => {
  const out = applyPrefs(cats(), [{ category_id: '2', hidden: true, updated_at: 't' }, { category_id: 99, hidden: true }])
  assert.equal(out.length, 4)
  assert.equal(out[1].archived_at, 't')
})

check('tidak mengubah data asli dan urutan tetap', () => {
  const src = cats()
  const out = applyPrefs(src, [{ category_id: 1, icon: 'gem', hidden: true, updated_at: 't' }])
  assert.deepEqual(out.map((c) => c.id), [1, 2, 3, 4])
  assert.deepEqual(src, cats())
})

check('urutan muat: ikon turunan nama dulu, baru ikon pilihan pengguna', () => {
  const out = applyPrefs(withBuiltinIcons(cats()), [{ category_id: 2, icon: 'ticket' }])
  assert.equal(out[1].icon, 'ticket')
  assert.ok(out[1].icon_bawaan, 'ikon turunan nama tersimpan sebagai ikon asli')
})

check('bawaan tersembunyi ikut keluar dari saran mirip dan tujuan gabung', () => {
  const out = applyPrefs(cats(), [{ category_id: 1, hidden: true, updated_at: 't' }])
  assert.equal(findSimilar(out, 'pengeluaran', 'Makanan'), null)
  assert.deepEqual(mergeTargets(out, out[2]).map((c) => c.id), [2])
})

console.log(`\n${n} tes lulus`)
