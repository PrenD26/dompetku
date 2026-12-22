/* Guide: isi topik, langkah tur, dan penyimpanan kemajuan.
   Jalankan: `node tests/test-guide.mjs` */
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const mem = new Map()
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)) },
}
let changed = 0
globalThis.window = new EventTarget()
window.addEventListener('avara:guide-changed', () => { changed += 1 })

const { GROUPS, TOPICS, TOUR_ID, guideSteps, readGuide, markDone, markWelcomed, markOpened, resetGuide, topicsDone, startGuide } = await import('../src/lib/view/guide.js')

let n = 0
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }

/* topik: id unik, tiap topik punya langkah berjudul dan berteks */
eq(new Set(TOPICS.map((t) => t.id)).size, TOPICS.length, 'id topik unik')
for (const t of TOPICS) {
  assert.ok(t.steps.length > 0, `${t.id} punya langkah`); n += 1
  for (const s of [...t.steps, ...guideSteps(TOUR_ID)]) {
    assert.ok(s.title && s.text && s.art, `${t.id}: langkah lengkap`); n += 1
  }
}

/* ilustrasi yang dipakai harus ada di GuideArt */
const art = readFileSync(new URL('../src/components/guide/GuideArt.jsx', import.meta.url), 'utf8')
const used = new Set([...TOPICS.map((t) => t.art), ...TOPICS.flatMap((t) => t.steps.map((s) => s.art)), ...guideSteps(TOUR_ID).map((s) => s.art), 'hero'])
for (const a of used) { assert.ok(new RegExp(`^  ${a}: \\(`, 'm').test(art), `ilustrasi "${a}" ada`); n += 1 }

/* kelompok: tiap topik masuk satu kelompok yang ada */
for (const t of TOPICS) { assert.ok(GROUPS.some(([k]) => k === t.group), `${t.id}: kelompok dikenal`); n += 1 }

