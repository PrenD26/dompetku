/* Kunci aplikasi: PIN 4 angka.

   Batas keamanan yang disengaja: ini kunci TAMPILAN, bukan enkripsi. Data tetap
   ada di Supabase (akun pengguna) dan cache IndexedDB di HP ini; siapa pun yang
   memegang perangkat dan membuka devtools tetap bisa membaca cache itu. Yang
   dilindungi: orang yang meminjam HP sebentar dan membuka aplikasi.

   Konfigurasi disimpan per pengguna dan per perangkat di localStorage, tidak
   ikut tersinkron ke akun. PIN tidak pernah disimpan mentah — hanya hash
   PBKDF2-SHA256 (150.000 iterasi) + salt acak 16 byte. */

const key = (uid) => `avara:lock:${uid}`
const ITER = 150000
const SALT = 16

/** Panjang PIN yang dipakai untuk PIN baru. */
export const PIN_LEN = 4
/* Konfigurasi versi lama tidak menyimpan `len` dan selalu 6 angka. Konfigurasi
   semacam itu tetap bisa dibuka sekali (lihat LockScreen), lalu diganti PIN 4. */
const LEGACY_LEN = 6

/* Niat "lupa PIN" yang dibuat di layar kunci dan diselesaikan setelah pengguna
   mengeklik tautan pemulihan dari email. Umur pendek dan terikat uid supaya
   tautan lama tidak bisa menghapus PIN di lain waktu. */
const RECOVER_KEY = 'avara:pin-recovery'
const RECOVER_TTL_MS = 15 * 60_000

/** Aplikasi minta PIN lagi setelah sekian lama di latar belakang. */
export const LOCK_AFTER_MS = 60_000

/* Batas percobaan PIN. Hitungan salah disimpan di perangkat (bukan di state layar),
   jadi menutup lalu membuka aplikasi tidak mengembalikan percobaan. Tiap
   TRIES_PER_ROUND salah berturut-turut, jedanya naik mengikuti WAITS_S dan
   jeda terakhir terus dipakai. PIN benar atau PIN baru mengosongkan hitungan. */
export const TRIES_PER_ROUND = 5
export const WAITS_S = [30, 120, 600, 1800]
const failKey = (uid) => `avara:lock-fail:${uid}`

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)))
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

const read = (uid) => {
  try { return JSON.parse(localStorage.getItem(key(uid))) } catch { return null }
}
const write = (uid, v) => {
  try { localStorage.setItem(key(uid), JSON.stringify(v)) } catch { /* penyimpanan penuh */ }
}

export const hasPin = (uid) => !!read(uid)?.hash

const readFail = (uid) => {
  let v = null
  try { v = JSON.parse(localStorage.getItem(failKey(uid))) } catch { /* abaikan */ }
  return { fails: Math.max(0, Math.floor(Number(v?.fails) || 0)), until: Number(v?.until) || 0 }
}
const writeFail = (uid, v) => {
  try { localStorage.setItem(failKey(uid), JSON.stringify(v)) } catch { /* penyimpanan penuh */ }
}

/** Murni: dari jumlah salah berturut-turut → { waitS, left }. `waitS` > 0 hanya saat putaran baru saja penuh. */
export function failOutcome(fails) {
  const n = Math.max(0, Math.floor(Number(fails) || 0))
  if (n > 0 && n % TRIES_PER_ROUND === 0) {
    const round = n / TRIES_PER_ROUND
    return { waitS: WAITS_S[Math.min(round, WAITS_S.length) - 1], left: 0 }
  }
  return { waitS: 0, left: TRIES_PER_ROUND - (n % TRIES_PER_ROUND) }
}

/** Sisa jeda dalam detik (0 = boleh mencoba). Jam perangkat yang dimundurkan tidak bisa memperpanjang jeda melebihi batas terakhir. */
export function lockWait(uid, now = Date.now()) {
  const { until } = readFail(uid)
  const max = WAITS_S[WAITS_S.length - 1] * 1000
  const left = Math.min(until - now, max)
  return left > 0 ? Math.ceil(left / 1000) : 0
}

/** Catat satu PIN salah → { waitS, left }. */
export function recordFail(uid, now = Date.now()) {
  const { fails } = readFail(uid)
  const next = fails + 1
  const out = failOutcome(next)
  writeFail(uid, { fails: next, until: out.waitS > 0 ? now + out.waitS * 1000 : 0 })
  return out
}

/* ---- Sidik jari (hanya APK; lihat lib/view/bioNative.js) ----
   Sidik jari hanya jalan pintas pengganti mengetik PIN, jadi tingkat keamanannya sama dengan PIN (kunci tampilan).
   Disimpan terpisah dari konfigurasi PIN supaya ganti PIN tidak mematikannya. `pin: true` = PIN wajib dulu
   (sidik jari gagal berulang kali); dibersihkan begitu PIN yang benar dimasukkan. */
