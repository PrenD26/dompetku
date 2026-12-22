import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  MAX_RECENT, addRecent, buildVocab, complete, lev, loadRecent, removeRecent, saveRecent,
  similarWord, tolerance, topPhrases, words,
} from '../src/lib/finance/cari.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

/* ── salah ketik ─────────────────────────────────────────── */
check('lev: jarak dasar dan batas', () => {
  assert.equal(lev('kopi', 'kopi'), 0)
  assert.equal(lev('kenangn', 'kenangan'), 1)
  assert.equal(lev('mie', 'bakso', 2), 3)       // terlalu jauh → max + 1
  assert.equal(lev('abcdef', 'ab', 2), 3)       // selisih panjang > max
})

check('tolerance: kata pendek harus persis', () => {
  assert.equal(tolerance(3), 0)
  assert.equal(tolerance(4), 1)
  assert.equal(tolerance(8), 2)
})

check('similarWord: salah ketik, awalan, dan hal yang TIDAK boleh cocok', () => {
  const ws = words('Kopi Kenangan 50000 Mie ayam')
  assert.ok(similarWord('kenangn', ws), 'huruf hilang')
  assert.ok(similarWord('kenagan', ws), 'huruf tertukar/hilang')
  assert.ok(similarWord('kenan', ws), 'awalan dengan satu salah')
  assert.ok(!similarWord('mei', ws), 'kata 3 huruf harus persis')
  assert.ok(!similarWord('50001', ws), 'angka tidak dicocokkan samar')
  assert.ok(!similarWord('bensin', ws))
})

/* ── saran & pelengkapan ─────────────────────────────────── */
check('topPhrases: urut jumlah, tanpa nominal murni, huruf besar-kecil disatukan', () => {
  const t = topPhrases(['Mie ayam', 'mie ayam', 'Gaji', '50.000', 'Makan', 'makan', 'MAKAN', '', null, 'x'], 3)
  assert.deepEqual(t, ['Makan', 'Mie ayam', 'Gaji'])
})

check('buildVocab + complete: melengkapi kata terakhir, mempertahankan kata sebelumnya', () => {
  const v = buildVocab(['Kopi Kenangan', 'kopi susu', 'Kopi', 'Kenangan manis', '50000'])
  assert.equal(v.get('kopi'), 3)
  assert.ok(!v.has('50000'), 'angka tidak masuk kosakata')
  assert.deepEqual(complete(v, 'ko'), ['kopi'])
  assert.deepEqual(complete(v, 'kopi ken'), ['kopi kenangan'])
  assert.deepEqual(complete(v, 'kopi'), [], 'kata yang sudah lengkap tidak disarankan lagi')
  assert.deepEqual(complete(v, 'k'), [], 'satu huruf terlalu longgar')
  assert.deepEqual(complete(v, 'kopi '), [], 'berakhir spasi = kata baru')
  assert.deepEqual(complete(v, ''), [])
})

/* ── pencarian terakhir ──────────────────────────────────── */
check('addRecent: terbaru di depan, tanpa duplikat, dibatasi, abaikan yang terlalu pendek', () => {
  let l = []
  l = addRecent(l, '  mie   ayam ')
  l = addRecent(l, 'gaji')
  l = addRecent(l, 'MIE AYAM')
  assert.deepEqual(l, ['MIE AYAM', 'gaji'])
  assert.equal(addRecent(l, 'a'), l, 'satu huruf tidak disimpan')
  for (let i = 0; i < 20; i += 1) l = addRecent(l, 'kata' + i)
  assert.equal(l.length, MAX_RECENT)
  assert.equal(l[0], 'kata19')
})

check('removeRecent: tidak peka huruf besar-kecil', () => {
  assert.deepEqual(removeRecent(['Gaji', 'bbca'], 'gaji'), ['bbca'])
})

check('load/saveRecent: bolak-balik, rusak/diblokir tidak melempar galat', () => {
  assert.deepEqual(loadRecent('u1'), [], 'tanpa localStorage')
  const store = new Map()
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, v),
    removeItem: (k) => store.delete(k),
  }
  saveRecent('u1', ['a1', 'b2'])
  assert.deepEqual(loadRecent('u1'), ['a1', 'b2'])
  assert.deepEqual(loadRecent('u2'), [], 'terpisah per pengguna')
  store.set('dompetku:cari-terakhir:u1', '{rusak')
  assert.deepEqual(loadRecent('u1'), [])
  store.set('dompetku:cari-terakhir:u1', JSON.stringify([1, 'ok']))
  assert.deepEqual(loadRecent('u1'), ['ok'])
  saveRecent('u1', [])
  assert.ok(!store.has('dompetku:cari-terakhir:u1'), 'daftar kosong menghapus kuncinya')
  delete globalThis.localStorage
})

/* ── panel: pola One UI tetap terpasang ──────────────────── */
const src = readFileSync(new URL('../src/components/transaction/SearchPanel.jsx', import.meta.url), 'utf8')
check('SearchPanel: kolom cari di atas (sticky), bukan melayang di bawah', () => {
  assert.match(src, /sticky top-0/)
  assert.ok(!/fixed inset-x-0/.test(src), 'kolom cari tidak boleh `fixed` di bawah lagi')
})
check('SearchPanel: panah kembali, mikrofon, dan pencarian terakhir ada', () => {
  assert.match(src, /name="chevron-left"/)
  assert.match(src, /name="mic"/)
  assert.match(src, /Pencarian terakhir/)
})
check('SearchPanel: setiap chip pencarian terakhir punya tombol hapus berlabel', () => {
  assert.match(src, /aria-label=\{`Hapus “\$\{r\}” dari pencarian terakhir`\}/)
})
check('SearchPanel: filter jenis memakai SegTabs (pil meluncur + jelly), bukan tombol biasa', () => {
  assert.match(src, /import SegTabs from '\.\.\/ui\/SegTabs'/)
  assert.match(src, /<SegTabs[^>]*items=\{FILTERS\}[^>]*value=\{f\}[^>]*onChange=\{setF\}/)
  assert.ok(!src.includes('grid h-[52px] grid-cols-5'), 'baris filter lama tidak boleh tersisa')
})
check('SearchPanel: isi sejajar dengan margin halaman, kepala sticky tidak melebar keluar', () => {
  assert.match(src, /<div className="px-3 pb-6 /)
  assert.match(src, /sticky top-0 z-20 -mx-3 bg-\[var\(--base\)\] px-3 /)
})

console.log(`\n${n} pemeriksaan lolos`)
