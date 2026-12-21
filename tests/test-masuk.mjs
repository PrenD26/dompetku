/* Gerak masuk aplikasi setelah layar pembuka hilang, dan ketikan sapaan Avara AI.
   Jalankan: `node tests/test-masuk.mjs`. Tanpa DOM dan tanpa jaringan. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ENTER_TOTAL_MS, enterDelay, enterTargets } from '../src/lib/view/enterRise.js'

let n = 0
const ok = (cond, msg) => { assert.ok(cond, msg); n += 1 }
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const readCss = () => {
  const load = (name) => read('src/styles/' + name).replace(/@import\s+'\.\/([^']+)';/g, (_, f) => load(f))
  return load('index.css')
}

/* ===== Gerak masuk aplikasi ===== */
eq(enterTargets(null), [], 'tanpa akar aman')
const seen = []
const found = [{ id: 'a' }, { id: 'b' }]
eq(enterTargets({ querySelectorAll: (sel) => { seen.push(sel); return found } }), found, 'target diambil dari akar')
ok(seen[0].includes('.app-rise') && seen[0].includes('.rise-stagger > :not(header):not(.fixed)'),
  'selektor gerak masuk mencakup penanda app-rise dan kartu, tanpa header/lapisan tetap')

const late = { classList: { contains: (c) => c === 'app-rise-late' } }
eq(enterDelay(late), 280, 'kepala/tombol melayang menyusul setelah isi mulai')
eq(enterDelay({ classList: { contains: () => false } }), 0, 'tanpa penanda: tanpa jeda')

const mkChild = (excluded) => ({
  excluded,
  classList: { contains: () => false },
  matches: (sel) => excluded && sel === 'header, .fixed',
})
const kids = [mkChild(true), mkChild(false), mkChild(false), mkChild(true), mkChild(false)]
const parent = { classList: { contains: (c) => c === 'rise-stagger' }, children: kids }
for (const k of kids) k.parentElement = parent
eq(enterDelay(kids[1]), 110, 'anak pertama yang dianimasikan mulai 110 ms')
eq(enterDelay(kids[2]), 165, 'anak berikutnya menyusul 55 ms')
eq(enterDelay(kids[4]), 220, 'header/lapisan tetap tidak ikut dihitung urutannya')
eq(enterDelay(mkChild(false)), 0, 'anak tanpa wadah rise-stagger tanpa jeda')
const many = Array.from({ length: 12 }, () => mkChild(false))
const wide = { classList: { contains: (c) => c === 'rise-stagger' }, children: many }
for (const k of many) k.parentElement = wide
eq(enterDelay(many[9]), 550, 'jeda dibatasi delapan langkah supaya daftar panjang tidak lambat')
eq(enterDelay({ classList: { contains: (c) => c === 'app-rise-late' }, parentElement: wide }), 280, 'penanda late menang atas urutan wadah')
ok(ENTER_TOTAL_MS >= 550 + 620, 'status masuk dilepas setelah jeda terpanjang + durasi animasi')

const rise = read('src/lib/view/enterRise.js')
ok(rise.includes("fill: 'backwards'") && !/fill:\s*'(?:both|forwards)'/.test(rise),
  'animasi masuk memakai fill backwards supaya transform tidak tertinggal permanen')
ok(rise.includes('a.cancel()') && rise.includes('reduced()'), 'animasi dibatalkan saat dibersihkan dan mati saat gerak Mati')
ok(rise.includes("transform: 'translateY(34px)'") && rise.includes("transform: 'none'"),
  'komponen naik dari bawah ke tempat asalnya')
ok(rise.includes("opacity: 0") && rise.includes('opacity: 1'), 'menyertai pudar masuk')

