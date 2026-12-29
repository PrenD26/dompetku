/* Fondasi gerak berbasis Motion (paket `motion`) — preset dan aturan murni.

   Modul ini SENGAJA tidak mengimpor `motion/react`: isinya hanya angka dan fungsi murni, supaya
   bisa dites lewat Node (`npm run test:motion`) tanpa browser dan tanpa memasang paket. Komponen
   yang menganimasikan sesuatu mengimpor Motion sendiri lalu memakai preset di sini, jadi rasa
   geraknya seragam di seluruh aplikasi dan cukup diubah di satu tempat.

   Pembagian tugas dengan CSS: gerak yang hanya "muncul/hilang/berubah warna" tetap CSS (ringan,
   jalan di compositor). Motion dipakai untuk yang butuh fisika: sheet yang naik dengan spring dan
   bisa ditarik turun mengikuti jari. */

import { gerakMs, gerakT } from './gerak.js'

/* Skala waktu pilihan Animasi (lib/view/gerak.js): Penuh 1, Halus 0,5, Mati 0. Pilihan baru
   berlaku setelah aplikasi dimuat ulang (Preferensi → Animasi → Terapkan), jadi preset di
   bawah cukup dihitung sekali saat modul dimuat. */

/** Percepat satu transisi Motion `t` kali lipat lebih singkat. Murni.
   Tween: durasi dan jeda dikali `t`. Spring: kekakuan dibagi t², redaman dibagi t, jadi
   rasio redaman (ada/tidaknya pantulan) tetap sama, hanya lebih cepat. `t <= 0` = seketika. */
export function scaleTransition(tr, t = 1) {
  if (!tr || t >= 1) return tr
  if (!(t > 0)) return { duration: 0 }
  if (tr.type === 'spring') {
    const out = { ...tr }
    if (tr.stiffness != null) out.stiffness = tr.stiffness / (t * t)
    if (tr.damping != null) out.damping = tr.damping / t
    return out
  }
  const out = { ...tr }
  if (tr.duration != null) out.duration = tr.duration * t
  if (tr.delay != null) out.delay = tr.delay * t
  return out
}
const T = gerakT()
const sc = (tr) => scaleTransition(tr, T)

/* Sheet dan panel naik dari bawah. Hampir kritis (tanpa lonjakan): sheet menempel di dasar layar,
   jadi melonjak melewati tujuan akan memperlihatkan celah di bawahnya. Kekakuan dinaikkan supaya
   gerak mulai lebih cepat dan mendarat lebih halus (tidak terasa berat). `restDelta`/`restSpeed`
   (px) menghentikan ekor spring yang tak terlihat. */
export const SPRING_OPEN = sc({ type: 'spring', stiffness: 300, damping: 35, mass: 1, restDelta: 0.5, restSpeed: 5 })

/* Sheet yang batal ditutup kembali ke tempatnya setelah ditarik: sedikit lebih tegas dari buka. */
export const SPRING_BACK = sc({ type: 'spring', stiffness: 420, damping: 34, mass: 1, restDelta: 0.5, restSpeed: 5 })

/* Daftar pendek yang berubah karena aksi pengguna (tambah/hapus wallet, tujuan, anggota):
   baris lain bergeser ke tempat barunya. Hampir kritis — daftar tidak perlu memantul, dan
   baris yang bergerak menempel di teks lain, jadi lonjakan terbaca sebagai salah posisi. */
export const SPRING_LIST = sc({ type: 'spring', stiffness: 500, damping: 40, mass: 0.8, restDelta: 0.5, restSpeed: 5 })

/* Angka uang yang berubah sendiri (total saldo/kekayaan) saat data dimuat ulang atau transaksi
   disimpan. Sengaja kritis: angka yang sempat melewati nilai akhir akan terbaca sebagai saldo
   yang salah. `restDelta` 1 rupiah menghentikan ekor yang tak terlihat. */
