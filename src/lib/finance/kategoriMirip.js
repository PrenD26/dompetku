/* Pencegah kategori kembar. 'sama' = beda penulisan saja (ditolak); 'mirip' = salah ketik atau
   satu nama memuat yang lain (diperingatkan, boleh tetap dibuat: "Belanja" vs "Belanja harian"). */
const ALIAS = { makanan: 'makan', minuman: 'minum', transport: 'transportasi', transportation: 'transportasi', food: 'makan', drink: 'minum' }

const words = (name) => String(name ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .split(/[^\p{L}\p{N}]+/u).filter((w) => w && w !== 'dan' && w !== 'and').map((w) => ALIAS[w] ?? w)
const keyOf = (list) => [...list].sort().join('')

/* Jarak sunting; huruf bersebelahan yang tertukar dihitung satu. */
function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
  }
  return d[a.length][b.length]
}

export function findSimilar(categories, kind, name, exceptId) {
  const w = words(name)
  if (!w.length) return null
  const list = categories.filter((c) => c.kind === kind && c.id !== exceptId && !c.archived_at && !c.sistem)
  const k = keyOf(w)
  const joined = w.join('')
  const same = list.find((c) => keyOf(words(c.name)) === k || words(c.name).join('') === joined)
  if (same) return { level: 'sama', category: same }
  const near = list.find((c) => {
    const o = words(c.name)
    if (!o.length) return false
    const ok = keyOf(o)
    const len = Math.min(k.length, ok.length)
    if (len >= 5 && distance(k, ok) <= (len >= 9 ? 2 : 1)) return true
    return w.every((x) => o.includes(x)) || o.every((x) => w.includes(x))
  })
  return near ? { level: 'mirip', category: near } : null
}

/* Pilihan tujuan "Gabungkan ke…": sejenis, bukan diri sendiri, dan belum diarsipkan. */
export function mergeTargets(categories, source) {
  return (categories ?? []).filter((c) => c.kind === source.kind && c.id !== source.id && !c.archived_at && !c.sistem)
}

/* Pemulihan cadangan: kategori yang 'sama' dengan bawaan (atau sesamanya) dilebur, rujukannya dipindah. */
export function mergeDuplicates(data, builtins = []) {
  const kept = [...builtins]
  const own = []
  const moved = new Map()
  for (const c of data.categories ?? []) {
    const hit = findSimilar(kept, c.kind, c.name, c.id)
    if (hit?.level === 'sama') { moved.set(c.id, hit.category.id); continue }
    kept.push(c)
    own.push(c)
  }
  if (!moved.size) return data
  const out = { ...data, categories: own }
  for (const [table, rows] of Object.entries(data)) {
    if (table === 'categories' || !Array.isArray(rows)) continue
    out[table] = rows.map((r) => (moved.has(r?.category_id) ? { ...r, category_id: moved.get(r.category_id) } : r))
  }
  /* Satu anggaran per kategori: yang pertama dipertahankan. */
  if (Array.isArray(out.budgets)) {
    const seen = new Set()
    const targets = new Set(moved.values())
    out.budgets = out.budgets.filter((b) => {
      const id = `${b.category_id}|${b.month ?? ''}`
      return !targets.has(b.category_id) || (!seen.has(id) && seen.add(id))
    })
  }
  return out
}
