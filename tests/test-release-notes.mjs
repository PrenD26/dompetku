/* Isi halaman rilis GitHub + pembacaannya oleh pembaruan APK.
   Jalankan: `node tests/test-release-notes.mjs` */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { releaseNotes } from '../scripts/release-notes.mjs'
import { readReleaseBody, RELEASE_MARK } from '../src/lib/util/changelog.js'
import { parseLatestRelease } from '../src/lib/view/apkUpdate.js'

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

/* Feed Atom GitHub: rilis teratas dibaca tanpa API (yang dibatasi kuota per IP). */
const atom = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <entry>
    <id>tag:github.com,2008:Repository/1/v5.5.5</id>
    <link rel="alternate" type="text/html" href="https://github.com/PrenD26/dompetku/releases/tag/v5.5.5"/>
    <title>Avara v5.5.5</title>
  </entry>
  <entry>
    <id>tag:github.com,2008:Repository/1/v5.5.4</id>
    <link rel="alternate" type="text/html" href="https://github.com/PrenD26/dompetku/releases/tag/v5.5.4"/>
    <title>Avara v5.5.4</title>
  </entry>
</feed>`
eq(parseLatestRelease(atom), { tag: 'v5.5.5', version: '5.5.5' }, 'entri pertama jadi rilis terbaru')
eq(parseLatestRelease(atom.replaceAll('v5.5.5', 'v5.6.0')), { tag: 'v5.6.0', version: '5.6.0' })
eq(parseLatestRelease('<feed></feed>'), null, 'tanpa entri tidak merusak')
eq(parseLatestRelease(null), null)
eq(parseLatestRelease('<entry><link href="https://github.com/x/y/releases/tag/bukan-versi"/></entry>'), null, 'tag rusak ditolak')
const apkSrc = readFileSync(new URL('../src/lib/view/apkUpdate.js', import.meta.url), 'utf8')
assert.ok(!apkSrc.includes('api.github.com'), 'pemeriksaan APK tidak lagi memakai API yang dibatasi kuota'); n += 1
assert.ok(apkSrc.includes('releases.atom') && apkSrc.includes('CapacitorHttp'), 'feed dibaca lewat HTTP native'); n += 1

console.log(`OK — ${n} pemeriksaan`)
