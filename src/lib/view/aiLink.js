import { useSyncExternalStore } from 'react'

/* Buka Avara AI dari luar aplikasi (khusus APK): ubin pengaturan cepat "Tanya Avara AI", pintasan ikon, dan tombol
   mik di notifikasi Catat cepat membuka `id.avara.app://ai` (`?mic=1` = langsung mulai mendengar). Alurnya sama dengan
   catatLink.js: native.js menerima tautan, Dashboard membukanya begitu datanya siap. Berkas ini murni supaya bisa diuji
   di Node. */
export const AI_URL = 'id.avara.app://ai'

/** Tautan -> { mic: boolean } | null (bukan tautan AI). */
export function parseAiLink(url) {
  const s = String(url ?? '')
  if (!s.startsWith(AI_URL)) return null
  const rest = s.slice(AI_URL.length)
  if (rest && !/^[/?#]/.test(rest)) return null // mis. id.avara.app://aku
  const query = rest.replace(/^\/?/, '').split('#')[0].replace(/^\?/, '')
  return { mic: new URLSearchParams(query).get('mic') === '1' }
}

let pending = null
const subs = new Set()
const emit = () => subs.forEach((f) => f())

export function handleAiLink(url) {
  const r = parseAiLink(url)
  if (!r) return false
  pending = { mic: r.mic, token: Date.now() + Math.random() }
  emit()
  return true
}

export function takeAi() {
  const p = pending
  pending = null
  if (p) emit()
  return p
}

export const useAiRequest = () => useSyncExternalStore(
  (fn) => { subs.add(fn); return () => subs.delete(fn) },
  () => pending,
)
