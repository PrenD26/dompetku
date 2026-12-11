/* Gaya navigasi bawah di HP (Preferensi → Tampilan → Navigasi).

   Hanya BENTUK bilahnya yang beda; menu dan layout halamannya sama (Ringkasan, Riwayat,
   Rencana, Kekayaan; foto profil di kanan atas header membuka Pengaturan), mengikuti One UI.
   - `dock`: kapsul melayang gaya One UI.
   - `classic`: bilah penuh Material 3.

   Pilihan disimpan per perangkat di localStorage dan berlaku seketika (tanpa muat ulang):
   `useNavStyle` berlangganan perubahan, termasuk dari tab lain lewat event `storage`.
   Laptop tidak terpengaruh: ia selalu memakai Rail. Nilai tak dikenal jatuh ke bawaan. */
import { useSyncExternalStore } from 'react'

export const NAV_STYLE_KEY = 'avara:nav'

export const NAV_STYLES = [
  { key: 'dock', label: 'Dock' },
  { key: 'classic', label: 'Klasik (Material 3)' },
]

export const DEFAULT_NAV_STYLE = 'dock'

export const normalizeNavStyle = (v) => (v === 'classic' || v === 'dock' ? v : DEFAULT_NAV_STYLE)

const read = () => { try { return localStorage.getItem(NAV_STYLE_KEY) } catch { return null } }

export const getNavStyle = () => normalizeNavStyle(read())

const listeners = new Set()

export function setNavStyle(v) {
  try { localStorage.setItem(NAV_STYLE_KEY, normalizeNavStyle(v)) } catch { /* mode privat */ }
  listeners.forEach((fn) => fn())
}

export function subscribeNavStyle(fn) {
  listeners.add(fn)
  const onStorage = (e) => { if (e.key === NAV_STYLE_KEY) fn() }
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(fn)
    if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage)
  }
}

export const useNavStyle = () => useSyncExternalStore(subscribeNavStyle, getNavStyle, () => DEFAULT_NAV_STYLE)
