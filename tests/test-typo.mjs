import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8').replace(/\r\n/g, '\n')

/* localStorage + navigator palsu, dipasang SEBELUM modul diimpor. */
const store = new Map()
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)) },
  removeItem: (k) => { store.delete(k) },
}
const props = new Map()
globalThis.document = { documentElement: { style: { setProperty: (k, v) => props.set(k, v), removeProperty: (k) => props.delete(k) } } }
let buzzed = null
Object.defineProperty(globalThis, 'navigator', { value: { vibrate: (p) => { buzzed = p; return true } }, configurable: true })

const typo = await import('../src/lib/view/typo.js')
const { default: fontScale, scaleFontSize } = await import('../scripts/postcss-font-scale.mjs')
const haptic = await import('../src/lib/view/haptic.js')

check('ukuran font: kosong/asing → bawaan 100, dijepit 85–125, dibulatkan kelipatan 5', () => {
  for (const bad of [null, undefined, '', 'besar', NaN, {}]) assert.equal(typo.normalizeFontSize(bad), 100, String(bad))
  assert.equal(typo.normalizeFontSize(10), 85)
  assert.equal(typo.normalizeFontSize(999), 125)
  assert.equal(typo.normalizeFontSize('112'), 110)
  assert.equal(typo.normalizeFontSize(115), 115)
  assert.equal(typo.normalizeFontSize(0), 85)
})

check('ketebalan: kosong/asing → 0, dijepit −100…+100, kelipatan 50', () => {
  for (const bad of [null, undefined, '', 'tebal', NaN]) assert.equal(typo.normalizeFontWeight(bad), 0, String(bad))
  assert.equal(typo.normalizeFontWeight(-500), -100)
  assert.equal(typo.normalizeFontWeight(500), 100)
  assert.equal(typo.normalizeFontWeight(30), 50)
  assert.equal(typo.normalizeFontWeight('-50'), -50)
  assert.equal(typo.normalizeFontWeight(0), 0)
})

check('label: persen untuk ukuran, kata untuk ketebalan', () => {
  assert.equal(typo.fontSizeLabel(100), '100%')
  assert.equal(typo.fontSizeLabel(500), '125%')
  assert.deepEqual([-100, -50, 0, 50, 100].map(typo.fontWeightLabel), ['Tipis', 'Agak tipis', 'Normal', 'Agak tebal', 'Tebal'])
})

check('simpan & baca lewat localStorage; nilai rusak jatuh ke bawaan', () => {
  assert.equal(typo.getFontSize(), 100)
  assert.equal(typo.getFontWeight(), 0)
  localStorage.setItem(typo.FS_KEY, '115'); localStorage.setItem(typo.FW_KEY, '50')
  assert.equal(typo.getFontSize(), 115)
  assert.equal(typo.getFontWeight(), 50)
  localStorage.setItem(typo.FS_KEY, 'xx'); localStorage.setItem(typo.FW_KEY, '')
  assert.equal(typo.getFontSize(), 100)
  assert.equal(typo.getFontWeight(), 0)
})

check('applyTypo: bawaan tidak menulis variabel; nilai lain memasang --fs dan --fw', () => {
  const root = document.documentElement
  typo.setFontSize(100); typo.setFontWeight(0)
  typo.applyTypo(root)
  assert.equal(props.size, 0)
  localStorage.setItem(typo.FS_KEY, '120'); localStorage.setItem(typo.FW_KEY, '-50')
  typo.applyTypo(root)
  assert.equal(props.get('--fs'), '1.2')
  assert.equal(props.get('--fw'), '-50')
  localStorage.setItem(typo.FS_KEY, '100'); localStorage.setItem(typo.FW_KEY, '0')
  typo.applyTypo(root)
  assert.equal(props.size, 0, 'kembali ke bawaan membersihkan variabel')
})

check('postcss: hanya px/rem/var(--text-*) dibungkus --fs; sisanya dibiarkan', () => {
  assert.equal(scaleFontSize('15px'), 'calc(15px * var(--fs, 1))')
  assert.equal(scaleFontSize('11.5px'), 'calc(11.5px * var(--fs, 1))')
  assert.equal(scaleFontSize('.875rem'), 'calc(.875rem * var(--fs, 1))')
  assert.equal(scaleFontSize('var(--text-sm)'), 'calc(var(--text-sm) * var(--fs, 1))')
  for (const keep of ['inherit', '100%', '1em', 'max(16px, 1em)', 'calc(15px * var(--fs, 1))', 'medium', '0']) {
    assert.equal(scaleFontSize(keep), null, keep)
  }
  const decl = { value: '13px' }
  const plugin = fontScale()
  plugin.Declaration['font-size'](decl)
  assert.equal(decl.value, 'calc(13px * var(--fs, 1))')
  plugin.Declaration['font-size'](decl)
  assert.equal(decl.value, 'calc(13px * var(--fs, 1))', 'dijalankan dua kali tidak membungkus ulang')
})

