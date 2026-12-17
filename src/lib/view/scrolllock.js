/* Kunci scroll halaman. Dipakai bersama `Modal` (panel biasa), `FullModal`
   (panel penuh), dan `BootScreen`, jadi penghitungnya harus idempoten: FullModal
   WAJIB mengunci lebih dulu di layout effect-nya, sebelum mengukur avatar —
   kalau tidak, scrollbar klasik masih ada saat diukur, lalu hilang setelah efek
   pasif Modal berjalan. Akibatnya titik asal animasi meleset setengah lebar
   scrollbar dan radius lingkaran penuh kurang jauh (terukur 7,5 px dan 12 px
   di viewport 1280 px), sehingga sudut layar masih menyisakan Dasbor di akhir
   animasi.

   `overflow: hidden` di `html` juga menghilangkan scrollbar dokumen. Itu yang
   dipakai layar pembuka: selama overlay opak menutup layar, halaman di
   bawahnya belum boleh bisa digulir — kalau bisa, scrollbar muncul di samping
   overlay dan seluruh isi bergeser setengah lebar scrollbar.

   `overflow: hidden` saja tidak menahan sentuhan di iOS Safari: halaman tetap
   bisa digulir di belakang lembar. Karena itu `body` juga dipindah ke
   `position: fixed` pada posisi gulir saat ini, lalu dipulihkan persis seperti
   semula saat kunci terakhir dilepas. Lebar scrollbar dikompensasi lewat
   `padding-right` supaya desktop tidak bergeser. */
let locks = 0
let prevOverflow = ''
let saved = null

/* Penanda untuk kepala sticky (OneHeader mode jendela): selama kunci aktif
   `scrollY` selalu 0 dan tinggi dokumen menyusut (body `fixed`), jadi ukuran dan
   posisi gulir yang terbaca saat itu palsu. Kepala itu berhenti menghitung ulang
   sampai kunci dilepas, lalu dikabari lewat `SCROLL_UNLOCKED`. */
export const SCROLL_UNLOCKED = 'avara:scrollunlock'
export const isScrollLocked = () => locks > 0

export const lockScroll = () => {
  if (locks++ !== 0) return
  const b = document.body
  /* Selisih ini harus diukur SEBELUM scrollbar dihilangkan. */
  const gap = window.innerWidth - document.documentElement.clientWidth
  saved = {
    y: window.scrollY,
    position: b.style.position,
    top: b.style.top,
    left: b.style.left,
    right: b.style.right,
    width: b.style.width,
    overflow: b.style.overflow,
    paddingRight: b.style.paddingRight,
  }
  prevOverflow = document.documentElement.style.overflow
  document.documentElement.style.overflow = 'hidden'
  /* Penanda untuk CSS APK: animasi hias di belakang panel/lembar dijeda (lihat `scroll-locked` di index.css). */
  document.documentElement.classList.add('scroll-locked')
  b.style.position = 'fixed'
  b.style.top = `-${saved.y}px`
  b.style.left = '0'
  b.style.right = '0'
  b.style.width = '100%'
  /* `clip`, BUKAN `hidden`: `hidden` menjadikan body scroll container, dan
     `position: sticky` di dalamnya berhenti menempel ke layar (html sudah
     `overflow: hidden`, jadi nilai body tidak diteruskan ke viewport). Akibatnya
     kepala halaman ikut terdorong ke atas (-scrollY) dan lenyap begitu panel
     dibuka. `clip` tetap memotong luapan tanpa membuat scroll container. */
  b.style.overflow = 'clip'
  if (gap > 0) b.style.paddingRight = `${gap}px`
}

export const unlockScroll = () => {
  if (locks === 0 || --locks !== 0) return
  const b = document.body
  const s = saved
  saved = null
  document.documentElement.style.overflow = prevOverflow
  document.documentElement.classList.remove('scroll-locked')
  if (!s) return
  b.style.position = s.position
  b.style.top = s.top
  b.style.left = s.left
  b.style.right = s.right
  b.style.width = s.width
  b.style.overflow = s.overflow
  b.style.paddingRight = s.paddingRight
  window.scrollTo(0, s.y)
  window.dispatchEvent(new Event(SCROLL_UNLOCKED))
}
