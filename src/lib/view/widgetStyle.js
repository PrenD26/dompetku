/* Gaya widget Ringkasan (Preferensi → Gaya widget), tersimpan per perangkat.
   `bersih` = bentuk polos (bawaan), `ilustrasi` = kartu berwarna dengan gambar. */
import { useSyncExternalStore } from 'react'

export const WIDGET_STYLES = [
  { key: 'bersih', label: 'Bersih' },
  { key: 'ilustrasi', label: 'Ilustrasi' },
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
