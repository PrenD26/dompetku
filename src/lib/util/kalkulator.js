/* Kalkulator nominal panel Catat: modul murni tanpa React supaya bisa diuji
   lewat Node (`npm run test:kalkulator`) seperti `lib/impor.js`.

   State: { entry, pending, fresh }
   - entry   = angka yang sedang diketik (string digit, tanpa pemisah ribuan)
   - pending = { value, op } ekspresi yang menunggu angka berikutnya
   - fresh   = true tepat setelah `=`; digit berikutnya MENGGANTI hasil, bukan
               menempel di belakangnya ("5" lalu "3" setelah 2+2=4 harus 3, bukan 43)

   Aturan yang disengaja:
   - `valueOf` memakai hasil hitung; `rupiah()` yang memformat tampilannya.
   - Pembagian dengan nol diabaikan (nilai kiri tetap) — tidak ada Infinity/NaN.
   - Hasil selalu dibulatkan dan dijepit ≥ 0: nominal rupiah tidak boleh negatif.
   - Menyimpan saat ekspresi menggantung (`123 +`) memakai 123, bukan 0. */

export const OPS = ['+', '−', '×', '÷']
export const EMPTY = { entry: '', pending: null, fresh: false }

const MAX_DIGITS = 12

const apply = (a, op, b) => {
  if (op === '÷' && !b) return a
  const r = op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : a / b
  return Math.max(0, Math.round(r))
}

const push = (s, d) => {
  const base = s.fresh ? '' : s.entry
  const next = (base + d).replace(/^0+(?=\d)/, '').slice(0, MAX_DIGITS)
  return { entry: next, pending: s.pending, fresh: false }
}

export function press(s, key) {
  if (/^\d$/.test(key)) return push(s, key)
  if (key === '000') return push(s, '000')
  if (key === 'back') return { ...s, entry: s.entry.slice(0, -1), fresh: false }
  if (key === 'clear') return EMPTY
  if (OPS.includes(key)) {
    if (!s.entry) return s.pending ? { ...s, pending: { ...s.pending, op: key } } : s
    const value = s.pending ? apply(s.pending.value, s.pending.op, Number(s.entry)) : Number(s.entry)
    return { entry: '', pending: { value, op: key }, fresh: false }
  }
  if (key === '=') {
    if (!s.pending) return s
    const value = s.entry ? apply(s.pending.value, s.pending.op, Number(s.entry)) : s.pending.value
    return { entry: String(value), pending: null, fresh: true }
  }
  return s
}

/* Angka yang dipakai menyimpan transaksi. */
export const valueOf = (s) => (s.entry ? Number(s.entry) : s.pending ? s.pending.value : 0)

/* true bila masih ada operator yang menunggu angka — dipakai tes, bukan UI. */
export const isPending = (s) => Boolean(s.pending)
