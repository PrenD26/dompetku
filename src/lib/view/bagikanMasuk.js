import { useSyncExternalStore } from 'react'

/* Berkas (gambar, PDF, CSV, Excel) dari menu Bagikan Android (khusus APK, AvaraBagikanPlugin.java). native.js memanggil `terimaBagikan`,
   Dashboard membuka impor statement begitu datanya siap (alurnya sama dengan catatLink.js). Plugin dan
   pembaca berkas di-inject supaya bisa diuji di Node. */
let pending = null
const subs = new Set()
const emit = () => subs.forEach((f) => f())

export async function terimaBagikan({ ambil, baca, onGagal }) {
  try {
    const res = await ambil()
    const list = res?.berkas || []
    const hasil = await Promise.allSettled(list.map(async (b) => (
      /* lastModified 0: berkas yang sama dibagikan lagi dikenali dari nama dan ukurannya. */
      new File([await baca(b.path)], b.name, { type: b.type, lastModified: 0 })
    )))
    const files = hasil.flatMap((h) => (h.status === 'fulfilled' ? [h.value] : []))
    const gagal = (res?.gagal || 0) + list.length - files.length
    if (gagal) onGagal?.(gagal)
    if (!files.length) return false
    pending = { files, token: Date.now() + Math.random() }
    emit()
    return true
  } catch {
    onGagal?.(1)
    return false
  }
}

export function takeBagikan() {
  const p = pending
  pending = null
  if (p) emit()
  return p
}

export const useBagikanRequest = () => useSyncExternalStore(
  (fn) => { subs.add(fn); return () => subs.delete(fn) },
  () => pending,
)
