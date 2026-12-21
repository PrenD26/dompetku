const KEY = 'avara:sfx'
let ctx
export const sfxOn = () => localStorage.getItem(KEY) !== 'off'
export const setSfx = (on) => localStorage.setItem(KEY, on ? 'on' : 'off')

/* Volume 10-100 persen. 100 = keras berkas dikali PENGUAT supaya tetap terdengar saat volume media HP
   sedang; mematikan suara lewat saklar "Suara sistem". */
const PENGUAT = 2.2
const AMBANG = 0.7

/* Pembatas lunak: sinyal di bawah AMBANG tidak berubah, puncak di atasnya ditekuk halus agar tidak pecah.
   WaveShaper hanya menerima masukan -1..1, jadi sinyal dikecilkan PENGUAT dulu dan kurva mengembalikannya. */
let limiter
const output = (c) => {
  if (limiter) return limiter
  const curve = new Float32Array(2049)
  for (let i = 0; i < curve.length; i++) {
    const x = (i / 1024 - 1) * PENGUAT
    const a = Math.abs(x)
    curve[i] = a <= AMBANG ? x : Math.sign(x) * (AMBANG + (1 - AMBANG) * Math.tanh((a - AMBANG) / (1 - AMBANG)))
  }
  limiter = c.createWaveShaper()
  limiter.curve = curve
  limiter.connect(c.destination)
  return limiter
}
const VOL_KEY = 'avara:sfx-vol'
export const sfxVolume = () => {
  const v = Number(localStorage.getItem(VOL_KEY) ?? 100)
  return Number.isFinite(v) ? Math.min(100, Math.max(10, v)) : 100
}
export const setSfxVolume = (v) => localStorage.setItem(VOL_KEY, String(v))

/* Berkas suara ada di public/sounds/<nama>.mp3. Semuanya sudah diseragamkan:
   keheningan di ujung dipotong, notifikasi dan dialog sama keras (rata-rata sekitar -22 dB
   menurut ffmpeg volumedetect, puncak di bawah -1,5 dBFS), sedangkan suara pembuka sengaja
   lebih pelan (sekitar -26 dB) karena tidak ada yang memintanya. Pasangan voice_start dan
   voice_stop sedikit lebih pelan (sekitar -25 dB) karena sering terdengar, tetapi voice_stop
   dinaikkan lagi 1,4x saat diputar (BOOST) agar bunyi menutup mikrofon terasa setara. Kalau mengganti
   berkas, samakan lagi volumenya supaya tidak ada suara yang tiba-tiba menyalak. Semuanya
   satu keluarga bel kaca lembut dalam nada D mayor, supaya terdengar satu set dengan boot.
   - success, info, warning, error → jenis notifikasi (Toaster); toast boleh memilih suara
                                     lain lewat `{ sfx: 'nama' }`, atau `{ sfx: false }` untuk senyap
   - confirm, confirm_danger       → dialog konfirmasi biasa / hapus (ConfirmHost)
   - boot                          → pembuka aplikasi (BootScreen)
   - unlock, pin_wrong             → layar kunci: PIN benar / salah (LockScreen)
   - goal_done                     → dana yang disimpan membuat tujuan tabungan tercapai (SavingsGoals)
   - voice_start, voice_stop       → mikrofon mulai / selesai mendengar (useVoice)
   - auto_logged                   → catatan cepat dari notifikasi masuk (useBalasanNotif)
   - budget_over                   → anggaran melewati batas (anggaranNotif) */
export const SFX_KINDS = [
  'success', 'info', 'warning', 'error', 'confirm', 'confirm_danger', 'boot',
  'unlock', 'pin_wrong', 'goal_done', 'voice_start', 'voice_stop', 'auto_logged', 'budget_over',
]

const BASE = import.meta.env?.BASE_URL ?? '/'
const urlOf = (kind) => `${BASE}sounds/${kind}.mp3`.replace(/\/{2,}/g, '/')
const buffers = new Map()
/* Penguatan tambahan per jenis untuk suara yang di berkasnya lebih pelan (kali). */
const BOOST = { voice_stop: 1.4 }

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
    const played = SFX_KINDS.includes(kind) ? kind : 'info'
    load(played).then((buf) => {
      const src = c.createBufferSource()
      src.buffer = buf
      const gain = c.createGain()
      /* Penguatan dan pembatasan puncak dilakukan di `output`; BOOST menambah untuk jenis tertentu. */
      gain.gain.value = sfxVolume() / 100 * (BOOST[played] ?? 1)
      src.connect(gain).connect(output(c))
      src.start()
    }).catch(() => {})
  } catch { /* perangkat tidak mendukung audio */ }
}
