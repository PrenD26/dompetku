/* Pencocokan nama wallet/kategori untuk suara. Dipakai dua jalur:
   - pertanyaan (`voiceAsk`) saat nama disebut utuh atau perlu diklarifikasi,
   - perintah catat (`voiceCapture`) saat nama tidak terbaca pasti.

   `fullMatches` = semua kata nama muncul di ucapan. `nearCandidates` = kandidat
   salah dengar/salah ketik, memakai toleransi yang sama dengan panel Cari.
   Murni, tanpa DOM, supaya bisa diuji di Node. */

import { lev, tolerance } from '../finance/cari.js'
import { bunyiCocok } from './voiceBunyi.js'

const words = (s) => String(s ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)

/* Sama atau satu kata awalan kata lain ("makan" ~ "Makanan"); kata pendek harus persis. */
export const sameWord = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)))

/** Item yang SEMUA kata namanya disebut di ucapan. Nama dengan kata lebih
 *  banyak tidak ikut ("makanan" tidak cocok dengan "Makanan & Minuman"). */
export function fullMatches(text, items) {
  const tw = words(text)
  return (items ?? []).filter((it) => {
    const nw = words(it.name)
    return nw.length > 0 && nw.every((w) => tw.some((t) => sameWord(w, t)))
  })
}

/** Kandidat terdekat (maks `limit`) untuk frasa yang tidak dikenali.
 *  Hanya jarak ketik/awalan yang cukup dekat; kata < 3 huruf tidak ditebak. */
export function nearCandidates(phrase, items, limit = 3) {
  const tokens = words(phrase)
  if (!tokens.length) return []
  /* Ucapan eja ("be ce a") ditulis pengenal suara sebagai kata-kata pendek terpisah: coba juga disambung. */
  const probes = [...tokens]
  for (const n of [2, 3]) {
    for (let i = 0; i + n <= tokens.length; i += 1) {
      const part = tokens.slice(i, i + n)
      if (part.every((t) => t.length <= 3 && !/^\d+$/.test(t))) probes.push(part.join(''))
    }
  }
  const scored = []
  for (const it of items ?? []) {
    const nw = words(it.name)
    const raw = String(it.name ?? '').split(/[^A-Za-z0-9]+/).filter(Boolean)
    let best = 0
    for (const t of probes) {
      if (t.length < 3 || /^\d+$/.test(t)) continue
      for (const w of nw) {
        if (w.length < 3) continue
        if (t === w) { best = 3; continue }
        const k = Math.max(tolerance(t.length), tolerance(w.length))
        if (k && lev(t, w, k) <= k) best = Math.max(best, 2)
      }
      /* Kemiripan bunyi ("bisi" ~ BCA, "beri" ~ BRI): peringkat di bawah kemiripan huruf. */
      if (best < 2 && raw.some((w) => w.length >= 3 && bunyiCocok(t, w))) best = Math.max(best, 1)
    }
    if (best) scored.push({ item: it, score: best })
  }
  return scored
    .sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name, 'id'))
    .slice(0, limit)
    .map((s) => s.item)
}
