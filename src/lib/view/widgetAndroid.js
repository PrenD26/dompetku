import { Capacitor, registerPlugin } from '@capacitor/core'

/* Jembatan ke widget layar utama Android (plugin lokal AvaraWidget, lihat
   scripts/android-native/AvaraWidgetPlugin.java). Di web, atau di APK lama yang belum
   punya plugin ini, semua panggilan diam-diam tidak melakukan apa pun. */
const Native = registerPlugin('AvaraWidget')
let terakhir = ''

export const widgetTersedia = () => {
  try { return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android' } catch { return false }
}

/* Kirim salinan terakhir ke widget. Dipanggil tiap angka di Ringkasan berubah; isi yang
   sama tidak dikirim ulang ke native supaya tidak memicu pembaruan widget berulang.
   Waktu tidak ikut kunci: efek ganda dengan angka sama tidak perlu mengirim dua kali. */
export async function sinkronWidget(payload) {
  if (!payload || !widgetTersedia()) return
  const kunci = JSON.stringify({ ...payload, waktu: '' })
  if (kunci === terakhir) return
  try {
    await Native.perbarui(payload)
    terakhir = kunci
  } catch {
    /* APK lama tanpa plugin: coba lagi lain kali. */
    terakhir = ''
  }
}

/* Kosongkan widget saat keluar akun supaya angka lama tidak tertinggal di layar utama. */
export async function hapusWidget() {
  terakhir = ''
  if (!widgetTersedia()) return
  try { await Native.hapus() } catch { /* APK lama tanpa plugin */ }
}

/* Minta sistem memasang widget (requestPinAppWidget, Android 8+).
   -> { didukung, diminta } atau null bila web/APK lama. */
export async function pasangWidget() {
  if (!widgetTersedia()) return null
  try { return (await Native.pasang()) ?? {} } catch { return null }
}

/* Untuk tes: lupakan isi yang terakhir dikirim. */
export function resetCacheWidget() { terakhir = '' }
