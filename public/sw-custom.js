/* Service worker tambahan — disisipkan Workbox lewat `workbox.importScripts`
   di `vite.config.js`. Berkas ini disalin apa adanya dari `public/`, jadi
   TIDAK diproses Vite dan tidak boleh memakai `import`/`export` atau
   `import.meta.env`.

   Tugasnya hanya yang tidak bisa dilakukan halaman:
   - membuka/memfokuskan aplikasi saat notifikasi diketuk (`notificationclick`),
     lalu meminta sheet "Catat cepat" lewat `postMessage` — Chrome Android tidak
     punya kolom balas di panel notifikasi, jadi ketukan adalah satu-satunya
     pintu masuk,
   - jalur balas teks (`event.reply`) dibiarkan di bawah untuk peramban lain,
   - mencoba lagi lewat `periodicsync`.

   Nama database/store harus sama dengan `src/lib/chat/notify.js`. */

const DB_NAME = 'avara-notify'
const DB_VERSION = 1
const STATE_STORE = 'state'
const QUEUE_STORE = 'queue'
const DEVICE_KEY = 'device'
const NOTIFY_TAG = 'avara-catat'
const REPLY_TAG = 'avara-balasan'
const SYNC_TAG = 'avara-notify'
const MAX_REPLY = 500
const QUEUE_LIMIT = 50

/* ---- IndexedDB ---- */

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STATE_STORE)) db.createObjectStore(STATE_STORE)
      if (!db.objectStoreNames.contains(QUEUE_STORE)) {
        db.createObjectStore(QUEUE_STORE, { keyPath: 'id', autoIncrement: true })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function withStore(name, mode, fn) {
  return openDb().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(name, mode)
    let value
    const req = fn(tx.objectStore(name))
    if (req) {
      req.onsuccess = () => { value = req.result }
      req.onerror = () => reject(req.error)
    }
    tx.oncomplete = () => { db.close(); resolve(value) }
    tx.onerror = () => { db.close(); reject(tx.error) }
    tx.onabort = () => { db.close(); reject(tx.error) }
  }))
}

const readDevice = () => withStore(STATE_STORE, 'readonly', (s) => s.get(DEVICE_KEY))
const readQueue = () => withStore(QUEUE_STORE, 'readonly', (s) => s.getAll())
const addToQueue = (item) => withStore(QUEUE_STORE, 'readwrite', (s) => s.add(item))
const removeFromQueue = (id) => withStore(QUEUE_STORE, 'readwrite', (s) => s.delete(id))

function messageId() {
  if (self.crypto && typeof self.crypto.randomUUID === 'function') return self.crypto.randomUUID()
  const b = new Uint8Array(16)
  self.crypto.getRandomValues(b)
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  let out = ''
  for (let i = 0; i < b.length; i++) {
    if (i === 4 || i === 6 || i === 8 || i === 10) out += '-'
    out += b[i].toString(16).padStart(2, '0')
  }
  return out
}

/* ---- notifikasi ---- */

/* SAMAKAN dengan `CAPTURE_ENABLED` di `src/lib/chat/notify.js`. Service worker tidak
   bisa mengimpor modul aplikasi, jadi nilainya diduplikasi. Selama `false`,
   `periodicsync` tidak boleh memasang ulang notifikasi "Catat ke Avara": jalur
   ini berakhir di "buka aplikasi lalu ketik", jadi ditawarkan lagi nanti kalau
   sudah ada kanal yang benar-benar mengurangi ketukan. */
const CAPTURE_ENABLED = false

function showCapture() {
  if (!CAPTURE_ENABLED) return Promise.resolve()
  return self.registration.showNotification('Catat ke Avara', {
    tag: NOTIFY_TAG,
    renotify: false,
    silent: true,
    icon: '/pwa-192.png',
    badge: '/pwa-192.png',
    body: 'Ketuk untuk mencatat · -5000 tunai makanan',
    data: { url: '/?catat=1' },
  }).catch(() => {})
}

function showReply(title, body) {
  return self.registration.showNotification(title, {
    tag: REPLY_TAG,
    renotify: true,
    icon: '/pwa-192.png',
    badge: '/pwa-192.png',
    body: String(body || '').slice(0, 500),
    data: { url: '/' },
    actions: [{ action: 'catat', type: 'text', title: 'Catat lagi', placeholder: '-5000 tunai makanan' }],
  }).catch(() => {})
}

