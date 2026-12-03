/* Aturan dua keadaan judul OneHeader (besar <-> kecil). Jalankan: `node tests/test-header.mjs` */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { COLLAPSE_AT, EXPAND_AT, MIN_ROOM, SETTLE_MS, SNAP_EASE, nextCollapsed, planMode, spacerFor, collapsedHeight, keptScroll, fadeRange, fadeLevels, bezier } from '../src/lib/view/headerSnap.js'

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

/* pudar mengikuti gulir: besar habis dulu, baru kecil masuk; berbalik saat digulir naik */
eq(fadeRange({ regionTop: 0, safeTop: 0, full: 196, h1H: 42 }), 83, 'jarak pudar layar tinggi tanpa poni')
eq(fadeRange({ regionTop: 0, safeTop: 24, full: 196, h1H: 42 }), 71, 'poni ikut dihitung')
ok(fadeRange({ regionTop: 0, safeTop: 0, full: 120, h1H: 42 }) >= 32, 'tidak pernah lebih kecil dari batas bawah')
const f0 = fadeLevels(0, 80); eq([f0.big, f0.small, f0.bar], [1, 0, 0], 'di paling atas: besar penuh')
const fm = fadeLevels(40, 80); eq([fm.big, fm.small], [0, 0], 'separuh jalan: besar sudah habis, kecil belum masuk')
const fe = fadeLevels(80, 80); eq([fe.big, fe.small, fe.bar], [0, 1, 1], 'sampai ujung: kecil penuh')
eq(fadeLevels(900, 80).small, 1, 'lewat ujung tetap 1'); eq(fadeLevels(-15, 80).big, 1, 'tarik berlebih tetap besar')
for (let y = 0; y <= 100; y += 1) {
  const f = fadeLevels(y, 80)
  ok(!(f.big > 0 && f.small > 0), `y=${y}: judul besar dan kecil tidak tampil bersamaan`)
  ok(f.big >= 0 && f.big <= 1 && f.small >= 0 && f.small <= 1 && f.bar >= 0 && f.bar <= 1)
}
ok(fadeLevels(30, 80).big > fadeLevels(35, 80).big, 'makin digulir, judul besar makin pudar')
ok(fadeLevels(60, 80).small > fadeLevels(50, 80).small, 'makin digulir, judul kecil makin jelas')

/* kurva animasi snap */
{
  const e = bezier(...SNAP_EASE)
  eq([e(0), e(1)], [0, 1], 'kurva mulai di 0 dan berakhir di 1')
  let prev = 0; let mono = true
  for (let x = 0.01; x <= 1.0001; x += 0.01) { const v = e(x); if (v < prev - 1e-9) mono = false; prev = v }
  ok(mono, 'kurva tidak pernah mundur')
  ok(e(0.05) < 0.1, 'awal landai (tanpa sentakan)')
  ok(e(0.5) > 0.5, 'lalu mengendap panjang di akhir')
  ok(Math.abs(bezier(0, 0, 1, 1)(0.37) - 0.37) < 1e-3, 'bezier linear = garis lurus')
}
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
ok(/fadeLevels\(/.test(src) && /follow\(\)/.test(src), 'pudar mengikuti gulir dipakai')
ok(/bezier\(\.\.\.SNAP_EASE\)/.test(src), 'tinggi digerakkan JS dengan kurva SNAP_EASE')
ok(!/region\.style\.transition/.test(src), 'tidak ada lagi transisi tinggi CSS yang bisa tidak sinkron dengan gulir')

console.log(`OK — ${n} pemeriksaan`)
