import { useSyncExternalStore } from 'react'

/* Catat cepat dari luar aplikasi (khusus APK): ubin pengaturan cepat dan pintasan ikon membuka
   `id.avara.app://catat?jenis=keluar|masuk`. Tautan diterima di native.js dan disimpan di sini sebagai
   permintaan; Dashboard membukanya begitu datanya siap. Dashboard tetap ter-mount di bawah layar kunci,
   jadi bila PIN aktif form baru terlihat sesudah dibuka. Berkas ini murni supaya bisa diuji di Node. */
export const CATAT_URL = 'id.avara.app://catat'

/** Tautan → { kind: 'pengeluaran' | 'pemasukan' } | null (bukan tautan Catat). */
export function parseCatatLink(url) {
  const s = String(url ?? '')
  if (!s.startsWith(CATAT_URL)) return null
  const rest = s.slice(CATAT_URL.length)
  if (rest && !/^[/?#]/.test(rest)) return null // mis. id.avara.app://catatan
  const query = rest.replace(/^\/?/, '').split('#')[0].replace(/^\?/, '')
  const jenis = new URLSearchParams(query).get('jenis')
  return { kind: jenis === 'masuk' ? 'pemasukan' : 'pengeluaran' }
}

let pending = null
const subs = new Set()
const emit = () => subs.forEach((f) => f())

export function handleCatatLink(url) {
  const r = parseCatatLink(url)
  if (!r) return false
  pending = { kind: r.kind, token: Date.now() + Math.random() }
  emit()
  return true
}

export function takeCatat() {
  const p = pending
  pending = null
  if (p) emit()
  return p
}

export const useCatatRequest = () => useSyncExternalStore(
  (fn) => { subs.add(fn); return () => subs.delete(fn) },
  () => pending,
)
