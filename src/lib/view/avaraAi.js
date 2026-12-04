/* Saklar AvaraAI (bantuan AI untuk ucapan berantakan). Disimpan di localStorage
   per perangkat, bawaan: nyala. Dimatikan = ucapan "Hai Avara" tetap dipahami
   parser di HP, tetapi tidak pernah dikirim ke AI (tidak ada token terpakai). */

const KEY = 'avara:ai'

export const aiOn = () => {
  try { return localStorage.getItem(KEY) !== 'off' } catch { return true }
}

export function setAi(on) {
  try { localStorage.setItem(KEY, on ? 'on' : 'off') } catch { /* mode privat */ }
}