export const SPRING_COUNT = sc({ type: 'spring', stiffness: 320, damping: 36, mass: 1, restDelta: 1, restSpeed: 10 })

/* Garis grafik tergambar dari kiri ke kanan saat pertama tampil; area di bawahnya memudar masuk.
   Tween, bukan spring: gerak ini tidak interaktif dan hasil akhirnya harus pasti. */
export const DRAW = sc({ duration: 0.55, ease: [0.22, 1, 0.36, 1] })

/* Tutup: durasi tetap 300 ms, SENGAJA tidak spring. `useHeldPanel` (lib/view/panel.js) menahan modal
   ter-mount 320 ms lalu melepasnya; spring tidak punya durasi pasti, jadi bisa terpotong atau
   menyisakan sheet diam. Kurvanya sama dengan `anim-swipe-out` di dasar.css. */
export const TWEEN_CLOSE = sc({ duration: 0.3, ease: [0.4, 0, 0.2, 1] })

/* Gerak lembar (`useSheetMotion`): naik/turun, kembali setelah tarikan ditolak, dan tutup.
   Satu set untuk `Modal` dan `Sheet float`, jadi tempo ditarik-kembali tidak berbeda. */
export const SHEET = {
  open: { duration: gerakMs(520), ease: 'cubic-bezier(.22, 1, .36, 1)' },
  back: { duration: gerakMs(340), ease: 'cubic-bezier(.22, 1.22, .36, 1)' },
  close: {
    duration: Math.round(TWEEN_CLOSE.duration * 1000),
    ease: `cubic-bezier(${(TWEEN_CLOSE.ease ?? [0.4, 0, 0.2, 1]).join(',')})`,
  },
}

/* Bentuk lembar untuk jarak `v` px dari posisi diam: turun + mengecil dari bawah.
   `far` = jarak sembunyi (tinggi layar), jadi lembar mulai dari luar layar dengan skala .72. */
export const sheetFrame = (v, far) => ({
  transform: `translate3d(0, ${v}px, 0) scale(${1 - 0.28 * Math.min(Math.max(v / (far * 0.8), 0), 1)})`,
})

/* Buka-tutup isi yang tingginya mengikuti isi (kelompok rincian). Tween, bukan spring: tinggi
   `auto` yang memantul melewati target akan memotong isi di tengah gerak. */
export const COLLAPSE = sc({ duration: 0.24, ease: [0.4, 0, 0.2, 1] })

/* Ganti bulan/tahun di kalender: isi baru masuk dari arah panah. Hanya transform dan opasitas,
   jadi tidak memicu tata letak ulang. */
export const SLIDE = sc({ duration: 0.22, ease: [0.22, 1, 0.36, 1] })

/* Titik PIN saat terisi: pantulan kecil, bukan lonjakan besar. */
export const SPRING_POP = sc({ type: 'spring', stiffness: 600, damping: 26, mass: 0.6 })

/* PIN salah: getaran pendek ke kiri-kanan. Tween, bukan spring, supaya tidak terus bergetar
   setelah pesan galat terbaca. */
export const SHAKE = { x: [0, -6, 6, -4, 4, 0], transition: sc({ duration: 0.36, ease: 'easeInOut' }) }

/* Kapan tarikan sheet dianggap niat menutup: ditarik cukup jauh (`dist` px), atau dilempar ke bawah
   cukup cepat (`speed` px/detik) setelah bergeser sedikit (`min` px) — supaya sentuhan tak sengaja
   di pegangan tidak menutup sheet. */
export const DISMISS = { dist: 120, min: 24, speed: 650 }

export function shouldDismiss(offset, velocity, t = DISMISS) {
  if (!Number.isFinite(offset) || !Number.isFinite(velocity)) return false
  if (offset >= t.dist) return true
  return offset >= t.min && velocity >= t.speed
}

/* Posisi sheet saat ditarik: ke bawah mengikuti jari 1:1; ke atas (melewati posisi diam) ditahan
   keras, seperti karet. */
