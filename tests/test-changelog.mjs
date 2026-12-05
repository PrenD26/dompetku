/* Pembaca CHANGELOG.md (modal "Catatan perubahan"). Jalankan: `node tests/test-changelog.mjs` */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseChangelog, formatDate, inlineParts, compareVersions, releasesAfter, mergeGroups } from '../src/lib/util/changelog.js'

let n = 0
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }

const sample = `# Changelog

Pengantar yang menyebut **\`## [Belum dirilis]\`** di tengah kalimat.

## [Belum dirilis]

### Ditambah
- Belum rilis, jangan tampil

## [1.0.1] — 2026-12-04

### Ditambah
- Fitur A dengan \`kode\`
  lanjutan baris

### Diperbaiki
- Bug B

## [1.0.0] — 2026-12-03

- Tanpa kelompok
`
const r = parseChangelog(sample)
eq(r.map((x) => x.version), ['1.0.1', '1.0.0'], 'Belum dirilis dan pengantar dilewati; terbaru dulu')
eq(r[0].date, '2026-12-04')
eq(r[0].groups.map((g) => g.title), ['Ditambah', 'Diperbaiki'])
eq(r[0].groups[0].items, ['Fitur A dengan `kode` lanjutan baris'], 'baris lanjutan digabung')
eq(r[1].groups, [{ title: '', items: ['Tanpa kelompok'] }], 'butir tanpa judul kelompok')
eq(parseChangelog(sample.replace(/\n/g, '\r\n')).length, 2, 'CRLF')
eq(parseChangelog(''), []); eq(parseChangelog(null), [])

eq(formatDate('2026-12-03'), '3 Des 2026'); eq(formatDate('2026-01-15'), '15 Jan 2026'); eq(formatDate('x'), ''); eq(formatDate(null), '')

eq(inlineParts('a `b` **c** d'), [
  { type: 'text', value: 'a ' }, { type: 'code', value: 'b' }, { type: 'text', value: ' ' },
  { type: 'bold', value: 'c' }, { type: 'text', value: ' d' }])
eq(inlineParts('polos'), [{ type: 'text', value: 'polos' }])

/* perbandingan versi + rilis yang dilewatkan (modal pembaruan) */
eq(compareVersions('1.0.9', '1.1.0'), -1); eq(compareVersions('1.1.0', '1.0.9'), 1); eq(compareVersions('1.0.10', '1.0.9'), 1, 'angka, bukan teks')
eq(compareVersions('2.0.0', '2.0.0'), 0); eq(compareVersions('x', '1.0.0'), 0, 'tidak valid → 0'); eq(compareVersions(null, undefined), 0)
const rels = ['1.0.4', '1.0.3', '1.0.2', '1.0.1', '1.0.0'].map((version) => ({ version, date: '2026-12-03', groups: [] }))
eq(releasesAfter(rels, '1.0.1').map((x) => x.version), ['1.0.4', '1.0.3', '1.0.2'], 'hanya yang lebih baru, terbaru dulu')
eq(releasesAfter(rels, '1.0.3').map((x) => x.version), ['1.0.4'])
eq(releasesAfter(rels, '1.0.0', 2).map((x) => x.version), ['1.0.4', '1.0.3'], 'dibatasi limit')
eq(releasesAfter(rels, '1.0.4').map((x) => x.version), ['1.0.4'], 'tidak ada yang lebih baru → rilis teratas tetap tampil')
eq(releasesAfter(undefined, '1.0.0'), []); eq(releasesAfter([], '1.0.0'), [])

/* label seragam: Fitur baru + Peningkatan → Baru; urutan Baru, Diperbaiki, Dihapus */
eq(mergeGroups([
  { title: 'Dihapus', items: ['d'] }, { title: 'Perbaikan', items: ['p'] },
  { title: 'Peningkatan', items: ['b2'] }, { title: 'Fitur baru', items: ['b1'] },
]), [{ title: 'Baru', items: ['b2', 'b1'] }, { title: 'Diperbaiki', items: ['p'] }, { title: 'Dihapus', items: ['d'] }], 'label dilebur dan diurutkan')
eq(mergeGroups([{ title: '', items: ['x'] }, { title: 'Baru', items: ['y'] }]).map((g) => g.title), ['Baru', ''], 'tanpa judul di belakang')
eq(mergeGroups(undefined), [])

/* CHANGELOG.md sungguhan: tiap versi punya tanggal dan minimal satu butir */
const real = parseChangelog(readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8'))
assert.ok(real.length >= 1, 'ada minimal satu rilis'); n += 1
for (const rel of real) {
  assert.match(rel.date ?? '', /^\d{4}-\d{2}-\d{2}$/, `v${rel.version} bertanggal`); n += 1
  assert.ok(rel.groups.some((g) => g.items.length), `v${rel.version} punya butir`); n += 1
  for (const g of rel.groups) {
    assert.ok(['Baru', 'Diperbaiki', 'Dihapus'].includes(g.title), `v${rel.version}: judul kelompok "${g.title}" harus Baru, Diperbaiki, atau Dihapus`); n += 1
    for (const it of g.items) { assert.ok(it.length <= 130, `v${rel.version}: butir terlalu panjang (${it.length}): ${it.slice(0, 40)}…`); n += 1 }
  }
}

console.log(`OK — ${n} pemeriksaan`)
