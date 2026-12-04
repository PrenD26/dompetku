/* Memahami batas nominal di kolom Cari: "di atas 1 juta", "kurang dari 50 ribu", "minimal 500rb",
   "antara 100 ribu sampai 1 juta", "> 1jt". Dipakai SearchPanel bersama `parseDateQuery`, untuk
   ketikan maupun ucapan (ucapan sudah diubah jadi angka utuh oleh `searchWithAmounts`).

   `parseAmountRange(tokens)` → { tokens, test }
   - `tokens`: kata sisa di luar frasa batas (bentuk aslinya).
   - `test(n)`: apakah nominal n memenuhi batas; null bila tak ada frasa batas.
   Hanya frasa yang diikuti angka yang jelas yang diambil; "di atas" tanpa angka tetap kata biasa.
   Murni, diuji lewat `node tests/test-cari-nominal.mjs`. */

const UNIT = new Map(Object.entries({ rb: 1e3, ribu: 1e3, k: 1e3, jt: 1e6, juta: 1e6, miliar: 1e9, milyar: 1e9 }))

/* Satu nominal di t[i]: "1000000", "1.000.000", "1,5jt", "500rb", atau "1 juta" (satuan di kata berikut). */
function amountAt(t, i) {
  const m = /^(\d+(?:[.,]\d+)*)(rb|ribu|k|jt|juta|miliar|milyar)?$/.exec(t[i] ?? '')
  if (!m) return null
  const [, num, suffix] = m
  let v
  if (/^\d{1,3}(\.\d{3})+$/.test(num)) v = Number(num.replace(/\./g, ''))
  else v = Number(num.replace(',', '.'))
  if (!Number.isFinite(v)) return null
  let len = 1
  const unit = suffix ?? (UNIT.has(t[i + 1]) ? t[i + 1] : null)
  if (unit) { v *= UNIT.get(unit); if (!suffix) len = 2 }
  return { v: Math.round(v), len }
}

/* [kata operator, ...] → { op, inclusive }. Yang lebih panjang diperiksa lebih dulu. */
const OPS = [
  [['lebih', 'besar', 'dari'], 'gt', false], [['lebih', 'kecil', 'dari'], 'lt', false],
  [['lebih', 'dari'], 'gt', false], [['kurang', 'dari'], 'lt', false],
  [['di', 'atas'], 'gt', false], [['di', 'bawah'], 'lt', false],
  [['diatas'], 'gt', false], [['dibawah'], 'lt', false],
  [['minimal'], 'gt', true], [['min'], 'gt', true], [['maksimal'], 'lt', true], [['maks'], 'lt', true], [['max'], 'lt', true],
  [['>='], 'gt', true], [['<='], 'lt', true], [['>'], 'gt', false], [['<'], 'lt', false],
]
const BETWEEN = new Set(['sampai', 'hingga', 'dan', 'sd', '-'])

export function parseAmountRange(tokens) {
  const t = tokens.map((x) => x.replace(/^[("'“‘]+|[.,;:!?)"'”’]+$/g, ''))
  for (let i = 0; i < t.length; i++) {
    /* "antara 100000 sampai 1000000" */
    if (t[i] === 'antara') {
      const a = amountAt(t, i + 1)
      const j = a ? i + 1 + a.len : -1
      if (a && BETWEEN.has(t[j])) {
        const b = amountAt(t, j + 1)
        if (b) {
          const lo = Math.min(a.v, b.v)
          const hi = Math.max(a.v, b.v)
          return { tokens: [...tokens.slice(0, i), ...tokens.slice(j + 1 + b.len)], test: (n) => n >= lo && n <= hi }
        }
      }
      continue
    }
    for (const [words, op, inclusive] of OPS) {
      if (!words.every((w, k) => t[i + k] === w)) continue
      const a = amountAt(t, i + words.length)
      if (!a) continue
      const v = a.v
      const test = op === 'gt' ? (inclusive ? (n) => n >= v : (n) => n > v) : (inclusive ? (n) => n <= v : (n) => n < v)
      return { tokens: [...tokens.slice(0, i), ...tokens.slice(i + words.length + a.len)], test }
    }
  }
  return { tokens, test: null }
}
