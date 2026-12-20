/* Gerak masuk aplikasi setelah layar pembuka dilepas: kepala, kartu, dan
   navigasi naik dari bawah ke tempatnya, berurutan dari atas ke bawah.

   Dipakai Dashboard lewat hook `useEnterRise(active, rootRef)`. Sengaja memakai
   Web Animations API, bukan kelas CSS: mengganti `animation` pada `.rise-stagger`
   lalu melepasnya akan memicu ulang animasi dasar (kedip), dan `fill: 'backwards'`
   tidak menahan `transform` setelah selesai (tidak menjadikan elemen containing
   block permanen untuk keturunan `position: fixed`). */

import { useLayoutEffect } from 'react'
import { gerakMs, reduced } from './gerak.js'

const RISE_MS = 620
const STEP_MS = 55
const BASE_MS = 110
const LATE_MS = 280
const EASE = 'cubic-bezier(.22, .9, .28, 1.03)'
/* Dock menyusul setelah halaman: naik dari bawah layar, hanya dengan `transform`. Sengaja
   TANPA opacity: elemen berinduk opacity < 1 menjadi "akar latar" (backdrop root), sehingga
   `backdrop-filter` di dalamnya tidak melihat isi halaman dan kacanya tampil putih sampai
   animasi selesai, lalu tiba-tiba buram. Dengan transform saja, kacanya buram sejak frame
   pertama dan tak perlu dihitung ulang tiap frame di bawah lapisan yang memudar. */
const DOCK_MS = 950
const DOCK_DELAY_MS = 550
const DOCK_EASE = 'cubic-bezier(.25, .8, .3, 1)'
const DOCK_FRAMES = [{ transform: 'translateY(100%)' }, { transform: 'none' }]

/* Total waktu aman (durasi + jeda terpanjang) untuk pelepasan status masuk. */
export const ENTER_TOTAL_MS = 1800

const FRAMES = [
  { opacity: 0, transform: 'translateY(34px)' },
  { opacity: 1, offset: 0.72 },
  { opacity: 1, transform: 'none' },
]

/* Elemen bertanda `.app-rise` (kepala, bilah status, dock/rail/FAB) dan anak
   langsung aktif `.rise-stagger` (kartu-kartu halaman). Urutan jeda mengikuti
   urutan DOM: kartu ke-n mulai 55 ms setelah kartu sebelumnya (maks. 8). */
export function enterTargets(root) {
  if (!root) return []
  return [...root.querySelectorAll('.app-rise, .rise-stagger > :not(header):not(.fixed)')]
}

export function enterDelay(el) {
  if (el.classList.contains('app-rise-late')) return LATE_MS
  const parent = el.parentElement
  if (!parent?.classList.contains('rise-stagger')) return 0
  const kids = [...parent.children].filter((c) => !c.matches('header, .fixed'))
  const i = Math.max(0, kids.indexOf(el))
  return BASE_MS + Math.min(i, 8) * STEP_MS
}

export function useEnterRise(active, rootRef) {
  useLayoutEffect(() => {
    if (!active || reduced()) return undefined
    const root = rootRef.current
    if (!root) return undefined
    const duration = gerakMs(RISE_MS)
    if (!(duration > 0)) return undefined
    const anims = []
    for (const el of enterTargets(root)) {
      if (typeof el.animate !== 'function') continue
      if (el.classList.contains('app-rise-dock')) {
        anims.push(el.animate(DOCK_FRAMES, {
          duration: gerakMs(DOCK_MS),
          delay: gerakMs(DOCK_DELAY_MS),
          easing: DOCK_EASE,
          fill: 'backwards',
        }))
        continue
      }
      anims.push(el.animate(FRAMES, {
        duration,
        delay: gerakMs(enterDelay(el)),
        easing: EASE,
        fill: 'backwards',
      }))
    }
    return () => { for (const a of anims) a.cancel() }
  }, [active, rootRef])
}
