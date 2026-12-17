/* Isi halaman rilis GitHub: catatan versi terbaru dari dist/version.json (sumbernya CHANGELOG.md).
   Dijalankan workflow APK sesudah build: `node scripts/release-notes.mjs > release-notes.md`.

   Teks yang tampil di halaman rilis: judul versi + tanggal, lalu kelompok Baru / Diperbaiki / Dihapus.
   Di akhirnya ada komentar HTML (tidak tampil di halaman) berisi seluruh version.json, karena
   pembaruan dari dalam APK (src/lib/view/apkUpdate.js) membaca daftar perubahan dari sana. */
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { formatDate, mergeGroups, RELEASE_MARK } from '../src/lib/util/changelog.js'

/** version.json (objek) → teks Markdown halaman rilis. */
export function releaseNotes(info) {
  const top = info?.releases?.[0]
  const lines = []
  if (top) {
    const date = formatDate(top.date)
    lines.push(`## Avara v${top.version}${date ? ` — ${date}` : ''}`, '')
    for (const g of mergeGroups(top.groups)) {
      if (g.title) lines.push(`### ${g.title}`)
      for (const item of g.items) lines.push(`- ${item}`)
      lines.push('')
    }
  }
  /* "-->" di dalam data akan menutup komentar lebih awal; diganti dengan padanan JSON yang sah. */
  const json = JSON.stringify(info).replace(/-->/g, '--\\u003e')
  lines.push(`<!-- ${RELEASE_MARK} ${json} -->`)
  return lines.join('\n') + '\n'
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const info = JSON.parse(readFileSync(process.argv[2] ?? 'dist/version.json', 'utf8'))
  process.stdout.write(releaseNotes(info))
}
