import { Capacitor, registerPlugin } from '@capacitor/core'

/* Jembatan ke widget layar utama Android (plugin lokal AvaraWidget, lihat
   scripts/android-native/AvaraWidgetPlugin.java). Di web, atau di APK lama yang belum
   punya plugin ini, semua panggilan diam-diam tidak melakukan apa pun. */
const Native = registerPlugin('AvaraWidget')
let terakhir = ''

export const widgetTersedia = () => {
  try { return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android' } catch { return false }
}

/* Kirim salinan terakhir semua widget ke native. Dipanggil tiap angka di Ringkasan berubah;
   isi yang sama tidak dikirim ulang supaya tidak memicu pembaruan widget berulang.
   Waktu tidak ikut kunci: efek ganda dengan angka sama tidak perlu mengirim dua kali. */
export async function sinkronWidget(payloads) {
  if (!payloads || !widgetTersedia()) return
  const kunci = JSON.stringify(payloads, (key, value) => (key === 'waktu' ? undefined : value))
  if (kunci === terakhir) return
  try {
    await Native.perbarui({ widgets: payloads })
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

/* Minta sistem memasang salah satu widget (requestPinAppWidget, Android 8+).
   `jenis`: ringkasan | kekayaan | anggaran | tujuan | bulan | cepat.
   -> { didukung, diminta } atau null bila web/APK lama. */
export async function pasangWidget(jenis = 'ringkasan') {
  if (!widgetTersedia()) return null
  try { return (await Native.pasang({ jenis })) ?? {} } catch { return null }
}

/* Untuk tes: lupakan isi yang terakhir dikirim. */
export function resetCacheWidget() { terakhir = '' }
