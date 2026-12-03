/* Satu jalur untuk tombol Escape.

   Sebelum ini setiap lapisan memasang listener `keydown` sendiri di dokumen:
   Modal, Sheet pemilih, PhotoViewer, dan ConfirmHost. Satu tekanan Escape bisa
   menutup dua lapis sekaligus - misalnya panel Catat ikut tertutup saat yang
   dimaksud hanya menutup pemilih wallet. Di sini hanya lapisan TERATAS yang
   menang, ditentukan oleh `priority` (bukan urutan mount, karena ConfirmHost
   dipasang di root dan bisa lebih dulu ada daripada panel yang dibukanya),
   lalu oleh urutan pendaftaran untuk prioritas yang sama.

   `topIndex` sengaja murni supaya bisa diuji tanpa DOM. */

import { useEffect, useRef } from 'react'

let seq = 0
const stack = []
let bound = false

export function topIndex(entries) {
  let best = -1
  for (let i = 0; i < entries.length; i++) {
    if (best < 0) { best = i; continue }
    const a = entries[i]
    const b = entries[best]
    if (a.priority > b.priority || (a.priority === b.priority && a.seq > b.seq)) best = i
  }
  return best
}

const onKey = (e) => {
  if (e.key !== 'Escape' || stack.length === 0) return
  const i = topIndex(stack)
  if (i < 0) return
  e.preventDefault()
  e.stopPropagation()
  stack[i].fn()
}

/* `active: false` berguna untuk lapisan yang sedang beranimasi tutup: jangan
   menutupnya dua kali saat Escape ditekan beruntun. */
export function useEscape(handler, { active = true, priority = 0 } = {}) {
  const latest = useRef(handler)

  /* Handler disimpan lewat efek, bukan saat render: menulis ref di tengah render
     dilarang React (nilai bisa terlihat "basi" saat render dibatalkan). Efek ini
     berjalan sebelum efek pendaftaran di bawahnya, jadi handler pertama pun
     sudah benar. */
  useEffect(() => { latest.current = handler })

  useEffect(() => {
    if (!active) return undefined
    const entry = { priority, seq: ++seq, fn: () => latest.current?.() }
    stack.push(entry)
    if (!bound) {
      document.addEventListener('keydown', onKey)
      bound = true
    }
    return () => {
      const i = stack.indexOf(entry)
      if (i >= 0) stack.splice(i, 1)
      if (stack.length === 0 && bound) {
        document.removeEventListener('keydown', onKey)
        bound = false
      }
    }
  }, [active, priority])
}