export const BIO_MAX_GAGAL = 3
const bioKey = (uid) => `avara:lock-bio:${uid}`
const readBio = (uid) => {
  try { const v = JSON.parse(localStorage.getItem(bioKey(uid))); return { on: !!v?.on, pin: !!v?.pin } } catch { return { on: false, pin: false } }
}
const writeBio = (uid, v) => {
  try { localStorage.setItem(bioKey(uid), JSON.stringify(v)) } catch { /* penyimpanan penuh */ }
}
export const bioOn = (uid) => readBio(uid).on
/** Sidik jari menyala tetapi sedang diblokir sampai PIN benar dimasukkan. */
export const bioBlocked = (uid) => readBio(uid).on && readBio(uid).pin
export const setBio = (uid, on) => writeBio(uid, { on: !!on, pin: false })
/** Wajibkan PIN dulu (sidik jari terkunci atau gagal berulang). Tidak berpengaruh bila sidik jari mati. */
export function bioNeedPin(uid) {
  const b = readBio(uid)
  if (b.on) writeBio(uid, { on: true, pin: true })
}
export function bioClearNeedPin(uid) {
  const b = readBio(uid)
  if (b.pin) writeBio(uid, { on: b.on, pin: false })
}

export function clearFails(uid) {
  try { localStorage.removeItem(failKey(uid)) } catch { /* abaikan */ }
}

/** "30 detik", "2 menit". */
export const waitText = (s) => (s < 60 ? `${s} detik` : `${Math.ceil(s / 60)} menit`)

/** Panjang PIN yang tersimpan di perangkat ini (6 untuk konfigurasi lama). */
export const pinLength = (uid) => read(uid)?.len ?? LEGACY_LEN

/** { enabled } untuk ditampilkan di pengaturan tanpa membocorkan hash. */
export function lockInfo(uid) {
  return { enabled: !!read(uid)?.hash }
}

async function derive(pin, salt, iter) {
  if (!crypto?.subtle) throw new Error('PIN butuh koneksi aman (HTTPS atau localhost).')
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  return crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, 256)
}

/* Perbandingan waktu-tetap: jangan berhenti di karakter pertama yang beda. */
function same(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return d === 0
}

/** Simpan PIN baru (4 angka), menimpa seluruh konfigurasi lama. */
export async function setPin(uid, pin) {
  const salt = crypto.getRandomValues(new Uint8Array(SALT))
  const hash = await derive(pin, salt, ITER)
  /* PIN baru membatalkan niat pemulihan tautan yang mungkin masih menggantung,
     supaya tautan lama tidak menghapus PIN yang baru dibuat. */
  clearRecoveryIntent()
  clearFails(uid)
  write(uid, {
    v: 1,
    len: PIN_LEN,
    iter: ITER,
    salt: b64(salt),
    hash: b64(hash),
    at: Date.now(),
  })
}

export async function verifyPin(uid, pin) {
  const c = read(uid)
  if (!c?.salt || !c?.hash) return false
  try {
    const hash = b64(await derive(pin, unb64(c.salt), c.iter || ITER))
    return same(hash, c.hash)
  } catch {
    return false
  }
}

/* Periksa PIN dengan batas percobaan. Selama masa jeda PIN tidak diperiksa sama sekali,
   jadi menebak tidak ada gunanya. → { ok, waitS, left }. */
export async function tryPin(uid, pin, now = Date.now()) {
  const waiting = lockWait(uid, now)
  if (waiting > 0) return { ok: false, waitS: waiting, left: 0 }
  if (await verifyPin(uid, pin)) {
    clearFails(uid)
    bioClearNeedPin(uid)
    return { ok: true, waitS: 0, left: TRIES_PER_ROUND }
  }
  const out = recordFail(uid, now)
  return { ok: false, ...out }
}

/** Matikan kunci sekaligus buang seluruh konfigurasinya. */
export function removeLock(uid) {
  try { localStorage.removeItem(key(uid)) } catch { /* abaikan */ }
  try { localStorage.removeItem(bioKey(uid)) } catch { /* abaikan */ }
  clearFails(uid)
}

// ---- Pemulihan "lupa PIN" lewat tautan email ----

/** Catat bahwa tautan pemulihan sedang dikirim untuk uid ini. */
export function setRecoveryIntent(uid) {
  try {
    localStorage.setItem(RECOVER_KEY, JSON.stringify({ uid, at: Date.now() }))
  } catch { /* penyimpanan penuh */ }
}

/** Ambil niat pemulihan jika masih berlaku untuk uid ini; selalu dibersihkan. */
export function takeRecoveryIntent(uid) {
  try {
    const raw = localStorage.getItem(RECOVER_KEY)
    if (!raw) return false
    localStorage.removeItem(RECOVER_KEY)
    const v = JSON.parse(raw)
    return v?.uid === uid && Date.now() - (v.at || 0) < RECOVER_TTL_MS
  } catch {
    return false
  }
}

/** Batalkan niat pemulihan (mis. pengguna menutup layar kunci). */
export function clearRecoveryIntent() {
  try { localStorage.removeItem(RECOVER_KEY) } catch { /* abaikan */ }
}
