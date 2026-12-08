/* Saklar AvaraAI (merapikan ucapan/ketikan sebelum parser; lihat lib/chat/voiceRapi.js). Disimpan di localStorage
   per perangkat, bawaan: nyala. Dimatikan = ucapan tetap dipahami parser di HP
   (perintah, kebiasaan suara, pelajaran), tetapi tidak pernah dikirim ke AI (tidak ada token terpakai). */

const KEY = 'avara:ai'

export const aiOn = () => {
  try { return localStorage.getItem(KEY) !== 'off' } catch { return true }
}

export function setAi(on) {
  try { localStorage.setItem(KEY, on ? 'on' : 'off') } catch { /* mode privat */ }
}

/* Berbagi kosakata anonim (kata → kategori umum) agar pengguna lain ikut terbantu; lihat
   lib/chat/voiceKamus.js. Bawaan nyala; mengunduh kosakata bersama tidak bergantung pada saklar ini. */
const SHARE = 'avara:share'

export const shareOn = () => {
  try { return localStorage.getItem(SHARE) !== 'off' } catch { return true }
}

export function setShare(on) {
  try { localStorage.setItem(SHARE, on ? 'on' : 'off') } catch { /* mode privat */ }
}
