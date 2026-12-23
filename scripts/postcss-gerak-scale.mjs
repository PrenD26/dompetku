/* Plugin PostCSS: membungkus durasi dan jeda animasi/transisi dengan `* var(--gerak-t, 1)`.

   Kenapa di build, bukan di kode: ada ratusan `animation`/`transition` di CSS dan kelas Tailwind
   (`duration-300`, `transition-transform`). Pilihan Animasi "Halus" tidak boleh menghapus
   animasi, hanya mempercepatnya, jadi satu variabel `--gerak-t` (lib/view/gerak.js: 1 = Penuh,
   0,75 = Halus) menskalakan semuanya sekaligus. Pola yang sama dengan `postcss-font-scale.mjs`.

   Yang diskalakan: dua waktu pertama tiap segmen `animation`/`transition` (durasi lalu jeda),
   `*-duration`, `*-delay`, serta `--tw-duration` dan `--default-transition-duration` milik Tailwind.
   Dibiarkan: nilai `0s`, deklarasi yang sudah memakai `--gerak-t`, dan segmen `animation` yang
   `infinite` (denyut/melayang hiasan: dipercepat justru terlihat gelisah). */
const TIME = /^(-?\d*\.?\d+)(ms|s)$/
const SHORTHAND = /^(?:-webkit-)?(?:animation|transition)$/
const LONGHAND = /^(?:-webkit-)?(?:animation|transition)-(?:duration|delay)$/
const TW_VARS = new Set(['--tw-duration', '--default-transition-duration'])

/** Pisah di `sep` hanya pada tingkat teratas (di luar tanda kurung). */
function splitTop(str, sep) {
  const out = []
  let depth = 0
  let cur = ''
  for (const ch of str) {
    if (ch === '(') depth += 1
    else if (ch === ')') depth -= 1
    if (depth === 0 && (sep === ' ' ? /\s/.test(ch) : ch === sep)) {
      if (cur) out.push(cur)
      cur = ''
    } else cur += ch
  }
  if (cur) out.push(cur)
  return out
}

const wrap = (tok) => {
  const m = TIME.exec(tok)
  if (!m || Number(m[1]) === 0) return tok
  return `calc(${tok} * var(--gerak-t, 1))`
}

/** Nilai baru bila `value` perlu diskalakan; `null` bila dibiarkan. */
export function scaleTimes(prop, value) {
  const v = String(value).trim()
  if (v.includes('--gerak-t')) return null
  const p = String(prop).toLowerCase()

  if (LONGHAND.test(p) || TW_VARS.has(p)) {
    const next = splitTop(v, ',').map((t) => wrap(t.trim())).join(', ')
    return next === v ? null : next
  }
  if (!SHORTHAND.test(p)) return null

  const isAnim = /animation$/.test(p)
  const segs = splitTop(v, ',').map((seg) => {
    const toks = splitTop(seg, ' ')
    if (isAnim && toks.includes('infinite')) return seg
    let seen = 0
    return toks.map((t) => {
      if (!TIME.test(t)) return t
      seen += 1
      return seen <= 2 ? wrap(t) : t
    }).join(' ')
  })
  const next = segs.join(', ')
  return next === v ? null : next
}

export default function gerakScale() {
  return {
    postcssPlugin: 'avara-gerak-scale',
    Declaration(decl) {
      const out = scaleTimes(decl.prop, decl.value)
      if (out) decl.value = out
    },
  }
}
gerakScale.postcss = true
