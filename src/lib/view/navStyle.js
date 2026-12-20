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

   Laptop tidak terpengaruh: ia selalu memakai Rail. Nilai tak dikenal jatuh ke
   bawaan. */
import { useSyncExternalStore } from 'react'

export const NAV_STYLE_KEY = 'avara:nav'
export const DOCK_GLASS_KEY = 'avara:dock-glass'

export const DEFAULT_NAV_STYLE = 'dock'
/* Pilihan yang ditampilkan di Preferensi → Navigasi (kartu dengan pratinjau). */
export const NAV_STYLES = [
  { key: 'dock', label: 'Dock', desc: 'Kapsul melayang gaya One UI.' },
  { key: 'classic', label: 'Klasik', desc: 'Bilah penuh gaya Material 3.' },
]
/* Kaca beku bawaannya mati: pada HP kelas bawah blur memakan tenaga grafis,
   jadi pengguna yang memilihnya sendiri. */
export const DEFAULT_DOCK_GLASS = false

export const normalizeNavStyle = (v) => (v === 'classic' || v === 'dock' ? v : DEFAULT_NAV_STYLE)

const read = (key) => { try { return localStorage.getItem(key) } catch { return null } }

export const getNavStyle = () => normalizeNavStyle(read(NAV_STYLE_KEY))

/* Hanya '1' yang berarti menyala; '0', kunci kosong, dan nilai rusak berarti mati. */
export const getDockGlass = () => read(DOCK_GLASS_KEY) === '1'

const listeners = new Set()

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
  const onStorage = (e) => { if (e.key === NAV_STYLE_KEY || e.key === DOCK_GLASS_KEY || e.key === null) fn() }
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(fn)
    if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage)
  }
}

export const useNavStyle = () => useSyncExternalStore(subscribeNavStyle, getNavStyle, () => DEFAULT_NAV_STYLE)
export const useDockGlass = () => useSyncExternalStore(subscribeNavStyle, getDockGlass, () => DEFAULT_DOCK_GLASS)
/* Permukaan kaca untuk bilah/tombol melayang lain (bilah aksi Riwayat, Tambah widget / Selesai):
   menyala bila Dock kaca aktif DAN gaya Navigasi = Dock, sama seperti kapsul dock. */
export function useGlassUi() {
  const on = useDockGlass()
  const nav = useNavStyle()
  return on && nav === 'dock'
}
