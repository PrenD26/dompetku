const KEY = 'avara:sfx'
let ctx
export const sfxOn = () => localStorage.getItem(KEY) !== 'off'
export const setSfx = (on) => localStorage.setItem(KEY, on ? 'on' : 'off')

/* Berkas suara ada di public/sounds/<nama>.mp3. Semuanya sudah diseragamkan:
   keheningan di ujung dipotong, notifikasi dan dialog sama keras (sekitar -20 dBFS
   RMS, puncak di bawah -1,5 dBFS), sedangkan suara pembuka sengaja lebih pelan
   (-24 dBFS) karena tidak ada yang memintanya. Kalau mengganti berkas, samakan
   lagi volumenya supaya tidak ada suara yang tiba-tiba menyalak.
   - success, info, warning, error → jenis notifikasi (Toaster)
   - confirm, confirm_danger       → dialog konfirmasi biasa / hapus (ConfirmHost)
   - boot                          → pembuka aplikasi (BootScreen) */
export const SFX_KINDS = ['success', 'info', 'warning', 'error', 'confirm', 'confirm_danger', 'boot']

const BASE = import.meta.env?.BASE_URL ?? '/'
const urlOf = (kind) => `${BASE}sounds/${kind}.mp3`.replace(/\/{2,}/g, '/')
const buffers = new Map()

const context = () => {
  ctx ??= new (window.AudioContext || window.webkitAudioContext)()
  return ctx
}

/* Satu kali unduh + urai per jenis; yang gagal dibuang dari cache supaya dicoba lagi. */
function load(kind) {
  let p = buffers.get(kind)
  if (!p) {
    p = fetch(urlOf(kind))
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer() })
      .then((b) => context().decodeAudioData(b))
    p.catch(() => buffers.delete(kind))
    buffers.set(kind, p)
  }
  return p
}

/** Siapkan semua suara di muka supaya bunyi pertama tidak tertunda. Aman dipanggil berulang. */
export function preloadSfx() {
  try { for (const k of SFX_KINDS) load(k).catch(() => {}) } catch { /* perangkat tidak mendukung audio */ }
}

/* Ketukan pertama dari pengguna = saat paling aman membuat AudioContext. */
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', preloadSfx, { once: true, passive: true })
}

export function playSfx(kind) {
  if (!sfxOn()) return
  try {
    const c = context()
    if (c.state === 'suspended') c.resume()
    load(SFX_KINDS.includes(kind) ? kind : 'info').then((buf) => {
      const src = c.createBufferSource()
      src.buffer = buf
      src.connect(c.destination)
      src.start()
    }).catch(() => {})
  } catch { /* perangkat tidak mendukung audio */ }
}