check('getar: nyala bawaan, mati menahan semua getaran', () => {
  buzzed = null
  assert.equal(haptic.hapticOn(), true)
  assert.equal(haptic.buzz(8), true)
  assert.equal(buzzed, 8)
  haptic.setHaptic(false)
  buzzed = null
  assert.equal(haptic.hapticOn(), false)
  assert.equal(haptic.buzz(8), false)
  assert.equal(buzzed, null)
  haptic.setHaptic(true)
  assert.equal(haptic.buzz([10, 20, 10]), true)
})

check('kode: tidak ada getaran langsung di luar haptic.js, dan vite memasang plugin ukuran font', () => {
  const dock = read('../src/components/layout/Dock.jsx')
  assert.ok(!/navigator\.vibrate/.test(dock))
  assert.match(dock, /haptic\('tap'\)/)
  assert.match(dock, /haptic\('press'\)/)
  /* Tidak satu berkas pun di src (selain haptic.js) boleh memanggil navigator.vibrate sendiri:
     sakelar Getar di Preferensi hanya berlaku bila semua getaran lewat haptic.js. */
  const root = new URL('../src/', import.meta.url)
  const offenders = readdirSync(root, { recursive: true })
    .filter((f) => /\.(jsx?|mjs)$/.test(f) && !/(^|[\\/])haptic\.js$/.test(f))
    .filter((f) => /navigator\.vibrate/.test(readFileSync(new URL(f, root), 'utf8')))
  assert.deepEqual(offenders, [])
  const vite = read('../vite.config.js')
  assert.match(vite, /postcss:\s*\{\s*plugins:\s*\[fontScale\(\)\]/)
})

check('index.css: tiap bobot Tailwind digeser --fw dan dijepit 400–800', () => {
  const css = read('../src/styles/index.css')
  for (const [name, base] of [['normal', 400], ['medium', 500], ['semibold', 600], ['bold', 700], ['extrabold', 800]]) {
    assert.ok(css.includes(`--font-weight-${name}: clamp(400, calc(${base} + var(--fw, 0)), 800);`), name)
  }
  assert.match(css, /@theme inline \{\s*--font-weight-normal/)
  assert.match(css, /html \{ font-weight: clamp\(400, calc\(400 \+ var\(--fw, 0\)\), 800\); \}/)
})

check('theme.js memanggil applyTypo di applyTheme', () => {
  const theme = read('../src/lib/view/theme.js')
  assert.match(theme, /import \{ applyTypo \} from '\.\/typo'/)
  assert.match(theme, /applyTypo\(root\)/)
})

check('Settings: font = lembar (bukan halaman), dua geseran, Suara sistem/Suara AI, Getar, kalender gajian', () => {
  const s = read('../src/components/settings/Settings.jsx')
  assert.ok(!s.includes("go('font')") && !s.includes('FontPage') && !s.includes("page === 'font'"))
  assert.ok(!s.includes('Suara notifikasi') && !s.includes('Suara jawaban'))
  assert.ok(!s.includes('[1, 5, 10, 15, 20, 25, 30]'), 'deretan tombol tanggal harus hilang')
  for (const needle of ['<FontSheet', 'Ukuran font', 'Ketebalan font', 'title="Suara sistem"', 'title="Suara AI"', 'title="Getar"', '<PaydayField']) {
    assert.ok(s.includes(needle), needle)
  }
  assert.match(s, /PAGE_ALIAS = \{[^}]*font: 'prefs'/)
  /* Ukuran di atas Ketebalan, keduanya SETELAH tombol Font dan SEBELUM bagian Suara. */
  const at = (t) => s.indexOf(t)
  assert.ok(at('title="Font"') < at('title="Ukuran font"'))
  assert.ok(at('title="Ukuran font"') < at('title="Ketebalan font"'))
  assert.ok(at('title="Ketebalan font"') < at('label="Suara & getar"'))
})

check('PaydayField memilih 1–31 dan petunjuknya sesuai siklus', () => {
  const src = read('../src/components/ui/PaydayField.jsx')
  assert.match(src, /Array\.from\(\{ length: 31 \}/)
  assert.match(src, /createPortal/)
  const grab = (re) => src.match(re)?.[0]
  assert.ok(grab(/const paydayHint = [\s\S]*?\n}\n/))
  assert.match(src, /bulan kalender/)
  assert.match(src, /hari terakhir bulan/)
})

console.log(`\n${n} tes lulus`)
