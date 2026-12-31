/* Penanda cocokkan saldo di perangkat: kapan terakhir dicek, kapan tawaran ditunda,
   dan saklar notifikasi mingguan APK. Tanpa React/DOM/jaringan. */
const KEY = 'avara:cocok-saldo'
const NOTIF = 'avara:cocok-saldo-notif'
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* penyimpanan penuh */ } }

export function bacaCocok(userId) {
  if (!userId) return {}
  const v = read(`${KEY}:${userId}`, {})
  return v && typeof v === 'object' ? v : {}
}

export function catatCocok(userId, today) {
  if (!userId) return
  const day = String(today || new Date().toLocaleDateString('en-CA')).slice(0, 10)
  write(`${KEY}:${userId}`, { ...bacaCocok(userId), last: day, tunda: null })
}

export function tundaCocok(userId, today) {
  if (!userId) return
  const day = String(today || new Date().toLocaleDateString('en-CA')).slice(0, 10)
  write(`${KEY}:${userId}`, { ...bacaCocok(userId), tunda: day })
}

export const cocokNotifAktif = (userId) => Boolean(userId) && read(`${NOTIF}:${userId}`, false) === true

export const setCocokNotifAktif = (userId, on) => {
  if (userId) write(`${NOTIF}:${userId}`, Boolean(on))
}
