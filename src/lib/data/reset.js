import { clearCache } from './offline'

/* Setelah "Hapus semua data", data akun sudah hilang di server. Yang tersisa di
   perangkat ini adalah pengaturan dan simpanan lokal (tema, ukuran huruf, suara,
   tata letak, cadangan otomatis, antrean offline, data terakhir di IndexedDB).
   Semuanya dikembalikan ke bawaan supaya aplikasi benar-benar seperti baru.

   Jangan hapus identitas dan keamanan: sesi Supabase (kuncinya `sb-*`), pengguna
   terakhir, PIN/kunci, dan niat pemulihan PIN. Cadangan Drive juga tidak disentuh;
   yang dibuang hanya token penghubungnya di perangkat ini. */
const KEEP = ['avara:last-user', 'avara:linking', 'avara:pin-recovery']
const keep = (k) => KEEP.includes(k) || k.startsWith('avara:lock:')

export function clearLocalSettings(uid) {
  try {
    const keys = []
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i)
      if (k && k.startsWith('avara:') && !keep(k)) keys.push(k)
    }
    keys.forEach((k) => localStorage.removeItem(k))
  } catch { /* mode privat / penyimpanan diblokir */ }
  return uid ? clearCache(uid) : Promise.resolve()
}
