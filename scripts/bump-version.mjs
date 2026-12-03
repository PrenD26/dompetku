/* Penaikan versi + changelog otomatis.

   Skema versi: x.y.z dengan z dan y maksimal 9 — 1.0.0 → 1.0.1 … 1.0.9 → 1.1.0 …
   1.9.9 → 2.0.0. Tiap commit (satu commit = satu push) menaikkan satu langkah.

   Cara pakai:
   - Otomatis: `.githooks/pre-commit` memanggil `node scripts/bump-version.mjs --hook`
     (hook dipasang oleh `npm install` lewat `scripts/setup-hooks.mjs`).
   - Manual : `npm run versi` menaikkan satu langkah tanpa `git add`.
   - Lewati : `SKIP_BUMP=1 git commit …` (mis. commit perbaikan typo changelog).

   Catatan changelog ditulis di CHANGELOG.md di bawah `## [Belum dirilis]`. Saat versi
   naik, isi bagian itu dipindah ke judul versi baru. Bila kosong, dibuatkan catatan
   otomatis ("Penyempurnaan dan perbaikan kecil") supaya tiap versi selalu punya entri.

   Catatan dibaca PENGGUNA di Profil → Catatan perubahan: tulis dengan bahasa awam
   (apa yang berubah bagi mereka), bukan nama berkas, fungsi, atau istilah kode. */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

export const UNRELEASED = '## [Belum dirilis]'
/* Berkas yang diubah skrip ini sendiri: kalau hanya ini yang berubah, jangan naikkan lagi. */
const MANAGED = ['package.json', 'package-lock.json', 'CHANGELOG.md']
/* Commit yang menyentuh berkas ini = commit pemasangan/perubahan sistem versi, tidak dinaikkan. */
const SELF = 'scripts/bump-version.mjs'

/** 1.0.9 → 1.1.0, 1.9.9 → 2.0.0, selain itu patch + 1. */
export function nextVersion(v) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(v).trim())
  if (!m) throw new Error(`Versi tidak valid: "${v}" (harus x.y.z)`)
  let [major, minor, patch] = m.slice(1).map(Number)
  if (patch < 9) patch += 1
  else {
    patch = 0
    if (minor < 9) minor += 1
    else { minor = 0; major += 1 }
  }
  return `${major}.${minor}.${patch}`
}

const eolOf = (s) => (s.includes('\r\n') ? '\r\n' : '\n')
const lf = (s) => s.replace(/\r\n/g, '\n')

/** Pindahkan isi "Belum dirilis" ke judul versi baru. `fallback` dipakai bila isinya kosong. */
export function releaseChangelog(text, version, date, fallback) {
  const eol = eolOf(text)
  const src = lf(text)
  /* Judul harus berdiri sendiri di awal baris — teks pengantar boleh menyebutnya di tengah kalimat. */
  const at = src.search(new RegExp(`^${UNRELEASED.replace(/[[\]]/g, '\\$&')}[ \\t]*$`, 'm'))
  if (at === -1) throw new Error(`CHANGELOG.md tidak punya bagian "${UNRELEASED}"`)
  const bodyStart = at + UNRELEASED.length
  const rest = src.slice(bodyStart)
  const next = rest.search(/^## \[/m)
  const body = (next === -1 ? rest : rest.slice(0, next)).trim()
  const tail = next === -1 ? '' : rest.slice(next)
  const entry = body || fallback
  const out = `${src.slice(0, at)}${UNRELEASED}\n\n## [${version}] — ${date}\n\n${entry}\n\n${tail}`.replace(/\n{3,}/g, '\n\n').replace(/\n+$/, '\n')
  return out.replace(/\n/g, eol)
}

/** Ganti `"version": "…"` pertama (dan `packages[""].version` di lockfile) tanpa mengubah format berkas. */
export function setJsonVersion(text, version, { lock = false } = {}) {
  const re = /("version"\s*:\s*")[^"]+(")/
  let out = text.replace(re, `$1${version}$2`)
  if (lock) {
    /* lockfile: baris `"version"` kedua ada di `packages[""]`, tepat setelah `"name"` */
    const i = out.indexOf('"packages": {')
    out = out.slice(0, i) + out.slice(i).replace(re, `$1${version}$2`)
  }
  return out
}

const today = () => {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
  return p // YYYY-MM-DD
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()

function stagedFiles() {
  try { return git('diff', '--cached', '--name-only').split('\n').filter(Boolean) } catch { return [] }
}

function midOperation() {
  try {
    const dir = git('rev-parse', '--git-dir')
    return ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'rebase-merge', 'rebase-apply'].some((f) => existsSync(`${dir}/${f}`))
  } catch { return false }
}

export function bump() {
  const pkgText = readFileSync('package.json', 'utf8')
  const current = JSON.parse(pkgText).version
  const version = nextVersion(current)
  writeFileSync('package.json', setJsonVersion(pkgText, version))
  if (existsSync('package-lock.json')) {
    writeFileSync('package-lock.json', setJsonVersion(readFileSync('package-lock.json', 'utf8'), version, { lock: true }))
  }
  /* Catatan ini dibaca pengguna di Profil → Catatan perubahan, jadi tanpa nama berkas/kode. */
  const fallback = '### Peningkatan\n- Penyempurnaan dan perbaikan kecil.'
  writeFileSync('CHANGELOG.md', releaseChangelog(readFileSync('CHANGELOG.md', 'utf8'), version, today(), fallback))
  return { from: current, to: version }
}

function main() {
  const hook = process.argv.includes('--hook')
  if (!hook) {
    const { from, to } = bump()
    console.log(`Versi ${from} → ${to}`)
    return
  }
  if (process.env.SKIP_BUMP) return
  if (midOperation()) return
  const files = stagedFiles()
  if (!files.length) return
  if (files.includes(SELF)) return
  if (files.every((f) => MANAGED.includes(f))) return
  const { from, to } = bump()
  git('add', ...MANAGED.filter(existsSync))
  console.log(`[versi] ${from} → ${to} (CHANGELOG.md ikut diperbarui)`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
