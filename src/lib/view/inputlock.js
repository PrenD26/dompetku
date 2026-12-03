/* Kunci ketukan selama animasi lapisan menutup.

   Kenapa perlu: ketika sebuah lapisan menutup, permukaannya berhenti menangkap
   ketukan sebelum benar-benar hilang. Panel Profil menyusut lewat `clip-path`
   (area di luar lingkaran tidak lagi kena hit-test), dan sheet biasa justru
   diberi `pointer-events-none` selama animasi tutup. Akibatnya tombol di halaman
   bawah tiba-tiba terbuka tepat di bawah jari: satu ketukan susulan atau
   dobel-tap mendarat di sana — dulu terlihat sebagai "tutup Profil kok Kelola
   yang kebuka", padahal posisi X memang persis di atas tombol Kelola.

   Cara kerja: satu kelas di <html>. Aturan CSS-nya
   `html.input-locked #root { pointer-events: none }` membuat SELURUH aplikasi
   tidak bisa menerima ketukan selama jendela itu, tanpa satu pun komponen perlu
   tahu. Aplikasi ini tidak memakai portal (semua lapisan ada di dalam #root),
   jadi satu aturan cukup untuk semua panel, sheet, dialog, dan halaman.

   Bukan pengganti animasi: panggil `lockInput(ms)` tepat ketika animasi tutup
   dimulai, dengan `ms` = durasi animasi + ekor kecil untuk tap susulan Android.

   Keyboard tetap jalan — `pointer-events` tidak memengaruhi aktivasi lewat
   Enter/Space, jadi aksesibilitas tidak ikut terkunci. */

const CAP = 1000 // batas atas: aplikasi tidak boleh terkunci lebih dari 1 detik
let deadline = 0
let timer = 0
let guarded = false

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

function unlock() {
  deadline = 0
  clearTimeout(timer)
  timer = 0
  document.documentElement.classList.remove('input-locked')
}

/* Jaring pengaman: kalau timer telat atau tidak sempat jalan (Chrome membekukan
   tab di latar belakang, dsb.), ketukan/geser pertama setelah batas waktu
   mencabut kuncinya sendiri. Dipasang sekali saja, saat kunci pertama dipakai.
   Listener-nya tetap menerima event walau #root tidak bisa diketuk, karena
   targetnya jatuh ke <html>/<body>. */
function guard() {
  if (guarded) return
  guarded = true
  const on = () => { if (deadline && now() > deadline) unlock() }
  document.addEventListener('pointerdown', on, true)
  document.addEventListener('keydown', on, true)
  document.addEventListener('visibilitychange', on)
}

export function lockInput(ms = 320) {
  if (typeof document === 'undefined') return
  if (!(ms > 0)) return
  /* Gerak minim: tidak ada animasi, jadi tidak ada permukaan yang menyusut di
     bawah jari — dan tidak ada alasan membuat aplikasi terasa "dingin". */
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const end = now() + Math.min(ms, CAP)
  /* Panggilan beruntun memakai batas waktu terjauh, jadi animasi yang menyusul
     tidak pernah memperpendek kunci yang sedang berjalan. */
  if (end <= deadline) return
  guard()
  deadline = end
  document.documentElement.classList.add('input-locked')
  clearTimeout(timer)
  timer = setTimeout(unlock, end - now())
}
