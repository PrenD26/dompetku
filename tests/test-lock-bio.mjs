/* Sidik jari di kunci aplikasi tanpa browser: `node tests/test-lock-bio.mjs`
   Yang diuji hanya status di perangkat (menyala, diblokir sampai PIN benar). Dialog sidik jarinya sendiri
   milik Android (BiometricPrompt) dan hanya bisa diuji di HP. localStorage dipalsukan di memori. */
import assert from 'node:assert/strict'

const store = new Map()
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)) },
  removeItem: (k) => { store.delete(k) },
}

const { bioOn, bioBlocked, setBio, bioNeedPin, bioClearNeedPin, setPin, tryPin, removeLock, BIO_MAX_GAGAL } =
  await import('../src/lib/auth/lock.js')

let n = 0
const check = async (name, fn) => { store.clear(); await fn(); n += 1; console.log('ok', name) }
const UID = 'u1'

await check('bawaan mati dan tidak diblokir', () => {
  assert.equal(bioOn(UID), false)
  assert.equal(bioBlocked(UID), false)
})

await check('menyalakan dan mematikan', () => {
  setBio(UID, true)
  assert.equal(bioOn(UID), true)
  setBio(UID, false)
  assert.equal(bioOn(UID), false)
})

await check('toleransi gagal tiga kali', () => {
  assert.equal(BIO_MAX_GAGAL, 3)
})

await check('gagal berulang memblokir sampai PIN benar', async () => {
  await setPin(UID, '1234')
  setBio(UID, true)
  bioNeedPin(UID)
  assert.equal(bioBlocked(UID), true)
  assert.equal(bioOn(UID), true)
  const salah = await tryPin(UID, '0000')
  assert.equal(salah.ok, false)
  assert.equal(bioBlocked(UID), true) // PIN salah tidak membuka blokir
  const benar = await tryPin(UID, '1234')
  assert.equal(benar.ok, true)
  assert.equal(bioBlocked(UID), false)
  assert.equal(bioOn(UID), true) // tetap menyala
})

await check('memblokir saat sidik jari mati tidak menyalakannya', () => {
  bioNeedPin(UID)
  assert.equal(bioOn(UID), false)
  assert.equal(bioBlocked(UID), false)
})

await check('ganti PIN tidak mematikan sidik jari, hapus kunci mematikannya', async () => {
  await setPin(UID, '1234')
  setBio(UID, true)
  await setPin(UID, '5678')
  assert.equal(bioOn(UID), true)
  removeLock(UID)
  assert.equal(bioOn(UID), false)
})

await check('bioClearNeedPin aman dipanggil saat tidak ada blokir', () => {
  bioClearNeedPin(UID)
  assert.equal(bioBlocked(UID), false)
})

console.log(`${n} tes lolos`)
