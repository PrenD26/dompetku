/* Aturan dua keadaan judul OneHeader (besar <-> kecil). Jalankan: `node tests/test-header.mjs` */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { COLLAPSE_AT, EXPAND_AT, MIN_ROOM, SETTLE_MS, nextCollapsed, planMode, spacerFor, collapsedHeight, keptScroll, titleUnderBar } from '../src/lib/view/headerSnap.js'

let n = 0
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }
const ok = (v, msg) => { assert.ok(v, msg); n += 1 }

/* besar -> kecil: sedikit gulir saja sudah menutup */
eq(nextCollapsed(false, 0, true), false, 'di paling atas tetap besar')
eq(nextCollapsed(false, COLLAPSE_AT, true), false, 'tepat di ambang belum menutup')
eq(nextCollapsed(false, COLLAPSE_AT + 1, true), true, 'lewat ambang langsung menutup')
eq(nextCollapsed(false, 500, true), true, 'gulir jauh tetap kecil')

/* kecil -> besar: hanya setelah isi sampai paling atas */
eq(nextCollapsed(true, 400, true), true, 'masih di tengah halaman: tetap kecil')
eq(nextCollapsed(true, 30, true), true, 'dekat atas tapi belum sampai: tetap kecil')
eq(nextCollapsed(true, EXPAND_AT + 1, true), true)
eq(nextCollapsed(true, EXPAND_AT, true), false, 'sampai paling atas: membesar')
eq(nextCollapsed(true, 0, true), false)
eq(nextCollapsed(true, -12, true), false, 'tarik berlebih (negatif) tetap membesar')

/* histeresis: gulir kecil di antara dua ambang tidak membuat header bolak-balik */
for (const y of [2, 4, 6, 8]) {
  eq(nextCollapsed(false, y, true), false, `besar tetap besar di y=${y}`)
  eq(nextCollapsed(true, y, true), true, `kecil tetap kecil di y=${y}`)
}

/* tanpa mode snap selalu besar */
eq(nextCollapsed(true, 900, false), false); eq(nextCollapsed(false, 900, false), false)

/* mode menurut kelebihan tinggi isi (area penuh 196, batas pendek 147) */
eq(planMode(0, 196, 147), 'flat'); eq(planMode(-30, 196, 147), 'flat'); eq(planMode(NaN, 196, 147), 'flat')
eq(planMode(20, 196, 147), 'short'); eq(planMode(49, 196, 147), 'short', 'tepat di batas masih dipendekkan')
eq(planMode(50, 196, 147), 'snap'); eq(planMode(2000, 196, 147), 'snap')

/* ruang kosong bawah: header kecil selalu menyisakan MIN_ROOM jarak gulir */
for (const natural of [50, 100, 168, 200, 208, 5000]) {
  const pad = spacerFor(natural, 196, 28)
  ok(natural + pad - (196 - 28) >= MIN_ROOM, `natural=${natural}: sisa gulir saat kecil >= ${MIN_ROOM}`)
  ok(pad >= 0)
}
eq(spacerFor(5000, 196, 28), 0, 'isi panjang tidak diberi ruang tambahan')

/* tinggi area judul saat kecil */
eq(collapsedHeight({ hasRow: true, dock: 30, safeTop: 24 }), 30, 'baris aksi menempel di gulir 0')
eq(collapsedHeight({ hasRow: true, dock: 30, safeTop: 24, regionTop: 12 }), 18, 'scroller yang punya padding atas')
eq(collapsedHeight({ hasRow: false, dock: 0, safeTop: 24 }), 80, 'tanpa baris aksi: setinggi bilah')
eq(collapsedHeight({ hasRow: true, dock: 6, safeTop: 0, regionTop: 40 }), 0, 'tidak pernah negatif')

/* isi tetap diam di layar saat area judul menyusut: gulir ikut berkurang sebesar penyusutan */
eq(keptScroll(500, 0), 500, 'belum menyusut: gulir tak berubah')
eq(keptScroll(500, 84), 416, 'menyusut separuh: gulir berkurang 84')
eq(keptScroll(500, 168), 332, 'menyusut penuh: isi tetap diam')
eq(keptScroll(40, 168), EXPAND_AT + 1, 'gulir kecil: tidak jatuh ke 0 (kalau ya, header langsung membesar lagi)')
eq(keptScroll(100, -20), 100, 'penyusutan negatif diabaikan')
ok(nextCollapsed(true, keptScroll(40, 168), true), 'hasil keptScroll tetap dianggap kecil')

/* judul kecil boleh muncul lebih awal hanya bila judul besar sudah di balik bilah (dengan histeresis) */
eq(titleUnderBar(300, 80, false), false, 'judul besar masih di bawah bilah')
eq(titleUnderBar(61, 80, false), false, 'belum cukup masuk ke balik bilah')
eq(titleUnderBar(60, 80, false), true, 'sudah di balik bilah')
eq(titleUnderBar(70, 80, true), true, 'sudah tampil: bertahan sedikit lebih lama (histeresis)')
eq(titleUnderBar(77, 80, true), false)
ok(SETTLE_MS >= 60 && SETTLE_MS <= 300, 'jeda tunggu setelah jari lepas wajar')

/* OneHeader benar-benar memakai aturan ini dan tidak lagi menghitung memudar per piksel gulir */
const src = readFileSync(new URL('../src/components/layout/OneHeader.jsx', import.meta.url), 'utf8')
ok(/from '\.\.\/\.\.\/lib\/view\/headerSnap'/.test(src), 'OneHeader mengimpor headerSnap')
ok(/nextCollapsed\(/.test(src) && /planMode\(/.test(src))
ok(!/ease\(clamp\(p \/ 0\.95\)\)/.test(src), 'rumus memudar mengikuti gulir sudah dihapus')

/* snap menunggu jari lepas: tidak ada lagi pergantian di tengah gulir saat jari menempel */
ok(/addEventListener\('touchend'/.test(src) && /addEventListener\('touchcancel'/.test(src), 'jari lepas/batal didengar')
ok(!/onTouchMove/.test(src), 'tarik ke bawah tidak lagi membesarkan header saat jari masih menempel')
ok(/if \(!touching\) schedule\(\)/.test(src), 'gulir saat jari menempel tidak menjadwalkan snap')
ok(/keptScroll\(/.test(src), 'snap menjaga isi tetap diam')

console.log(`OK — ${n} pemeriksaan`)
