/* Umpan balik ketukan untuk navigasi dan segmen: getar halus + cahaya di titik jari.

   - `haptik()`: getaran ringan lewat @capacitor/haptics (di APK memakai getar sistem; di web
     plugin itu jatuh ke `navigator.vibrate`, dan diam bila perangkat tak mendukung). Tidak terikat
     pilihan Animasi, jadi tetap ada saat gerak Mati. Kegagalan apa pun diabaikan.
   - `cahayaKetuk(e, wadah)`: bulatan cahaya lembut muncul di titik sentuh (koordinat dihitung
     terhadap `wadah`, yang harus `position: relative`), membesar sedikit, lalu padam. Berada di
     atas pil penanda tetapi di bawah ikon (`.tap-glow`, z 5). Tidak jalan saat gerak Mati. */

import { Haptics, ImpactStyle } from '@capacitor/haptics'
import { gerakMs, reduced } from './gerak.js'

export function haptik() {
  try { Haptics.impact({ style: ImpactStyle.Light }).catch(() => {}) } catch { /* tanpa getar */ }
}

export const CAHAYA_MS = 620

export function cahayaKetuk(e, wadah, { ukuran = 64 } = {}) {
  if (!wadah || reduced() || typeof wadah.animate !== 'function') return null
  const duration = gerakMs(CAHAYA_MS)
  if (!(duration > 0)) return null
  const r = wadah.getBoundingClientRect()
  /* Ketukan dari papan ketik (clientX/Y = 0) bercahaya di tengah wadah. */
  const dariJari = e && (e.clientX || e.clientY)
  const x = dariJari ? e.clientX - r.left : r.width / 2
  const y = dariJari ? e.clientY - r.top : r.height / 2
  const el = document.createElement('span')
  el.className = 'tap-glow'
  el.setAttribute('aria-hidden', 'true')
  el.style.cssText = `left:${x}px;top:${y}px;width:${ukuran}px;height:${ukuran}px`
  wadah.appendChild(el)
  const anim = el.animate([
    { opacity: 0, transform: 'translate(-50%, -50%) scale(.3)' },
    { opacity: 1, transform: 'translate(-50%, -50%) scale(.8)', offset: 0.28 },
    { opacity: 0, transform: 'translate(-50%, -50%) scale(1.3)' },
  ], { duration, easing: 'ease-out' })
  const bersih = () => el.remove()
  anim.onfinish = bersih
  anim.oncancel = bersih
  return { batal: () => anim.cancel() }
}
