/* Pengambilan data pasar (saham, emas, indeks, crypto, reksa dana).

   Sumbernya tidak mengirim header CORS, jadi aplikasi memanggil `/api/...` yang diteruskan
   oleh proxy Vite (dev) dan `vercel.json` (web). Di APK (Capacitor) alamat relatif itu jatuh
   ke `https://localhost`, berkas lokal di dalam aplikasi tanpa proxy, sehingga semua grafik
   kosong. Di APK permintaan karenanya dikirim lewat HTTP native (`CapacitorHttp`, tidak kena
   CORS) ke situs Vercel (`VITE_APP_URL`) yang menjalankan proxy yang sama. Hanya jalur
   `/api/` pasar yang memakai ini; Supabase dan Drive tetap memakai `fetch` biasa.
   Di web perilakunya tidak berubah. Hasilnya `Response` biasa, jadi pemanggil tetap memakai
   `res.ok`, `res.json()`, dan `res.text()`. */
import { Capacitor, CapacitorHttp } from '@capacitor/core'

const APP_URL = String(import.meta.env?.VITE_APP_URL ?? '').trim().replace(/\/+$/, '')

const isNative = () => {
  try { return Capacitor.isNativePlatform() } catch { return false }
}

export async function pasarFetch(path) {
  if (!isNative() || !String(path).startsWith('/api/')) return fetch(path)
  if (!APP_URL) throw new Error('VITE_APP_URL belum diisi.')
  const res = await CapacitorHttp.get({
    url: APP_URL + path,
    responseType: 'text',
    connectTimeout: 15000,
    readTimeout: 20000,
  })
  const body = typeof res.data === 'string' ? res.data : JSON.stringify(res.data ?? '')
  const status = res.status >= 200 && res.status <= 599 ? res.status : 502
  return new Response(body, { status })
}
