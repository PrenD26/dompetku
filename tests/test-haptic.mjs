/* Getar: kosakata pola, sakelar, jeda antar-getaran, dan deteksi pesan galat.
   Jalankan: `node tests/test-haptic.mjs` */
import assert from 'node:assert/strict'

let n = 0
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }

/* Penyimpanan palsu + navigator palsu (Node tidak punya keduanya yang bisa diatur). */
const store = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
})
const calls = []
let supported = true
Object.defineProperty(globalThis, 'navigator', {
  configurable: true,
  get: () => (supported ? { vibrate: (p) => { calls.push(p); return true } } : {}),
})
let clock = 1000
Date.now = () => clock

const { haptic, buzz, setHaptic, hapticOn, PATTERNS } = await import('../src/lib/view/haptic.js')
const { alertAppeared } = await import('../src/lib/view/hapticAlerts.js')

/* kosakata */
for (const k of ['tick', 'tap', 'select', 'press', 'heavy', 'info', 'success', 'warning', 'error']) {
  assert.ok(Object.hasOwn(PATTERNS, k), `pola ${k} ada`); n += 1
}
assert.ok(PATTERNS.tick < PATTERNS.tap && PATTERNS.tap < PATTERNS.press && PATTERNS.press < PATTERNS.heavy, 'tingkat kekuatan naik'); n += 1
assert.ok(Array.isArray(PATTERNS.error) && PATTERNS.error.length > PATTERNS.success.length, 'galat terasa beda dari sukses'); n += 1

/* memanggil pola sesuai maksud */
eq(haptic('success'), true); eq(calls.at(-1), PATTERNS.success)
clock += 100
haptic('error'); eq(calls.at(-1), PATTERNS.error)
clock += 100
haptic('tidak-ada'); eq(calls.at(-1), PATTERNS.tap, 'jenis tak dikenal jatuh ke tap')
clock += 100
haptic('toString'); eq(calls.at(-1), PATTERNS.tap, 'nama bawaan Object bukan pola')
clock += 100
haptic(); eq(calls.at(-1), PATTERNS.tap, 'tanpa argumen = tap')

/* dua getaran berdekatan menyatu */
const before = calls.length
clock += 100
eq(haptic('tick'), true)
clock += 10
eq(haptic('tick'), false, 'terlalu dekat → dilewati')
clock += 40
eq(haptic('tick'), true, 'lewat jeda → jalan lagi')
eq(calls.length, before + 2)

/* sakelar */
setHaptic(false)
eq(hapticOn(), false)
clock += 100
const off = calls.length
eq(haptic('success'), false); eq(buzz(20), false); eq(calls.length, off, 'sakelar mati = tidak bergetar')
setHaptic(true)
eq(hapticOn(), true)
clock += 100
eq(haptic('success'), true)

/* perangkat tanpa vibrate (iPhone) diam tanpa galat */
supported = false
clock += 100
eq(haptic('success'), false)
supported = true

/* deteksi pesan galat dari catatan mutasi */
const el = (over = {}) => ({
  nodeType: 1, textContent: '', matches: () => false, querySelectorAll: () => [], closest: () => null, ...over,
})
const alertBox = (text) => el({ matches: (s) => s === '[role="alert"]', textContent: text })

eq(alertAppeared([{ type: 'childList', addedNodes: [alertBox('Nominal harus lebih dari 0')], target: el() }]), true, 'alert baru bergetar')
eq(alertAppeared([{ type: 'childList', addedNodes: [alertBox('  ')], target: el() }]), false, 'alert kosong tidak')
eq(alertAppeared([{ type: 'childList', addedNodes: [el({ querySelectorAll: () => [alertBox('Gagal')] })], target: el() }]), true, 'alert di dalam node baru')
eq(alertAppeared([{ type: 'childList', addedNodes: [el({ textContent: 'halo' })], target: el() }]), false, 'node biasa tidak')
eq(alertAppeared([{ type: 'childList', addedNodes: [{ nodeType: 3 }], target: el({ closest: () => alertBox('PIN salah') }) }]), true, 'teks baru di dalam alert')
eq(alertAppeared([{ type: 'characterData', target: { parentElement: el({ closest: () => alertBox('PIN salah. Sisa 3 percobaan.') }) } }]), true, 'teks alert berganti')
eq(alertAppeared([{ type: 'characterData', target: { parentElement: el({ closest: () => alertBox(' ') }) } }]), false, 'alert dikosongkan tidak bergetar')
eq(alertAppeared([{ type: 'childList', addedNodes: [], target: el() }]), false, 'tanpa node baru')
eq(alertAppeared([]), false)

console.log(`OK — ${n} pemeriksaan`)
