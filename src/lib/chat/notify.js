/* Catat dari notifikasi Android Chrome.

   Catatan penting soal batas platform: Chrome Android TIDAK merender aksi teks
   (`actions: [{ type: 'text' }]` + `event.reply`). Notifikasi hanya tampil
   sebagai judul + body, jadi tidak ada kolom balas di panel. Karena itu
   notifikasi di sini bekerja sebagai PINTU MASUK: sekali ketuk membuka sheet
   "Catat cepat" di aplikasi, tempat pengguna mengetik satu baris
   "-5000 tunai makanan" dan `parseChat` yang sama dengan bot menuliskannya.

   Implikasinya: `notification_devices`, token, antrean IndexedDB, dan Edge
   Function `catat-cepat` adalah sisa jalur balas yang tidak bisa dipakai di
   perangkat ini. Kode itu dibiarkan utuh sampai pembersihan terpisah supaya
   percobaan balas langsung tetap bisa diuji di peramban lain.

   Pembagian tugas:
   - berkas ini: izin, token perangkat, IndexedDB, menampilkan notifikasi,
     menguras antrean saat aplikasi dibuka;
   - `public/sw-custom.js`: `notificationclick` + `periodicSync` (service worker
     tidak bisa mengimpor modul aplikasi);
   - `supabase/functions/catat-cepat`: memverifikasi token lalu memakai
     `handleChat` yang sama dengan Telegram/WhatsApp.

   Token 32 byte dibuat di perangkat. Server hanya menerima SHA-256-nya, jadi
   bocornya database tidak langsung memberi akses mencatat. Token asli tinggal
   di IndexedDB karena service worker perlu membacanya. */

export const NOTIFY_TAG = 'avara-catat'
export const QUEUE_SYNC_TAG = 'avara-notify'
export const DB_NAME = 'avara-notify'
export const DB_VERSION = 1
export const STATE_STORE = 'state'
export const QUEUE_STORE = 'queue'
export const DEVICE_KEY = 'device'
export const SHOWN_KEY = 'lastShownAt'
/* Menampilkan ulang terlalu sering membuat notifikasi berbunyi terus. */
export const REFRESH_MIN_MS = 3 * 60 * 60 * 1000
export const QUEUE_LIMIT = 50
export const MAX_REPLY = 500
/* Naikkan saat isi/URL notifikasi berubah: notifikasi lama yang masih ada di
   panel notifikasi diganti sekali saat aplikasi dibuka, jadi ketukan tidak
   mengarah ke alamat lama. */
export const COPY_KEY = 'avara:notify-copy'
export const COPY_VERSION = 'catat-cepat-1'
/* Jalur "catat dari notifikasi" DIMATIKAN sementara.
   Alasannya bukan bug: Chrome Android tidak punya kolom balas di panel
   notifikasi, jadi alurnya menjadi "ketuk → buka aplikasi → ketik satu baris" —
   friksinya sama dengan menekan tombol Catat, tanpa keuntungan yang sepadan.
   Kode, tabel `notification_devices`, dan Edge Function `catat-cepat` sengaja
   dibiarkan utuh supaya bisa dihidupkan lagi bersama Web Push nanti. Saat
   menghidupkan: ubah nilai ini, `CAPTURE_ENABLED` di `public/sw-custom.js`, dan
   naikkan `COPY_VERSION`. */
export const CAPTURE_ENABLED = false

const HEX64 = /^[0-9a-f]{64}$/

/* 32 byte acak → 64 hex. `fill` hanya untuk tes yang butuh hasil tetap. */
export function newDeviceToken(fill) {
  const bytes = new Uint8Array(32)
  if (typeof fill === 'function') {
    const out = fill(32)
    if (out) bytes.set(out.slice(0, 32))
  } else if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes)
  } else {
    throw new Error('Perangkat ini tidak punya sumber acak yang aman.')
  }
  let token = ''
  for (const b of bytes) token += b.toString(16).padStart(2, '0')
  return token
}

