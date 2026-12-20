/* Aturan "dua keadaan" untuk judul besar/kecil OneHeader (gaya One UI).

   Header hanya punya dua posisi: BESAR dan KECIL, tanpa posisi di antaranya.
   - BESAR → KECIL: begitu isi digulir turun sedikit saja (lebih dari `COLLAPSE_AT`),
     header langsung menutup sendiri, tidak perlu digulir sampai habis.
   - KECIL → BESAR: hanya setelah isi sampai paling atas lagi (`EXPAND_AT`).
   Pergantian itu TIDAK terjadi selama jari masih menempel: judul dan isi digulir biasa
   mengikuti jari (judul besar memudar lalu judul kecil masuk mengikuti jarak gulir, lihat
   `fadeLevels`), dan baru setelah jari dilepas dan gulir berhenti (`SETTLE_MS`) header
   menutup/membuka. Fungsi di sini murni (tanpa DOM) supaya bisa dites: tests/test-header.mjs. */

/** Header ikut gulir: judul besar ikut tergulung bersama isi sambil memudar, judul kecil masuk di bilah, tanpa
 *  snap dan tanpa gerak otomatis (tinggi area judul tidak pernah berubah). Gerak otomatis (`runAnim`) menulis tinggi
 *  dan `scrollTop` tiap frame dari JS dan terasa patah-patah, padahal gulir jari mulus. false = kembali ke dua
 *  keadaan besar/kecil yang snap setelah jari lepas. */
export const IKUT_GULIR = true
/** Gulir (px) yang membuat header besar langsung menutup. */
export const COLLAPSE_AT = 8
/** Gulir (px) paling atas; di sini header kecil boleh membesar lagi. */
export const EXPAND_AT = 1
/** Lama animasi tinggi area judul (ms) dan jeda kunci setelahnya agar gulir susulan diabaikan. */
export const SNAP_MS = 450
export const SNAP_LOCK_MS = 490
/** Lama animasi MEMBESAR (kecil → besar), lebih singkat dari menutup. */
export const EXPAND_MS = 300
/** Kurva animasi snap (cubic-bezier x1, y1, x2, y2): mulai landai lalu mengendap panjang, tanpa sentakan di awal. */
export const SNAP_EASE = [0.3, 0, 0.1, 1]
/** Kurva khusus MEMBESAR (kecil → besar): langsung bergerak cepat lalu mengendap (M3 emphasized decelerate),
 *  supaya menyambung dengan laju gulir yang baru berhenti, bukan diam dulu baru merambat. */
export const SNAP_EASE_OUT = [0.05, 0.7, 0.1, 1]
/** Sisa jarak gulir minimal saat header sudah kecil, supaya posisi isi tidak terjepit di 0. */
export const MIN_ROOM = 40
/** Jeda (ms) tanpa kejadian gulir setelah jari dilepas sebelum header snap (menunggu luncuran/momentum selesai). */
export const SETTLE_MS = 120