/* penanda [data-guide="x"] yang disorot tur harus ada di kode form (kalau form berubah, tes ini memberi tahu) */
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]))
const srcText = walk(new URL('../src', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')).filter((f) => /\.jsx$/.test(f) && !/[\\/]guide[\\/]/.test(f)).map((f) => readFileSync(f, 'utf8')).join('\n')
const sel = TOPICS.flatMap((t) => t.steps).flatMap((s) => [s.target, s.click]).filter(Boolean)
for (const m of sel.flatMap((x) => [...x.matchAll(/data-guide="([^"]+)"/g)].map((r) => r[1]))) {
  assert.ok(srcText.includes(`data-guide="${m}"`) || (m === 'tujuan-tambah' && srcText.includes("'tujuan-tambah'")), `penanda data-guide="${m}" ada di form`); n += 1
}

/* langkah praktik: panel yang dibuka dikenal, dan tiap langkah berklik punya target */
const PANELS = new Set(['transaksi', 'wallet', 'kategori', 'anggaran', 'tujuan', 'hutang-piutang'])
for (const t of TOPICS) {
  for (const s of t.steps) {
    if (s.open) { assert.ok(PANELS.has(s.open), `${t.id}: panel "${s.open}" dikenal`); n += 1 }
    if (s.click) { assert.ok(s.target, `${t.id}: langkah berklik punya target`); n += 1 }
    if (s.via) { assert.ok(s.target, `${t.id}: langkah via punya target`); n += 1 }
    /* `open` hanya cadangan bila tombol asli tidak ada: tanpa `via`, form akan dibuka langsung dan pengguna tidak melihat menunya. */
    if (s.open) { assert.ok(s.via, `${t.id}: "${s.title}" membuka panel tanpa lewat tombol asli`); n += 1 }
  }
}

/* topik praktik: menu (tab) disorot dulu, baru form dibuka lewat tombol asli, dan tombol Tambah tidak diketuk di langkah pertama */
for (const id of ['wallet', 'kategori', 'anggaran', 'tujuan', 'hutang']) {
  const st = guideSteps(id)
  const firstVia = st.findIndex((s) => s.open)
  assert.ok(firstVia >= 2, `${id}: menu dan tombol disorot sebelum form dibuka`); n += 1
  assert.ok(st[0].tab && st[0].target, `${id}: langkah pertama menyorot menu`); n += 1
  assert.ok(!st[0].via && !st[1].open, `${id}: dua langkah awal tidak membuka form`); n += 1
}
assert.ok(guideSteps('transaksi').findIndex((s) => s.open) >= 1, 'transaksi: tombol + disorot sebelum form dibuka'); n += 1

/* segmen yang diketuk tur (`data-seg`) dipasang SegTabs; Pengaturan dan Dashboard menyambungkan jalur kembali ke Guide */
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8')
assert.ok(read('../src/components/ui/SegTabs.jsx').includes('data-seg={it.key}'), 'SegTabs memasang data-seg'); n += 1
assert.ok(read('../src/components/settings/Settings.jsx').includes("startGuide(id, { back: 'guide' })"), 'Pengaturan meminta kembali ke Guide'); n += 1
assert.ok(/openGuide: \w+/.test(read('../src/pages/Dashboard.jsx')), 'Dashboard memberi aksi openGuide'); n += 1

/* letak kartu: selalu di dalam layar dan tidak menutupi sorotan */
const { placeCard } = await import('../src/lib/view/guide.js')
for (const vh of [640, 720, 790, 900]) {
  for (let top = 0; top <= vh - 70; top += 10) {
    for (const h of [56, 120, 210]) {
      if (top + h > vh) continue
      const spot = { top, left: 20, width: 340, height: h }
      const c = placeCard({ spot, height: 340, vw: 384, vh })
      assert.ok(c.top >= 0 && c.top + c.height <= vh, `kartu di dalam layar (vh ${vh}, top ${top}, h ${h})`)
      if (c.side) assert.ok(c.side === 'below' ? c.top >= top + h : c.top + c.height <= top, `kartu tidak menutupi sorotan (vh ${vh}, top ${top}, h ${h})`)
    }
  }
}
n += 1
/* semua langkah punya sorotan */
for (const t of TOPICS) for (const s of t.steps) { assert.ok(s.target, `${t.id}: "${s.title}" punya sorotan`); n += 1 }

/* tur dan topik mengembalikan salinan; id asing kosong */
eq(guideSteps('tidak-ada'), [], 'id asing kosong')
eq(guideSteps(TOUR_ID).length > 0, true, 'tur punya langkah')
guideSteps(TOUR_ID)[0].title = 'diubah'
eq(guideSteps(TOUR_ID)[0].title === 'diubah', false, 'langkah berupa salinan')

/* kemajuan per pengguna */
eq(readGuide('a'), { done: [], welcomed: false, opened: false }, 'awal kosong')
markDone('a', 'catat'); markDone('a', 'catat'); markDone('a', TOUR_ID)
eq(readGuide('a').done, ['catat', TOUR_ID], 'tanda selesai tidak ganda')
eq(topicsDone(readGuide('a')), 1, 'tur tidak dihitung sebagai topik')
eq(readGuide('b').done, [], 'pengguna lain terpisah')
markWelcomed('a'); markOpened('a')
resetGuide('a')
eq(readGuide('a'), { done: [], welcomed: true, opened: true }, 'ulang dari awal hanya menghapus tanda selesai')
assert.ok(changed >= 4, 'perubahan memberi kabar'); n += 1

/* data rusak tidak membuat galat */
mem.set('avara:guide:x', '{bukan json')
eq(readGuide('x'), { done: [], welcomed: false, opened: false }, 'JSON rusak → kosong')
mem.set('avara:guide:y', JSON.stringify({ done: ['a', 5, null], welcomed: 1 }))
eq(readGuide('y'), { done: ['a'], welcomed: true, opened: false }, 'nilai asing disaring')

/* startGuide mengirim peristiwa dengan id */
let got = null
window.addEventListener('avara:guide', (e) => { got = e.detail.id })
startGuide('hutang')
eq(got, 'hutang', 'peristiwa membawa id')
startGuide()
eq(got, TOUR_ID, 'tanpa id = tur singkat')
let gotBack = 'x'
window.addEventListener('avara:guide', (e) => { gotBack = e.detail.back })
startGuide('wallet', { back: 'guide' })
eq(gotBack, 'guide', 'peristiwa membawa tujuan kembali')
startGuide('wallet')
eq(gotBack, null, 'tanpa opsi tidak kembali ke Guide')

console.log(`ok: ${n} pemeriksaan`)
