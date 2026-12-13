#!/usr/bin/env node
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = process.cwd()
const editorSrc = join(here, 'widget-gallery-RingkasanEditor.jsx')
const editorPath = join(root, 'src/components/budget/RingkasanEditor.jsx')
const dashPath = join(root, 'src/pages/Dashboard.jsx')
const pkgPath = join(root, 'package.json')
const clPath = join(root, 'CHANGELOG.md')

if (!existsSync(editorPath) || !existsSync(dashPath)) {
  console.error('Jalankan dari root repo Avara.')
  process.exit(1)
}
if (!existsSync(editorSrc)) {
  console.error('Berkas widget-gallery-RingkasanEditor.jsx harus satu folder dengan skrip ini.')
  process.exit(1)
}

copyFileSync(editorSrc, editorPath)
console.log('OK: RingkasanEditor.jsx (gallery widget)')

let dash = readFileSync(dashPath, 'utf8')
const re = /<HiddenTray ids=\{lay\.hidden\}(?:\s+layout=\{layout\})?\s+onShow=\{\(id\) => changeLayout\(\(l\) => toggleHidden\(l, id\)\)\} \/>/
if (!re.test(dash)) {
  console.warn('Peringatan: pola HiddenTray tidak ketemu; periksa Dashboard manual.')
} else {
  dash = dash.replace(re, '<HiddenTray ids={lay.hidden} layout={layout} onShow={(id) => changeLayout((l) => toggleHidden(l, id))} />')
  writeFileSync(dashPath, dash)
  console.log('OK: Dashboard HiddenTray + layout')
}

const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
const prev = pkg.version
const parts = prev.split('.').map(Number)
parts[2] = (parts[2] ?? 0) + 1
if (parts[2] > 9) { parts[2] = 0; parts[1] += 1 }
if (parts[1] > 9) { parts[1] = 0; parts[0] += 1 }
pkg.version = parts.join('.')
writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n')
console.log(`Versi ${prev} → ${pkg.version}`)

let cl = readFileSync(clPath, 'utf8')
const entry = `## [${pkg.version}] — 2026-12-14

### Baru
- Mode atur menampilkan pratinjau widget seperti daftar widget di HP.
- Widget tersembunyi dipilih dari gallery Tambahkan widget.
- Baris atur widget tidak lagi saling menimpa.

### Diperbaiki
- Tombol hapus dan pengaturan ukuran dipisah agar tidak bertumpuk.

`
if (!cl.includes(`## [${pkg.version}]`)) {
  cl = cl.replace('## [Belum dirilis]\n\n', `## [Belum dirilis]\n\n${entry}`)
  writeFileSync(clPath, cl)
  console.log('CHANGELOG diperbarui.')
}
