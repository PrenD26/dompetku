import { useSyncExternalStore } from 'react'
import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import { idOf, waktu } from '../finance/pengingat.js'
import { addDays } from '../finance/recurring.js'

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
  if (!on) await batalkan()
  return true
}

export async function batalkan() {
  if (!pengingatTersedia()) return
  const { notifications } = await LocalNotifications.getPending()
  const ours = notifications.filter((n) => n.extra?.avara === 'tempo')
  if (ours.length) await LocalNotifications.cancel({ notifications: ours.map(({ id }) => ({ id })) })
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
  antre = antre.then(async () => { await batalkan(); if (list.length) await kirim(list) }).catch(() => {})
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
