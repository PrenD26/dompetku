import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { SQUIRCLE_CLIP, SQUIRCLE_N, squirclePath, ringUri } from '../src/lib/view/squircle.js'
import { TINTS } from '../src/lib/view/tints.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const readCss = () => {
  const load = (name) => read('src/styles/' + name).replace(/@import\s+'\.\/([^']+)';/g, (_, f) => load(f))
  return load('index.css')
}
const css = readCss()
const iconSrc = read('src/components/ui/Icon.jsx')

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f)
  return statSync(p).isDirectory() ? walk(p) : /\.(jsx?|mjs)$/.test(f) ? [p] : []
})
const SRC = walk(new URL('../src', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))

/* ── bentuk ───────────────────────────────────────────── */
const nums = (d) => d.match(/-?\d*\.?\d+/g).map(Number)

check('squircle: tertutup, 4 kuadran simetris, di dalam kanvas 0..1', () => {
  assert.match(SQUIRCLE_CLIP, /^M[\d. ]+(C[\d. -]+)+Z$/)
  const v = nums(SQUIRCLE_CLIP)
  assert.ok(v.every((x) => x >= -0.002 && x <= 1.002), 'ada titik di luar kanvas')
  const pts = []
  for (let i = 0; i < v.length; i += 6) pts.push([v[i + 4] ?? v[0], v[i + 5] ?? v[1]])
  const ends = []
  for (let i = 2; i < v.length; i += 6) ends.push([v[i + 4], v[i + 5]])
  const near = (a, b) => Math.abs(a[0] - b[0]) < 0.004 && Math.abs(a[1] - b[1]) < 0.004
  for (const [x, y] of ends) {
    assert.ok(ends.some((p) => near(p, [1 - x, y])), 'tidak simetris kiri-kanan')
    assert.ok(ends.some((p) => near(p, [x, 1 - y])), 'tidak simetris atas-bawah')
  }
})

check(`squircle: kurva mengikuti |x|^${SQUIRCLE_N} + |y|^${SQUIRCLE_N} = 1 (simpangan < 0.01)`, () => {
  const v = nums(SQUIRCLE_CLIP)
  let p = [v[0], v[1]]
  let dev = 0
  for (let i = 2; i < v.length; i += 6) {
    const [x1, y1, x2, y2, x3, y3] = v.slice(i, i + 6)
    for (let t = 0; t <= 1; t += 0.1) {
      const u = 1 - t
      const x = u ** 3 * p[0] + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3 * x3
      const y = u ** 3 * p[1] + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t ** 3 * y3
      dev = Math.max(dev, Math.abs(Math.abs(2 * x - 1) ** SQUIRCLE_N + Math.abs(2 * y - 1) ** SQUIRCLE_N - 1))
    }
    p = [x3, y3]
  }
  assert.ok(dev < 0.01, `simpangan ${dev}`)
})

check('index.css memakai jalur squircle yang sama persis dengan src/lib/view/squircle.js', () => {
  assert.ok(css.includes(ringUri('white', ` stroke-opacity='.16'`)), '.oui-tile::after tidak sinkron')
  const dashed = ringUri('black', ` stroke-dasharray='7 5' stroke-linecap='round'`)
  assert.equal(css.split(dashed).length - 1, 2, '.oui-dashed (mask + -webkit-mask) tidak sinkron')
  assert.ok(squirclePath(1, 0, 3) === SQUIRCLE_CLIP)
})

