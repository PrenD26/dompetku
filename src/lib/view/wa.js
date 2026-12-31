import { Capacitor } from '@capacitor/core'
import { Browser } from '@capacitor/browser'
import { tautanWa } from '../finance/patungan'

/* Buka WhatsApp dengan pesan terisi: di APK lewat browser HP, di web lewat tab baru. */
export function kirimWa(teks) {
  const url = tautanWa(teks)
  if (Capacitor.isNativePlatform()) Browser.open({ url }).catch(() => {})
  else window.open(url, '_blank', 'noopener,noreferrer')
}
