import { supabase } from '../data/supabase'
import { parseAuthError } from './guestUrl'

/* Mode tamu = login anonim Supabase. Tamu punya `auth.uid()` asli, jadi semua
   RLS dan tabel berjalan seperti akun biasa. "Tautkan akun" memasang identitas
   Google ke user yang SAMA (uid tidak berubah), jadi data ikut tanpa dipindah.
   Bila akun Google itu sudah punya data, penautan ditolak dan pengguna
   ditawari masuk ke akun itu (lihat GuestConflict.jsx) — dua akun tidak
   pernah digabung otomatis. */

const LINKING = 'avara:linking'

export const isGuest = (user) => user?.is_anonymous === true

/* Dibaca SAAT MODUL DIMUAT, sebelum klien Supabase sempat merapikan URL. */
export const bootAuthError = typeof window !== 'undefined'
  ? parseAuthError(window.location.search, window.location.hash)
  : null

export function cleanAuthUrl() {
  history.replaceState(history.state, '', window.location.pathname)
}

/* Penanda "kami yang memulai penautan", dibawa lintas redirect ke Google. */
const setLinking = () => { try { localStorage.setItem(LINKING, '1') } catch { /* abaikan */ } }
export function takeLinking() {
  try {
    const v = localStorage.getItem(LINKING)
    localStorage.removeItem(LINKING)
    return v === '1'
  } catch { return false }
}

export async function signInGuest(name) {
  const full_name = String(name).trim().slice(0, 60)
  const { data, error } = await supabase.auth.signInAnonymously({ options: { data: { full_name } } })
  if (error) throw error
  /* Nama juga ditulis ke profil; metadata sudah cukup bila barisnya belum ada. */
  if (data.user?.id) await supabase.from('profiles').update({ full_name }).eq('id', data.user.id)
  return data
}

export async function linkGoogle() {
  setLinking()
  const { error } = await supabase.auth.linkIdentity({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  })
  if (error) { takeLinking(); throw error }
}

export const signInExisting = () =>
  supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } })

export function guestErrorMessage(e) {
  const m = e?.message ?? ''
  if (/anonymous sign-?ins? are disabled/i.test(m)) return 'Mode tamu belum diaktifkan di server.'
  if (/manual linking/i.test(m)) return 'Penautan akun belum diaktifkan di server (Allow manual linking).'
  return m || 'Terjadi kesalahan. Coba lagi.'
}
