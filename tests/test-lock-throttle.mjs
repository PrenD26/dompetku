/* Uji batas percobaan PIN: hitungan salah tersimpan di perangkat, jeda naik tiap putaran,
   dan PIN benar / PIN baru mengosongkan hitungan. localStorage dipalsukan di memori. */

import assert from 'node:assert/strict'

const store = new Map()
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)) },
  removeItem: (k) => { store.delete(k) },
}

const {
  failOutcome, recordFail, lockWait, clearFails, tryPin, setPin, removeLock, waitText, WAITS_S, TRIES_PER_ROUND,
} = await import('../src/lib/auth/lock.js')

let n = 0
const check = async (name, fn) => { store.clear(); await fn(); n += 1; console.log('ok', name) }
const UID = 'u1'
const T0 = 1_700_000_000_000

await check('sisa percobaan turun satu demi satu', () => {
  assert.deepEqual(failOutcome(1), { waitS: 0, left: 4 })
  assert.deepEqual(failOutcome(4), { waitS: 0, left: 1 })
})

await check('putaran penuh memberi jeda, lalu jeda naik', () => {
  assert.equal(failOutcome(5).waitS, WAITS_S[0])
  assert.equal(failOutcome(10).waitS, WAITS_S[1])
  assert.equal(failOutcome(15).waitS, WAITS_S[2])
  assert.equal(failOutcome(20).waitS, WAITS_S[3])
  assert.equal(failOutcome(50).waitS, WAITS_S[3])
})

await check('jeda bertahan setelah aplikasi ditutup (dibaca dari penyimpanan)', () => {
  for (let i = 0; i < TRIES_PER_ROUND; i++) recordFail(UID, T0)
  assert.equal(lockWait(UID, T0), 30)
  assert.equal(lockWait(UID, T0 + 10_000), 20)
  assert.equal(lockWait(UID, T0 + 30_000), 0)
})

await check('jam dimundurkan tidak memperpanjang jeda melebihi batas', () => {
  for (let i = 0; i < TRIES_PER_ROUND; i++) recordFail(UID, T0)
  assert.equal(lockWait(UID, T0 - 10 * 86400_000), WAITS_S[WAITS_S.length - 1])
})

await check('hitungan per pengguna terpisah', () => {
  for (let i = 0; i < TRIES_PER_ROUND; i++) recordFail('a', T0)
  assert.equal(lockWait('a', T0), 30)
  assert.equal(lockWait('b', T0), 0)
})

await check('clearFails dan removeLock mengosongkan hitungan', () => {
  for (let i = 0; i < TRIES_PER_ROUND; i++) recordFail(UID, T0)
  clearFails(UID)
  assert.equal(lockWait(UID, T0), 0)
  for (let i = 0; i < TRIES_PER_ROUND; i++) recordFail(UID, T0)
  removeLock(UID)
  assert.equal(lockWait(UID, T0), 0)
})

await check('tryPin: salah menghitung, benar mengosongkan, jeda menolak tanpa memeriksa', async () => {
  globalThis.crypto ??= (await import('node:crypto')).webcrypto
  await setPin(UID, '1234')
  let r = await tryPin(UID, '0000', T0)
  assert.deepEqual([r.ok, r.left], [false, 4])
  r = await tryPin(UID, '1234', T0)
  assert.equal(r.ok, true)
  for (let i = 0; i < TRIES_PER_ROUND; i++) r = await tryPin(UID, '0000', T0)
  assert.equal(r.waitS, 30)
  // PIN benar pun ditolak selama jeda
  r = await tryPin(UID, '1234', T0 + 1000)
  assert.deepEqual([r.ok, r.waitS], [false, 29])
  // setelah jeda lewat, PIN benar membuka
  r = await tryPin(UID, '1234', T0 + 31_000)
  assert.equal(r.ok, true)
  assert.equal(lockWait(UID, T0 + 31_000), 0)
})

await check('setPin baru mengosongkan hitungan', async () => {
  await setPin(UID, '1234')
  for (let i = 0; i < TRIES_PER_ROUND; i++) recordFail(UID, T0)
  await setPin(UID, '4321')
  assert.equal(lockWait(UID, T0), 0)
})

await check('teks jeda', () => {
  assert.equal(waitText(30), '30 detik')
  assert.equal(waitText(120), '2 menit')
  assert.equal(waitText(1800), '30 menit')
})

console.log(`\n${n} uji lulus`)
