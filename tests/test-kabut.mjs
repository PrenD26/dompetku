/* Kabut & gelombang Avara AI (VoiceMist) dan tautan aksi pada toast unduhan.
   Jalankan: `npm run test:kabut` */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

let n = 0
const ok = (v, msg) => { assert.ok(v, msg); n += 1 }
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const readCss = () => {
  const load = (name) => read('src/styles/' + name).replace(/@import\s+'\.\/([^']+)';/g, (_, f) => load(f))
  return load('index.css')
}

/* ── VoiceMist: gelombang tepi, gelombang kabut, dan gumpalan berpegas ── */
const mist = read('src/components/ui/VoiceMist.jsx')
ok(mist.includes("EDGES = ['top', 'right', 'bottom', 'left']"), 'gelombang tepi harus mengelilingi keempat sisi')
ok(mist.includes('ai-wave-track') && mist.includes('ai-mist-swell-track') && mist.includes('ai-mist-blob'),
  'tiga lapis hiasan kabut harus ada')
ok((mist.match(/cls: 'is-/g) ?? []).length >= 6, 'gumpalan kabut diperbanyak supaya gelombang lebih cair')
ok(mist.includes('states.current') && mist.includes('(goal - s.x) * b.k') && mist.includes('s.v * b.d'),
  'amplitudo gumpalan harus memakai pegas, bukan lerp kaku')
ok(mist.includes('paintBlob') && mist.includes('rotate(') && mist.includes('scale('),
  'gumpalan harus berubah posisi, bentuk, dan putaran')
ok(mist.includes("Math.pow(lvl, 0.78)") && mist.includes("v?.phase === 'wait'"),
  'kekuatan kabut mengikuti level suara dan tetap hidup saat menunggu mikrofon')
ok(mist.includes('running = true') && mist.includes('cancelAnimationFrame') && mist.includes('reduced()'),
  'loop berhenti saat halaman tersembunyi dan gerak Mati tidak beranimasi')
ok(mist.includes('useGerak()') && mist.includes('[running, gerak]'), 'pilihan gerak yang diganti ikut menghentikan loop')
ok(mist.includes("'--mist-lv'"), 'level kabut tetap dibagikan ke halaman untuk pendar tepi')

const ai = read('src/components/ui/AvaraAiPage.jsx')
ok(!/\{dictating && <VoiceMist/.test(ai), 'kabut tidak boleh hanya muncul saat dikte')
ok(/<VoiceMist voice=\{voice\} active=\{dictating\} busy=\{/.test(ai), 'halaman AI mengirim status dikte dan menunggu jawaban')
ok(ai.includes('running={!hidden && !closing}'), 'halaman tersembunyi menghentikan kabut')

const css = readCss()
for (const k of ['.ai-wave {', 'ai-wave-slide', '.ai-mist-swell {', '.ai-mist::after', '.ai-mist-blob.is-f']) {
  ok(css.includes(k), `gaya kabut ${k} belum ada`)
}
ok(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*\.ai-mist, \.ai-wave-track, \.ai-mist-swell-track \{ animation: none; \}/.test(css),
  'gerak dikurangi mematikan gelombang tepi dan gelombang kabut')
ok(/\.ai-mist-swell \{[^}]*var\(--mist-lv/.test(css), 'gelombang kabut ikut level suara')

/* ── Toast dengan tautan ── */
const toaster = read('src/components/ui/Toaster.jsx')
ok(toaster.includes('action.href') && toaster.includes('target="_blank"') && toaster.includes('rel="noopener noreferrer"'),
  'aksi toast harus bisa berupa tautan')
ok(toaster.includes('Browser.open') && toaster.includes('Capacitor.isNativePlatform()'),
  'di APK tautan dibuka lewat browser HP')
const apk = read('src/lib/view/apkUpdate.js')
ok((apk.match(/href: latest\.url/g) ?? []).length === 2, 'toast unduh dan gagal sama-sama memberi tautan berkas')
ok(apk.includes("id: 'apk-dl'"), 'toast unduhan memakai kunci yang sama')

console.log(`OK — ${n} pemeriksaan`)
