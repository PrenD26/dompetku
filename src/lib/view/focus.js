/* Fokus di dalam panel.

   Panel adalah lapisan modal, jadi Tab tidak boleh keluar ke halaman di
   belakangnya dan fokus harus kembali ke tombol yang membukanya. Keduanya
   dulu tidak ada: pengguna keyboard bisa "menembus" ke Dashboard lewat Tab,
   dan setelah panel ditutup fokusnya hilang ke `body`.

   Elemen yang tidak terlihat (`getClientRects().length === 0`) dilewati supaya
   kolom di tab yang sedang tersembunyi tidak ikut dalam siklus Tab. */

import { useEffect } from 'react'

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

export function focusables(root) {
  if (!root) return []
  return [...root.querySelectorAll(FOCUSABLE)]
    .filter((el) => el.getClientRects().length > 0 && el.getAttribute('aria-hidden') !== 'true')
}

export function useFocusTrap(ref, active = true) {
  useEffect(() => {
    if (!active) return undefined
    const node = ref.current
    if (!node) return undefined
    const prev = document.activeElement
    const first = focusables(node)[0]
    ;(first ?? node).focus({ preventScroll: true })

    const onKey = (e) => {
      if (e.key !== 'Tab') return
      const items = focusables(node)
      if (items.length === 0) {
        e.preventDefault()
        node.focus({ preventScroll: true })
        return
      }
      const firstEl = items[0]
      const lastEl = items[items.length - 1]
      const cur = document.activeElement
      if (e.shiftKey && (cur === firstEl || cur === node)) {
        e.preventDefault()
        lastEl.focus()
      } else if (!e.shiftKey && cur === lastEl) {
        e.preventDefault()
        firstEl.focus()
      }
    }

    node.addEventListener('keydown', onKey)
    return () => {
      node.removeEventListener('keydown', onKey)
      /* Elemen asal bisa sudah dilepas (mis. baris yang dihapus). */
      if (prev && prev.isConnected) prev.focus({ preventScroll: true })
    }
  }, [ref, active])
}
