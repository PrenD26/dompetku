/* Modal pembaruan: penundaan "Ingatkan nanti", pengambilan version.json, dan animasi tutup menu +.
   Jalankan: `node tests/test-update.mjs` */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

let n = 0
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }
const ok = (v, msg) => { assert.ok(v, msg); n += 1 }

/* localStorage tiruan (Node tidak punya) */
const store = new Map()
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)) },
  removeItem: (k) => { store.delete(k) },
}
const { isSnoozed, snoozeUpdate, clearSnooze, fetchUpdateInfo, SNOOZE_MS, requestUpdateModal, onUpdateModalRequest } = await import('../src/lib/view/pwa.js')

/* ── penundaan ── */
const T = 1_000_000
eq(isSnoozed('1.0.9', T), false, 'belum pernah ditunda')
snoozeUpdate('1.0.9', T)
eq(isSnoozed('1.0.9', T + 1000), true, 'build yang sama tertunda')
eq(isSnoozed('1.0.9', T + SNOOZE_MS - 1), true, 'tertunda sampai jeda habis')
eq(isSnoozed('1.0.9', T + SNOOZE_MS + 1), false, 'jeda habis → muncul lagi')
eq(isSnoozed('1.1.0', T + 1000), false, 'build LEBIH BARU muncul segera walau masih dalam jeda')
eq(isSnoozed(undefined, T + 1000), true, 'info build gagal dimuat → ikut penundaan')
clearSnooze()
eq(isSnoozed('1.0.9', T + 1000), false, 'pemeriksaan manual menghapus penundaan')
store.set('avara:update-snooze', '{rusak')
eq(isSnoozed('1.0.9', T), false, 'data rusak tidak membuat error')
eq(SNOOZE_MS, 6 * 60 * 60 * 1000, 'jeda 6 jam')

/* ── version.json ── */
const realFetch = globalThis.fetch
const reply = (body, status = 200) => async () => ({ ok: status === 200, status, json: async () => body })
globalThis.fetch = reply({ version: '1.0.9', releases: [{ version: '1.0.9', groups: [] }] })
eq(await fetchUpdateInfo(), { version: '1.0.9', releases: [{ version: '1.0.9', groups: [] }] })
globalThis.fetch = reply({ version: '1.0.9' })
eq(await fetchUpdateInfo(), { version: '1.0.9', releases: [] }, 'tanpa daftar rilis')
globalThis.fetch = reply({ nama: 'x' })
eq(await fetchUpdateInfo(), null, 'bentuk tidak dikenal')
globalThis.fetch = reply({}, 404)
eq(await fetchUpdateInfo(), null, 'HTTP gagal')
globalThis.fetch = async () => { throw new TypeError('offline') }
eq(await fetchUpdateInfo(), null, 'offline')
globalThis.fetch = async () => ({ ok: true, json: async () => { throw new SyntaxError('bukan JSON (index.html)') } })
eq(await fetchUpdateInfo(), null, 'berkas lama: rewrite ke index.html')
let sawUrl = ''
globalThis.fetch = async (u, o) => { sawUrl = `${u}|${o.cache}`; return { ok: true, json: async () => ({ version: '1.0.9' }) } }
await fetchUpdateInfo()
ok(/^\/version\.json\?t=\d+\|no-store$/.test(sawUrl), 'selalu ke jaringan, tanpa cache')
globalThis.fetch = realFetch

/* ── membuka modal atas permintaan (baris pembaruan di Profil) ── */
let asked = 0
const off = onUpdateModalRequest(() => { asked += 1 })
snoozeUpdate('1.1.5', T)
requestUpdateModal()
eq(asked, 1, 'permintaan sampai ke pelanggan')
eq(isSnoozed('1.1.5', T + 1000), false, 'permintaan manual membatalkan penundaan')
off()
requestUpdateModal()
eq(asked, 1, 'berhenti berlangganan = tidak dipanggil lagi')

/* ── animasi tutup menu tombol + (pemeriksaan sumber, sama gaya test-oneui) ── */
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const dock = read('src/components/layout/Dock.jsx')
const css = read('src/styles/navigasi.css')
ok(dock.includes('useHeldPanel(open'), 'Dock menahan menu selama animasi tutup')
ok(dock.includes('is-out'), 'pilihan diberi kelas keluar saat menutup')
ok(/\.fab-item\.is-out\s*\{[^}]*fab-item-out/.test(css), 'CSS animasi keluar ada')
ok(/@keyframes fab-item-out/.test(css), 'keyframes keluar ada')
ok(/prefers-reduced-motion: reduce\)\s*\{[^}]*\.fab-item\.is-out\s*\{\s*animation: none/.test(css.replace(/\r\n/g, '\n')) || /\.fab-item, \.fab-item\.is-out \{ animation: none/.test(css), 'gerak minim mematikan animasi keluar')

/* ── back perangkat menutup lapisan, bukan aplikasi ── */
const updatePrompt = read('src/components/layout/UpdatePrompt.jsx')
const hist = read('src/lib/view/history.js')
ok(updatePrompt.includes('useViewLayer(want'), 'modal pembaruan punya lapisan riwayat')
ok(updatePrompt.includes('useViewLayer(all'), 'catatan perubahan punya lapisan riwayat')
ok(hist.includes("'upd', 'updcl'"), 'kunci lapisan baru dibersihkan saat aplikasi mulai')
const changelog = read('src/components/settings/ChangelogSheet.jsx')
ok(changelog.includes('afterBack(requestUpdateModal)'), 'modal pembaruan menunggu back lembar selesai')

console.log(`OK — ${n} pemeriksaan`)
