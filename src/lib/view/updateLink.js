import { useSyncExternalStore } from 'react'

/* Pembukaan dari notifikasi pembaruan (khusus APK): notifikasi latar membawa
   `id.avara.app://update`. native.js meneruskannya ke sini; UpdatePrompt memeriksa
   rilis lalu membuka lembar pembaruan yang sama. Murni supaya bisa diuji di Node. */
export const UPDATE_URL = 'id.avara.app://update'

/** Tautan -> { ok: true } | null (bukan tautan pembaruan). */
export function parseUpdateLink(url) {
  const s = String(url ?? '')
  if (!s.startsWith(UPDATE_URL)) return null
  const rest = s.slice(UPDATE_URL.length)
  if (rest && !/^[/?#]/.test(rest)) return null // mis. id.avara.app://update-lain
  return { ok: true }
}

let pending = null
const subs = new Set()
const emit = () => subs.forEach((f) => f())

export function handleUpdateLink(url) {
  if (!parseUpdateLink(url)) return false
  pending = { token: Date.now() + Math.random() }
  emit()
  return true
}

export function takeUpdate() {
  const p = pending
  pending = null
  if (p) emit()
  return p
}

export const useUpdateLinkRequest = () => useSyncExternalStore(
  (fn) => { subs.add(fn); return () => subs.delete(fn) },
  () => pending,
)
