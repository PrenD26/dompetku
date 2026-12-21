/* Snackbar (Toaster): letak di atas layar, animasi tetes air dari lubang kamera, dan warna terang-gelap.
   Jalankan: `node tests/test-snack.mjs` */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

/* ── letak + animasi ──────────────────────────────────── */
const css0 = read('src/styles/snackbar.css')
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
  assert.match(inK, /0%, 70% \{[^}]*opacity: 0;/, 'isi harus tersembunyi sampai tetesan mendarat')
  assert.match(inK, /100%\s*\{[^}]*opacity: 1;/)
  assert.match(keyframes('toast-kids-out'), /28%, 100% \{[^}]*opacity: 0;/)
  assert.match(css0, /\.anim-toast > :not\(\.snack-sheen\) \{ animation: toast-kids-in \.64s/)
  assert.match(css0, /\.anim-toast-out > :not\(\.snack-sheen\), \.anim-toast-swipe > :not\(\.snack-sheen\) \{ animation: toast-kids-out \.44s[^}]*forwards/)
  assert.match(css0, /\.anim-toast, \.anim-toast > :not\(\.snack-sheen\), \.anim-toast-out > :not\(\.snack-sheen\), \.anim-toast-swipe > :not\(\.snack-sheen\) \{ animation: none; \}/, 'gerak dikurangi')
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
  assert.match(rm, /\.anim-toast, \.anim-toast > :not\(\.snack-sheen\), \.anim-toast-out > :not\(\.snack-sheen\), \.anim-toast-swipe > :not\(\.snack-sheen\) \{ animation: none; \}/)
  assert.match(rm, /\.anim-toast-out \{ animation: toast-fade-out/)
})

