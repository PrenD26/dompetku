/* Aturan dua keadaan judul OneHeader (besar <-> kecil). Jalankan: `node tests/test-header.mjs` */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { COLLAPSE_AT, EXPAND_AT, MIN_ROOM, SETTLE_MS, SNAP_EASE, miniOverflow, nextCollapsed, planMode, spacerFor, collapsedHeight, keptScroll, fadeRange, fadeLevels, bezier } from '../src/lib/view/headerSnap.js'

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
/* `fold` (kolom Cari) ikut melipat saat kecil: sisa gulir saat kecil tetap >= MIN_ROOM */
for (const natural of [50, 100, 168, 236, 300, 5000]) {
  const pad = spacerFor(natural, 196, 28, 68)
  ok(natural + pad - (196 - 28) - 68 >= MIN_ROOM, `natural=${natural}, fold=68: sisa gulir saat kecil >= ${MIN_ROOM}`)
}
eq(spacerFor(100, 196, 28, 0), spacerFor(100, 196, 28), 'tanpa fold = perilaku lama')
eq(spacerFor(100, 196, 28, 68) - spacerFor(100, 196, 28), 68, 'fold menambah ruang sebesar tingginya')
eq(spacerFor(100, 196, 28, -9), spacerFor(100, 196, 28), 'fold negatif diabaikan')

/* kelebihan isi saat header mini (tanpa ruang tambahan): dasar boleh-tidaknya judul besar */
eq(miniOverflow(300, 196, 28), 132, 'natural dikurangi selisih tinggi header')
eq(miniOverflow(300, 196, 28, 68), 64, 'fold yang ikut melipat mengurangi kelebihan')
eq(miniOverflow(230, 196, 28, 68), -6, 'isi muat saat mini: halaman tidak bisa digulir')
eq(miniOverflow(20, 196, 28, 68), -216, 'isi pendek: jelas tidak bisa digulir')
for (const natural of [237, 300, 5000]) {
  const room = miniOverflow(natural, 196, 28, 68)
  ok(room > 0, `natural=${natural}: isi lebih tinggi dari layar saat mini`)
}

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

/* header kecil yang sengaja di paling atas (tiba dari menu lain) tidak membesar sendiri */
eq(nextCollapsed(true, 0, true, true), true, 'ditahan: tetap kecil di paling atas')
eq(nextCollapsed(true, -8, true, true), true, 'ditahan: tarik berlebih pun tetap kecil sampai dilepas lewat tarikan')
eq(nextCollapsed(true, 0, true, false), false, 'tidak ditahan (hasil menggulir naik): membesar')
eq(nextCollapsed(true, 3, true, true), true); eq(nextCollapsed(false, 0, true, true), false, 'besar tetap besar')

