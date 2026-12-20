import { Capacitor, registerPlugin } from '@capacitor/core'

/* Warna latar jendela Android (plugin lokal AvaraTema, lihat scripts/android-native/AvaraTemaPlugin.java).
   Dikirim tiap tema berganti supaya pembukaan berikutnya langsung berwarna tema, bukan hitam bawaan sistem.
   Di web, atau di APK lama yang belum punya plugin ini, tidak melakukan apa pun. */
const Native = registerPlugin('AvaraTema')
let terakhir = ''

export function warnaJendela(hex) {
  try {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return
    const h = String(hex || '').toLowerCase()
    if (!/^#[0-9a-f]{6}$/.test(h) || h === terakhir) return
    terakhir = h
    Native.warna({ hex: h }).catch(() => { terakhir = '' })
  } catch { /* plugin tidak ada */ }
}