/* Hash yang sama dengan yang dihitung `catat-cepat` (SHA-256 hex huruf kecil). */
export async function hashToken(token) {
  const value = String(token ?? '').trim().toLowerCase()
  if (!globalThis.crypto?.subtle) throw new Error('Web Crypto tidak tersedia.')
  const digest = new Uint8Array(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)),
  )
  let out = ''
  for (const b of digest) out += b.toString(16).padStart(2, '0')
  return out
}

export const isDeviceToken = (token) => HEX64.test(String(token ?? '').trim().toLowerCase())

/* `base` bisa diisi di tes; di aplikasi memakai env Vite yang sama dengan
   `lib/supabase.js`. */
export function functionEndpoint(base = import.meta.env?.VITE_SUPABASE_URL) {
  const url = String(base ?? '').trim().replace(/\/+$/, '')
  return url ? `${url}/functions/v1/catat-cepat` : ''
}

/* Label hanya untuk ditampilkan di daftar perangkat; tidak memengaruhi izin. */
export function deviceLabel(ua = globalThis.navigator?.userAgent ?? '') {
  const browser = /EdgA?\//.test(ua) ? 'Edge'
    : /OPR\//.test(ua) ? 'Opera'
      : /Chrome\//.test(ua) ? 'Chrome'
        : /Firefox\//.test(ua) ? 'Firefox'
          : /Safari\//.test(ua) ? 'Safari'
            : 'Peramban'
  return /Android/i.test(ua) ? `${browser} · Android` : browser
}

/* Aksi teks tidak dipakai lagi (Chrome Android tidak merendernya), tetapi
   kemampuan menampilkan notifikasi tetap dicek supaya tombol "Aktifkan" tidak
   muncul di peramban yang tidak punya service worker. */
export function notifySupported() {
  if (typeof window === 'undefined') return false
  if (!('Notification' in window)) return false
  if (!('serviceWorker' in navigator)) return false
  if (typeof ServiceWorkerRegistration === 'undefined') return false
  if (!('showNotification' in ServiceWorkerRegistration.prototype)) return false
  const max = Number(window.Notification.maxActions)
  /* `maxActions` belum ada di sebagian peramban; anggap 1 kalau tidak diketahui. */
  return !(max > 0) || max >= 1
}

export const permissionState = () =>
  (typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported')

export async function requestPermission() {
  if (!notifySupported()) return 'unsupported'
  if (Notification.permission !== 'default') return Notification.permission
  try {
    return await Notification.requestPermission()
  } catch {
    return 'denied'
  }
}

/* ---- IndexedDB: satu tempat untuk aplikasi dan service worker ---- */

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia.'))
      return
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STATE_STORE)) db.createObjectStore(STATE_STORE)
      if (!db.objectStoreNames.contains(QUEUE_STORE)) {
        db.createObjectStore(QUEUE_STORE, { keyPath: 'id', autoIncrement: true })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('IndexedDB gagal dibuka.'))
  })
}

/* Satu transaksi per panggilan: `tx.oncomplete` adalah satu-satunya tanda
   bahwa tulisan benar-benar tersimpan. */
async function withStore(name, mode, fn) {
  const db = await openDb()
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(name, mode)
      let value
      const req = fn(tx.objectStore(name))
      if (req) {
        req.onsuccess = () => { value = req.result }
        req.onerror = () => reject(req.error)
      }
      tx.oncomplete = () => resolve(value)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error ?? new Error('Transaksi IndexedDB dibatalkan.'))
    })
  } finally {
    db.close()
  }
}

export const readDevice = () => withStore(STATE_STORE, 'readonly', (s) => s.get(DEVICE_KEY))
export const writeDevice = (device) => withStore(STATE_STORE, 'readwrite', (s) => s.put(device, DEVICE_KEY))
export const clearDevice = () => withStore(STATE_STORE, 'readwrite', (s) => s.delete(DEVICE_KEY))
const shownAt = () => withStore(STATE_STORE, 'readonly', (s) => s.get(SHOWN_KEY))
const markShown = (at) => withStore(STATE_STORE, 'readwrite', (s) => s.put(at, SHOWN_KEY))

export const readQueue = () => withStore(QUEUE_STORE, 'readonly', (s) => s.getAll())
export const queueCount = async () => (await readQueue()).length
const addToQueue = (item) => withStore(QUEUE_STORE, 'readwrite', (s) => s.add(item))
const removeFromQueue = (id) => withStore(QUEUE_STORE, 'readwrite', (s) => s.delete(id))

