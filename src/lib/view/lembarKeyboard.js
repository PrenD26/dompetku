import { useEffect, useLayoutEffect, useState } from 'react'
import { revealField } from './viewport'

/* Satu aturan keyboard untuk semua lembar berkartu (`Modal`, `Sheet`, `BottomSheet`):

   - Kartu TIDAK mengecil atau memanjang saat keyboard naik. Pembungkusnya setinggi `--app-h` (tinggi layar
     tanpa keyboard, lihat `viewport.js`), jadi keyboard hanya menutupi bagian bawahnya dan tombol Simpan
     tidak ikut naik.
   - Jarak atas dan bawah dibekukan sejak lembar dibuka. Keduanya memakai safe-area, dan di sebagian HP
     safe-area bawah (bar navigasi) jadi 0 saat keyboard naik. Dibaca ulang hanya bila lebar layar berubah.
   - Kolom yang diketik tetap harus terlihat: digulir di dalam kartu dulu; bila masih tertutup (kartu pendek),
     kartu digeser naik seperlunya saja lewat `--lift`, tanpa mengubah tingginya.
   - Kartu yang sudah setinggi maksimum dan bisa digulir diberi ruang gulir setinggi bagian yang tertutup
     (`room`), supaya isi paling bawah tetap bisa dicapai. Kartu pendek tidak diberi, agar tidak memanjang.
   - Di HP, kartu digeser SEGERA saat kolom difokus, memakai perkiraan tinggi keyboard. Kalau menunggu
     keyboard selesai naik, peramban lebih dulu menggeser seluruh halaman untuk memperlihatkan kolomnya. */

const FIELD = /^(INPUT|SELECT|TEXTAREA)$/
const GAP = 16
/* Kolom yang tidak memunculkan keyboard. */
const NO_KEYBOARD = /^(checkbox|radio|range|file|button|submit|color)$/
const KB_KEY = 'avara:kb-h'
const guessKeyboard = () => {
  let saved = 0
  try { saved = Number(localStorage.getItem(KB_KEY)) || 0 } catch { /* mode privat */ }
  return saved > 0 && saved < window.innerHeight * 0.6 ? saved : Math.round(window.innerHeight * 0.42)
}
const keyboardOpen = () => parseInt(document.documentElement.style.getPropertyValue('--kb-h'), 10) > 0

export const APP_HEIGHT = { top: 0, height: 'var(--app-h, 100%)' }
/* Dipasang di kartu. `--lift` ditulis langsung ke DOM; nilai awal di sini juga memutus warisan dari lembar di luarnya. */
export const liftStyle = (pin) => ({ '--lift': '0px', ...(pin && { marginBottom: `calc(${pin.marginBottom} + var(--lift))` }) })

/* Ukuran yang dibaca sekali saat tampil (keyboard tertutup) lalu dibekukan; dibaca ulang hanya bila lebar layar
   berubah. Hanya layar sentuh, supaya jendela desktop tetap bebas diubah ukurannya. `read` harus fungsi tetap. */
