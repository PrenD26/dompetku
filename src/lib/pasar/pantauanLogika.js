/* Logika murni daftar pantauan: tanpa React dan tanpa Supabase, supaya bisa diuji di Node
   (`npm run test:pantauan`).

   Daftar di server (`watchlist_items`) adalah sumber kebenaran. Perubahan yang dibuat saat offline
   (atau sebelum akun terbaca) disimpan sebagai antrean `ops` = [{ code, on }] dan dipasang di atas
   daftar server, jadi bintang yang baru diketuk tidak hilang oleh unduhan yang lebih lama. */
export const WATCH_RE = /^[A-Z0-9]{4}$/

export const cleanCodes = (v) =>
  Array.isArray(v) ? [...new Set(v.filter((c) => typeof c === 'string' && WATCH_RE.test(c)))] : []

export const cleanOps = (v) =>
  Array.isArray(v)
    ? v.filter((o) => o && typeof o.code === 'string' && WATCH_RE.test(o.code) && typeof o.on === 'boolean')
      .map((o) => ({ code: o.code, on: o.on }))
    : []

/* Satu kode hanya punya satu langkah: yang terbaru menggantikan yang lama. */
export const pushOp = (ops, code, on) => [...ops.filter((o) => o.code !== code), { code, on }]

/* Pasang antrean di atas daftar: yang ditambah naik ke depan, yang dilepas hilang. */
export function applyOps(list, ops) {
  let out = [...list]
  for (const { code, on } of ops) {
    out = out.filter((c) => c !== code)
    if (on) out.unshift(code)
  }
  return out
}

/* Daftar lama di perangkat (terbaru di depan) dijadikan antrean tambah, dari yang tertua
   supaya urutan akhirnya tetap sama. Dipakai sekali, saat pertama kali tersambung ke akun. */
export const seedOps = (local, ops = []) =>
  [...local].reverse().reduce((acc, code) => pushOp(acc, code, true), ops)
