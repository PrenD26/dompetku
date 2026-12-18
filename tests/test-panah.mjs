/* Panah arus uang: pemasukan = panah bawah (`flow-in`), pengeluaran = panah atas (`flow-out`).
   Jalankan: `node tests/test-panah.mjs` */
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const SRC = new URL('../src/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const iconSrc = readFileSync(join(SRC, 'components/ui/Icon.jsx'), 'utf8')

function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.(jsx|js)$/.test(f)) out.push(p)
  }
  return out
}
const files = walk(SRC)

check('ikon flow-in, flow-out, trend-up, trend-down terdaftar dengan jalur gambar', () => {
  for (const k of ['flow-in', 'flow-out', 'trend-up', 'trend-down']) assert.match(iconSrc, new RegExp(`'${k}':`), k)
  for (const c of ['FLOW_IN', 'FLOW_OUT', 'TREND_UP', 'TREND_DOWN']) {
    const m = new RegExp(`const ${c} = \\['(M[^']+Z)'\\]`).exec(iconSrc)
    assert.ok(m && m[1].length > 100, c)
  }
})

check('flow-in adalah cermin vertikal flow-out (arah selalu berlawanan)', () => {
  const pts = (c) => [...new RegExp(`const ${c} = \\['([^']+)'\\]`).exec(iconSrc)[1].matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map((m) => [Number(m[1]), Number(m[2])])
  const out = pts('FLOW_OUT'); const inn = pts('FLOW_IN')
  const ys = (p) => p.map((x) => x[1])
  assert.ok(Math.min(...ys(out)) < -700 && Math.max(...ys(out)) < -100, 'flow-out: kepala di atas')
  assert.ok(Math.max(...ys(inn)) > -260 && Math.min(...ys(inn)) > -860, 'flow-in: kepala di bawah')
  assert.ok(Math.abs((Math.min(...ys(out)) + Math.max(...ys(inn))) + 960) < 2, 'simetris terhadap tengah kanvas')
})

check('arus uang tidak lagi memakai arrow-up/arrow-down bawaan', () => {
  /* Pemakaian umum (tombol kirim, panah \"buka\" pencarian) sengaja tetap arrow-up. */
  const boleh = new Set(['components/ui/AskBar.jsx', 'components/layout/DesktopSearch.jsx', 'components/ui/Icon.jsx'])
  for (const f of files) {
    const rel = f.slice(SRC.length).replace(/\\/g, '/')
    if (boleh.has(rel)) continue
    const s = readFileSync(f, 'utf8')
    assert.ok(!/['"]arrow-(up|down)['"]/.test(s), `${rel} masih memakai arrow-up/arrow-down`)
  }
})

check('pemasukan selalu flow-in dan pengeluaran selalu flow-out', () => {
  for (const f of files) {
    const s = readFileSync(f, 'utf8')
    assert.ok(!/(isIn|income|pemasukan'?)\s*\?\s*'flow-out'/.test(s), `${f}: pemasukan berpanah atas`)
    assert.ok(!/(isIn|income)\s*\?\s*[^:]+:\s*'flow-in'/.test(s), `${f}: pengeluaran berpanah bawah`)
  }
})

console.log(`\n${n} tes lulus`)