export function useBeku(ref, read, active = true) {
  const [value, setValue] = useState(null)
  useLayoutEffect(() => {
    if (!active || value !== null || !ref.current || !window.matchMedia?.('(pointer: coarse)').matches) return
    setValue(read(ref.current))
  }, [ref, read, active, value])
  useEffect(() => {
    let width = window.innerWidth
    const onResize = () => {
      if (window.innerWidth === width) return
      width = window.innerWidth
      setValue(null)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return value
}

function usePinnedInsets(card) {
  const [pin, setPin] = useState(null)
  useLayoutEffect(() => {
    const el = card.current
    if (pin || !el) return
    const outer = getComputedStyle(el.parentElement)
    setPin({ marginBottom: getComputedStyle(el).marginBottom, paddingTop: outer.paddingTop, paddingBottom: outer.paddingBottom })
  }, [card, pin])
  useEffect(() => {
    let width = window.innerWidth
    const onResize = () => {
      if (window.innerWidth === width) return
      width = window.innerWidth
      card.current?.style.setProperty('--lift', '0px')
      setPin(null)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [card])
  return pin
}

/* `card` = kartu lembar, anak langsung pembungkus layar. `room` (opsional) = elemen pengganjal di dasar isi. */
export function useLembarKeyboard(card, room = null) {
  const pin = usePinnedInsets(card)
  useLayoutEffect(() => {
    const el = card.current
    if (!el) return undefined
    let t = 0
    let guessUntil = 0
    const later = (ms) => { clearTimeout(t); t = setTimeout(run, ms) }
    function run() {
      /* Selagi kartu masih meluncur, posisinya belum bisa diukur. */
      if (el.getAnimations?.().some((a) => a.playState === 'running')) return later(100)
      const lift = parseFloat(el.style.getPropertyValue('--lift')) || 0
      const pad = room?.current
      if (!keyboardOpen()) {
        /* Keyboard masih dalam perjalanan: pertahankan geseran perkiraan. */
        if (Date.now() < guessUntil) return later(guessUntil - Date.now())
        el.style.setProperty('--lift', '0px')
        if (pad) pad.style.height = '0px'
        return undefined
      }
      const vv = window.visualViewport
      const kbTop = vv ? vv.offsetTop + vv.height : window.innerHeight
      guessUntil = 0
      try { localStorage.setItem(KB_KEY, document.documentElement.style.getPropertyValue('--kb-h').replace('px', '')) } catch { /* mode privat */ }
      if (pad) {
        const scrolls = el.scrollHeight - pad.offsetHeight > el.clientHeight + 1
        pad.style.height = `${scrolls ? Math.max(0, Math.round(el.getBoundingClientRect().bottom + lift - kbTop)) : 0}px`
      }
      const a = document.activeElement
      /* Fokus di lembar lain yang menumpang di atas lembar ini diurus lembar itu sendiri. */
      if (!a || !el.contains(a) || !FIELD.test(a.tagName) || a.closest('[role="dialog"]') !== el.closest('[role="dialog"]')) return undefined
      const foot = el.querySelector('[data-sheet-foot]')
      const footTop = foot && !foot.contains(a) ? foot.getBoundingClientRect().top : kbTop
      revealField(a, GAP, footTop < kbTop ? kbTop - footTop + 8 : GAP)
      const r = a.getBoundingClientRect()
      const need = r.bottom + lift + GAP - kbTop
      /* Jangan sampai kolomnya terdorong keluar tepi atas layar. */
      const most = r.top + lift - GAP - (vv ? vv.offsetTop : 0)
      el.style.setProperty('--lift', `${Math.max(0, Math.round(Math.min(need, most)))}px`)
      return undefined
    }
    /* Dihitung dari posisi tata letak (`offsetTop`), bukan kotak di layar, karena kartu mungkin masih meluncur. */
    function liftAhead(a) {
      if (!a || !el.contains(a) || !FIELD.test(a.tagName) || NO_KEYBOARD.test(a.type) || a.readOnly || a.inputMode === 'none') return
      if (a.closest('[role="dialog"]') !== el.closest('[role="dialog"]')) return
      if (keyboardOpen() || !window.matchMedia?.('(pointer: coarse)').matches) return
      const lift = parseFloat(el.style.getPropertyValue('--lift')) || 0
      let y = 0
      for (let n = a; n && n !== el; n = n.offsetParent) y += n.offsetTop
      const top = el.offsetTop + lift + y - el.scrollTop
      const need = top + a.offsetHeight + GAP - (window.innerHeight - guessKeyboard())
      el.style.setProperty('--lift', `${Math.max(0, Math.round(Math.min(need, top - GAP)))}px`)
      guessUntil = Date.now() + 1000
    }
    const onFocus = (e) => {
      if (!FIELD.test(e.target.tagName)) return
      liftAhead(e.target)
      later(280)
    }
    const onVv = () => later(60)
    const vv = window.visualViewport
    el.addEventListener('focusin', onFocus)
    vv?.addEventListener('resize', onVv)
    /* `autoFocus` terjadi sebelum pendengar di atas terpasang. */
    liftAhead(document.activeElement)
    later(80)
    return () => {
      clearTimeout(t)
      el.removeEventListener('focusin', onFocus)
      vv?.removeEventListener('resize', onVv)
    }
  }, [card, room])
  return pin
}