export async function enqueueReply(text) {
  const clean = String(text ?? '').trim().slice(0, MAX_REPLY)
  if (!clean) return null
  if ((await queueCount()) >= QUEUE_LIMIT) return null
  const item = {
    text: clean,
    messageId: globalThis.crypto?.randomUUID?.() ?? newDeviceToken().slice(0, 32),
    at: Date.now(),
  }
  const id = await addToQueue(item)
  return { id, ...item }
}

/* ---- notifikasi ---- */

/* Penanda kecil (bukan IndexedDB) untuk isi notifikasi yang terakhir dipasang.
   Tujuannya satu: notifikasi lama yang masih menggantung di panel dengan URL
   lama (`/`) diganti sekali setelah aplikasi diperbarui, tanpa menunggu
   throttle 3 jam. localStorage bisa diblokir di mode privat — penanda saja,
   jadi kegagalannya tidak boleh menghalangi notifikasi. */
function readCopyVersion() {
  try { return globalThis.localStorage?.getItem(COPY_KEY) ?? '' } catch { return '' }
}
export const copyStale = () => readCopyVersion() !== COPY_VERSION
function markCopyVersion() {
  try { globalThis.localStorage?.setItem(COPY_KEY, COPY_VERSION) } catch { /* mode privat */ }
}
function clearCopyVersion() {
  try { globalThis.localStorage?.removeItem(COPY_KEY) } catch { /* mode privat */ }
}

async function registration() {
  if (!('serviceWorker' in navigator)) return null
  try { return await navigator.serviceWorker.ready } catch { return null }
}

/* `silent` disengaja: ini "pintu masuk" yang menetap, bukan pengingat. */
export async function showCaptureNotification({ force = false } = {}) {
  if (!CAPTURE_ENABLED) return false
  if (!notifySupported() || permissionState() !== 'granted') return false
  const device = await readDevice()
  if (!device?.token) return false
  if (!force) {
    const last = Number(await shownAt()) || 0
    if (Date.now() - last < REFRESH_MIN_MS) return false
  }
  const reg = await registration()
  if (!reg) return false
  try {
    await reg.showNotification('Catat ke Avara', {
      tag: NOTIFY_TAG,
      renotify: false,
      silent: true,
      icon: '/pwa-192.png',
      badge: '/pwa-192.png',
      body: 'Ketuk untuk mencatat · -5000 tunai makanan',
      /* Chrome Android tidak punya aksi teks; ketuk = buka catat cepat. */
      data: { url: '/?catat=1' },
    })
    await markShown(Date.now())
    markCopyVersion()
    return true
  } catch {
    return false
  }
}

export async function closeCaptureNotification() {
  const reg = await registration()
  if (!reg?.getNotifications) return
  try {
    const list = await reg.getNotifications({ tag: NOTIFY_TAG })
    for (const n of list) n.close()
  } catch { /* peramban tanpa getNotifications */ }
}

export async function registerPeriodicSync() {
  if (!('serviceWorker' in navigator)) return false
  try {
    const reg = await navigator.serviceWorker.ready
    if (!('periodicSync' in reg)) return false
    if (navigator.permissions?.query) {
      const status = await navigator.permissions.query({ name: 'periodic-background-sync' })
      if (status.state === 'denied') return false
    }
    await reg.periodicSync.register(QUEUE_SYNC_TAG, { minInterval: 6 * 60 * 60 * 1000 })
    return true
  } catch {
    return false
  }
}

/* ---- antrean ---- */

/* Kirim antrean yang dibuat service worker saat offline. 4xx = permanen
   (token dicabut / pesan ditolak), jadi dibuang; 5xx dan galat jaringan
   dibiarkan untuk dicoba lagi. */
