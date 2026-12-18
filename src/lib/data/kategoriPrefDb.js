/* Tulis preferensi kategori BAWAAN (sembunyikan dan ikon pengganti) ke tabel `category_prefs`.
   Logika murninya ada di `lib/finance/kategoriPref.js`. */
import { supabase } from './supabase'

/* Simpan `hidden` dan/atau `icon` untuk pengguna ini. Kolom yang tidak ikut dikirim tidak berubah.
   `user_id` diisi database (auth.uid()). */
export function savePref(categoryId, patch) {
  return supabase.from('category_prefs')
    .upsert({ category_id: categoryId, ...patch, updated_at: new Date().toISOString() }, { onConflict: 'user_id,category_id' })
}

/* Pesan ramah bila tabel preferensi belum ada (migrasi belum dijalankan). */
export const prefError = (error) => (
  error?.code === 'PGRST205' || error?.code === '42P01' || /category_prefs/i.test(String(error?.message ?? ''))
    ? 'Fitur ini butuh pembaruan database. Jalankan migrasi terbaru di Supabase dulu.'
    : String(error?.message ?? 'Gagal menyimpan'))