check('IconTile memasang clipPath #oui-squircle dan main.jsx memuat <SquircleDefs />', () => {
  assert.match(read('src/components/ui/IconTile.jsx'), /id="oui-squircle"[^>]*clipPathUnits="objectBoundingBox"/)
  assert.match(read('src/main.jsx'), /<SquircleDefs \/>/)
  assert.match(css, /clip-path: url\(#oui-squircle\)/)
})

check('tidak ada ubin yang masih punya sudut border-radius sendiri (menimpa squircle)', () => {
  for (const f of SRC) {
    for (const [i, line] of readFileSync(f, 'utf8').split('\n').entries()) {
      if (/oui-tile|<IconTile/.test(line) && /rounded-/.test(line)) assert.fail(`${f}:${i + 1}: ${line.trim()}`)
    }
  }
})

/* ── warna ────────────────────────────────────────────── */
check('tiap kunci TINTS punya kelas .oui-* di index.css', () => {
  for (const [k, cls] of Object.entries(TINTS)) {
    const tone = cls.split(' ')[1]
    assert.ok(new RegExp(`\\.${tone}\\s*\\{`).test(css), `${k}: .${tone} tidak ada`)
  }
})

check('semua warna yang dipakai kode (tint=, CAT_TINTS, GOAL_COLORS, LOOK) ada di TINTS', () => {
  const ok = new Set(Object.keys(TINTS))
  const used = new Set()
  for (const f of SRC) {
    const s = readFileSync(f, 'utf8')
    for (const m of s.matchAll(/\btint="([a-z]+)"/g)) used.add(m[1])
    for (const m of s.matchAll(/\btint=\{([^}]*)\}/g)) for (const q of m[1].matchAll(/(?:[?:]|\{\s*)\s*'([a-z]+)'/g)) used.add(q[1])
    for (const m of s.matchAll(/\btint = '([a-z]+)'/g)) used.add(m[1])
    if (/Insights\.jsx$/.test(f)) for (const m of s.matchAll(/\['[\w-]+', '([a-z]+)'\]/g)) used.add(m[1])
    for (const m of s.matchAll(/CAT_TINTS = \[([^\]]+)\]/g)) m[1].split(',').forEach((x) => used.add(x.trim().replace(/'/g, '')))
    for (const m of s.matchAll(/key: '([a-z]+)', label: '[^']+', tone/g)) used.add(m[1])
  }
  used.delete('')
  for (const k of used) if (!['true', 'false'].includes(k)) assert.ok(ok.has(k), `warna tak dikenal: ${k}`)
})

/* ── simbol ───────────────────────────────────────────── */
const imports = [...iconSrc.matchAll(/^import (m_\w+) from '@material-symbols\/svg-500\/rounded\/(\w+)-fill\.svg\?raw'/gm)]
const iconBlock = iconSrc.slice(iconSrc.indexOf('const ICONS = {'), iconSrc.indexOf('export const hasIcon'))
const mapped = [...iconBlock.matchAll(/^  '?([\w-]+)'?: G\((m_\w+)\),$/gm)]

check('setiap import Material Symbols dipakai dan setiap pemakaian punya import', () => {
  const have = new Set(imports.map((m) => m[1]))
  const used = new Set(mapped.map((m) => m[2]))
  for (const v of used) assert.ok(have.has(v), `${v} dipakai tapi tak diimpor`)
  for (const v of have) assert.ok(used.has(v), `${v} diimpor tapi tak dipakai`)
  assert.ok(imports.length > 100)
})

check('tidak ada kunci ikon ganda di ICONS', () => {
  const keys = mapped.map((m) => m[1])
  assert.equal(new Set(keys).size, keys.length)
})

check('Font Awesome sudah tidak diimpor di mana pun', () => {
  for (const f of SRC) assert.ok(!/from '@fortawesome/.test(readFileSync(f, 'utf8')), f)
})

check('ikon garis menu utama: kuncinya ada di ICONS, setiap import dipakai, berkasnya ada', () => {
  const outImports = [...iconSrc.matchAll(/^import (o_\w+) from '@material-symbols\/svg-500\/rounded\/(\w+)\.svg\?raw'/gm)]
  const from = iconSrc.indexOf('const OUTLINE = {')
  const outMapped = [...iconSrc.slice(from, iconSrc.indexOf('\n}\n', from)).matchAll(/^  '?([\w-]+)'?: G\((o_\w+)\),$/gm)]
  assert.ok(from > 0 && outMapped.length >= 3)
  const keys = new Set(mapped.map((m) => m[1]))
  for (const [, key] of outMapped) assert.ok(keys.has(key), `${key}: ada di OUTLINE tapi tak ada di ICONS`)
  const have = new Set(outImports.map((m) => m[1]))
  const used = new Set(outMapped.map((m) => m[2]))
  for (const v of used) assert.ok(have.has(v), `${v} dipakai tapi tak diimpor`)
  for (const v of have) assert.ok(used.has(v), `${v} diimpor tapi tak dipakai`)
  const root = new URL('../node_modules/@material-symbols/svg-500/rounded/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
  if (!existsSync(root)) { console.log('   (berkas SVG dilewati: belum npm install)'); return }
  for (const m of outImports) assert.match(readFileSync(join(root, `${m[2]}.svg`), 'utf8'), /<path[^>]*\sd="/, `${m[2]}: tidak ada <path d>`)
})

check('menu utama memakai ikon garis untuk tab yang tidak aktif', () => {
  for (const f of ['src/components/layout/Dock.jsx', 'src/components/layout/Rail.jsx']) {
    assert.match(read(f), /<Icon name=\{icon\} size=\{\d+\} outline=\{/, f)
  }
})

check('berkas SVG Material Symbols ada di node_modules (dilewati bila belum npm install)', () => {
  const dir = new URL('../node_modules/@material-symbols/svg-500/rounded/', import.meta.url)
  const root = dir.pathname.replace(/^\/([A-Za-z]:)/, '$1')
  if (!existsSync(root)) { console.log('   (lewati: jalankan `npm i @material-symbols/svg-500` lalu ulangi)'); return }
  const all = readdirSync(root).filter((f) => f.endsWith('-fill.svg')).map((f) => f.replace('-fill.svg', ''))
  const bad = []
  for (const m of imports) {
    const f = join(root, `${m[2]}-fill.svg`)
    if (!existsSync(f)) {
      /* Saran: nama yang memuat kata pertama atau kata terpanjangnya. */
      const words = m[2].split('_').sort((x, y) => y.length - x.length)
      const hits = all.filter((x) => x.startsWith(m[2].split('_')[0]) || x.includes(words[0])).slice(0, 8)
      bad.push(`  ${m[2]}  (kunci: ${mapped.filter((k) => k[2] === m[1]).map((k) => k[1]).join(', ')})\n      mirip: ${hits.join(', ') || '(tidak ada)'}`)
    } else {
      assert.match(readFileSync(f, 'utf8'), /<path[^>]*\sd="/, `${m[2]}: tidak ada <path d>`)
    }
  }
  assert.equal(bad.length, 0, `${bad.length} ikon tidak ada di paket — ganti namanya di Icon.jsx (import + pemetaan):\n${bad.join('\n')}`)
})

check('tombol + Tambah di kepala halaman seragam, tanpa latar chip', () => {
  const head = read('src/components/layout/KelolaHead.jsx')
  assert.ok(!/addTone|ADD_TONE/.test(head), 'varian chip masih ada di KelolaHead')
  for (const f of SRC) {
    const src = readFileSync(f, 'utf8')
    for (const m of src.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)) {
      if (!/Tambah/.test(m[2])) continue
      assert.ok(!/--chip\b/.test(m[1]), `${f}: tombol + Tambah masih berlatar chip`)
    }
  }
})

console.log(`\n${n} tes lulus`)