/* OneHeader benar-benar memakai aturan ini dan tidak lagi menghitung memudar per piksel gulir */
const src = readFileSync(new URL('../src/components/layout/OneHeader.jsx', import.meta.url), 'utf8')
ok(/from '\.\.\/\.\.\/lib\/view\/headerSnap'/.test(src), 'OneHeader mengimpor headerSnap')
ok(/nextCollapsed\(/.test(src) && /planMode\(/.test(src))
ok(!/ease\(clamp\(p \/ 0\.95\)\)/.test(src), 'rumus memudar mengikuti gulir sudah dihapus')

/* snap menunggu jari lepas: tidak ada lagi pergantian di tengah gulir saat jari menempel */
ok(/addEventListener\('touchend'/.test(src) && /addEventListener\('touchcancel'/.test(src), 'jari lepas/batal didengar')
/* KECIL → BESAR seketika begitu sampai paling atas, walau jari masih menempel (dulu tertahan sampai jari lepas) */
const touchMove = /const onTouchMove = [^]*?\r?\n    \}\r?\n/.exec(src)?.[0] ?? ''
ok(/y - touchY >= 14 && sc\.scrollTop <= EXPAND_AT/.test(touchMove) && /collapsed && mode === 'snap' && bigOk/.test(touchMove) && touchMove.includes('toggle(false, true)'), 'tarik ke bawah >= 14 px di paling atas membesarkan header seketika, tanpa menunggu jari lepas')
ok(/if \(collapsed && !anim && sc\.scrollTop <= EXPAND_AT && !\(pinned && !pulled\)\)/.test(src), 'gulir naik sampai paling atas membesarkan header walau jari masih menempel (tanpa syarat !touching)')
ok(/if \(!touching\) schedule\(\)/.test(src), 'gulir saat jari menempel tidak menjadwalkan snap')
ok(/keptScroll\(/.test(src), 'snap menjaga isi tetap diam')
ok(/fadeLevels\(/.test(src) && /follow\(\)/.test(src), 'pudar mengikuti gulir dipakai')
ok(/bezier\(\.\.\.SNAP_EASE\)/.test(src), 'tinggi digerakkan JS dengan kurva SNAP_EASE')
ok(/viewKey/.test(src) && /arriveRef/.test(src) && /winPos/.test(src), 'pindah menu ditangani arrive()')
const arrive = /const arrive = \(y = 0\) => \{[\s\S]*?\n    \}\r?\n/.exec(src)?.[0] ?? ''
ok(arrive.includes('sc.scrollTop = y') && arrive.includes('paint(c, false)') && !arrive.includes('runAnim') && /const c = mode === 'snap' && bigOk && y > EXPAND_AT/.test(arrive), 'pindah menu: header SEKETIKA (tanpa animasi tinggi/pudar), gulir dipulihkan ke posisi yang diingat, besar di gulir 0')
ok(arrive.indexOf('setH(c ? collH : full)') > 0 && arrive.indexOf('setH(c ? collH : full)') < arrive.indexOf('sc.scrollTop = y'), 'tinggi header diset sebelum gulir dipulihkan')
ok(/winPos\[keyRef\.current \?\? ''\] = sc\.scrollTop/.test(src) && /arriveRef\.current\?\.\(winPos\[viewKey \?\? ''\] \?\? 0\)/.test(src), 'gulir tiap layar dicatat saat menggulir dan dipulihkan saat kembali')
ok(!/winView/.test(src), 'tidak ada lagi keadaan "mulai kecil" bersama antar pemasangan')
ok(/toggle\(nextCollapsed\(collapsed, sc\.scrollTop, true\), false\)/.test(src) && !/keepMini/.test(src), 'di gulir 0 header dipulihkan BESAR di semua layar; kecil hanya bila sudah digulir')
/* Data pertama belum siap: isi masih kosong sehingga pengukuran akan memilih
   judul besar. Header mode jendela harus ditahan kecil sampai data masuk,
   supaya tidak ada kedipan judul besar di balik layar pembuka. */
ok(/ready = true/.test(src) && /readyRef\.current = ready/.test(src) && /runRef\.current = run/.test(src),
  'OneHeader menerima prop ready dan menyimpannya di ref')
const standby = /if \(win && !readyRef\.current\) \{[\s\S]*?paint\(false, false\)[\s\S]*?setH\(full\)[\s\S]*?setP\(foldFull\)[\s\S]*?return[\s\S]*?\n      \}/.exec(src)?.[0] ?? ''
ok(standby.length > 0, 'selama data belum siap, header jendela digambar besar penuh dan pengukuran diabaikan')
ok(/ready && !wasReady\.current\) runRef\.current\?\.\(true\)/.test(src), 'begitu data siap, ukuran sebenarnya dihitung ulang')
/* Dashboard baru ter-mount setelah sesi terbaca, yang bisa terjadi saat kunci
   layar pembuka sudah aktif. Header jendela tidak boleh menunggu kunci lepas
   (tinggi tidak boleh berubah saat overlay memudar): gambar besar (gulir 0) lebih dulu. */
ok(/let bootHold = win/.test(src), 'fase kunci layar pembuka ditandai')
const lockAt = src.indexOf('if (win && isScrollLocked()) {')
const holdAt = src.indexOf('if (bootHold) {')
const animAt = src.indexOf('if (anim) return', lockAt)
ok(lockAt >= 0 && holdAt > lockAt && animAt > holdAt, 'selama kunci gulir, header jendela digambar besar sebelum pengukuran diabaikan')
const hold = /if \(bootHold\) \{[\s\S]*?\n        \}/.exec(src)?.[0] ?? ''
ok(hold.includes('paint(false, false)') && hold.includes('setH(full)'), 'header terkunci langsung digambar besar (gulir 0), bukan menunggu kunci lepas')
ok(/bootHold = false/.test(src), 'setelah kunci lepas, pengukuran sebenarnya berjalan')
/* Mode jendela: satu aturan untuk semua menu. Halaman pendek (akun kosong) tidak jatuh ke flat/short/fadeOnly,
   ruang gulirnya ditambal spacer, jadi header tetap langsung mengecil begitu digulir sedikit. */
ok(/mode = win \? 'snap' : planMode\(natural, full, min\)/.test(src), 'mode jendela selalu snap, tidak flat/short')
ok(/const noRoom = IKUT_GULIR/.test(src) && !/miniOverflow\(natural/.test(src) && !/staticMini/.test(src), 'mode jendela tidak lagi punya cabang tanpa gulir nyata (fadeOnly)')
ok(/let bigOk = false/.test(src) && /bigOk = !noRoom/.test(src), 'penutupan header ditandai boleh/tidak saat mengukur')
ok(/mode !== 'snap' \|\| !bigOk/.test(src), 'snap diabaikan saat judul besar dimatikan')
ok(/if \(restore && mode === 'snap' && bigOk\)/.test(src), 'pemulihan gulir tidak membuka header di halaman tak bisa digulir')
ok(/e\.deltaY < 0 && collapsed && mode === 'snap' && bigOk/.test(src), 'roda tetikus tidak membuka header di halaman tak bisa digulir')
ok(/if \(noRoom \|\| mode !== 'snap'\) \{\r?\n\s+if \(collapsed\) toggle\(false, false\)\r?\n\s+if \(!arriving\) paint\(false, false\)/.test(src), 'halaman tanpa gulir nyata digambar besar')
ok(/const c = mode === 'snap' && bigOk && y > EXPAND_AT/.test(src), 'pindah menu: kecil hanya bila posisi tujuan sudah digulir')
ok(!/arrivalScroll/.test(src) && !/winView\.memo/.test(src), 'pindah menu tidak lagi memulihkan gulir/keadaan per menu')
/* kolom Cari melipat bersama header kecil, dan judul besar/kecil tak pernah tampil bersamaan di KEDUA arah */
ok(/fold = null/.test(src) && /ref=\{foldRef\}/.test(src) && /ref=\{foldInnerRef\}/.test(src), 'OneHeader punya slot fold')
ok(/--ph/.test(src) && /setP\(/.test(src) && /foldOf\(\)/.test(src), 'tinggi fold digerakkan JS bersama tinggi judul')
ok(/\(foldFull - curFold\)/.test(src) && /spacerFor\(natural, full, collH, foldFull\)/.test(src), 'fold diukur penuh di natural dan spacer: melipat tidak mengubah mode')
ok(/keptScroll\(y0, \(hFrom - hTo\) \+ \(pFrom - pTo\)\)/.test(src) && /sc\.scrollTop = y0 \+ \(yEnd - y0\) \* k/.test(src), 'gulir menempuh ke posisi akhir dengan kurva yang sama dengan tinggi (tanpa patahan), fold ikut dihitung')
ok(/--pr/.test(src) && /--pf/.test(src) && /translateY\(calc\(var\(--ph, var\(--pf, 0px\)\) - var\(--pf, var\(--ph, 0px\)\)\)\)/.test(src), 'fold meluncur naik/turun mengikuti tingginya; tanpa `--pf` tidak bergeser (fallback ke `--ph`, bukan 0)')
ok(!/opacity: 'var\(--bt, 1\)'[^]{0,80}\{fold\}/.test(src) && !/ref=\{foldRef\}[^]{0,200}--bt/.test(src), 'fold tidak dipudarkan oleh --bt (tak lenyap di tempat saat jari menempel)')
ok(/root\.dataset\.mini/.test(src) && /foldRef\.current\.inert = c/.test(src), 'akar diberi data-mini; fold inert saat kecil')
ok(/opacity 210ms cubic-bezier\(\.05,\.7,\.1,1\) 90ms/.test(src) && /opacity 90ms cubic-bezier\(\.3,0,1,1\)/.test(src), 'membesar: kecil keluar 90 ms, besar masuk setelah jeda 90 ms')
ok(/left \? 'pl-\[72px\]' : onBack \? 'pl-\[60px\]' : 'pl-2'/.test(src), 'judul kecil: jarak di sebelah avatar > di sebelah panah > tanpa tombol di kiri (tab utama)')
ok(/backIcon = 'chevron-left'/.test(src) && /<Icon name=\{backIcon\}/.test(src), 'ikon tombol kembali bisa diganti (X untuk panel Pengaturan)')
/* waktu pudar membesar: kecil sudah habis sebelum besar mulai terlihat (hitung langsung dari kurvanya) */
{
  const dec = bezier(.05, .7, .1, 1); const out = bezier(.3, 0, 1, 1)
  const big = (t) => dec(Math.min(1, Math.max(0, t - 90) / 210))
  const small = (t) => 1 - out(Math.min(1, t / 90))
  for (let t = 0; t <= 300; t += 5) ok(Math.min(big(t), small(t)) < 0.02, `t=${t} ms: judul kecil dan besar tidak sama-sama terlihat`)
}
const dash = readFileSync(new URL('../src/pages/Dashboard.jsx', import.meta.url), 'utf8')
ok(/fold=\{\(/.test(dash) && !/pillGone|pillRef/.test(dash), 'Dashboard: kolom Cari dilipat OneHeader, bukan dihitung dari posisi gulir')
const dashSearch = readFileSync(new URL('../src/pages/dashboard/DashboardSearch.jsx', import.meta.url), 'utf8')
ok(!/data-on=/.test(dash) && /hdr-pop/.test(dashSearch), 'Dashboard: ikon cari muncul lewat data-mini, bukan state React')
const css = readFileSync(new URL('../src/styles/pembuka-masuk.css', import.meta.url), 'utf8')
ok(/\[data-mini="true"\] button\.hdr-pop/.test(css) && !/hdr-pop\[data-on/.test(css), 'CSS: ikon cari mengikuti data-mini')
ok(dash.includes("viewKey={tab === 'rencana' ? tab + ':' + (rencTitle ?? '') : tab}"), 'Dashboard memberi tahu OneHeader menu/submenu yang aktif')
ok(/ready=\{loaded\}/.test(dash), 'Dashboard menahan header kecil sampai data pertama siap')
const tabs = readFileSync(new URL('../src/pages/dashboard/useDashboardTabs.js', import.meta.url), 'utf8')
ok(/if \(!desktopNow\.current\) return/.test(tabs), 'HP: pemulihan gulir per menu dipegang OneHeader, bukan Dashboard')
ok(!/region\.style\.transition/.test(src), 'tidak ada lagi transisi tinggi CSS yang bisa tidak sinkron dengan gulir')

console.log(`OK — ${n} pemeriksaan`)
