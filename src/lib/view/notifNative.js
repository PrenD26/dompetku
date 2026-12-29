import { Capacitor, registerPlugin } from '@capacitor/core'

/* Jembatan ke pendengar notifikasi di APK (plugin lokal AvaraNotif, lihat scripts/android-native/).
   Di web, atau di APK lama yang belum punya plugin ini, semua panggilan mengembalikan null. */
const Native = registerPlugin('AvaraNotif')

export const notifTersedia = () => {
  try { return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android' } catch { return false }
}

const panggil = async (nama, arg) => {
  if (!notifTersedia()) return null
  try { return (await Native[nama](arg)) ?? {} } catch { return null }
}

/** { akses, terhubung, baterai, xiaomi, catatCepat, update, izinNotif } atau null bila plugin tidak ada. */
export const notifStatus = () => panggil('status')
export const notifBukaAkses = () => panggil('bukaAkses')
export const notifBukaMulaiOtomatis = () => panggil('bukaMulaiOtomatis')
export const notifBukaBaterai = () => panggil('bukaBaterai')
export const notifSegarkan = () => panggil('segarkan')
export const notifAmbil = async () => (await panggil('ambil'))?.items ?? []
/** Nyalakan/matikan notifikasi tetap "Catat cepat" (kolom balas). { aktif, ditolak? } atau null. */
export const notifCatatCepat = (aktif) => panggil('catatCepat', { aktif: Boolean(aktif) })
/** Saklar "Pembaruan aplikasi" (WorkManager di APK). { aktif } atau null. */
export const notifUpdate = (aktif) => panggil('updateNotif', { aktif: Boolean(aktif) })
/** Minta satu izin notifikasi Android. { granted } atau null. */
export const notifMintaIzin = () => panggil('mintaIzinNotif')
export const notifBukaIzin = () => panggil('bukaIzinNotif')
export const notifSelesai = (ids) => (ids?.length ? panggil('selesai', { ids }) : null)
