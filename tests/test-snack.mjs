/* Snackbar (Toaster): letak di atas dock / tombol Simpan, dan warna terang-gelap.
   Jalankan: `node tests/test-snack.mjs` */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { snackLift, SNACK_GAP } from '../src/lib/view/snackAnchor.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const A = (kind, top, height = 56, width = 360) => ({ kind, top, height, width })

/* ── letak ────────────────────────────────────────────── */
check('tanpa penanda → null (CSS yang menentukan)', () => {
  assert.equal(snackLift([], 800), null)
  assert.equal(snackLift(undefined, 800), null)
})

check('panel Catat: 12 px di atas baris Simpan (contoh desain: Simpan di y=728 pada layar 800)', () => {
  assert.equal(SNACK_GAP, 12)
  assert.equal(snackLift([A('panel', 728)], 800), 84)
})

check('Beranda: 12 px di atas pembungkus dock', () => {
  assert.equal(snackLift([A('dock', 723)], 800), 89)
})

check('panel menang atas dock (dock tersembunyi di belakang panel)', () => {
  assert.equal(snackLift([A('dock', 723), A('panel', 728)], 800), 84)
})

check('panel penuh tanpa penanda panel: dock diabaikan', () => {
  assert.equal(snackLift([A('dock', 723)], 800, { fullPanel: true }), null)
})

check('dock tersembunyi (layar lebar, ukuran 0) diabaikan', () => {
  assert.equal(snackLift([A('dock', 0, 0, 0)], 800), null)
  assert.equal(snackLift([A('dock', 800, 56, 0)], 800), null)
})

check('penanda di luar layar (top >= tinggi layar) diabaikan', () => {
  assert.equal(snackLift([A('panel', 900)], 800), null)
})

check('beberapa penanda sejenis: yang paling atas dipakai, tidak pernah negatif', () => {
  assert.equal(snackLift([A('panel', 700), A('panel', 600)], 800), 212)
  assert.equal(snackLift([A('panel', -50)], 800), 862)
  assert.equal(snackLift([A('panel', 788.4)], 800), 24, 'dibulatkan')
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

check('dock dan baris Simpan menandai diri sebagai penanda letak', () => {
  assert.match(read('src/components/layout/Dock.jsx'), /data-snack-anchor="dock"/)
  assert.match(read('src/components/ui/AmountPad.jsx'), /data-snack-anchor="panel"/)
  assert.match(read('src/components/debt/DebtForm.jsx'), /data-snack-anchor="panel"/)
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

console.log(`\n${n} pemeriksaan lolos`)