export async function drainQueue({ fetchImpl = globalThis.fetch } = {}) {
  const device = await readDevice()
  if (!device?.token || !device?.endpoint || typeof fetchImpl !== 'function') {
    return { sent: 0, left: await queueCount().catch(() => 0), stopped: 'no_device' }
  }
  const items = await readQueue()
  let sent = 0
  for (const item of items) {
    let res
    try {
      res = await fetchImpl(device.endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: device.token, text: item.text, messageId: item.messageId }),
      })
    } catch {
      break
    }
    if (res.ok) { await removeFromQueue(item.id); sent++; continue }
    if (res.status === 401 || res.status === 403) return { sent, left: await queueCount(), stopped: 'unauthorized' }
    if (res.status >= 400 && res.status < 500) { await removeFromQueue(item.id); continue }
    break
  }
  return { sent, left: await queueCount() }
}

/* ---- hidup/mati ---- */

export async function enableNotifications({ userId, supabase }) {
  if (!CAPTURE_ENABLED) throw new Error('Catat dari notifikasi sedang dimatikan.')
  if (!userId) throw new Error('Masuk dulu untuk mengaktifkan notifikasi.')
  if (!notifySupported()) {
    throw new Error('Peramban ini belum bisa menampilkan notifikasi. Pakai Chrome di Android.')
  }
  const endpoint = functionEndpoint()
  if (!endpoint) throw new Error('Alamat Supabase belum diatur di build ini.')

  const permission = await requestPermission()
  if (permission !== 'granted') {
    throw new Error('Izin notifikasi ditolak. Aktifkan lewat pengaturan situs di Chrome.')
  }

  /* Aktifkan ulang di perangkat yang sama tidak boleh menumpuk baris. */
  const previous = await readDevice()
  if (previous?.id && supabase) {
    await supabase.from('notification_devices').delete().eq('id', previous.id)
  }

  const token = newDeviceToken()
  const tokenHash = await hashToken(token)
  const label = deviceLabel()

  const { data, error } = await supabase.from('notification_devices')
    .insert({ user_id: userId, token_hash: tokenHash, label })
    .select('id')
    .single()
  if (error) throw new Error(error.message)

  await writeDevice({ id: data.id, token, endpoint, userId, label, createdAt: Date.now() })
  await registerPeriodicSync()
  await showCaptureNotification({ force: true })
  return { id: data.id, label }
}

export async function disableNotifications({ supabase } = {}) {
  const device = await readDevice().catch(() => null)
  try {
    if (device?.id && supabase) {
      await supabase.from('notification_devices').delete().eq('id', device.id)
    }
  } finally {
    /* Keluar dalam keadaan offline tetap harus melupakan token di perangkat;
       baris di server bisa dicabut dari perangkat lain/kapan saja. */
    await closeCaptureNotification()
    await clearDevice().catch(() => {})
  }
}

export async function notificationActive() {
  const device = await readDevice().catch(() => null)
  return Boolean(device?.token && permissionState() === 'granted')
}

/* Membersihkan jejak jalur yang dimatikan: notifikasi yang masih terpasang
   ditutup, Periodic Background Sync dicabut (kalau tidak, service worker akan
   memasangnya lagi tiap ±6 jam walau aplikasi tidak dibuka), dan penanda versi
   dihapus supaya saat dihidupkan lagi notifikasi langsung dipasang ulang. */
async function retireCapture() {
  try {
    if (readCopyVersion()) {
      await closeCaptureNotification()
      clearCopyVersion()
    }
    const reg = await navigator.serviceWorker.ready
    await reg.periodicSync?.unregister?.(QUEUE_SYNC_TAG)
  } catch { /* service worker belum siap / IndexedDB diblokir */ }
}

/* Dipanggil sekali dari `main.jsx`. Tidak melempar: notifikasi adalah fitur
   tambahan, bukan syarat aplikasi bisa dipakai. */
export async function initNotify() {
  if (!notifySupported()) return
  if (!CAPTURE_ENABLED) { await retireCapture(); return }
  try {
    const device = await readDevice()
    if (!device?.token) return
    await drainQueue()
    await registerPeriodicSync()
    if (permissionState() === 'granted') await showCaptureNotification({ force: copyStale() })
    window.addEventListener('online', () => { drainQueue().catch(() => {}) })
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return
      drainQueue().catch(() => {})
      showCaptureNotification().catch(() => {})
    })
  } catch { /* IndexedDB diblokir / mode privat */ }
}