/** Keadaan berikutnya (true = kecil) menurut posisi gulir `y`. `snap` = mode dua keadaan aktif. */
export function nextCollapsed(collapsed, y, snap, hold = false) {
  if (!snap) return false
  if (!collapsed) return y > COLLAPSE_AT
  /* `hold`: header kecil sengaja ditaruh di paling atas (mis. dipulihkan kecil di paling atas setelah panel ditutup);
     tetap kecil sampai pengguna menarik ke bawah, bukan membesar sendiri. */
  if (hold && y <= EXPAND_AT) return true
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

/**
 * Ruang kosong di ujung bawah (px) supaya header kecil masih menyisakan jarak gulir `MIN_ROOM`.
 * `fold` = tinggi bagian yang ikut melipat saat header kecil (mis. kolom Cari di Ringkasan): isi ikut
 * menyusut sebesar itu, jadi sisa gulir saat kecil berkurang sebanyak itu pula.
 */
export function spacerFor(natural, full, collH, fold = 0) {
  return Math.max(0, (full - collH) + Math.max(0, fold) + MIN_ROOM - natural)
}

/**
 * Kelebihan isi (px) saat header sudah KECIL dan tanpa ruang tambahan.
 * `natural` diukur seolah header dan `fold` masih penuh, jadi keduanya dikurangkan.
 * Nilai > 0 berarti halaman benar-benar bisa digulir dalam keadaan mini; bila tidak,
 * judul besar tidak boleh dibuka karena tak ada gulir yang bisa menutupnya lagi.
 */
export function miniOverflow(natural, full, collH, fold = 0) {
  return natural - (full - collH) - Math.max(0, fold)
}

/**
 * Tinggi area judul saat kecil: baris aksi (atau bilah, bila tak ada baris aksi) harus tepat di tempat
 * menempelnya pada gulir 0. `regionTop` = jarak atas area judul dari tepi atas isi scroller.
 */
export function collapsedHeight({ hasRow, dock, safeTop, barH = 56, regionTop = 0 }) {
  const target = hasRow ? dock : safeTop + barH
  return Math.max(0, Math.round(target - regionTop))
}

/**
 * Posisi gulir (px) yang menjaga isi tetap diam di layar saat area judul menyusut `shrunk` px:
 * isi bergeser naik sebesar penyusutan, jadi gulir ikut dikurangi sebesar itu. Tidak turun di bawah
 * `EXPAND_AT + 1` (bila ya, header kecil langsung dianggap \"di paling atas\" dan membesar lagi);
 * untuk gulir yang kecil, isi meluncur naik ke posisi akhirnya.
 */
export function keptScroll(y0, shrunk) {
  return Math.max(EXPAND_AT + 1, y0 - Math.max(0, shrunk))
}

/**
 * Jarak gulir (px) tempat judul besar memudar habis lalu judul kecil masuk selama jari masih menempel:
 * dari judul besar di tempat awalnya sampai dasarnya seluruhnya di balik bilah atas (dikurangi `lead` px).
 * `regionTop` = jarak atas area judul dari tepi atas isi scroller; `h1H` = tinggi judul besar.
 */
export function fadeRange({ regionTop = 0, safeTop = 0, full, h1H, barH = 56, lead = 20 }) {
  const titleBottom = regionTop + safeTop + (full - safeTop) / 2 + h1H / 2
  return Math.max(32, Math.round(titleBottom - (safeTop + barH - lead)))
}

/**
 * Opasitas menurut gulir `y` (px) dan `range` dari `fadeRange`: judul besar memudar habis pada separuh
 * jalan, baru judul kecil masuk (tak pernah tampil bersamaan); latar bilah mulai muncul menjelang itu.
 * Berbalik sendiri bila digulir naik lagi.
 */
export function fadeLevels(y, range) {
  const c = (v) => Math.min(1, Math.max(0, v))
  const p = range > 0 ? c(y / range) : 1
  return { big: 1 - c(p / 0.5), small: c((p - 0.5) / 0.5), bar: c((p - 0.4) / 0.6) }
}

/** Kurva cubic-bezier CSS sebagai fungsi `x -> y` (0..1), untuk animasi yang digerakkan JS. */
export function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1; const bx = 3 * (x2 - x1) - cx; const ax = 1 - cx - bx
  const cy = 3 * y1; const by = 3 * (y2 - y1) - cy; const ay = 1 - cy - by
  const sx = (t) => ((ax * t + bx) * t + cx) * t
  const sy = (t) => ((ay * t + by) * t + cy) * t
  const dx = (t) => (3 * ax * t + 2 * bx) * t + cx
  return (x) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let t = x
    for (let i = 0; i < 8; i += 1) {
      const e = sx(t) - x
      if (Math.abs(e) < 1e-5) return sy(t)
      const d = dx(t)
      if (Math.abs(d) < 1e-6) break
      t -= e / d
    }
    let lo = 0; let hi = 1
    t = x
    for (let i = 0; i < 24; i += 1) {
      const v = sx(t)
      if (Math.abs(v - x) < 1e-5) break
      if (v < x) lo = t; else hi = t
      t = (lo + hi) / 2
    }
    return sy(t)
  }
}