const app = read('src/App.jsx')
ok(app.includes('onGone={markBooted}') && app.includes('booted={booted}'), 'App menandai Dashboard dan layar masuk setelah pembuka hilang')
ok(/login-wrap[^\n]*app-enter/.test(app), 'layar masuk ikut memakai gerak masuk setelah pembuka')
const boot = read('src/components/layout/BootScreen.jsx')
ok(/useLayoutEffect\(\(\) => \{\s*if \(gone\) onGone\?\.\(\)/.test(boot),
  'pembuka memberi sinyal sebelum dicat agar tidak ada kedipan halaman utuh')
const dash = read('src/pages/Dashboard.jsx')
ok(dash.includes('useEnterRise(enter, rootRef)') && dash.includes('ENTER_TOTAL_MS'),
  'Dashboard memakai hook gerak masuk dan total waktu aman')
ok(/const enter = booted && !enterDone && !reduced\(\)/.test(dash), 'gerak masuk hanya sekali dan mati di gerak Mati')
ok(/reduced\(\) \? 0 : gerakMs\(ENTER_TOTAL_MS\)/.test(dash), 'gerak Mati langsung menutup status masuk supaya tidak menyala belakangan')

const css = readCss()
ok(css.includes('@keyframes app-rise') && /html:not\(\[data-gerak="mati"\]\) \.login-wrap\.app-enter \.anim-rise/.test(css),
  'layar masuk memakai keyframe app-rise')
ok(/html:not\(\[data-gerak="mati"\]\) \.login-wrap\.app-enter [^{]*\{[^}]*animation: app-rise [^;]*backwards/.test(css),
  'animasi masuk layar masuk tidak menahan transform permanen')
ok(!/\.app-enter\s+\.app-rise\b/.test(css.replace(/\.login-wrap\.app-enter/g, '')),
  'komponen Dashboard memakai WAAPI, bukan kelas CSS yang bisa menimpa animasi dasarnya')
ok(/@media \(prefers-reduced-motion: reduce\)[\s\S]*\.login-wrap\.app-enter :is\(\.anim-rise, \.anim-sheet-up\) \{ animation: none/.test(css),
  'layar masuk diam saat OS minta gerak dikurangi')

const one = read('src/components/layout/OneHeader.jsx')
ok((one.match(/enter \? ' app-rise'/g) ?? []).length >= 3, 'kepala, baris aksi, dan lipatan ikut naik')
const rail = read('src/components/layout/Rail.jsx')
const dock = read('src/components/layout/Dock.jsx')
const fabs = read('src/components/layout/DesktopFabs.jsx')
/* Dock punya kelas sendiri (`app-rise-dock`): naik hanya dengan transform tanpa opacity, supaya kaca (backdrop-filter) tidak putih
   selama animasi (lihat enterRise.js). Rail dan FAB desktop tetap `app-rise-late`. */
for (const [name, src, kelas] of [['Rail', rail, 'app-rise-late'], ['Dock', dock, 'app-rise-dock'], ['DesktopFabs', fabs, 'app-rise-late']]) {
  ok(src.includes('enter = false') && src.includes(`' app-rise ${kelas}'`), `${name}: navigasi ikut naik setelah isi`)
}
ok(dash.includes("DesktopHeader") && dash.includes('<DataStatus') && (dash.match(/enter \? 'app-rise' : undefined/g) ?? []).length >= 2,
  'kepala desktop dan bilah status ikut naik')

/* ===== Sapaan Avara AI diketik satu per satu ===== */
const ai = read('src/components/ui/AvaraAiPage.jsx')
ok(ai.includes('function useTypedText(text, active, ready = true)'), 'sapaan memakai ketikan bertahap')
ok(ai.includes('text.slice(0, n)') && ai.includes('setInterval'), 'teks muncul satu huruf tiap langkah')
ok(ai.includes('greetText') && ai.includes('Mau tahu apa hari ini?'), 'teks sapaan tetap memuat salam dan pertanyaan')
ok(ai.includes('useTypedText(greetText, active, ready)') && ai.includes('<Greeting greetText={greetText} active={!hidden} ready={settled} />'),
  'ketikan hanya berjalan saat halaman kosong terlihat, dan baru mulai setelah halaman selesai naik')
ok(ai.includes('if (!ready) return undefined') && ai.includes('function Greeting('), 'ketikan terisolasi di komponen sendiri dan menunggu halaman selesai naik')
ok(ai.includes("aria-label={greetText.replace('\\n', ' ')}") && ai.includes('aria-hidden="true">{greet.text}') && ai.includes('min-h-[2.5em]'),
  'pembaca layar membaca sapaan utuh dan tinggi judul tidak melompat')
ok(ai.includes('ai-caret') && ai.includes('greet.typing'), 'kursor tampil selama mengetik')
ok(ai.includes('gerakMs(GREET_MS)') && ai.includes('reduced()'), 'kecepatan mengikuti tingkat gerak dan mati di gerak Mati')
ok(/useLayoutEffect\(\(\) => \{[\s\S]*setTyped\(\{ text, on: true, n: 0 \}\)/.test(ai),
  'ketikan dimulai ulang dari awal sebelum dicat saat halaman dibuka lagi')
ok(/\.ai-caret\s*\{[^}]*animation: ai-caret/.test(css) && css.includes('@keyframes ai-caret'), 'kursor berkedip punya animasi')
ok(/@media \(prefers-reduced-motion: reduce\) \{ \.ai-page-in, \.ai-page-out, \.ai-caret \{ animation: none; \} \}/.test(css),
  'kursor diam saat OS minta gerak dikurangi')

console.log(`OK — ${n} pemeriksaan`)
