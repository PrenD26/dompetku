/* Umpan balik ketukan untuk navigasi dan segmen: getar halus.

   `haptik()` memakai @capacitor/haptics (di APK memakai getar sistem; di web
   plugin memakai getar bawaan peramban, dan diam bila perangkat tak mendukung).
   Tidak terikat pilihan Animasi, jadi tetap ada saat gerak Mati. Kegagalan
   apa pun diabaikan. */

import { Haptics, ImpactStyle } from '@capacitor/haptics'

export function haptik() {
  try { Haptics.impact({ style: ImpactStyle.Light }).catch(() => {}) } catch { /* tanpa getar */ }
}
