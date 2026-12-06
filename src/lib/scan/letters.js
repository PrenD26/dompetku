/* Perbaikan salah baca huruf khas OCR tanpa AI.

   Tesseract sering menukar huruf dengan angka yang mirip di tengah kata: "G0RENG" (GORENG),
   "1NDOMIE" (INDOMIE), "S0TO" (SOTO), "BE5T" (BEST), "ALF4MART", "RO7I" (ROTI). Perbaikan ini sengaja sempit supaya tidak merusak
   kode, ukuran, atau jumlah yang memang berisi angka ("600ML", "3IN1", "A4", "Teh Pucuk 350"):
   - hanya angka yang diapit huruf (atau berada di awal kata dan diikuti huruf) yang diganti;
   - kata harus didominasi huruf (huruf ≥ 2× jumlah angka dan minimal 2 huruf);
   - kata berbentuk angka + satuan (ml, gr, kg, pcs, …) dilewati.
   Dipakai untuk nama pedagang (parser lokal) dan nama item (keluaran AI sebagai jaring pengaman).
   Tidak pernah menyentuh angka yang berdiri sendiri, jadi nominal tidak terpengaruh. */

const UNIT = /^\d+(?:[.,]\d+)?(?:ml|l|lt|cc|gr|g|kg|mg|pcs|pc|cm|mm|m|x|s|pack|btl|in1)$/i
const SWAP = { 0: 'O', 1: 'I', 4: 'A', 5: 'S', 7: 'T', 8: 'B' }

const isLetter = (c) => !!c && /\p{L}/u.test(c)
const isUpper = (c) => !!c && c === c.toUpperCase() && c !== c.toLowerCase()

export function fixToken(token) {
  const t = String(token ?? '')
  if (t.length < 3 || !/\d/.test(t) || UNIT.test(t)) return t
  const letters = (t.match(/\p{L}/gu) || []).length
  const digits = (t.match(/\d/g) || []).length
  if (letters < 2 || letters < digits * 2) return t

  return t.replace(/\d/g, (d, i) => {
    const up = SWAP[d]
    if (!up) return d
    const prev = t[i - 1]
    const next = t[i + 1]
    if (!isLetter(next) || (i > 0 && !isLetter(prev))) return d
    /* Huruf besar bila tetangganya besar (atau di awal kata yang sisanya besar); selain itu kecil.
       "1" di tengah huruf kecil lebih sering "l" ("Be1i") daripada "i". */
    const upper = isUpper(next) || isUpper(prev)
    if (upper) return up
    return d === '1' ? 'l' : up.toLowerCase()
  })
}

/** Perbaiki semua kata dalam satu kalimat/nama. */
export const fixLetters = (text) => String(text ?? '').replace(/\S+/g, fixToken)
