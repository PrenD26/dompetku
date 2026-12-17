/* Pembaca CHANGELOG.md untuk modal "Catatan perubahan" di Profil.

   Format berkasnya (lihat CHANGELOG.md): judul `## [x.y.z] — YYYY-MM-DD`, lalu
   kelompok `### Judul` berisi baris `- butir`. Bagian `## [Belum dirilis]` dan teks
   pengantar di atasnya dilewati — hanya versi yang sudah punya tanggal yang tampil. */

const VERSION = /^## \[(\d+\.\d+\.\d+)\]\s*(?:[—–-]\s*(\d{4}-\d{2}-\d{2}))?\s*$/

/** Teks changelog → [{ version, date, groups: [{ title, items: [string] }] }], terbaru dulu (urutan berkas). */
export function parseChangelog(text) {
  const out = []
  let entry = null
  let group = null
  for (const raw of String(text ?? '').replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trimEnd()
    const head = VERSION.exec(line)
    if (head) {
      entry = { version: head[1], date: head[2] ?? null, groups: [] }
      group = null
      out.push(entry)
      continue
    }
    if (line.startsWith('## ')) { entry = null; group = null; continue }
    if (!entry) continue
    if (line.startsWith('### ')) {
      group = { title: line.slice(4).trim(), items: [] }
      entry.groups.push(group)
    } else if (/^\s*[-*]\s+/.test(line)) {
      if (!group) { group = { title: '', items: [] }; entry.groups.push(group) }
      group.items.push(line.replace(/^\s*[-*]\s+/, ''))
    } else if (line.trim() && group && group.items.length && /^\s{2,}\S/.test(raw)) {
      /* baris lanjutan butir yang dibungkus (diawali spasi) */
      group.items[group.items.length - 1] += ` ${line.trim()}`
    }
  }
  return out
}

/* Judul kelompok di CHANGELOG.md → label untuk pengguna. Judul lama ("Fitur baru",
   "Peningkatan") dilebur ke "Baru" supaya hanya ada tiga label. */
const LABEL = { 'fitur baru': 'Baru', peningkatan: 'Baru', baru: 'Baru', perbaikan: 'Diperbaiki', diperbaiki: 'Diperbaiki', dihapus: 'Dihapus' }
const ORDER = ['Baru', 'Diperbaiki', 'Dihapus']

/** Kelompok satu rilis → [{ title, items }] dengan label seragam, digabung bila labelnya sama, urutan Baru, Diperbaiki, Dihapus. */
export function mergeGroups(groups) {
  const by = new Map()
  for (const g of groups ?? []) {
    const title = g.title ? (LABEL[g.title.toLowerCase()] ?? g.title) : ''
    if (!by.has(title)) by.set(title, [])
    by.get(title).push(...g.items)
  }
  const rank = (t) => { const i = ORDER.indexOf(t); return i === -1 ? ORDER.length : i }
  return [...by].map(([title, items]) => ({ title, items })).sort((a, b) => rank(a.title) - rank(b.title))
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

/** '2026-12-03' → '3 Des 2026'. Tanpa Intl/zona waktu, jadi hasilnya sama di semua perangkat. */
export function formatDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '')
  if (!m) return ''
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1] ?? ''} ${m[1]}`.replace('  ', ' ')
}

/** "Teks `kode` dan **tebal**" → [{ type: 'text' | 'code' | 'bold', value }] untuk dirender tanpa innerHTML. */
export function inlineParts(text) {
  const parts = []
  const re = /`([^`]+)`|\*\*([^*]+)\*\*/g
  let last = 0
  let m
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push({ type: 'text', value: text.slice(last, m.index) })
    parts.push(m[1] != null ? { type: 'code', value: m[1] } : { type: 'bold', value: m[2] })
    last = m.index + m[0].length
  }
  if (last < text.length) parts.push({ type: 'text', value: text.slice(last) })
  return parts
}

/** '1.0.9' vs '1.1.0' → -1 | 0 | 1 (angka per ruas, bukan teks: 1.0.10 > 1.0.9). Tidak valid → 0. */
export function compareVersions(a, b) {
  const pa = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(a ?? '').trim())
  const pb = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(b ?? '').trim())
  if (!pa || !pb) return 0
  for (let i = 1; i <= 3; i += 1) {
    const d = Number(pa[i]) - Number(pb[i])
    if (d) return d < 0 ? -1 : 1
  }
  return 0
}

/** Rilis yang lebih baru daripada `current`, terbaru dulu, maksimal `limit`. Dipakai modal pembaruan:
    pengguna yang melewatkan beberapa build melihat semua catatan yang ia lewatkan. Kalau tidak ada yang
    lebih baru (mis. versi tidak naik), rilis teratas tetap ditampilkan supaya modal tidak kosong. */
export function releasesAfter(releases, current, limit = 3) {
  const list = Array.isArray(releases) ? releases : []
  const newer = list.filter((r) => compareVersions(r.version, current) > 0)
  return (newer.length ? newer : list.slice(0, 1)).slice(0, limit)
}

/* Isi rilis GitHub: teks untuk dibaca orang + komentar HTML berisi version.json untuk aplikasi
   (dibuat scripts/release-notes.mjs). */
export const RELEASE_MARK = 'avara-version'

/** Isi rilis → { version, releases } atau null. Mengerti isi lama (JSON polos) dan isi baru (komentar). */
export function readReleaseBody(body) {
  const text = String(body ?? '')
  const tag = new RegExp(`<!--\\s*${RELEASE_MARK}\\s+([\\s\\S]*?)\\s*-->`).exec(text)
  try { return JSON.parse(tag ? tag[1] : text) } catch { return null }
}
