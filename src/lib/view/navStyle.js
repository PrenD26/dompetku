/* Gaya navigasi bawah di HP (Preferensi → Tampilan → Navigasi).

   Dua preferensi tersimpan per perangkat di localStorage dan berlaku seketika
   (tanpa muat ulang); `useNavStyle` / `useDockGlass` berlangganan perubahan,
   termasuk dari tab lain lewat event `storage`:
   - `nav`: BENTUK bilahnya. `dock` = kapsul melayang gaya One UI, `classic` =
     bilah penuh Material 3. Menu dan layout halaman sama di keduanya
     (Ringkasan, Riwayat, Rencana, Kekayaan; foto profil di kanan atas header
     membuka Pengaturan).
   - `dock-glass`: kaca beku (transparan + blur) untuk kapsul Dock. Bawaannya
     mati; hanya berlaku saat gaya `dock`, jadi bilah Klasik tidak terpengaruh.
     Bilah aksi pilih di Riwayat (`BulkBar`) ikut memakainya.
   - `dock-blur` dan `dock-clear`: tingkat blur dan tingkat bening kaca, 0-100.
     Keduanya ditulis sebagai `--glass-blur` / `--glass-a` di <html> (index.css
     yang memakainya), jadi kapsul dock dan bilah aksi selalu sama.

   Laptop tidak terpengaruh: ia selalu memakai Rail. Nilai tak dikenal jatuh ke
   bawaan. */
import { useSyncExternalStore } from 'react'

export const NAV_STYLE_KEY = 'avara:nav'
export const DOCK_GLASS_KEY = 'avara:dock-glass'

export const NAV_STYLES = [
  { key: 'dock', label: 'Dock' },
  { key: 'classic', label: 'Klasik (Material 3)' },
]

export const DEFAULT_NAV_STYLE = 'dock'
/* Kaca beku bawaannya mati: pada HP kelas bawah blur memakan tenaga grafis,
   jadi pengguna yang memilihnya sendiri. */
export const DEFAULT_DOCK_GLASS = false

export const DOCK_BLUR_KEY = 'avara:dock-blur'
export const DOCK_CLEAR_KEY = 'avara:dock-clear'
export const DEFAULT_DOCK_BLUR = 45
export const DEFAULT_DOCK_CLEAR = 62

const clampLevel = (v, d) => {
  if (v === null || v === '') return d
  const n = Number(v)
  return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : d
}
/* 0 → 2 px (nyaris tanpa blur), 100 → 32 px. */
export const blurPx = (level) => Math.round(2 + level * 0.3)
/* Opasitas latar kaca: 0 → 0,82 (nyaris solid), 100 → 0,10 (nyaris bening). */
export const glassAlpha = (clear) => Math.round((0.82 - clear * 0.0072) * 1000) / 1000

export const normalizeNavStyle = (v) => (v === 'classic' || v === 'dock' ? v : DEFAULT_NAV_STYLE)

const read = (key) => { try { return localStorage.getItem(key) } catch { return null } }

export const getNavStyle = () => normalizeNavStyle(read(NAV_STYLE_KEY))

/* Hanya '1' yang berarti menyala; '0', kunci kosong, dan nilai rusak berarti mati. */
export const getDockGlass = () => read(DOCK_GLASS_KEY) === '1'

export const getDockBlur = () => clampLevel(read(DOCK_BLUR_KEY), DEFAULT_DOCK_BLUR)
export const getDockClear = () => clampLevel(read(DOCK_CLEAR_KEY), DEFAULT_DOCK_CLEAR)

const listeners = new Set()

function applyGlassLevels() {
  if (typeof document === 'undefined') return
  const st = document.documentElement.style
  st.setProperty('--glass-blur', blurPx(getDockBlur()) + 'px')
  st.setProperty('--glass-a', String(glassAlpha(getDockClear())))
}
applyGlassLevels()

export function setDockBlur(v) {
  try { localStorage.setItem(DOCK_BLUR_KEY, String(clampLevel(v, DEFAULT_DOCK_BLUR))) } catch { /* mode privat */ }
  applyGlassLevels()
  listeners.forEach((fn) => fn())
}

export function setDockClear(v) {
  try { localStorage.setItem(DOCK_CLEAR_KEY, String(clampLevel(v, DEFAULT_DOCK_CLEAR))) } catch { /* mode privat */ }
  applyGlassLevels()
  listeners.forEach((fn) => fn())
}

export function setNavStyle(v) {
  try { localStorage.setItem(NAV_STYLE_KEY, normalizeNavStyle(v)) } catch { /* mode privat */ }
  listeners.forEach((fn) => fn())
}

export function setDockGlass(on) {
  try { localStorage.setItem(DOCK_GLASS_KEY, on ? '1' : '0') } catch { /* mode privat */ }
  listeners.forEach((fn) => fn())
}

export function subscribeNavStyle(fn) {
  listeners.add(fn)
  const onStorage = (e) => {
    if (e.key === NAV_STYLE_KEY || e.key === DOCK_GLASS_KEY || e.key === DOCK_BLUR_KEY || e.key === DOCK_CLEAR_KEY || e.key === null) {
      applyGlassLevels()
      fn()
    }
  }
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(fn)
    if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage)
  }
}

export const useNavStyle = () => useSyncExternalStore(subscribeNavStyle, getNavStyle, () => DEFAULT_NAV_STYLE)
export const useDockGlass = () => useSyncExternalStore(subscribeNavStyle, getDockGlass, () => DEFAULT_DOCK_GLASS)
export const useDockBlur = () => useSyncExternalStore(subscribeNavStyle, getDockBlur, () => DEFAULT_DOCK_BLUR)
export const useDockClear = () => useSyncExternalStore(subscribeNavStyle, getDockClear, () => DEFAULT_DOCK_CLEAR)
