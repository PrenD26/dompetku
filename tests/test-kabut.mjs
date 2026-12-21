/* Kabut & gelombang Avara AI (VoiceMist), penyelesaian status bar APK, dan gerak toast.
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
ok(mist.includes('useGerak()') && mist.includes('[running, ready, gerak]'), 'pilihan gerak yang diganti ikut menghentikan loop')
ok(mist.includes("'--mist-lv'"), 'level kabut tetap dibagikan ke halaman untuk pendar tepi')

const ai = read('src/components/ui/AvaraAiPage.jsx')
ok(!/\{dictating && <VoiceMist/.test(ai), 'kabut tidak boleh hanya muncul saat dikte')
ok(/<VoiceMist voice=\{voice\} active=\{dictating\} busy=\{/.test(ai), 'halaman AI mengirim status dikte dan menunggu jawaban')
ok(ai.includes('running={!hidden && !closing}'), 'halaman tersembunyi menghentikan kabut')
ok(ai.includes('ready={settled}') && ai.includes('onAnimationEnd={(e) =>'), 'kabut berat menunggu halaman selesai naik')
ok(mist.includes('ready = true') && mist.includes('if (!running || !ready) return clear') && mist.includes('{ready && ('),
  'pita tepi langsung tampil; kabut dan loop baru hidup saat ready')
ok(mist.includes('el.style.setProperty(\'--mist-lv\', v)') && mist.includes('forceHost || ar.current'), 'level kabut ditulis ke elemen kabut, induk hanya selama dikte')
ok(!/\.ai-mist::after \{[^}]*calc\(28px/.test(readCss()), 'bayangan tepi kabut berukuran tetap (tidak mencat ulang tiap frame)')

const css = readCss()
for (const k of ['.ai-wave {', 'ai-wave-slide', '.ai-mist-swell {', '.ai-mist::after', '.ai-mist-blob.is-f']) {
  ok(css.includes(k), `gaya kabut ${k} belum ada`)
}
ok(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*\.ai-wave, \.ai-wave-track, \.ai-mist-swell-track \{ animation: none; \}/.test(css),
  'gerak dikurangi mematikan gelombang tepi dan gelombang kabut')
ok(!/\.ai-mist \{[^}]*animation: ai-mist-in/.test(css)
  && !css.includes('ai-wave-in-')
  && !/\.ai-wave \{[^}]*animation:/.test(css),
  'gelombang tepi langsung tampil bersama gerak halaman, bukan masuk dari tepi')
ok(/\.ai-mist-swell \{[^}]*var\(--mist-lv/.test(css), 'gelombang kabut ikut level suara')

/* ── Status bar APK ikut tertutup overlay & header AI tidak terpotong ── */
const widget = read('src/styles/widget.css')
ok(/html\.native:has\(:is\(\.scrim, \.scrim-sheet, \.scrim-dialog, \.sheet-blur\)\) body::before \{\s*display: none;\s*\}/.test(widget),
  'pita status bar APK dilepas selama overlay layar penuh tampil supaya blur/dim ikut ke atas')
ok(widget.includes("html.native:has([data-boot]) body::before { display: none; }"), 'layar pembuka tetap melepas pita status bar')
ok(/@media \(max-width: 1023px\) \{\s*html\.native:has\(\.ai-page:not\(\.hidden\)\) body::before \{ display: none; \}\s*\}/.test(widget),
  'halaman Avara AI penuh di HP melepas pita status bar supaya latar dan gelombang atasnya terlihat')
ok(ai.includes('ai-safe-top') && !ai.includes('pt-[max(0.25rem,env(safe-area-inset-top))]'),
  'header Avara AI memakai padding aman status bar dari variabel Capacitor')
ok(ai.includes('ai-safe-bottom') && !ai.includes('pb-[max(0.75rem,env(safe-area-inset-bottom))]'),
  'kolom bawah Avara AI memakai padding aman bilah gestur')
ok(/\.ai-safe-top \{[^}]*padding-top: max\(\.25rem, var\(--safe-area-inset-top, env\(safe-area-inset-top, 0px\)\)\)/.test(css)
  && /\.ai-safe-bottom \{[^}]*padding-bottom: max\(\.75rem, var\(--safe-area-inset-bottom, env\(safe-area-inset-bottom, 0px\)\)\)/.test(css),
  'padding aman Avara AI membaca --safe-area-inset-* lebih dulu lalu env() sebagai cadangan')
ok(/@keyframes ai-page-in \{\s*from \{ transform: translate3d\(0, 100%, 0\); \}\s*to \{ transform: none; \}\s*\}/.test(css)
  && /@keyframes ai-page-out \{\s*from \{ transform: none; \}\s*to \{ transform: translate3d\(0, 100%, 0\); \}\s*\}/.test(css),
  'halaman Avara AI naik dari bawah layar saat dibuka dan turun saat ditutup seperti panel Catat')
ok(/\.ai-page-in \{ animation: ai-page-in \.36s cubic-bezier\(\.16, 1, \.3, 1\) backwards; \}/.test(css)
  && /\.ai-page-out \{ animation: ai-page-out \.3s cubic-bezier\(\.4, 0, \.2, 1\) forwards; \}/.test(css),
  'durasi buka/tutup Avara AI sama dengan panel Catat')
const voiceUi = read('src/pages/dashboard/useVoiceUi.js')
ok(voiceUi.includes('useHeldPanel(aiPage || null, () => (reduced() ? 0 : 320))'),
  'halaman Avara AI ditahan selama animasi turunnya')
