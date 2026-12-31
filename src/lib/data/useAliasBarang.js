import { useEffect, useState } from 'react'
import { supabase } from './supabase'

/* Gabungan nama barang (`avara_barang`) dari metadata akun, ikut berubah setelah disimpan. */
export function useAliasBarang() {
  const [alias, setAlias] = useState({})
  useEffect(() => {
    let hidup = true
    const pakai = (s) => { if (hidup && s?.user) setAlias(s.user.user_metadata?.avara_barang ?? {}) }
    supabase.auth.getSession().then(({ data }) => pakai(data?.session)).catch(() => {})
    const { data: sub } = supabase.auth.onAuthStateChange((_, s) => pakai(s))
    return () => { hidup = false; sub?.subscription?.unsubscribe() }
  }, [])
  return alias
}
