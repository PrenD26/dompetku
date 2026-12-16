/* Gaya widget Ringkasan (Preferensi → Gaya widget), tersimpan per perangkat.
   `bersih` = bentuk polos (bawaan), `ilustrasi` = kartu berwarna dengan gambar. */
import { useSyncExternalStore } from 'react'

export const WIDGET_STYLES = [
  { key: 'bersih', label: 'Bersih', desc: 'Kartu polos dengan rincian lengkap.' },
  { key: 'ilustrasi', label: 'Ilustrasi', desc: 'Kartu berwarna bergambar, isinya lebih ringkas.' },
]

const KEY = 'avara:widget'
const listeners = new Set()

export function getWidgetStyle() {
  try { return localStorage.getItem(KEY) === 'ilustrasi' ? 'ilustrasi' : 'bersih' } catch { return 'bersih' }
}

export function setWidgetStyle(v) {
  try { localStorage.setItem(KEY, v) } catch { /* mode privat */ }
  listeners.forEach((fn) => fn())
}

const subscribe = (fn) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export const useWidgetStyle = () => useSyncExternalStore(subscribe, getWidgetStyle, () => 'bersih')
