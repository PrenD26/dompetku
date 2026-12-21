/* Suara sistem: berkas MP3, pemetaan jenis → berkas, sakelar, dan pemasangan di UI.
   Jalankan: `node tests/test-sfx.mjs` */
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'

let n = 0
const ok = (c, msg) => { assert.ok(c, msg); n += 1 }

const store = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
})
const fetched = []
const started = []
const gains = []
globalThis.fetch = async (u) => { fetched.push(u); return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) } }
class FakeCtx {
  state = 'running'
  destination = {}
  resume() {}
  decodeAudioData = async () => ({ fake: true })
  createGain() { const g = { gain: { value: 1 }, connect() {} }; gains.push(g); return g }
  createWaveShaper() { return { connect() {}, curve: null } }
  createBufferSource() { const s = { connect: (next) => next, start: () => started.push(s) }; return s }
}
globalThis.window = { AudioContext: FakeCtx, addEventListener() {} }

const { playSfx, setSfx, sfxOn, SFX_KINDS } = await import('../src/lib/view/sfx.js')
const flush = () => new Promise((r) => setTimeout(r, 5))

/* berkas: tepat satu MP3 per jenis, bukan kosong, berkepala MP3 */
const files = readdirSync('public/sounds').filter((f) => f.endsWith('.mp3')).map((f) => f.replace('.mp3', '')).sort()
assert.deepEqual(files, [...SFX_KINDS].sort(), 'berkas di public/sounds sama dengan daftar jenis'); n += 1
for (const k of SFX_KINDS) {
  const head = readFileSync(`public/sounds/${k}.mp3`).subarray(0, 3)
  ok(head.toString('latin1') === 'ID3' || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0), `${k}.mp3 berkepala MP3`)
  ok(statSync(`public/sounds/${k}.mp3`).size < 40_000, `${k}.mp3 tetap kecil`)
}

/* pemutaran */
ok(sfxOn() === true, 'bawaan nyala')
playSfx('confirm_danger'); await flush()
assert.deepEqual(fetched, ['/sounds/confirm_danger.mp3']); n += 1
ok(started.length === 1, 'sumber diputar sekali')
playSfx('confirm_danger'); await flush()
ok(fetched.length === 1 && started.length === 2, 'berkas hanya diunduh sekali, diputar tiap kali')
playSfx('tidak-dikenal'); await flush()
ok(fetched.at(-1) === '/sounds/info.mp3', 'jenis tak dikenal memakai info')

/* volume */
store.set('avara:sfx-vol', '40')
playSfx('success'); await flush()
ok(gains.at(-1).gain.value === 0.4, 'volume pilihan dipakai')
playSfx('voice_stop'); await flush()
ok(Math.abs(gains.at(-1).gain.value - 0.56) < 1e-9, 'suara matikan mikrofon sedikit lebih keras')

/* sakelar */
setSfx(false)
const before = started.length
playSfx('success'); await flush()
ok(started.length === before, 'mati = senyap')
setSfx(true)

/* pemasangan di UI */
const src = (p) => readFileSync(p, 'utf8')
ok(/playSfx\(d\.sfx \|\| type\)/.test(src('src/components/ui/Toaster.jsx')), 'Toaster memutar suara sesuai jenis, atau pilihan toast')
ok(/d\.sfx !== false/.test(src('src/components/ui/Toaster.jsx')), 'toast boleh senyap lewat sfx: false')
ok(/playSfx\('boot'\)/.test(src('src/components/layout/BootScreen.jsx')), 'BootScreen memutar boot')
ok(/playSfx\(cur\.danger \? 'confirm_danger' : 'confirm'\)/.test(src('src/components/ui/ConfirmHost.jsx')), 'dialog konfirmasi: biasa vs berbahaya')
ok(!/createOscillator/.test(src('src/lib/view/sfx.js')), 'tidak ada lagi suara sintetis')

/* suara tambahan: tiap jenis punya pemasangan */
const lock = src('src/components/auth/LockScreen.jsx')
ok(/playSfx\('unlock'\)/.test(lock), 'layar kunci: bunyi buka')
ok((lock.match(/playSfx\('pin_wrong'\)/g) || []).length === 2, 'layar kunci: PIN salah dan PIN ulang tidak sama')
const voice = src('src/lib/view/voice.js')
ok(/playSfx\(on \? 'voice_start' : 'voice_stop'\)/.test(voice) && /\[on\]\)/.test(voice), 'mikrofon: bunyi mengikuti sesi `on`')
ok(/playSfx\('goal_done'\)/.test(src('src/components/budget/SavingsGoals.jsx')), 'tujuan tercapai')
ok(/before < goalTarget && before \+ value >= goalTarget/.test(src('src/components/budget/SavingsGoals.jsx')), 'bunyi hanya saat setoran menuntaskan tujuan')
ok(/sfx: 'budget_over'/.test(src('src/lib/view/anggaranNotif.js')), 'anggaran melewati batas')
ok(/sfx: 'auto_logged'/.test(src('src/pages/dashboard/useBalasanNotif.js')), 'catatan cepat masuk')
ok(/sfx/.test(src('src/lib/view/toast.js')), 'toast.js menjelaskan pilihan sfx')

/* Jenis baru terdaftar dan bisa diputar. */
started.length = 0
playSfx('budget_over'); await flush()
ok(fetched.at(-1) === '/sounds/budget_over.mp3' && started.length === 1, 'jenis baru bisa diputar')
ok(/mp3/.test(src('vite.config.js')), 'MP3 ikut cache offline')

console.log(`test-sfx: ${n} pengecekan lolos`)