/* Ketukan notifikasi: kalau aplikasi sudah terbuka, minta sheet "Catat cepat"
   lewat `postMessage` (tanpa reload, tanpa kehilangan state). Kalau belum ada
   jendela, buka URL bertanda `?catat=1` — Dashboard membaca query itu saat
   mount. Menavigasi jendela yang sudah terbuka sengaja TIDAK dipakai: reload
   di tengah pencatatan lebih merugikan daripada satu pesan. */
async function openCapture(url) {
  const target = url || '/?catat=1'
  try {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const open = windows.find((client) => 'focus' in client)
    if (open) {
      open.postMessage({ type: 'avara-catat' })
      await open.focus()
      return
    }
    if (self.clients.openWindow) await self.clients.openWindow(target)
  } catch { /* tidak ada jendela yang bisa dibuka */ }
}

/* ---- mengirim ---- */

async function post(device, item) {
  return fetch(device.endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token: device.token, text: item.text, messageId: item.messageId }),
  })
}

async function queueReply(item) {
  const queued = await readQueue()
  if (queued.length >= QUEUE_LIMIT) return false
  await addToQueue(item)
  return true
}

async function handleReply(text) {
  const clean = String(text || '').trim().slice(0, MAX_REPLY)
  if (!clean) return showCapture()

  let device = null
  try { device = await readDevice() } catch { /* IndexedDB diblokir */ }
  if (!device || !device.token || !device.endpoint) {
    await showReply('Notifikasi belum siap', 'Buka Avara → Profil → Catat lewat chat, lalu aktifkan lagi.')
    return
  }

  const item = { text: clean, messageId: messageId(), at: Date.now() }
  let res
  try {
    res = await post(device, item)
  } catch {
    const saved = await queueReply(item).catch(() => false)
    await showReply('Menunggu koneksi', saved
      ? 'Catatan disimpan di perangkat dan dikirim saat Avara dibuka.'
      : 'Antrean penuh. Buka Avara untuk mencatat.')
    return
  }

  if (res.ok) {
    const data = await res.json().catch(() => ({}))
    await showReply('Tercatat', data.reply || 'Catatan tersimpan.')
    await showCapture()
    return
  }

  if (res.status === 401 || res.status === 403) {
    await showReply('Notifikasi tidak berlaku', 'Buka Avara → Profil → Catat lewat chat untuk menyambung lagi.')
    return
  }

  if (res.status >= 500) {
    const saved = await queueReply(item).catch(() => false)
    await showReply('Server sedang sibuk', saved
      ? 'Catatan disimpan dan dicoba lagi nanti.'
      : 'Antrean penuh. Buka Avara untuk mencatat.')
    return
  }

  const data = await res.json().catch(() => ({}))
  await showReply('Tidak tercatat', data.reply || 'Periksa format pesan. Contoh: -5000 tunai makanan')
}

async function drainQueue() {
  let device = null
  try { device = await readDevice() } catch { return 0 }
  if (!device || !device.token || !device.endpoint) return 0
  const items = await readQueue().catch(() => [])
  let sent = 0
  for (const item of items) {
    try {
      const res = await post(device, item)
      if (res.ok) { await removeFromQueue(item.id); sent++; continue }
      if (res.status === 401 || res.status === 403) break
      if (res.status >= 400 && res.status < 500) { await removeFromQueue(item.id); continue }
      break
    } catch {
      break
    }
  }
  return sent
}

/* ---- peristiwa ---- */

self.addEventListener('notificationclick', (event) => {
  const data = event.notification && event.notification.data
  const action = event.action
  const reply = typeof event.reply === 'string' ? event.reply : ''
  event.notification.close()

  /* Jalur balas teks tetap ada untuk peramban yang mendukungnya; Chrome
     Android tidak pernah sampai ke sini karena kolom balasnya tidak dirender. */
  if (action === 'catat' && reply.trim()) {
    event.waitUntil(handleReply(reply))
    return
  }
  event.waitUntil(openCapture(data && data.url))
})

self.addEventListener('periodicsync', (event) => {
  if (event.tag !== SYNC_TAG) return
  event.waitUntil((async () => {
    await drainQueue()
    await showCapture()
  })())
})

/* Aplikasi bisa meminta pengurasan segera setelah dibuka; ini jalur
   belakang untuk kasus halaman tidak sempat memanggil `drainQueue`. */
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'avara-drain') {
    event.waitUntil(drainQueue())
  }
})