export function pullY(v) {
  return v >= 0 ? v : v * 0.12
}

/* ===== Pantulan tepi gulir sheet =====
   Saat gulir mencapai paling atas atau paling bawah, sheet memantul sedikit agar ujung gulir
   terasa hidup (bukan dinding keras). Angka murni supaya batasnya bisa dites; geraknya CSS
   `.edge-bounce-*` di dasar.css. */

/* Tepi yang baru saja DICAPAI saat gulir bergerak dari `prev` ke `cur` (px). `max` = batas
   gulir (`scrollHeight - clientHeight`). `null` bila belum mentok, searah, atau isi tidak
   bisa digulir. */
export function edgeHit(prev, cur, max) {
  if (!Number.isFinite(prev) || !Number.isFinite(cur) || !(max > 0.5)) return null
  if (cur > max) cur = max
  if (cur <= 0.5 && prev > 0.5) return 'top'
  if (cur >= max - 0.5 && prev < max - 0.5) return 'bottom'
  return null
}

/* Tepi yang ditahan saat pengguna terus mendorong keluar (roda tetikus/jari), `delta` sama
   arahnya dengan `wheel.deltaY`: positif = ingin turun ke bawah, negatif = ingin naik ke atas. */
export function overscrollSide({ top, max, delta } = {}) {
  if (!Number.isFinite(top) || !Number.isFinite(delta) || delta === 0 || !(max > 0.5)) return null
  if (delta < 0 && top <= 0.5) return 'top'
  if (delta > 0 && top >= max - 0.5) return 'bottom'
  return null
}

/* Gelap latar menurut posisi sheet `y` (px dari posisi diam). `far` = jarak sheet tersembunyi
   (tinggi layar). Latar mulai menggelap saat sheet sudah masuk ±75% tinggi layar, dan penuh saat
   diam. Dipakai buka, tutup, dan tarikan, jadi latar selalu seirama dengan sheet. */
export function dimFor(y, far, reach = 0.75) {
  if (!(far > 0)) return 1
  const p = 1 - y / (far * reach)
  return p < 0 ? 0 : p > 1 ? 1 : p
}

/* Kecepatan (px/detik) dari beberapa sampel `{ y, t }` (t dalam ms) yang terakhir. */
export function velocityOf(samples) {
  if (!Array.isArray(samples) || samples.length < 2) return 0
  const a = samples[0]
  const b = samples[samples.length - 1]
  const dt = b.t - a.t
  return dt > 0 ? ((b.y - a.y) / dt) * 1000 : 0
}

/* ===== Muncul saat digulir (Reveal) =====
   Elemen yang saat dipasang masih di bawah layar disembunyikan sedikit (turun `dy` px, transparan) lalu
   naik dan muncul begitu masuk layar. Elemen yang sudah terlihat TIDAK disentuh sama sekali, jadi
   layar pertama tidak berkedip. Tween, bukan spring: gerak ini tidak interaktif dan hasil akhirnya
   harus pasti. */
export const REVEAL = { dy: 18, duration: 0.45 * T, ease: [0.22, 1, 0.36, 1], margin: '0px 0px -6% 0px', stagger: 0.05 * T, maxDelay: 0.2 * T }

/* Perlu disembunyikan? Hanya bila ukurannya nyata (bukan display:none, yang rect-nya 0) dan tepi
   atasnya sudah di bawah tepi bawah layar. */
export function shouldHide(rect, viewportH) {
  if (!rect || !(viewportH > 0)) return false
  return rect.width > 0 && rect.height > 0 && rect.top > viewportH
}

/* Jeda berurutan untuk elemen yang masuk layar bersamaan (urutan ke-`i` dalam satu putaran). */
export function revealDelay(i, t = REVEAL) {
  return Math.min(t.maxDelay, Math.max(0, i) * t.stagger)
}
