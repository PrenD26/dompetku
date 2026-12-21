/* Mengirim peringatan anggaran (fase 5): toast di dalam aplikasi, dan notifikasi sistem bila pengguna sudah mengizinkannya.
   Izin tidak pernah diminta otomatis; tombolnya ada di halaman Anggaran (`askNotifPermission`). */
import { toast } from './toast'
import { alertText } from '../finance/anggaranAlert'

export const notifSupported = () => typeof window !== 'undefined' && 'Notification' in window
export const notifState = () => (notifSupported() ? Notification.permission : 'unsupported')

export async function askNotifPermission() {
  if (!notifSupported()) return 'unsupported'
  try { return await Notification.requestPermission() } catch { return Notification.permission }
}

export function notifyAnggaran(alerts) {
  const text = alertText(alerts)
  if (!text) return
  const urgent = alerts.some((a) => a.level >= 100)
  toast.warn(text, { id: 'anggaran-alert', duration: 7000, ...(urgent ? { sfx: 'budget_over' } : {}) })
  if (notifState() !== 'granted') return
  const title = urgent ? 'Anggaran melewati batas' : 'Anggaran hampir habis'
  const opts = { body: text, icon: '/pwa-192.png', tag: 'avara-anggaran' }
  try {
    const reg = navigator.serviceWorker?.getRegistration?.()
    if (reg) reg.then((r) => (r ? r.showNotification(title, opts) : new Notification(title, opts))).catch(() => {})
    else new Notification(title, opts)
  } catch { /* notifikasi sistem opsional */ }
}
