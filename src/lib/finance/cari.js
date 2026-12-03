/* Fungsi murni untuk panel Cari (SearchPanel): toleransi salah ketik,
   pelengkapan kata, saran dari data pengguna, dan daftar pencarian terakhir.
   Dipisah dari komponen supaya bisa diuji tanpa React (tests/test-cari.mjs). */

export const norm = (s) => String(s ?? '').toLowerCase()
export const words = (s) => norm(s).split(/[^a-z0-9]+/).filter(Boolean)
const clean = (q) => String(q ?? '').trim().replace(/\s+/g, ' ')

/* ── Toleransi salah ketik ───────────────────────────────── */

/* Jarak Levenshtein dengan batas: berhenti dan mengembalikan `max + 1` begitu
   dipastikan lebih jauh dari `max`, jadi murah untuk ribuan transaksi. */
export function lev(a, b, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i += 1) {
    const cur = [i]
    let low = i
    for (let j = 1; j <= b.length; j += 1) {
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      cur[j] = v
      if (v < low) low = v
    }
    if (low > max) return max + 1
    prev = cur
  }
  return prev[b.length]
}

/* Kata pendek harus persis (satu salah huruf di "kopi" sudah kata lain). */
export const tolerance = (len) => (len >= 8 ? 2 : len >= 4 ? 1 : 0)

/* Apakah kata kunci `t` mirip dengan salah satu kata di `ws`? Angka tidak
   pernah dicocokkan samar: 50000 bukan 50001. Awalan juga dihitung, supaya
   "kenangn" (belum selesai diketik) tetap menemukan "kenangan". */
export function similarWord(t, ws) {
  if (/\d/.test(t)) return false
  const k = tolerance(t.length)
  if (!k) return false
  return ws.some((w) => lev(t, w, k) <= k || (w.length > t.length && lev(t, w.slice(0, t.length), k) <= k))
}

/* ── Saran dan pelengkapan ───────────────────────────────── */

/* Frasa yang paling sering muncul (keterangan, nama kategori), sebagai saran
   pengganti daftar kata tetap. Nominal murni tidak ikut. */
export function topPhrases(strings, n = 5) {
  const m = new Map()
  for (const raw of strings) {
    const c = clean(raw)
    if (c.length < 2 || c.length > 28 || /^[\d.,\s]+$/.test(c)) continue
    const k = norm(c)
    const e = m.get(k)
    if (e) e.n += 1
    else m.set(k, { label: c, n: 1 })
  }
  return [...m.values()]
    .sort((a, b) => b.n - a.n || a.label.localeCompare(b.label, 'id'))
    .slice(0, n)
    .map((e) => e.label)
}

/* Kosakata kata → jumlah kemunculan, untuk melengkapi kata yang sedang diketik. */
export function buildVocab(strings) {
  const v = new Map()
  for (const s of strings) {
    for (const w of words(s)) {
      if (w.length < 3 || /^\d+$/.test(w)) continue
      v.set(w, (v.get(w) ?? 0) + 1)
    }
  }
  return v
}

/* Kata terakhir yang sedang diketik dilengkapi dengan kata dari kosakata.
   Mengembalikan kueri LENGKAP (kata-kata sebelumnya dipertahankan). Tidak ada
   saran bila kueri berakhir spasi atau kata terakhirnya baru satu huruf. */
export function complete(vocab, q, n = 4) {
  if (!q || /\s$/.test(q)) return []
  const parts = q.trim().split(/\s+/)
  const last = norm(parts[parts.length - 1])
  if (last.length < 2) return []
  const head = parts.slice(0, -1)
  return [...vocab]
    .filter(([w]) => w.startsWith(last) && w !== last)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, n)
    .map(([w]) => [...head, w].join(' '))
}

/* ── Pencarian terakhir ──────────────────────────────────── */

export const MAX_RECENT = 8
export const RECENT_SHOWN = 5

export function addRecent(list, q) {
  const c = clean(q)
  if (c.length < 2) return list
  const k = norm(c)
  return [c, ...list.filter((x) => norm(x) !== k)].slice(0, MAX_RECENT)
}
export const removeRecent = (list, q) => list.filter((x) => norm(x) !== norm(q))

const KEY = (uid) => `dompetku:cari-terakhir:${uid || 'tamu'}`
export function loadRecent(uid) {
  try {
    const v = JSON.parse(localStorage.getItem(KEY(uid)))
    return Array.isArray(v) ? v.filter((s) => typeof s === 'string').slice(0, MAX_RECENT) : []
  } catch { return [] }
}
export function saveRecent(uid, list) {
  try {
    if (list.length) localStorage.setItem(KEY(uid), JSON.stringify(list))
    else localStorage.removeItem(KEY(uid))
  } catch { /* penyimpanan penuh atau diblokir: abaikan */ }
}
