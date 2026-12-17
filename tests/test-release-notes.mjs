/* Isi halaman rilis GitHub + pembacaannya oleh pembaruan APK.
   Jalankan: `node tests/test-release-notes.mjs` */
import assert from 'node:assert/strict'
import { releaseNotes } from '../scripts/release-notes.mjs'
import { readReleaseBody, RELEASE_MARK } from '../src/lib/util/changelog.js'

let n = 0
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }

const info = {
  version: '4.5.5',
  releases: [
    { version: '4.5.5', date: '2026-12-17', groups: [
      { title: 'Diperbaiki', items: ['Ikon kini logo Avara.'] },
      { title: 'Baru', items: ['Mikrofon bisa dipakai.'] },
    ] },
    { version: '4.5.4', date: '2026-12-17', groups: [{ title: 'Baru', items: ['Pembaruan dari dalam aplikasi.'] }] },
  ],
}
const text = releaseNotes(info)
assert.ok(text.startsWith('## Avara v4.5.5 — 17 Des 2026\n\n### Baru\n- Mikrofon bisa dipakai.\n\n### Diperbaiki\n- Ikon kini logo Avara.\n'), 'judul, urutan Baru lalu Diperbaiki'); n += 1
assert.ok(!text.includes('4.5.4 —'), 'hanya rilis teratas yang tampil'); n += 1
assert.ok(text.includes(`<!-- ${RELEASE_MARK} `), 'data untuk aplikasi ada di komentar'); n += 1
eq(readReleaseBody(text), info, 'aplikasi bisa membaca balik')
eq(readReleaseBody(JSON.stringify(info)), info, 'isi lama (JSON polos) tetap terbaca')
eq(readReleaseBody('Catatan biasa tanpa data'), null, 'teks bebas tidak merusak')
eq(readReleaseBody(undefined), null)

const tricky = { version: '1.0.0', releases: [{ version: '1.0.0', date: '2026-12-01', groups: [{ title: 'Baru', items: ['Panah --> dan <!-- aman.'] }] }] }
eq(readReleaseBody(releaseNotes(tricky)), tricky, 'tanda penutup komentar di dalam catatan tidak merusak data')
assert.ok(releaseNotes({ version: '1.0.0', releases: [] }).includes(RELEASE_MARK), 'tanpa rilis tetap valid'); n += 1

console.log(`OK — ${n} pemeriksaan`)
