/* Aturan "dua keadaan" untuk judul besar/kecil OneHeader (gaya One UI).

   Header hanya punya dua posisi: BESAR dan KECIL, tanpa posisi di antaranya.
   - BESAR → KECIL: begitu isi digulir turun sedikit saja (lebih dari `COLLAPSE_AT`),
     header langsung menutup sendiri, tidak perlu digulir sampai habis.
   - KECIL → BESAR: hanya setelah isi sampai paling atas lagi (`EXPAND_AT`).
   Fungsi di sini murni (tanpa DOM) supaya bisa dites: tests/test-header.mjs. */

/** Gulir (px) yang membuat header besar langsung menutup. */
export const COLLAPSE_AT = 8
/** Gulir (px) paling atas; di sini header kecil boleh membesar lagi. */
export const EXPAND_AT = 1
/** Lama animasi tinggi area judul (ms, durasi "emphasized" Material 3) dan jeda kunci setelahnya agar gulir susulan diabaikan. */
export const SNAP_MS = 500
export const SNAP_LOCK_MS = 540
/** Sisa jarak gulir minimal saat header sudah kecil, supaya posisi isi tidak terjepit di 0. */
export const MIN_ROOM = 40

/** Keadaan berikutnya (true = kecil) menurut posisi gulir `y`. `snap` = mode dua keadaan aktif. */
export function nextCollapsed(collapsed, y, snap) {
  if (!snap) return false
  if (!collapsed) return y > COLLAPSE_AT
  return !(y <= EXPAND_AT)
}

/**
 * Pilih mode dari kelebihan tinggi isi (`natural`, diukur saat area judul penuh):
 * - 'flat'  : tak ada kelebihan, tak ada gulir, judul penuh.
 * - 'short' : kelebihan kecil (<= full - min), area judul dipendekkan sampai tak perlu gulir.
 * - 'snap'  : kelebihan lebih besar, header dua keadaan.
 */
export function planMode(natural, full, min) {
  if (!(natural > 0)) return 'flat'
  return natural <= full - min ? 'short' : 'snap'
}

/** Ruang kosong di ujung bawah (px) supaya header kecil masih menyisakan jarak gulir `MIN_ROOM`. */
export function spacerFor(natural, full, collH) {
  return Math.max(0, (full - collH) + MIN_ROOM - natural)
}

/**
 * Tinggi area judul saat kecil: baris aksi (atau bilah, bila tak ada baris aksi) harus tepat di tempat
 * menempelnya pada gulir 0. `regionTop` = jarak atas area judul dari tepi atas isi scroller.
 */
export function collapsedHeight({ hasRow, dock, safeTop, barH = 56, regionTop = 0 }) {
  const target = hasRow ? dock : safeTop + barH
  return Math.max(0, Math.round(target - regionTop))
}
