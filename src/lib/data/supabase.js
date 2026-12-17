import { createClient } from '@supabase/supabase-js'
import { Capacitor } from '@capacitor/core'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_KEY,
  /* APK memakai PKCE: yang lewat tautan aplikasi hanya kode sekali pakai, bukan token. */
  Capacitor.isNativePlatform() ? { auth: { flowType: 'pkce' } } : undefined
)