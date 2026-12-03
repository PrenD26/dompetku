/* Skema versi (x.y.z, maksimal 9 per angka) + pemindahan changelog.
   Jalankan: `node tests/test-version.mjs` */
import assert from 'node:assert/strict'
import { nextVersion, releaseChangelog, setJsonVersion, UNRELEASED } from '../scripts/bump-version.mjs'

let n = 0
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }

eq(nextVersion('1.0.0'), '1.0.1', 'patch naik satu')
eq(nextVersion('1.0.8'), '1.0.9')
eq(nextVersion('1.0.9'), '1.1.0', 'patch penuh → minor naik')
eq(nextVersion('1.1.0'), '1.1.1')
eq(nextVersion('1.9.9'), '2.0.0', 'minor penuh → major naik')
eq(nextVersion('9.9.9'), '10.0.0')
assert.throws(() => nextVersion('1.0'), /tidak valid/); n += 1
assert.throws(() => nextVersion('abc'), /tidak valid/); n += 1

/* urutan 40 langkah dari 1.0.0 tidak pernah melompat */
let v = '1.0.0'
const seq = []
for (let i = 0; i < 12; i += 1) { v = nextVersion(v); seq.push(v) }
eq(seq, ['1.0.1', '1.0.2', '1.0.3', '1.0.4', '1.0.5', '1.0.6', '1.0.7', '1.0.8', '1.0.9', '1.1.0', '1.1.1', '1.1.2'], 'urutan berurutan')

const base = `# Changelog\n\nPengantar.\n\n${UNRELEASED}\n\n### Diubah\n- Sesuatu\n\n## [1.0.0] — 2026-12-03\n\n### Diubah\n- Awal\n`
const out = releaseChangelog(base, '1.0.1', '2026-12-04', '### Diubah\n- fallback')
assert.ok(out.includes(`${UNRELEASED}\n\n## [1.0.1] — 2026-12-04\n\n### Diubah\n- Sesuatu\n\n## [1.0.0]`), 'isi dipindah ke versi baru'); n += 1
assert.ok(!out.includes('fallback')); n += 1

const empty = `# Changelog\n\n${UNRELEASED}\n\n## [1.0.0] — 2026-12-03\n\n- Awal\n`
assert.ok(releaseChangelog(empty, '1.0.1', '2026-12-04', '### Diubah\n- fallback').includes('## [1.0.1] — 2026-12-04\n\n### Diubah\n- fallback\n\n## [1.0.0]')); n += 1

/* pengantar yang menyebut judulnya di tengah kalimat tidak boleh dikira judul */
const withProse = base.replace('Pengantar.', `Tulis di bawah **\`${UNRELEASED}\`** ya.`)
const outProse = releaseChangelog(withProse, '1.0.1', '2026-12-04', 'x')
assert.ok(outProse.startsWith(`# Changelog\n\nTulis di bawah **\`${UNRELEASED}\`** ya.\n\n${UNRELEASED}\n\n## [1.0.1]`), 'judul sungguhan yang dipakai'); n += 1

const crlf = base.replace(/\n/g, '\r\n')
const outCrlf = releaseChangelog(crlf, '1.0.1', '2026-12-04', 'x')
assert.ok(outCrlf.includes('\r\n') && !/[^\r]\n/.test(outCrlf), 'CRLF dipertahankan'); n += 1

eq(setJsonVersion('{\n  "name": "a",\n  "version": "1.0.0"\n}', '1.0.1'), '{\n  "name": "a",\n  "version": "1.0.1"\n}')
const lock = '{\n  "name": "a",\n  "version": "1.0.0",\n  "packages": {\n    "": {\n      "name": "a",\n      "version": "1.0.0"\n    },\n    "node_modules/x": {\n      "version": "5.0.0"\n    }\n  }\n}'
const lockOut = setJsonVersion(lock, '1.0.1', { lock: true })
eq(JSON.parse(lockOut).version, '1.0.1'); eq(JSON.parse(lockOut).packages[''].version, '1.0.1'); eq(JSON.parse(lockOut).packages['node_modules/x'].version, '5.0.0', 'paket lain tidak tersentuh')

console.log(`OK — ${n} pemeriksaan`)
