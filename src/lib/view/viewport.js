/* Area layar yang BENAR-BENAR terlihat, dibagikan ke CSS sebagai dua variabel di <html>:

     --vv-top     jarak dari tepi atas layout viewport ke tepi atas area terlihat
     --vv-bottom  tinggi yang tertutup keyboard (atau 0 bila keyboard tertutup)

   Kenapa perlu: saat keyboard muncul, Chrome Android (mode bawaan
   `resizes-visual`) dan iOS Safari TIDAK mengecilkan layout viewport. Yang mengecil
   hanya visual viewport, dan ia bisa bergeser (`offsetTop`) agar kolom yang
   difokus kelihatan. Elemen `position: fixed` tetap menempel ke layout
   viewport, jadi lembar dan panel yang tingginya "setinggi layar" berakhir di
   BAWAH keyboard: tombol Simpan tertutup, dan halaman di belakang ikut
   terlihat bergeser. Dulu `Modal` hanya mengikuti `visualViewport.height` dan
   mengabaikan `offsetTop`, sehingga kotaknya meleset saat viewport tergeser.

   Panel dan lembar sekarang memakai `top: var(--vv-top)` dan
   `bottom: var(--vv-bottom)`, jadi selalu pas dengan area di atas keyboard,
   apa pun mode resize yang dipakai browser. Tanpa visualViewport (atau saat
   dizoom) kedua variabel 0 dan perilakunya sama dengan sebelumnya. */

/* Selisih tinggi di bawah ini dianggap bilah alamat/gestur, bukan keyboard. */
const KEYBOARD_MIN = 80

let raf = 0
let started = false
/* Tinggi layar terakhir sebelum keyboard naik, pada lebar ini (lihat `--app-h`). */
let fullH = 0
let fullW = 0

function measure() {
  raf = 0
  const vv = window.visualViewport
  let top = 0
  let bottom = 0
  if (vv && vv.scale <= 1.01) {
    bottom = Math.max(0, Math.round(window.innerHeight - vv.offsetTop - vv.height))
    if (bottom < KEYBOARD_MIN) bottom = 0
    top = bottom > 0 ? Math.max(0, Math.round(vv.offsetTop)) : 0
  }
  const root = document.documentElement
  root.style.setProperty('--vv-top', `${top}px`)
  root.style.setProperty('--vv-bottom', `${bottom}px`)
  /* Penanda keyboard terbuka untuk CSS (mis. pudar bawah panel di navigasi.css dilepas, karena dasar panel ada di atas keyboard). */
  root.classList.toggle('kb-open', bottom > 0)

  /* Untuk lembar yang TIDAK boleh ikut mengecil saat keyboard naik (`Modal tetap`):
       --app-h  tinggi layar tanpa keyboard
       --kb-h   bagian bawah `--app-h` yang tertutup keyboard
     Dihitung terpisah dari `--vv-bottom` karena sebagian WebView (APK) mengecilkan layout viewport sendiri,
     sehingga `--vv-bottom` tetap 0 padahal layar memendek. Hanya layar sentuh yang menahan tinggi lama;
     jendela desktop yang diperkecil langsung diikuti. */
  const layar = window.innerHeight
  if (window.innerWidth !== fullW) { fullW = window.innerWidth; fullH = layar }
  const touch = !!window.matchMedia?.('(pointer: coarse)').matches
  const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '')
  /* Bukan tinggi terbesar yang pernah ada: selisih kecil (bilah navigasi, bilah alamat) akan membuat lembar
     bergeser begitu keyboard naik. */
  const hold = touch && fullH > layar && (typing || fullH - layar >= KEYBOARD_MIN)
  if (!hold) fullH = layar
  const appH = hold ? fullH : layar
  let kb = 0
  if (!vv || vv.scale <= 1.01) kb = Math.max(0, Math.round(appH - (vv ? vv.offsetTop + vv.height : layar)))
  root.style.setProperty('--app-h', `${appH}px`)
  /* Kelas tinggi layar untuk ukuran papan angka. Memakai `appH`, bukan `@media (max-height)`: di APK keyboard
     mengecilkan layout viewport, papan ikut mengecil dan nominal Catat bergeser. */
  root.dataset.tinggi = appH <= 700 ? 'pendek' : appH >= 780 ? 'tinggi' : 'sedang'
  root.style.setProperty('--kb-h', `${kb < KEYBOARD_MIN ? 0 : kb}px`)
}

const schedule = () => { if (!raf) raf = requestAnimationFrame(measure) }

/* Dipanggil sekali dari main.jsx. */
export function initViewport() {
  if (started || typeof window === 'undefined') return
  started = true
  const vv = window.visualViewport
  vv?.addEventListener('resize', schedule)
  vv?.addEventListener('scroll', schedule)
  window.addEventListener('resize', schedule)
  window.addEventListener('orientationchange', schedule)
  measure()
}

/* Pastikan kolom yang difokus terlihat DI DALAM scroller terdekatnya, tanpa
   `scrollIntoView`. `scrollIntoView` ikut menggeser visual viewport (itu yang
   membuat halaman di belakang lembar terlihat "lompat" ke atas); di sini hanya
   `scrollTop` scroller yang diubah. */
export function revealField(el, pad = 16, bottomPad = pad) {
  if (!el || typeof el.getBoundingClientRect !== 'function') return
  let p = el.parentElement
  while (p && p !== document.body) {
    const oy = getComputedStyle(p).overflowY
    if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight + 1) break
    p = p.parentElement
  }
  if (!p || p === document.body) return
  const vv = window.visualViewport
  const r = el.getBoundingClientRect()
  const b = p.getBoundingClientRect()
  const visTop = Math.max(b.top, vv ? vv.offsetTop : 0)
  const visBottom = Math.min(b.bottom, vv ? vv.offsetTop + vv.height : window.innerHeight)
  const over = r.bottom - (visBottom - bottomPad)
  const under = (visTop + pad) - r.top
  if (over > 0) p.scrollTop += over
  else if (under > 0) p.scrollTop -= under
}
