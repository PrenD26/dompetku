import { Capacitor } from '@capacitor/core'
import { App } from '@capacitor/app'

/* Khusus APK; di web tidak melakukan apa pun. */
export function initNative() {
  if (!Capacitor.isNativePlatform()) return
  /* Ditandai untuk gaya khusus APK (lapisan di belakang status bar). */
  document.documentElement.classList.add('native')
  /* Gestur back mundur satu lapisan (lihat history.js); keluar hanya bila sudah di layar utama. */
  App.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) window.history.back()
    else App.exitApp()
  })
}
