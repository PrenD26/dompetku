/* Uji bagian murni fitur "Catat dari notifikasi" tanpa browser dan tanpa
   Supabase: `node tests/test-notify.mjs`.

   Yang dijaga adalah kontrak yang mahal kalau salah: token harus 32 byte
   (64 hex) karena kolom `token_hash` menghitung SHA-256-nya, hash harus sama
   dengan yang dihitung Edge Function, dan alamat fungsi tidak boleh punya
   garis miring ganda. Antrean IndexedDB dan service worker diuji manual di
   Chrome Android — keduanya butuh peramban sungguhan. */

import {
  COPY_KEY, COPY_VERSION, DEVICE_KEY, NOTIFY_TAG, QUEUE_LIMIT, copyStale, isDeviceToken,
  deviceLabel, functionEndpoint, hashToken, newDeviceToken, notifySupported, permissionState,
} from '../src/lib/chat/notify.js'

let fails = 0
const check = (ok, label, got) => {
  if (ok) console.log(`ok   ${label}`)
  else { fails++; console.log(`FAIL ${label}: ${JSON.stringify(got)}`) }
}
const eq = (a, b, label) => check(JSON.stringify(a) === JSON.stringify(b), label, a)

// ---- token perangkat ----
{
  const token = newDeviceToken()
  check(isDeviceToken(token), 'token 64 hex', token)
  eq(token.length, 64, 'token 32 byte')
  check(new Set(Array.from({ length: 50 }, () => newDeviceToken())).size === 50, 'token tidak berulang')
  eq(newDeviceToken((n) => new Uint8Array(n).fill(0xab)), 'ab'.repeat(32), 'pengisi tetap untuk tes')
  eq(isDeviceToken('AB'.repeat(32)), true, 'huruf besar diterima')
  eq(isDeviceToken('ab'.repeat(31)), false, 'token pendek ditolak')
  eq(isDeviceToken('zz'.repeat(32)), false, 'bukan hex ditolak')
}

// ---- hash ----
{
  /* Vektor uji SHA-256("abc") dari FIPS 180-2. */
  eq(await hashToken('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    'hash SHA-256 sesuai vektor uji')
  const t = newDeviceToken()
  eq(await hashToken(t), await hashToken(t.toUpperCase()), 'hash sama untuk huruf besar/kecil')
  eq((await hashToken(t)).length, 64, 'hash 64 hex')
  check(/^[0-9a-f]{64}$/.test(await hashToken(t)), 'hash huruf kecil semua')
  check((await hashToken(t)) !== (await hashToken(newDeviceToken())), 'token berbeda → hash berbeda')
}

// ---- alamat fungsi ----
{
  eq(functionEndpoint('https://abc.supabase.co'), 'https://abc.supabase.co/functions/v1/catat-cepat',
    'alamat fungsi disusun')
  eq(functionEndpoint('https://abc.supabase.co/'), 'https://abc.supabase.co/functions/v1/catat-cepat',
    'garis miring di akhir dibuang')
  eq(functionEndpoint(''), '', 'tanpa env tidak ada alamat')
  eq(functionEndpoint(undefined), '', 'undefined tidak melempar')
  check(!functionEndpoint('https://abc.supabase.co//').includes('//functions'), 'tidak ada garis miring ganda')
}

// ---- label perangkat ----
{
  eq(deviceLabel('Mozilla/5.0 (Linux; Android 14) Chrome/132.0.0.0 Mobile Safari/537.36'),
    'Chrome · Android', 'Chrome Android')
  eq(deviceLabel('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/132.0.0.0 Safari/537.36'),
    'Chrome', 'Chrome desktop')
  eq(deviceLabel('Mozilla/5.0 (Linux; Android 14) EdgA/132.0.0.0'), 'Edge · Android', 'Edge Android')
  eq(deviceLabel(''), 'Peramban', 'UA kosong tetap punya label')
}

// ---- batas & lingkungan ----
{
  eq(DEVICE_KEY, 'device', 'kunci perangkat stabil (dibaca service worker)')
  eq(NOTIFY_TAG, 'avara-catat', 'tag notifikasi stabil')
  eq(QUEUE_LIMIT > 0, true, 'antrean punya batas')
  eq(notifySupported(), false, 'tanpa window dianggap tidak didukung')
  eq(permissionState(), 'unsupported', 'status izin aman di Node')
}

// ---- penanda versi isi notifikasi ----
{
  /* Node tidak punya localStorage: tanpa penanda, notifikasi dianggap stale
     supaya perangkat yang baru diperbarui langsung mengganti notifikasi lama. */
  eq(copyStale(), true, 'tanpa penyimpanan dianggap perlu refresh')
  const store = new Map([[COPY_KEY, COPY_VERSION]])
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, String(v)),
  }
  eq(copyStale(), false, 'versi yang sama tidak memaksa refresh')
  store.set(COPY_KEY, 'lama')
  eq(copyStale(), true, 'versi berbeda memaksa refresh')
  delete globalThis.localStorage
}

if (fails > 0) {
  console.log(`\n${fails} pemeriksaan gagal`)
  process.exit(1)
}
console.log('semua pemeriksaan lolos')
