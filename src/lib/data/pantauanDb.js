/* Daftar pantauan di tabel `watchlist_items`. Logikanya ada di `lib/pasar/pantauan.js`.
   `user_id` diisi database (auth.uid()), dan RLS membatasi tiap pengguna ke barisnya sendiri. */
import { supabase } from './supabase'

export const watchFetch = () =>
  supabase.from('watchlist_items').select('code').order('created_at', { ascending: false })

export const watchAdd = (code) =>
  supabase.from('watchlist_items').upsert({ code }, { onConflict: 'user_id,code', ignoreDuplicates: true })

export const watchRemove = (code) =>
  supabase.from('watchlist_items').delete().eq('code', code)
