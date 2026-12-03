import { useSyncExternalStore } from 'react'

/* Status pembaruan aplikasi.
   Service worker TETAP didaftarkan (offline butuh), tetapi aplikasi tidak
   pernah memeriksa versi baru sendiri: dulu ada `setInterval` 15 menit +
   listener `visibilitychange`, dan pill "Versi baru tersedia" muncul tanpa
   diminta. Sekarang satu-satunya pintu adalah tombol di Profil → Aplikasi,
   jadi status di sini hanya berubah karena ketukan pengguna (plus `available`
   kalau workbox sendiri menemukan SW menunggu setelah pemeriksaan itu).
   Pola penyimpanan meniru `lib/format.js` (useSyncExternalStore), jadi tidak
   ada provider/context baru. */

let reg = null
let applier = null
let status = 'idle'
const subs = new Set()

const emit = () => { for (const f of subs) f() }
const set = (v) => { if (status === v) return; status = v; emit() }

/* Dua hal dari `useRegisterSW` yang hanya bisa diambil di dalam React. */
export const setRegistration = (r) => { if (r) reg = r }
export const setUpdateApplier = (fn) => { if (fn) applier = fn }
/* Workbox memberi tahu saat SW baru benar-benar menunggu. */
export const markAvailable = () => { if (status !== 'installing') set('available') }

export const updateStatus = () => status
export const useUpdateStatus = () => useSyncExternalStore(
  (f) => { subs.add(f); return () => subs.delete(f) },
  updateStatus,
  updateStatus,
)

/* `reg.update()` selesai saat pemeriksaan selesai, belum tentu saat SW baru
   selesai DIPASANG — jadi tunggu sampai ia menunggu (maks 8 detik). */
const waitWaiting = (r) => new Promise((resolve) => {
  if (r.waiting) return resolve(r.waiting)
  const started = Date.now()
  const timer = setInterval(() => {
    if (r.waiting) { clearInterval(timer); resolve(r.waiting) }
    else if (Date.now() - started > 8000) { clearInterval(timer); resolve(null) }
  }, 250)
})

export async function checkForUpdate() {
  if (status === 'checking' || status === 'installing') return
  if (typeof navigator === 'undefined' || !navigator.onLine) return set('offline')
  /* Tidak ada registration = mode pengembangan atau peramban tanpa SW. */
  if (!reg) return set('unsupported')
  set('checking')
  try {
    await reg.update()
  } catch {
    return set('offline')
  }
  const waiting = await waitWaiting(reg)
  set(waiting ? 'available' : 'latest')
}

export function installUpdate() {
  if (status !== 'available' || !applier) return
  set('installing')
  /* Memicu SKIP_WAITING; listener `controlling` workbox yang memuat ulang
     halaman. Pengaman di bawah menutup kasus pesan datang sebelum SW sempat
     berstatus menunggu — kalau reload dari workbox sudah jalan, timer ini
     tidak pernah sempat berbunyi. */
  try { applier(true) } catch { return set('available') }
  setTimeout(() => window.location.reload(), 1500)
}
