import { useSyncExternalStore } from 'react'
import { apkInfo, findApkUpdate, installApk, isApk } from './apkUpdate.js'

/* Status pembaruan aplikasi.
   Service worker TETAP didaftarkan (offline butuh), tetapi aplikasi tidak
   memeriksa versi baru sendiri secara berkala: dulu ada `setInterval` 15 menit +
   listener `visibilitychange`, dan pill "Versi baru tersedia" muncul tanpa
   diminta. Status di sini berubah karena ketukan pada tombol di Profil →
   Aplikasi, atau karena workbox sendiri menemukan SW menunggu (peramban
   memeriksa service worker setiap aplikasi dibuka). Begitu `available`,
   `UpdatePrompt` menampilkan modal pembaruan; bagian "Modal pembaruan" di
   bawah menyimpan info build baru dan penundaan "Ingatkan nanti".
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

const updateStatus = () => status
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
  /* Pemeriksaan manual dari Profil = pengguna memang mau tahu sekarang. */
  clearSnooze()
  if (typeof navigator === 'undefined' || !navigator.onLine) return set('offline')
  /* Tidak ada registration = mode pengembangan atau peramban tanpa SW. */
  if (!reg && !isApk()) return set('unsupported')
  set('checking')
  if (isApk()) return set(await findApkUpdate())
  try {
    await reg.update()
  } catch {
    return set('offline')
  }
  const waiting = await waitWaiting(reg)
  set(waiting ? 'available' : 'latest')
}

export function installUpdate() {
  if (status !== 'available') return
  if (isApk()) {
    set('installing')
    installApk().finally(() => set('available'))
    return
  }
  if (!applier) return
  set('installing')
  /* Memicu SKIP_WAITING; listener `controlling` workbox yang memuat ulang
     halaman. Pengaman di bawah menutup kasus pesan datang sebelum SW sempat
     berstatus menunggu — kalau reload dari workbox sudah jalan, timer ini
     tidak pernah sempat berbunyi. */
  try { applier(true) } catch { return set('available') }
  setTimeout(() => window.location.reload(), 1500)
}

/* ===== Modal pembaruan ===== */

/* "Ingatkan nanti": modal tidak muncul lagi selama jeda ini. Build yang LEBIH BARU
   daripada yang ditunda tetap muncul segera (lihat `isSnoozed`). */
const SNOOZE_KEY = 'avara:update-snooze'
export const SNOOZE_MS = 6 * 60 * 60 * 1000

/** Apakah modal untuk `version` sedang ditunda? `version` kosong (info build gagal dimuat) = ikut penundaan apa pun. */
export function isSnoozed(version, at = Date.now()) {
  try {
    const s = JSON.parse(localStorage.getItem(SNOOZE_KEY) ?? 'null')
    if (!s || !(s.until > at)) return false
    return !version || !s.version || s.version === version
  } catch { return false }
}
export function snoozeUpdate(version, at = Date.now()) {
  try { localStorage.setItem(SNOOZE_KEY, JSON.stringify({ version: version ?? null, until: at + SNOOZE_MS })) } catch { /* penyimpanan penuh atau diblokir */ }
}
export function clearSnooze() {
  try { localStorage.removeItem(SNOOZE_KEY) } catch { /* diblokir */ }
}

/* Permintaan membuka modal pembaruan dari luar `UpdatePrompt`, mis. ketukan pada
   baris "Pembaruan tersedia" di Profil → Aplikasi. Penundaan "Ingatkan nanti"
   dibatalkan, karena pengguna sendiri yang meminta. `UpdatePrompt` yang berlangganan
   dan membukanya, jadi isi modal selalu sama dengan yang muncul otomatis. */
const modalSubs = new Set()
export const onUpdateModalRequest = (f) => { modalSubs.add(f); return () => modalSubs.delete(f) }
export function requestUpdateModal() {
  clearSnooze()
  for (const f of modalSubs) f()
}

/* Versi + catatan build baru dari `version.json` (ditulis saat build, lihat vite.config.js).
   Diambil langsung dari jaringan tanpa cache. Gagal/kosong/berkas lama → null, dan modal tetap
   tampil dengan teks umum. */
export async function fetchUpdateInfo(timeoutMs = 3000) {
  if (isApk()) return apkInfo()
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), timeoutMs)
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store', signal: ctl.signal })
    if (!res.ok) return null
    const j = await res.json()
    if (!j || typeof j.version !== 'string') return null
    return { version: j.version, releases: Array.isArray(j.releases) ? j.releases : [] }
  } catch { return null } finally { clearTimeout(t) }
}
