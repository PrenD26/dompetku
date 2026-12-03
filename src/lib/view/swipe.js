/* Pengenal gestur geser horizontal untuk pindah menu di halaman utama.

   Modul murni tanpa React/DOM, supaya ambangnya bisa diuji lewat Node
   (`npm run test:swipe`) tanpa perangkat sentuh. Rasa gestur di HP tetap harus
   dinilai pemilik; di sini yang dijaga hanya "kapan sebuah geseran dianggap
   niat berpindah menu", bukan seberapa enak gerakannya.

   Hasil `swipeIntent`:
   -  1 = geser ke KIRI  → menu berikutnya (konten masuk dari kanan)
   - -1 = geser ke KANAN → menu sebelumnya
   -  0 = bukan gestur pindah menu (ketukan, gulir vertikal, atau terlalu lambat)

   Ambang sengaja tidak kecil: ujung jari yang meleset beberapa piksel saat
   mengetuk, dan geser diagonal saat menggulir halaman, tidak boleh mengganti
   menu. `slope` 1,4 artinya gerak horizontal harus 40% lebih jauh daripada
   gerak vertikal — gestur "agak miring" saat menggulir masih kalah. */
export const SWIPE = { minX: 56, slope: 1.4, maxMs: 700, lock: 12 }

/* Arah gestur setelah jari bergerak cukup jauh — dipakai `touchmove` untuk
   memutuskan apakah gestur ini milik kita atau milik halaman:
     0 = belum jelas, jangan rampas apa pun
     1 = horizontal → geser menu (boleh `preventDefault`)
    -1 = vertikal → gulir halaman (jangan pernah di-preventDefault)
   Ambangnya kecil (12 px) karena keputusan harus diambil SEBELUM browser mulai
   menggulir; `swipeIntent` tetap yang menentukan sah/tidaknya perpindahan. */
export function swipeLock({ dx = 0, dy = 0, min = SWIPE.lock } = {}) {
  const x = Math.abs(dx)
  const y = Math.abs(dy)
  if (x < min && y < min) return 0
  return x > y ? 1 : -1
}

export function swipeIntent({ dx = 0, dy = 0, ms = 0, minX = SWIPE.minX, slope = SWIPE.slope, maxMs = SWIPE.maxMs } = {}) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(ms)) return 0
  if (ms < 0 || ms > maxMs) return 0
  const x = Math.abs(dx)
  const y = Math.abs(dy)
  if (x < minX || x < y * slope) return 0
  return dx < 0 ? 1 : -1
}

/* Menu tujuan dari urutan `nav/items.js`. `null` di ujung daftar: sengaja TANPA
   melingkar, supaya Investasi dan Ringkasan tidak saling melompati (geseran
   pendek di ujung layar akan terasa seperti halaman acak). */
export function neighbor(keys, key, step) {
  const i = keys.indexOf(key)
  if (i < 0) return null
  return keys[i + step] ?? null
}

/* Pasang gestur geser menu pada satu elemen (dipanggil Dashboard).

   Kenapa `touch*` dan bukan `pointer*`: dengan `touch-action: manipulation` di
   `html`, Chrome Android mengambil alih pan horizontal lalu mengirim
   `pointercancel` — `pointerup` tidak pernah datang, jadi pendengar pointer
   tidak pernah bisa memutuskan apa pun. `touchmove` non-passive masih boleh
   MERAMPAS gestur itu lewat `preventDefault`, asal arahnya sudah pasti
   (`swipeLock`): begitu gestur terbaca vertikal, kunci dilepas dan
   `preventDefault` tidak pernah dipanggil, jadi gulir halaman aman.
   `blocked()` = jangan mulai (mis. panel terbuka); `noSwipe` = selektor yang
   gesturnya milik elemen itu sendiri (isian, pager, lembar).
   Mengembalikan fungsi pelepas. */
export function attachSwipe(el, {
  blocked = () => false,
  noSwipe = 'input, textarea, select, [contenteditable="true"], [data-no-swipe]',
  onIntent,
} = {}) {
  if (!el || typeof onIntent !== 'function') return () => {}
  let from = null
  const start = (e) => {
    from = null
    if (blocked() || e.touches.length !== 1) return
    if (e.target.closest?.(noSwipe)) return
    const t = e.touches[0]
    from = { x: t.clientX, y: t.clientY, t: e.timeStamp, dir: 0 }
  }
  const move = (e) => {
    if (!from) return
    const t = e.touches[0]
    if (!t) return
    const dx = t.clientX - from.x
    const dy = t.clientY - from.y
    if (!from.dir) {
      from.dir = swipeLock({ dx, dy })
      if (from.dir < 0) { from = null; return } // gulir halaman
      if (!from.dir) return // belum jelas, jangan rampas apa pun
    } else if (Math.abs(dy) > Math.abs(dx) * SWIPE.slope) {
      /* Sempat horizontal lalu berbelok vertikal: lepas supaya gulir hidup. */
      from = null
      return
    }
    if (e.cancelable) e.preventDefault()
  }
  const end = (e) => {
    const s = from
    from = null
    if (!s) return
    const t = e.changedTouches?.[0]
    if (!t) return
    const step = swipeIntent({ dx: t.clientX - s.x, dy: t.clientY - s.y, ms: e.timeStamp - s.t })
    if (step) onIntent(step)
  }
  const cancel = () => { from = null }
  el.addEventListener('touchstart', start, { passive: true })
  el.addEventListener('touchmove', move, { passive: false })
  el.addEventListener('touchend', end, { passive: true })
  el.addEventListener('touchcancel', cancel, { passive: true })
  return () => {
    el.removeEventListener('touchstart', start)
    el.removeEventListener('touchmove', move)
    el.removeEventListener('touchend', end)
    el.removeEventListener('touchcancel', cancel)
  }
}