ok(voiceUi.includes("if (to === 'lanjut')") && voiceUi.includes('const full = joinDraft(askText, t)')
  && voiceUi.includes('if (full) sendAsk(full)'),
  'dikte di halaman Avara AI langsung mengirim setelah diam')
ok(ai.includes('Diam sebentar untuk mengirim') && ai.includes('h-5 pb-2 text-center')
  && /\{dictating \? 'Diam sebentar untuk mengirim' : ''\}/.test(ai),
  'petunjuk dikte punya slot tinggi tetap sehingga isi tidak naik saat muncul')
const askBar = read('src/components/ui/AskBar.jsx')
ok(askBar.includes('<Icon name="send" size={22} />') && !askBar.includes('arrow-up'),
  'tombol kirim memakai ikon pesawat kertas')
ok(read('src/components/ui/Icon.jsx').includes("send-fill.svg?raw") && /\bsend: G\(m_send\)/.test(read('src/components/ui/Icon.jsx')),
  'ikon kirim pesawat kertas terdaftar di Icon.jsx')

/* ── Gerak toast lebih cair: kilau, tetesan memantul, isi naik, tukar berpegas ── */
const toaster = read('src/components/ui/Toaster.jsx')
const snackbar = read('src/styles/snackbar.css')
ok(toaster.includes('snack-sheen') && /key=\{`sheen-\$\{t\.v\}`\}/.test(toaster),
  'kartu toast punya lapisan kilau yang ikut versi isi')
ok(/\.snack-sheen \{[^}]*position: absolute;[^}]*border-radius: inherit;[^}]*overflow: hidden;/.test(snackbar)
  && !/\.snack \{[^}]*overflow: hidden;/.test(snackbar),
  'kilau dipotong pembungkusnya sendiri, bukan overflow kartu (agar lencana ikon tidak terpotong)')
ok(snackbar.includes('@keyframes snack-sheen') && /\.snack-sheen::before \{[^}]*animation: snack-sheen/.test(snackbar),
  'kilau menyapu kartu setelah tetesan mendarat')
ok(/@keyframes toast-drip-in[\s\S]*83%\s*\{ transform: scale\(1\.032, \.972\)/.test(snackbar),
  'tetesan mendarat dengan pantulan bentuk cair')
ok(/@keyframes toast-kids-in[\s\S]*70% \{ opacity: 0; translate: 0 5px; \}/.test(snackbar),
  'isi toast naik sedikit setelah tetesan mendarat')
ok(/@keyframes snack-swap \{ from \{[^}]*translate: 0 10px;[^}]*scale: \.98;/.test(snackbar)
  && /animation: snack-swap \.28s cubic-bezier\(\.2, \.85, \.25, 1\.12\)/.test(snackbar),
  'isi pengganti muncul dengan pantulan')
ok(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*\.snack-sheen::before \{ animation: none; opacity: 0; \}/.test(snackbar),
  'kilau dan gerak tambahan mati saat gerak dikurangi')

/* ── Toast dengan tautan ── */
ok(toaster.includes('action.href') && toaster.includes('target="_blank"') && toaster.includes('rel="noopener noreferrer"'),
  'aksi toast harus bisa berupa tautan')
ok(toaster.includes('Browser.open') && toaster.includes('Capacitor.isNativePlatform()'),
  'di APK tautan dibuka lewat browser HP')
const apk = read('src/lib/view/apkUpdate.js')
ok((apk.match(/href: latest\.url/g) ?? []).length === 2, 'toast unduh dan gagal sama-sama memberi tautan berkas')
ok(apk.includes("id: 'apk-dl'"), 'toast unduhan memakai kunci yang sama')

/* ── Gelembung percakapan Avara AI masuk dengan gerak ── */
const aiPage = read('src/components/ui/AvaraAiPage.jsx')
const aiCss = readCss()
ok(aiCss.includes('.ai-msg-user {') && aiCss.includes('.ai-msg-ai {') && aiCss.includes('.ai-chips-in {'),
  'gelembung pertanyaan, jawaban, dan chip punya animasi masuk')
ok(aiCss.includes('@keyframes ai-msg-user-in') && aiCss.includes('@keyframes ai-msg-ai-in'), 'keyframe masuk gelembung ada')
ok(/prefers-reduced-motion: reduce\) \{ \.ai-msg-user, \.ai-msg-ai, \.ai-chips-in \{ animation: none/.test(aiCss),
  'gerak dikurangi mematikan animasi gelembung')
ok(aiPage.includes('FRESH_MS') && aiPage.includes('Date.now() - at < FRESH_MS'),
  'hanya jawaban baru yang dianimasikan, riwayat lama tidak mengulang saat halaman dibuka')
ok(/<UserBubble key="draft" text=\{pending\} rise \/>/.test(aiPage) && aiPage.includes("key={pending ? 'live' : 'draft'}"),
  'gelembung dikte diteruskan jadi gelembung terkirim tanpa muncul ulang')
ok(aiPage.includes('<AiRow key="wait">'), 'kartu menunggu satu elemen supaya tidak mengulang gerak')
ok(/m\.role === 'user' \? \(\s*<UserBubble key=\{m\.id\} text=\{m\.text\} \/>/.test(aiPage),
  'pertanyaan di riwayat tidak dianimasikan ulang setelah tampil sebagai pending')

console.log(`OK — ${n} pemeriksaan`)
