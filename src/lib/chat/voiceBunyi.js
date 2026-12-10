/* Pencocokan menurut BUNYI, bukan huruf. Pengenal suara menulis apa yang terdengar ("bisi", "beri", "go pay"),
   sedangkan nama di data ditulis lain ("BCA", "BRI", "GoPay"). Jarak huruf saja (Levenshtein) tidak
   menangkap pasangan ini; kunci bunyi menangkapnya.

   Kunci bunyi = ejaan yang dilipat ke bunyi: c→s sebelum e/i dan k di tempat lain, q→k, v→f, z→j, x→ks,
   y→i, e→i, o→u, ph→f, kh→h, sy/sh→s, huruf kembar jadi satu. Nama singkatan huruf besar ("BCA") juga
   dieja menurut nama hurufnya ("be-ce-a" → "bisia"), karena begitulah orang mengucapkannya.

   Hanya untuk SARAN (chip "Maksudmu?"): hasil kecocokan bunyi tidak pernah dipakai tanpa diketuk pengguna.
   Murni (tanpa React/DOM/jaringan): `node tests/test-voice-bunyi.mjs`. */

import { lev, tolerance } from '../finance/cari.js'

const LETTER = {
  a: 'a', b: 'be', c: 'ce', d: 'de', e: 'e', f: 'ef', g: 'ge', h: 'ha', i: 'i', j: 'je', k: 'ka', l: 'el', m: 'em',
  n: 'en', o: 'o', p: 'pe', q: 'ki', r: 'er', s: 'es', t: 'te', u: 'u', v: 'fe', w: 'we', x: 'eks', y: 'ye', z: 'zet',
}

/** Teks → kunci bunyi (huruf kecil, tanpa spasi/angka). */
export function bunyi(text) {
  let s = String(text ?? '').toLowerCase().replace(/[^a-z]/g, '')
  s = s.replace(/ph/g, 'f').replace(/kh/g, 'h').replace(/sy|sh/g, 's').replace(/ck/g, 'k').replace(/dh/g, 'd').replace(/th/g, 't')
  s = s.replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/q/g, 'k').replace(/x/g, 'ks')
  s = s.replace(/v/g, 'f').replace(/z/g, 'j').replace(/y/g, 'i').replace(/e/g, 'i').replace(/o/g, 'u')
  return s.replace(/(.)\1+/g, '$1')
}

/** Singkatan huruf besar 2–5 huruf ("BCA") → kunci bunyi ejaannya; selain itu null. */
export function ejaKey(word) {
  const w = String(word ?? '').trim()
  if (!/^[A-Z]{2,5}$/.test(w)) return null
  return bunyi([...w.toLowerCase()].map((c) => LETTER[c]).join(''))
}

const close = (a, b) => {
  if (!a || !b) return false
  if (a === b) return true
  const k = tolerance(Math.max(a.length, b.length))
  return k > 0 && lev(a, b, k) <= k
}

/** Apakah `heard` terdengar seperti kata `name` (nama asli, huruf besar dipertahankan)? */
export function bunyiCocok(heard, name) {
  const h = bunyi(heard)
  if (h.length < 3) return false
  if (close(h, bunyi(name))) return true
  const eja = ejaKey(name)
  return eja ? close(h, eja) : false
}

/** Kata dari `vocab` (Map kata→jumlah, atau daftar) yang paling mirip `token`, huruf maupun bunyi. */
export function nearWords(token, vocab, limit = 3) {
  const t = String(token ?? '').toLowerCase()
  if (t.length < 3 || /^\d+$/.test(t)) return []
  const entries = vocab instanceof Map ? [...vocab] : [...vocab].map((w) => [w, 1])
  const scored = []
  for (const [w, n] of entries) {
    if (w === t || w.length < 3) continue
    const k = Math.max(tolerance(t.length), tolerance(w.length))
    const byLetters = k > 0 ? lev(t, w, k) : 99
    const byLetter = byLetters <= k
    if (!byLetter && !bunyiCocok(t, w)) continue
    scored.push({ w, n, d: byLetter ? byLetters : 1.5 })
  }
  return scored.sort((a, b) => a.d - b.d || b.n - a.n || a.w.localeCompare(b.w, 'id')).slice(0, limit).map((s) => s.w)
}
