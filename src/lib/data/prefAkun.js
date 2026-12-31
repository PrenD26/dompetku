/* Pengaturan kecil yang ikut akun (metadata pengguna Supabase), supaya sama di semua perangkat
   tanpa tabel baru. Nilai terbaru dibaca dulu dari server agar perubahan perangkat lain tidak tertimpa. */
import { supabase } from './supabase'

export async function simpanPrefAkun(key, ubah) {
  if (!navigator.onLine) throw new Error('Menyimpan butuh internet.')
  const { data, error } = await supabase.auth.getUser()
  if (error) throw error
  const { error: err } = await supabase.auth.updateUser({ data: { [key]: ubah(data.user.user_metadata?.[key]) } })
  if (err) throw err
}
