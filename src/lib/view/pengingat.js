import { useSyncExternalStore } from 'react'
import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import { idOf, waktu } from '../finance/pengingat.js'
import { addDays } from '../finance/recurring.js'
import { jadwalCocokSaldo } from '../finance/cocokSaldo.js'
import { setCocokNotifAktif } from './cocokSaldo.js'

/* Pengingat jatuh tempo (khusus APK). Notifikasi dijadwalkan di HP, jadi muncul walau Avara tertutup. */
export const pengingatTersedia = () => Capacitor.isNativePlatform()

const KEY = 'avara:pengingat'
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* penyimpanan penuh */ } }
export const pengingatAktif = (userId) => read(`${KEY}:${userId}`, false) === true
export const snoozeList = () => read(`${KEY}:snooze`, [])

export async function setPengingat(userId, on) {
  if (on) {
    const izin = await LocalNotifications.requestPermissions()
    if (izin.display !== 'granted') return false
  }
  write(`${KEY}:${userId}`, on)
  if (!on) await batalkan('tempo')
  return true
}

/** Batalkan notifikasi milik satu jenis ('tempo' atau 'saldo'). */
export async function batalkan(jenis = 'tempo') {
  if (!pengingatTersedia()) return
  const { notifications } = await LocalNotifications.getPending()
  const ours = notifications.filter((n) => n.extra?.avara === jenis)
  if (ours.length) await LocalNotifications.cancel({ notifications: ours.map(({ id }) => ({ id })) })
}

/** Batalkan semua pengingat Avara (keluar akun / ganti akun). */
export async function batalkanSemua() {
  if (!pengingatTersedia()) return
  const { notifications } = await LocalNotifications.getPending()
  const ours = notifications.filter((n) => n.extra?.avara === 'tempo' || n.extra?.avara === 'saldo')
  if (ours.length) await LocalNotifications.cancel({ notifications: ours.map(({ id }) => ({ id })) })
}

/** Saklar "Pengingat cocokkan saldo" di APK. */
export async function setCocokNotif(userId, on) {
  if (on) {
    const izin = await LocalNotifications.requestPermissions()
    if (izin.display !== 'granted') return false
  }
  setCocokNotifAktif(userId, on)
  if (!on) await batalkan('saldo')
  return true
}

const kirim = (list) => LocalNotifications.schedule({
  notifications: list.map((n) => ({
    id: n.id, title: n.title, body: n.body, smallIcon: 'ic_stat_avara', actionTypeId: 'TEMPO',
    schedule: { at: n.at, allowWhileIdle: true }, extra: { ...n.extra, avara: 'tempo' },
  })),
})

let antre = Promise.resolve()
export function jadwalkan(list) {
  if (!pengingatTersedia()) return antre
  antre = antre.then(async () => { await batalkan('tempo'); if (list.length) await kirim(list) }).catch(() => {})
  return antre
}

export function jadwalkanSaldo() {
  if (!pengingatTersedia()) return antre
  antre = antre.then(async () => {
    await batalkan('saldo')
    const n = jadwalCocokSaldo()
    await LocalNotifications.schedule({
      notifications: [{
        id: n.id, title: n.title, body: n.body, smallIcon: 'ic_stat_avara',
        schedule: { on: n.on, allowWhileIdle: true },
        extra: { ...n.extra, avara: 'saldo' },
      }],
    })
  }).catch(() => {})
  return antre
}

let pending = null
const subs = new Set()
const emit = () => subs.forEach((f) => f())
export function takePengingat() { pending = null; emit() }
export const usePengingatReq = () => useSyncExternalStore(
  (fn) => { subs.add(fn); return () => subs.delete(fn) },
  () => pending,
)

export function initPengingat() {
  LocalNotifications.registerActionTypes({
    types: [{ id: 'TEMPO', actions: [{ id: 'bayar', title: 'Sudah bayar' }, { id: 'besok', title: 'Ingatkan besok' }] }],
  }).catch(() => {})
  LocalNotifications.addListener('localNotificationActionPerformed', ({ actionId, notification }) => {
    const extra = notification.extra
    if (extra?.avara === 'saldo') {
      pending = { type: 'saldo', ref: 'cocok', token: Date.now() }
      emit()
      return
    }
    if (extra?.avara !== 'tempo') return
    if (actionId === 'besok') {
      const besok = addDays(new Date().toLocaleDateString('en-CA'), 1)
      const item = {
        id: idOf(`besok:${extra.type}:${extra.ref}`), at: waktu(besok),
        title: notification.title, body: 'Pengingat yang kamu tunda.', extra: { type: extra.type, ref: extra.ref },
      }
      write(`${KEY}:snooze`, [...snoozeList().filter((s) => s.id !== item.id), item])
      kirim([item]).catch(() => {})
      return
    }
    pending = { type: extra.type, ref: extra.ref, token: Date.now() }
    emit()
  })
}
