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
