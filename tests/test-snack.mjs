/* Snackbar (Toaster): letak di atas layar, animasi tetes air dari lubang kamera, dan warna terang-gelap.
   Jalankan: `node tests/test-snack.mjs` */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

/* ── letak + animasi ──────────────────────────────────── */
const css0 = read('src/styles/index.css')
const host = css0.slice(css0.indexOf('.snack-host {'), css0.indexOf('}', css0.indexOf('.snack-host {')))
const keyframes = (name) => {
  const at = css0.indexOf(`@keyframes ${name} {`)
  assert.ok(at > -1, `@keyframes ${name} tidak ada`)
  let depth = 0
  for (let i = css0.indexOf('{', at); i < css0.length; i++) {
    if (css0[i] === '{') depth += 1
    if (css0[i] === '}' && --depth === 0) return css0.slice(at, i + 1)
  }
  return ''
}

check('host snackbar menempel di ATAS (tengah), tidak lagi di dasar layar', () => {
  assert.match(host, /top: var\(--snack-top\)/)
  assert.doesNotMatch(host, /bottom:/)
  assert.match(host, /flex-direction: column;/)
  assert.doesNotMatch(host, /column-reverse/)
  assert.match(css0, /--snack-top: calc\(env\(safe-area-inset-top, 0px\) \+ 12px\)/)
})

check('posisi lubang kamera bisa disetel lewat --snack-cam', () => {
  assert.match(css0, /--snack-cam: -?\d+px;/)
  assert.match(css0, /--snack-hole: calc\(var\(--snack-cam\) - var\(--snack-top\) - 28px\)/)
})

check('masuk: mulai dari titik di lubang, jatuh, lalu melebar jadi pil penuh', () => {
  const k = keyframes('toast-drip-in')
  assert.match(k, /0%\s*\{[^}]*translateY\(var\(--snack-hole\)\)[^}]*clip-path: inset\(calc\(50% - 2px\)/)
  assert.match(k, /100%\s*\{[^}]*transform: none[^}]*clip-path: inset\(0 round 28px\)/)
  assert.match(css0, /\.anim-toast \{ animation: toast-drip-in \.64s/)
})

check('keluar: pil menyusut jadi tetesan lalu tertarik kembali ke lubang dan memudar', () => {
  const k = keyframes('toast-drip-out')
  assert.match(k, /0%\s*\{[^}]*clip-path: inset\(0 round 28px\)/)
  assert.match(k, /100%\s*\{[^}]*translateY\(var\(--snack-hole\)\)[^}]*opacity: 0/)
  assert.match(css0, /\.anim-toast-out \{ animation: toast-drip-out \.44s[^}]*forwards/)
})

