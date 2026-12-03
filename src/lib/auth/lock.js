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

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)))
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

const read = (uid) => {
  try { return JSON.parse(localStorage.getItem(key(uid))) } catch { return null }
}
const write = (uid, v) => {
  try { localStorage.setItem(key(uid), JSON.stringify(v)) } catch { /* penyimpanan penuh */ }
}

export const hasPin = (uid) => !!read(uid)?.hash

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

/** Matikan kunci sekaligus buang seluruh konfigurasinya. */
export function removeLock(uid) {
  try { localStorage.removeItem(key(uid)) } catch { /* abaikan */ }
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