/* ── warna ────────────────────────────────────────────── */
const css = read('src/styles/snackbar.css')
const block = css
const tokens = (re) => Object.fromEntries([...block.match(re)[1].matchAll(/--snack-([a-z]+):\s*(#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2]]))
const light = tokens(/:root \{([^}]*)\}/)
const darkOver = tokens(/\.dark \{([^}]*)\}/)
const dark = { ...light, ...darkOver }

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

check('token snackbar lengkap di terang; mode gelap menimpa latar & tinta', () => {
  assert.deepEqual(Object.keys(light).sort(), ['action', 'bad', 'bg', 'info', 'ink', 'ok', 'warn'])
  assert.deepEqual(Object.keys(darkOver).sort(), ['bg', 'ink'])
})

check('mode terang: bilah gelap (#2B303D), aksi biru muda (#9BBFFF)', () => {
  assert.equal(light.bg.toUpperCase(), '#2B303D')
  assert.equal(light.action.toUpperCase(), '#9BBFFF')
})

check('mode gelap: permukaan gelap (kaca buram), tidak lagi putih', () => {
  assert.ok(lum(dark.bg) < 0.1, 'latar mode gelap harus gelap')
  assert.match(css0, /backdrop-filter: blur\(18px\)/)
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

check('Toaster: tanpa garis progres/chip/tombol X; ikon lingkaran per jenis', () => {
  assert.doesNotMatch(toaster, /toast-bar|toast-track|toast-chip|aria-label="Tutup"|snack-dot/)
  assert.match(toaster, /success: \{ icon: 'check', sr: '' \}/)
  assert.match(toaster, /error: \{ icon: 'alert', sr: 'Galat\. ' \}/)
  assert.match(toaster, /warning: \{ icon: 'alert', sr: 'Peringatan\. ' \}/)
  assert.match(toaster, /info: \{ icon: 'info', sr: '' \}/)
  assert.match(toaster, /className="snack-ic-in"/)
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

check('cincin kamera APK ikut warna toast, tidak selalu biru info', () => {
  const halo = css0.slice(css0.indexOf('.snack-halo { --tone:'), css0.indexOf('@keyframes snack-halo'))
  assert.match(halo, /\.snack-halo \{ --tone: var\(--snack-info\); display: none; \}/)
  assert.match(halo, /\.snack-halo\[data-toast="success"\] \{ --tone: var\(--snack-ok\); \}/)
  assert.match(halo, /\.snack-halo\[data-toast="error"\] \{ --tone: var\(--snack-bad\); \}/)
  assert.match(halo, /\.snack-halo\[data-toast="warning"\] \{ --tone: var\(--snack-warn\); \}/)
  const native = halo.slice(halo.indexOf('html.native .snack-halo {'))
  assert.doesNotMatch(native.slice(0, native.indexOf('}') + 1), /--tone:/, 'blok APK tidak boleh menimpa nada toast')
})

check('cincin kamera APK punya cahaya halus di sekeliling lubang', () => {
  assert.match(css0, /html\.native \.snack-halo::after \{[\s\S]*?radial-gradient\(closest-side,[\s\S]*?var\(--tone\)/)
  assert.match(css0, /html\.native \.snack-halo::before \{[^}]*z-index: 1;/)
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

check('keluar dengan geseran: memakai tetesan yang sama dari posisi jari, isi ikut disembunyikan', () => {
  const k = keyframes('toast-drip-out')
  assert.match(k, /0%\s*\{[^}]*translateY\(var\(--sw, 0px\)\)/)
  assert.match(k, /100% \{[^}]*opacity: 0/)
  assert.match(css0, /\.anim-toast-swipe \{ animation: toast-drip-out \.44s[^}]*forwards/)
  assert.doesNotMatch(css0, /@keyframes toast-swipe-out/)
  assert.match(css0, /\.anim-toast-swipe > :not\(\.snack-sheen\) \{ animation: toast-kids-out/)
})

check('geser tutup menghormati gerak dikurangi dan Mati; Halus dipangkas global', () => {
  assert.match(css0, /\.anim-toast-swipe \{ animation: toast-fade-out \.12s/)
  const masuk = read('src/styles/pembuka-masuk.css')
  assert.match(masuk, /html\[data-gerak="mati"\] :is\([\s\S]*?\.anim-toast-out, \.anim-toast-swipe[\s\S]*?\) \{ opacity: 0; \}/)
  assert.ok(!css0.includes('[data-gerak="halus"]'))
})

/* ── tombol AI: bahan sama dengan dock, tandanya logo Avara ──────── */
check('tombol AI memakai bahan dock (klasik solid, kaca frosted) dan tanda Avara', () => {
  const asisten = read('src/styles/asisten.css')
  assert.match(asisten, /\.ai-fab:not\(\.dock-glass\) \{ background-color: var\(--surface\); \}/)
  assert.doesNotMatch(asisten, /\.ai-fab[^{]*\{[^}]*color-mix\(in srgb, var\(--a(?:500|600)\) 1[26]%/)
  assert.doesNotMatch(asisten, /\.ai-fab \{[^}]*animation/)
  assert.match(asisten, /\.avara-mark \{ --mark-deep: var\(--a600\)/)
  assert.match(read('src/components/layout/Dock.jsx'), /<LogoMark size=\{24\} \/>/)
  assert.doesNotMatch(read('src/components/ui/AvaraAiPage.jsx'), /name="ai"/)
  /* Transform/opacity/will-change di leluhur menjadi backdrop root: wadah FAB tidak boleh
     memasangnya secara permanen, hanya saat .is-hidden, supaya kaca tombol AI mengaburkan halaman. */
  const fabs = asisten.slice(asisten.indexOf('.dock-fabs {'), asisten.indexOf('@media (prefers-reduced-motion', asisten.indexOf('.dock-fabs {')))
  assert.doesNotMatch(fabs.slice(0, fabs.indexOf('.dock-fabs.is-hidden')), /transform:|opacity:|will-change:/)
  assert.match(fabs, /\.dock-fabs\.is-hidden \{[^}]*transform: translate3d\(0, 5\.5rem, 0\)/)
})

check('Avara AI di Pengaturan memakai tanda Avara; deskripsi ShopeePay di menu notifikasi dihapus', () => {
  const settings = read('src/components/settings/Settings.jsx')
  const desktop = read('src/components/settings/DesktopSettings.jsx')
  assert.ok(!settings.includes('icon="ai"'), 'tidak ada lagi ikon bintang di Pengaturan')
  assert.match(settings, /<Row icon=\{<LogoMark size=\{20\} className="avara-mark-mono" \/>\}/)
  assert.ok(!settings.includes('Usulan transaksi dari ShopeePay'), 'deskripsi menu notifikasi dihapus')
  assert.match(desktop, /key === 'avara'[\s\S]*?<LogoMark size=\{19\}/)
  assert.match(read('src/components/ui/Controls.jsx'), /typeof icon === 'string'/)
})

check('kamera scan ada di search bar atas kartu (Dashboard); Riwayat tidak punya kolom cari sendiri (pakai Cari global)', () => {
  assert.match(read('src/pages/Dashboard.jsx'), /onOpenScan=\{openScanCamera\}/)
  assert.match(read('src/pages/dashboard/DashboardSearch.jsx'), /aria-label="Scan struk dengan kamera"/)
  assert.doesNotMatch(read('src/pages/Riwayat.jsx'), /Scan struk dengan kamera|searchTxs|riwayat-cari/)
  assert.doesNotMatch(read('src/components/transaction/SearchPanel.jsx'), /camera/)
})

console.log(`\n${n} pemeriksaan lolos`)
