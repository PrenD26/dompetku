import { Capacitor, registerPlugin } from '@capacitor/core'

/* Sidik jari di APK lewat plugin lokal AvaraBio (BiometricPrompt Android, lihat scripts/android-native/).
   Sengaja BUKAN WebAuthn: di WebView Capacitor passkey tidak andal. Di web, atau di APK lama yang belum punya
   plugin ini, semua panggilan mengembalikan null dan layar kunci jalan dengan PIN saja. */
const Native = registerPlugin('AvaraBio')

export const bioTersedia = () => {
  try { return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android' } catch { return false }
}

const panggil = async (nama, arg) => {
  if (!bioTersedia()) return null
  try { return (await Native[nama](arg)) ?? {} } catch { return null }
}

/** { ada, status } dengan status ok | belum_daftar | tidak_ada | lain; null bila plugin tidak ada. */
export const bioStatus = () => panggil('status')

/** 'ok' | 'batal' | 'terkunci' | 'terlalu_banyak' | 'gagal'; null bila plugin tidak ada. */
export const bioTanya = async (opsi) => (await panggil('tanya', opsi))?.hasil ?? null