check('isi kartu disembunyikan selama fase tetesan (tidak ada huruf nyasar di tetesan)', () => {
  const inK = keyframes('toast-kids-in')
  assert.match(inK, /0%, 70% \{ opacity: 0; \}/, 'isi harus tersembunyi sampai tetesan mendarat')
  assert.match(inK, /100% \{ opacity: 1; \}/)
  assert.match(keyframes('toast-kids-out'), /28%, 100% \{ opacity: 0; \}/)
  assert.match(css0, /\.anim-toast > \* \{ animation: toast-kids-in \.64s/)
  assert.match(css0, /\.anim-toast-out > \* \{ animation: toast-kids-out \.44s[^}]*forwards/)
  assert.match(css0, /\.anim-toast, \.anim-toast > \*, \.anim-toast-out > \* \{ animation: none; \}/, 'gerak dikurangi')
})

check('Toaster menahan kartu sampai animasi keluar selesai (EXIT_MS >= 440 ms)', () => {
  const m = read('src/components/ui/Toaster.jsx').match(/const EXIT_MS = (\d+)/)
  assert.ok(m && Number(m[1]) >= 440, 'EXIT_MS terlalu pendek')
})

check('bayangan lewat filter di host (box-shadow dipotong clip-path)', () => {
  assert.match(host, /filter: var\(--snack-drop\)/)
  assert.match(css0, /--snack-drop: drop-shadow\(/g)
  assert.doesNotMatch(css0, /--snack-shadow/)
})

check('gerak dikurangi: masuk tanpa animasi, keluar hanya memudar', () => {
  const rm = css0.slice(css0.lastIndexOf('@media (prefers-reduced-motion: reduce) {', css0.indexOf('.anim-toast-out { animation: toast-fade-out')))
  assert.match(rm, /\.anim-toast, \.anim-toast > \*, \.anim-toast-out > \* \{ animation: none; \}/)
  assert.match(rm, /\.anim-toast-out \{ animation: toast-fade-out/)
})

/* ── warna ────────────────────────────────────────────── */
const css = read('src/styles/index.css')
const block = css.slice(css.indexOf('/* ===== Snackbar'), css.indexOf('html { touch-action: manipulation;'))
const tokens = (re) => Object.fromEntries([...block.match(re)[1].matchAll(/--snack-([a-z]+):\s*(#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2]]))
const light = tokens(/:root \{([^}]*)\}/)
const dark = tokens(/\.dark \{([^}]*)\}/)

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

check('token snackbar lengkap di terang dan gelap', () => {
  for (const set of [light, dark]) {
    assert.deepEqual(Object.keys(set).sort(), ['action', 'bad', 'bg', 'ink', 'warn'])
  }
})

check('mode terang: bilah gelap (#2B303D), aksi biru muda (#9BBFFF)', () => {
  assert.equal(light.bg.toUpperCase(), '#2B303D')
  assert.equal(light.action.toUpperCase(), '#9BBFFF')
})

check('mode gelap: bilah dibalik jadi TERANG, lebih terang dari teksnya', () => {
  assert.ok(lum(dark.bg) > 0.6, 'latar mode gelap harus terang')
  assert.ok(lum(dark.bg) > lum(dark.ink))
  assert.ok(lum(light.bg) < 0.1, 'latar mode terang harus gelap')
})

check('kontras terbaca di kedua mode: teks >= 7, aksi >= 4.5, titik >= 3', () => {
  for (const [name, set] of [['terang', light], ['gelap', dark]]) {
    assert.ok(ratio(set.ink, set.bg) >= 7, `teks ${name}`)
    assert.ok(ratio(set.action, set.bg) >= 4.5, `aksi ${name}`)
    assert.ok(ratio(set.bad, set.bg) >= 3, `titik galat ${name}`)
    assert.ok(ratio(set.warn, set.bg) >= 3, `titik peringatan ${name}`)
  }
})

/* ── pemasangan ───────────────────────────────────────── */
const toaster = read('src/components/ui/Toaster.jsx')

check('penanda letak lama (data-snack-anchor, snackAnchor.js) sudah dihapus', () => {
  assert.doesNotMatch(toaster, /snackAnchor|readSnackBottom/)
  for (const f of ['components/layout/Dock.jsx', 'components/ui/AmountPad.jsx', 'components/debt/DebtForm.jsx']) {
    assert.doesNotMatch(read('src/' + f), /data-snack-anchor/, f)
  }
})

check('Toaster: tanpa ikon, garis progres, dan tombol X; titik hanya galat + peringatan', () => {
  assert.doesNotMatch(toaster, /import Icon/)
  assert.doesNotMatch(toaster, /toast-bar|toast-track|toast-chip|aria-label="Tutup"/)
  assert.match(toaster, /error: \{ cls: 'snack-dot-bad'/)
  assert.match(toaster, /warning: \{ cls: 'snack-dot-warn'/)
  assert.doesNotMatch(toaster, /success: \{ cls|info: \{ cls/)
})

check('Toaster: tinggi 56 px, sudut penuh, aksi 44 px', () => {
  assert.match(toaster, /min-h-14/)
  assert.match(toaster, /rounded-\[28px\]/)
  assert.match(toaster, /min-h-11 min-w-11/)
})

check('CSS lama (chip, progres, nada per jenis) sudah tidak ada', () => {
  assert.doesNotMatch(css, /\.toast-(tone|chip|track|fill|bar)\b/)
  assert.match(css, /\.snack-host \{/)
})

/* ── geser ke atas untuk menutup ──────────────────────── */
check('geser toast ke atas menutupnya: ambang, tangkap penunjuk lambat, dan kartu mengikuti jari', () => {
  assert.match(toaster, /const SWIPE_START = \d+/)
  assert.match(toaster, /const SWIPE_CLOSE = \d+/)
  assert.match(toaster, /const SWIPE_FLICK = 0\.\d+/)
  assert.match(toaster, /setPointerCapture/)
  assert.match(toaster, /dismiss\(t\.key, 'swipe'/)
  assert.match(toaster, /touchAction: 'none'/)
  assert.match(toaster, /t\.leaving === 'swipe' \? 'anim-toast-swipe'/)
})

check('penunjuk baru ditangkap setelah jari bergeser, supaya ketukan tombol aksi tetap sampai', () => {
  const down = toaster.slice(toaster.indexOf('const onDown'), toaster.indexOf('const onMove'))
  assert.doesNotMatch(down, /setPointerCapture/)
})

check('keluar dengan geseran: meluncur ke atas dari posisi jari, memudar, tanpa menyembunyikan isi', () => {
  const k = keyframes('toast-swipe-out')
  assert.match(k, /from \{[^}]*translateY\(var\(--sw, 0px\)\)/)
  assert.match(k, /to \{[^}]*opacity: 0/)
  assert.match(css0, /\.anim-toast-swipe \{ animation: toast-swipe-out \.2s[^}]*forwards/)
  assert.doesNotMatch(css0, /\.anim-toast-swipe > \*/)
})

check('geser tutup menghormati gerak dikurangi dan tingkat animasi Halus/Mati', () => {
  assert.match(css0, /\.anim-toast-swipe \{ animation: toast-fade-out \.12s/)
  assert.match(css0, /data-gerak="halus"\] :is\(\.anim-toast-out, \.anim-toast-swipe\)/)
  assert.match(css0, /\.anim-toast-out, \.anim-toast-swipe, \.fab-item\.is-out\r?\n\) \{ opacity: 0; \}/)
})

/* ── tombol AI: hanya bintangnya yang bergradasi ──────── */
check('tombol AI tetap polos; bintangnya bergradasi bergerak lewat mask', () => {
  assert.match(css0, /\.ai-fab \{ background-color: var\(--ink\); color: var\(--atd\); \}/)
  assert.doesNotMatch(css0, /\.ai-fab \{[^}]*animation/)
  const star = css0.slice(css0.indexOf('.ai-star {'), css0.indexOf('}', css0.indexOf('.ai-star {')))
  assert.match(star, /linear-gradient\(90deg, var\(--ai-a\), var\(--ai-b\), var\(--ai-c\), var\(--ai-a\)\) 0 0 \/ 200% 100%/, 'harus 90deg dan awal = akhir agar putaran tanpa sambungan')
  assert.match(star, /mask: var\(--ai-mask\)/)
  assert.match(star, /animation: ai-star-flow/)
  assert.match(read('src/components/layout/Dock.jsx'), /<AiStar size=\{22\} \/>/)
})

check('kamera scan ada di search bar atas kartu (Dashboard); Riwayat tidak punya kolom cari sendiri (pakai Cari global)', () => {
  assert.match(read('src/pages/Dashboard.jsx'), /onClick=\{openScanCamera\} aria-label="Scan struk dengan kamera"/)
  assert.doesNotMatch(read('src/pages/Riwayat.jsx'), /Scan struk dengan kamera|searchTxs|riwayat-cari/)
  assert.doesNotMatch(read('src/components/transaction/SearchPanel.jsx'), /camera/)
})

console.log(`\n${n} pemeriksaan lolos`)
