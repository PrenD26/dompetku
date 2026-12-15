/* Guide: isi topik, langkah tur, dan penyimpanan kemajuan.
   Jalankan: `node tests/test-guide.mjs` */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const mem = new Map()
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)) },
}
let changed = 0
globalThis.window = new EventTarget()
window.addEventListener('avara:guide-changed', () => { changed += 1 })

const { TOPICS, TOUR_ID, guideSteps, readGuide, markDone, markWelcomed, markOpened, resetGuide, topicsDone, startGuide } = await import('../src/lib/view/guide.js')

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

console.log(`ok: ${n} pemeriksaan`)
