/* Aturan murni gerak (lib/view/motion.js): kapan sheet ditarik tutup, gelap latar, kecepatan.
   Rasa geraknya sendiri tetap harus dinilai pemilik di HP; di sini yang dijaga hanya batas-batasnya.
   Jalankan: `npm run test:motion` */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { COLLAPSE, DISMISS, DRAW, SHAKE, SLIDE, SPRING_BACK, SPRING_COUNT, SPRING_LIST, SPRING_OPEN, SPRING_POP, TWEEN_CLOSE, dimFor, edgeHit, overscrollSide, pullY, shouldDismiss, velocityOf } from '../src/lib/view/motion.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
/* Gaya dipecah ke beberapa berkas yang diimpor index.css; gabungkan dulu supaya
   pemeriksaan teks CSS tetap melihat seluruh aturan. */
const readCss = () => {
  const load = (name) => read('src/styles/' + name).replace(/@import\s+'\.\/([^']+)';/g, (_, f) => load(f))
  return load('index.css')
}

check('shouldDismiss: tarikan jauh menutup, tarikan pendek lambat tidak', () => {
  assert.equal(shouldDismiss(DISMISS.dist, 0), true)
  assert.equal(shouldDismiss(DISMISS.dist + 40, 0), true)
  assert.equal(shouldDismiss(DISMISS.dist - 1, 0), false)
  assert.equal(shouldDismiss(60, 100), false)
})

check('shouldDismiss: lemparan cepat menutup hanya setelah bergeser sedikit', () => {
  assert.equal(shouldDismiss(DISMISS.min, DISMISS.speed), true)
  assert.equal(shouldDismiss(DISMISS.min - 1, DISMISS.speed * 3), false, 'sentuhan tak sengaja di pegangan')
  assert.equal(shouldDismiss(60, DISMISS.speed - 1), false)
})

check('shouldDismiss: ke atas atau nilai rusak tidak pernah menutup', () => {
  assert.equal(shouldDismiss(-50, 5000), false)
  assert.equal(shouldDismiss(NaN, 0), false)
  assert.equal(shouldDismiss(100, Infinity), false)
})

check('pullY: ke bawah 1:1, ke atas ditahan keras', () => {
  assert.equal(pullY(80), 80)
  assert.equal(pullY(0), 0)
  assert.ok(pullY(-100) < 0 && pullY(-100) > -20)
})

check('edgeHit: hanya tepi yang baru dicapai saat bergulir, bukan isi diam', () => {
  assert.equal(edgeHit(40, 0, 300), 'top', 'tiba di atas')
  assert.equal(edgeHit(0, 0, 300), null, 'sudah di atas, tidak terulang')
  assert.equal(edgeHit(250, 300, 300), 'bottom', 'tiba di bawah')
  assert.equal(edgeHit(300, 300, 300), null, 'isi tidak bergerak')
  assert.equal(edgeHit(10, 20, 300), null, 'di tengah')
  assert.equal(edgeHit(0, 0, 0), null, 'isi tidak bisa digulir')
  assert.equal(edgeHit(NaN, 0, 300), null)
  assert.equal(edgeHit(40, 0, 0.2), null, 'gulir sangat pendek diabaikan')
  assert.equal(edgeHit(10, 999, 300), 'bottom', 'scrollTop melewati batas tetap terdeteksi')
})

check('overscrollSide: arah dorongan keluar di tepi atas/bawah', () => {
  assert.equal(overscrollSide({ top: 0, max: 300, delta: -20 }), 'top')
  assert.equal(overscrollSide({ top: 300, max: 300, delta: 20 }), 'bottom')
  assert.equal(overscrollSide({ top: 100, max: 300, delta: -20 }), null, 'masih di tengah')
  assert.equal(overscrollSide({ top: 0, max: 300, delta: 20 }), null, 'arah berlawanan')
  assert.equal(overscrollSide({ top: 0, max: 0, delta: -20 }), null, 'tanpa gulir')
  assert.equal(overscrollSide({ top: 0, max: 300, delta: 0 }), null)
  assert.equal(overscrollSide(), null)
})

check('Sheet memantul di tepi gulir lewat useEdgeBounce, tanpa menimpa animasi slide-in', () => {
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
  for (const p of ['src/components/ui/Modal.jsx', 'src/components/ui/PanelParts.jsx', 'src/components/wallet/WalletSheets.jsx']) {
    assert.ok(read(p).includes('useEdgeBounce'), p + ' belum memantul di tepi gulir')
  }
  const hook = read('src/lib/view/edgeBounce.js')
  assert.ok(hook.includes('edgeHit') && hook.includes('overscrollSide') && hook.includes('reduced()'), 'hook bounce harus memakai aturan murni & hormati gerak Mati')
  assert.ok(hook.includes('el.animate(') && hook.includes("translate:"), 'bounce harus lewat WAAPI `translate`, bukan kelas animasi yang menimpa swipe-in')
  assert.ok(hook.includes('gerakMs('), 'durasi bounce harus ikut tingkat Animasi')
  assert.ok(!hook.includes('preventDefault'), 'bounce tidak boleh merampas gulir')
})

check('Tombol AI: tahan punya cincin isi dan pil mengembang sendiri, bukan lingkaran profil', () => {
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
  const dock = read('src/components/layout/Dock.jsx')
  assert.ok(dock.includes('ai-hold-ring') && dock.includes('strokeDashoffset') && dock.includes('VOICE_HOLD_MS'), 'cincin isi harus mengikuti waktu tahan tombol AI')
  assert.ok(dock.includes('reduced()'), 'cincin isi harus mati saat gerak dimatikan')
  const pill = read('src/components/ui/VoicePill.jsx')
  const hold = pill.slice(pill.indexOf('Mode tahan: pil'), pill.indexOf('const empty'))
  assert.ok(hold.includes('transformOrigin') && hold.includes('translateY(22px) scale(.72)'), 'mode tahan harus mengembang dari tombol AI lewat transform')
  assert.ok(!/clipPath/.test(hold), 'mode tahan tidak boleh memakai lingkaran clip-path seperti panel profil')
  const css = readCss()
  assert.match(css, /button:not\(:disabled\):active\s*\{[^}]*transform:\s*scale\(\.955\)/, 'tombol harus menekan lebih hidup')
  assert.match(css, /button:not\(:disabled\):active\s*\{[^}]*transition-duration:\s*\.08s/, 'tekan cepat, lepas memantul')
  assert.match(css, /\.ai-hold-ring circle\s*\{[^}]*stroke-dashoffset:\s*150\.8px/, 'cincin mulai kosong')
})

check('dimFor: nol saat tersembunyi, penuh saat diam, tak pernah di luar 0..1', () => {
  assert.equal(dimFor(800, 800), 0)
  assert.equal(dimFor(0, 800), 1)
  assert.equal(dimFor(-30, 800), 1)
  assert.equal(dimFor(5000, 800), 0)
  assert.equal(dimFor(300, 800) > dimFor(500, 800), true, 'makin dekat makin gelap')
  assert.equal(dimFor(10, 0), 1, 'tinggi layar tak valid: jangan NaN')
})

check('velocityOf: px/detik dari sampel, aman untuk data pendek', () => {
  assert.equal(velocityOf([{ y: 0, t: 0 }, { y: 30, t: 50 }]), 600)
  assert.equal(velocityOf([{ y: 0, t: 0 }]), 0)
  assert.equal(velocityOf([]), 0)
  assert.equal(velocityOf([{ y: 0, t: 10 }, { y: 30, t: 10 }]), 0)
})

check('preset: buka tidak melonjak, tutup 300 ms (≤ jeda tahan 320 ms useHeldPanel)', () => {
  /* Rasio redaman >= 0,97: hampir kritis. Lonjakan di dasar layar memperlihatkan celah di bawah sheet. */
  const zeta = (p) => p.damping / (2 * Math.sqrt(p.stiffness * p.mass))
  assert.ok(zeta(SPRING_OPEN) >= 0.97, 'SPRING_OPEN terlalu memantul')
  assert.ok(zeta(SPRING_BACK) >= 0.8)
  assert.ok(TWEEN_CLOSE.duration * 1000 <= 300)
  const hold = readFileSync(new URL('../src/lib/view/panel.js', import.meta.url), 'utf8')
  assert.match(hold, /hold = 320/, 'jeda tahan bawaan berubah: sesuaikan TWEEN_CLOSE')
})

check('Lembar memakai preset bersama, bukan angka sendiri', () => {
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
  const modal = read('src/components/ui/Modal.jsx')
  const sheet = read('src/components/ui/PanelParts.jsx')
  const hook = read('src/lib/view/useSheetMotion.js')
  assert.ok(modal.includes('useSheetMotion(') && sheet.includes('useSheetMotion('), 'Modal dan Sheet float harus memakai gerak lembar yang sama')
  for (const k of ['sheetFrame', 'shouldDismiss', 'dimFor']) assert.ok(hook.includes(k), 'hook lembar harus memakai ' + k)
  assert.ok(hook.includes("from './motion.js'") && hook.includes('SHEET.'), 'angka lembar harus di lib/view/motion.js')
  assert.ok(!/stiffness|damping/.test(modal), 'angka spring harus di lib/view/motion.js')
  const motion = read('src/lib/view/motion.js')
  assert.ok(motion.includes('export const SHEET') && motion.includes('export const sheetFrame'), 'preset lembar harus ada di motion.js')
})

check('Garis tab aktif tidak memakai layoutId yang ikut menganimasikan sumbu Y', () => {
  const src = readFileSync(new URL('../src/components/ui/UnderlineTabs.jsx', import.meta.url), 'utf8')
  assert.ok(!/layoutId\s*=/.test(src), 'layoutId menganimasikan pergeseran vertikal saat tata letak berubah')
  assert.ok(src.includes('tab-indicator') && src.includes('translate3d'), 'indikator tunggal digeser horizontal')
})

check('Daftar pendek memakai SPRING_LIST dan layout; angkanya tidak dipantulkan', () => {
  const zeta = SPRING_LIST.damping / (2 * Math.sqrt(SPRING_LIST.stiffness * SPRING_LIST.mass))
  assert.ok(zeta >= 0.95, 'SPRING_LIST terlalu memantul untuk baris daftar')
  for (const p of ['src/components/wallet/WalletList.jsx', 'src/components/budget/SavingsGoals.jsx', 'src/pages/Bersama.jsx']) {
    const src = readFileSync(new URL('../' + p, import.meta.url), 'utf8')
    assert.ok(src.includes('SPRING_LIST'), p + ' belum memakai SPRING_LIST')
    assert.ok(/layout/.test(src), p + ' belum memakai layout')
  }
})

check('Mode atur: widget asli, seret dari pegangan, tanpa pratinjau gambar-gambaran', () => {
  const src = readFileSync(new URL('../src/components/budget/RingkasanEditor.jsx', import.meta.url), 'utf8')
  assert.ok(src.includes('setPointerCapture') && src.includes('touch-none'), 'seret harus dari pegangan dengan pointer capture')
  assert.ok(src.includes('inert'), 'isi widget di mode atur tidak boleh bisa diketuk')
  assert.ok(!src.includes('WidgetPreview') && !src.includes('PREVIEW_BG'), 'pratinjau ilustrasi sudah diganti widget asli')
  assert.ok(src.includes('cancelAnimationFrame'), 'gulir otomatis dan bayangan seret harus dihentikan')
})

check('Angka uang memakai SPRING_COUNT yang tidak melewati nilai akhir', () => {
  const zeta = SPRING_COUNT.damping / (2 * Math.sqrt(SPRING_COUNT.stiffness * SPRING_COUNT.mass))
  assert.ok(zeta >= 0.99, 'spring angka uang tidak boleh memantul melewati saldo')
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
  for (const p of ['src/components/wallet/WealthHero.jsx', 'src/components/wallet/WalletList.jsx', 'src/pages/Investasi.jsx']) {
    assert.ok(read(p).includes('AnimatedRupiah'), p + ' belum memakai AnimatedRupiah')
  }
  const src = read('src/components/ui/AnimatedRupiah.jsx')
  assert.ok(src.includes('aria-hidden') && src.includes('sr-only'), 'teks bergerak harus disembunyikan dari pembaca layar')
  assert.ok(src.includes('reduced()'), 'gerak dikurangi harus melompat ke nilai akhir')
})

check('Grafik tergambar saat pertama tampil, dan diam bila gerak dikurangi', () => {
  assert.ok(DRAW.duration > 0 && DRAW.duration < 1)
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
  for (const p of ['src/components/invest/PriceLine.jsx', 'src/components/budget/CashflowChart.jsx']) {
    const src = read(p)
    assert.ok(src.includes('DRAW'), p + ' belum memakai preset DRAW')
    assert.ok(src.includes('useReducedMotion'), p + ' belum menghormati gerak dikurangi')
    assert.ok(src.includes('pathLength'), p + ' belum menggambar garisnya')
  }
  const line = read('src/components/invest/PriceLine.jsx')
  const dashed = line.slice(line.indexOf('dashedPts &&'), line.indexOf('solidPts &&'))
  assert.ok(!dashed.includes('pathLength'), 'garis putus-putus tidak boleh memakai pathLength: polanya tertimpa')
})

check('Panel dari kartu memakai asal lingkaran yang sama dengan Pengaturan', () => {
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
  const src = read('src/pages/Dashboard.jsx')
  /* Kartu Ringkasan pindah ke modul sendiri; asalnya tetap `openPanelFrom` milik Dashboard. */
  const widgets = read('src/pages/dashboard/RingkasanWidgets.jsx')
  assert.ok(src.includes('openPanelFrom'))
  for (const k of ["openRencana({ sub: 'tabungan' })", "openRencana({ view: 'arus-kas' })"]) {
    assert.ok(widgets.includes(k), 'widget harus membuka Rencana: ' + k)
  }
  for (const k of ["'tujuan'", "'bersama'"]) {
    assert.ok(!widgets.includes(`openPanelFrom(e.currentTarget, ${k})`), 'panel ' + k + ' tidak lagi dibuka dari widget')
  }
  assert.ok(!src.includes('profileOrigin') && !src.includes('fromBubble'), 'nama lama harus sudah diganti')
  const panels = read('src/pages/dashboard/DashboardPanels.jsx')
  assert.ok(panels.includes('panelOrigin') && panels.includes('fromOrigin'))
})

check('Modal dan Sheet float dianimasikan lewat WAAPI, bukan Motion per frame', () => {
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
  const modal = read('src/components/ui/Modal.jsx')
  const sheet = read('src/components/ui/PanelParts.jsx')
  const hook = read('src/lib/view/useSheetMotion.js')
  assert.ok(!/from 'motion\/react'/.test(modal), 'lembar tidak boleh memakai Motion: menulis transform tiap frame menyendat di WebView')
  assert.ok(modal.includes('useSheetMotion(') && sheet.includes('useSheetMotion('), 'kedua lembar harus memakai hook lembar bersama')
  assert.ok(hook.includes('sheetFrame(') && hook.includes('el.animate('), 'lembar harus memakai WAAPI')
  assert.ok(hook.includes('scrim') && hook.includes('dimFor('), 'gelap latar harus ikut posisi jari')
  assert.ok(!sheet.includes('anim-lembar'), 'Sheet float tidak boleh lagi memakai animasi CSS lama')
  assert.ok(modal.includes("transformOrigin: '50% 100%'"), 'skala lembar harus dari bawah, sama seperti gerak lama')
})

check('Tarikan BottomSheet ikut tingkat Animasi', () => {
  const drag = read('src/lib/view/useSheetDrag.js')
  assert.ok(drag.includes('gerakMs(280)') && drag.includes('gerakMs(400)'), 'transisi tarik dan jeda kembali harus mengikuti gerakMs')
})

check('Dialog konfirmasi punya focus trap, tutup 160 ms, dan gerak sama dengan Sheet dialog', () => {
  const src = read('src/components/ui/ConfirmHost.jsx')
  assert.ok(src.includes('useFocusTrap('), 'fokus tidak boleh keluar dialog konfirmasi')
  assert.ok(src.includes('useExitAnim(') && src.includes(', 160)'), 'dialog harus menunggu animasi tutupnya selesai')
  assert.ok(src.includes("closing ? 'anim-sheet-out' : 'anim-sheet'"), 'gerak kartu harus sama dengan Sheet dialog')
  assert.ok(!src.includes('anim-pop'), 'dialog tidak lagi memakai pantulan pop')
})

check('Panel penuh: PWA lingkaran clip-path, APK cakram transform + fade', () => {
  const src = readFileSync(new URL('../src/components/ui/Modal.jsx', import.meta.url), 'utf8')
  assert.ok(src.includes("classList.contains('native')"), 'APK harus memakai jalur cakram')
  assert.ok(/const liteAnim = \(panel, inner, out\)/.test(src) && src.includes('disk.animate('))
  assert.ok(src.includes('if (lite) liteAnim(panel, inner, closing)'), 'cabang animasi APK belum dipanggil')
  assert.ok(src.includes('if (closing) closeAnim(panel, inner)') && src.includes("willChange: lite ? undefined : 'clip-path'"),
    'PWA harus tetap memakai clip-path')
  assert.ok(!/clipPath/.test(src.slice(src.indexOf('const liteAnim'), src.indexOf('/* Buka saat mount'))),
    'jalur APK tidak boleh memakai clip-path')
  /* Tempo APK disamakan dengan PWA, bukan angka sendiri. */
  assert.ok(!/DUR_LITE/.test(src) && /const dur = out \? DUR_OUT : DUR_CLIP/.test(src))
})

check('Total Kekayaan masuk dengan geser naik, bukan lingkaran dari kartu', () => {
  const src = readFileSync(new URL('../src/pages/Dashboard.jsx', import.meta.url), 'utf8')
  assert.ok(/const ok = key !== 'kekayaan' && r && r\.width > 0/.test(src),
    'kekayaan harus mengosongkan origin supaya FullModal memilih mode swipe')
})

check('Kelompok rincian dan saran memakai buka-tutup yang halus', () => {
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
  assert.ok(COLLAPSE.duration > 0 && COLLAPSE.duration <= 0.3)
  const wg = read('src/components/wallet/WealthGroup.jsx')
  assert.ok(wg.includes('AnimatePresence') && wg.includes('COLLAPSE'), 'kelompok kekayaan belum beranimasi')
  assert.ok(wg.includes("height: 'auto'") && wg.includes('height: 0'), 'tinggi kelompok harus dianimasikan')
  const ins = read('src/components/budget/Insights.jsx')
  assert.ok(ins.includes('AnimatePresence') && ins.includes('layout') && ins.includes('SPRING_LIST'), 'baris saran belum memakai layout')
})

check('Kalender menggeser mengikuti arah panah; PIN bergetar dan titiknya memantul', () => {
  assert.ok(SLIDE.duration > 0 && SHAKE.transition.duration > 0)
  const zeta = SPRING_POP.damping / (2 * Math.sqrt(SPRING_POP.stiffness * SPRING_POP.mass))
  assert.ok(zeta < 1 && zeta > 0.5, 'pantulan titik PIN harus kecil, bukan liar')
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
  const cal = read('src/components/ui/CalendarView.jsx')
  assert.ok(cal.includes('SLIDE') && cal.includes('motion.div'), 'kalender belum memakai gerak geser')
  assert.ok(cal.includes('dir * 26') && cal.includes('scale: dir ? 0.96 : 1'), 'geseran kalender harus mengikuti arah panah')
  assert.ok(cal.includes("DEPTH[l] > DEPTH[level] ? 1 : -1"), 'pindah hari/bulan/tahun harus bergeser searah kedalaman')
  assert.ok(cal.includes("setDir(-1); setCur(`${k}-01`); setLevel('day')"), 'memilih bulan harus kembali ke hari dengan geser')
  assert.ok(cal.includes("setDir(-1); setCur(`${yr}-") && cal.includes("setLevel('month')"), 'memilih tahun harus maju ke bulan dengan geser')
  const pin = read('src/components/auth/PinPad.jsx')
  assert.ok(pin.includes('SHAKE') && pin.includes('SPRING_POP'), 'PIN belum memakai getaran dan pantulan')
  assert.ok(!pin.includes('scale-125'), 'pantulan titik PIN harus lewat Motion, bukan kelas CSS')
})

check('Buka-tutup daftar memakai Collapse yang sama, dialog menahan animasi tutup', () => {
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
  const c = read('src/components/ui/Collapse.jsx')
  assert.ok(c.includes('AnimatePresence') && c.includes('COLLAPSE'), 'Collapse belum memakai Motion + preset')
  assert.ok(c.includes("height: 'auto'") && c.includes('height: 0'), 'tinggi Collapse harus dianimasikan')
  for (const p of [
    'src/components/category/CategoryList.jsx',
    'src/components/wallet/WalletList.jsx',
    'src/components/wallet/DashWallets.jsx',
    'src/components/wallet/WalletDetail.jsx',
    'src/pages/Investasi.jsx',
    'src/components/transaction/RecurringList.jsx',
    'src/components/transaction/ImportTransactions.jsx',
    'src/components/transaction/ScanReceipt.jsx',
    'src/components/invest/InvestmentForm.jsx',
    'src/components/budget/SavingsGoals.jsx',
    'src/components/budget/GoalSheet.jsx',
    'src/components/budget/CashflowPanel.jsx',
    'src/components/settings/Settings.jsx',
    'src/components/settings/VoiceMemory.jsx',
    'src/components/settings/ChangelogSheet.jsx',
    'src/components/ui/AmountPad.jsx',
  ]) assert.ok(read(p).includes('Collapse'), p + ' belum memakai Collapse')
  assert.ok(read('src/lib/view/panel.js').includes('useExitAnim'))
  for (const p of ['src/components/ui/PanelParts.jsx', 'src/components/ui/DateField.jsx', 'src/components/ui/PaydayField.jsx']) {
    const src = read(p)
    assert.ok(src.includes('useExitAnim'), p + ' belum menahan tutup')
    assert.ok(src.includes('anim-sheet-out') || src.includes('anim-swipe-out'), p + ' belum menganimasikan tutup')
  }
})

check('Reveal memakai timeline gulir CSS, bukan observer/JS', () => {
  const css = readCss()
  assert.ok(css.includes('.reveal-scroll') && css.includes('animation-timeline: view(block)'), 'Reveal harus ikut timeline gulir')
  assert.ok(css.includes('scale: .94') && css.includes('opacity: .55'), 'kartu tepi harus mengecil dan pudar')
  assert.ok(/prefers-reduced-motion: reduce[^}]*\.reveal-scroll[^}]*animation: none/.test(css), 'gerak dikurangi harus mematikan Reveal')
  const jsx = read('src/components/ui/Reveal.jsx')
  assert.ok(jsx.includes('reveal-scroll') && !jsx.includes('watchReveal') && !jsx.includes('useLayoutEffect'))
  assert.ok(!existsSync(new URL('../src/lib/view/reveal.js', import.meta.url)), 'observer lama sudah tidak dipakai')
  assert.ok(/<Reveal /.test(read('src/pages/Riwayat.jsx')) && /<Reveal /.test(read('src/pages/Bersama.jsx')))
})

check('Cincin dan batang progres widget Ringkasan bergerak pelan, bukan diam', () => {
  const css = readCss()
  assert.ok(css.includes('anim-wgt-breathe') && css.includes('anim-wgt-flow'), 'CSS hiasan widget belum ada')
  assert.ok(/\[data-gerak="mati"\][^{]*\.anim-wgt-flow::after/.test(css), 'kilau batang harus mati saat gerak dimatikan')
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
  for (const p of ['src/components/ringkasan/Tiles.jsx', 'src/components/budget/BudgetRing.jsx', 'src/components/budget/GoalCard.jsx']) {
    assert.ok(read(p).includes('anim-wgt-breathe'), p + ' belum memakai denyut cincin')
  }
  assert.ok(read('src/components/ringkasan/Tiles.jsx').includes('anim-wgt-flow'), 'batang progres belum berkilau')
})

check('Ilustrasi widget bergerak pelan dan bereaksi saat kartunya disentuh', () => {
  const css = readCss()
  for (const k of ['anim-wgt-float', 'anim-wgt-sway', 'anim-wgt-twinkle', 'anim-wgt-flicker']) {
    assert.ok(css.includes(k), `CSS ${k} belum ada`)
  }
  assert.ok(/\[data-gerak="mati"\][^{]*\.anim-wgt-float/.test(css), 'gerak ilustrasi harus mati saat gerak dimatikan')
  assert.ok(/prefers-reduced-motion: reduce\)[\s\S]*\.anim-wgt-float/.test(css), 'gerak ilustrasi harus mati saat OS minta gerak dikurangi')
  assert.ok(/button\.wgt:hover \.wgt-art/.test(css) && /button\.wgt:active[^{]*\.wgt-art/.test(css), 'ilustrasi harus bereaksi saat kartu disentuh')
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
  assert.ok(read('src/components/ringkasan/WidgetArt.jsx').includes('wgt-art'), 'WidgetArt belum memakai kelas gerak')
  assert.ok(read('src/components/budget/SaranArt.jsx').includes('wgt-art'), 'SaranArt belum memakai kelas gerak')
  const scenes = read('src/components/ringkasan/scenes.jsx')
  assert.equal((scenes.match(/className="wgt-scene /g) ?? []).length, 14, 'semua adegan harus bereaksi saat kartu disentuh')
  assert.ok((scenes.match(/anim-wgt-(float|sway|twinkle|flicker)/g) ?? []).length >= 20, 'adegan belum cukup punya bagian bergerak')
})

check('Sheet: pilihan menutup lewat close bersama, bukan melepas diri seketika', () => {
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
  const sheet = read('src/components/ui/PanelParts.jsx')
  assert.ok(sheet.includes("typeof children === 'function' ? children(exit) : children"), 'Sheet harus memberi close ke isinya')
  const wallet = sheet.slice(sheet.indexOf('export function WalletSheet'), sheet.indexOf('export function DateSheet'))
  assert.ok(wallet.includes('onPick(w.id); close()') && wallet.includes("onPick('none'); close()"), 'WalletSheet belum menutup lewat animasi')
  const date = sheet.slice(sheet.indexOf('export function DateSheet'), sheet.indexOf('export function TimeSheet'))
  assert.ok(date.includes('onPick(d); close()') && date.includes('onPick(today()); close()'), 'DateSheet belum menutup lewat animasi')
  const time = sheet.slice(sheet.indexOf('export function TimeSheet'))
  assert.ok(time.includes("onPick(''); close()") && time.includes('onPick(v); close()'), 'TimeSheet belum menutup lewat animasi')
  for (const [p, min] of [
    ['src/components/transaction/AddTransaction.jsx', 7],
    ['src/components/invest/InvestmentForm.jsx', 4],
    ['src/components/invest/TradePanel.jsx', 2],
    ['src/components/transaction/RecurringForm.jsx', 3],
    ['src/components/budget/RingkasanEditor.jsx', 2],
    ['src/components/invest/GoldChart.jsx', 1],
  ]) {
    const src = read(p)
    const got = (src.match(/\{\(close\)/g) ?? []).length
    assert.ok(got >= min, `${p}: hanya ${got} Sheet yang memakai close, harusnya ${min}`)
  }
  const inv = read('src/components/invest/InvestmentForm.jsx')
  const tail = inv.slice(inv.indexOf('<WalletSheet'))
  assert.ok(!/onPick=\{[^\n]*setView\('form'\)/.test(tail), 'onPick tidak boleh langsung menutup lembar')
})

check('Back pada lembar bersarang memakai animasi tutup lembarnya', () => {
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
  const panel = read('src/lib/view/panel.js')
  assert.ok(panel.includes('export function useExitRef('), 'useExitRef belum ada')
  const parts = read('src/components/ui/PanelParts.jsx')
  assert.ok(parts.includes('exitRef = null') && parts.includes('useExitRef(exitRef, exit)'), 'Sheet belum mendaftarkan exitRef')
  assert.ok(read('src/components/ui/DateField.jsx').includes('useExitRef(exitRef, exit)'), 'DateDialog belum mendaftarkan exitRef')
  assert.ok(read('src/components/ui/PaydayField.jsx').includes('useExitRef(exitRef, exit)'), 'PaydayDialog belum mendaftarkan exitRef')
  for (const [p, api] of [
    ['src/components/transaction/AddTransaction.jsx', 'exitRef={sheetExit}'],
    ['src/components/invest/InvestmentForm.jsx', 'exitRef={sheetExit}'],
    ['src/components/invest/TradePanel.jsx', 'exitRef={sheetExit}'],
    ['src/components/transaction/RecurringForm.jsx', 'exitRef={pickExit}'],
  ]) {
    const src = read(p)
    assert.ok(src.includes('const ' + api.split('={')[1].replace('}', '') + ' = useRef(null)'), `${p}: ref keluar belum ada`)
    assert.ok(src.includes(api), `${p}: lembar bersarang belum meneruskan exitRef`)
    assert.ok(src.includes('.current ? ') && src.includes('.current()'), `${p}: back belum memakai exitRef`)
  }
  assert.ok(read('src/components/budget/FundSheet.jsx').includes('smooth>'), 'FundSheet harus memakai lembar smooth')
})

check('Lembar pilihan: animasi buka tidak menggerakkan border-radius dan menjeda hiasan', () => {
  const css = readCss()
  assert.ok(!/keyframes mekar-(in|out)[^}]*border-radius/.test(css), 'mekar tidak boleh menganimasikan border-radius (repaint)')
  const ws = readFileSync(new URL('../src/components/wallet/WalletSheets.jsx', import.meta.url), 'utf8')
  assert.ok(ws.includes("classList.add('panel-opening')") && ws.includes('gerakMs(480)'), 'BottomSheet belum menjeda animasi hias saat membuka')
  const cards = readFileSync(new URL('../src/components/settings/WidgetStyleCards.jsx', import.meta.url), 'utf8')
  assert.ok(cards.includes('art-diam'), 'pratinjau gaya widget harus diam seperti OptionPreviews')
})

check('FAB tetap tersembunyi saat gulir terkunci, dan setor/tarik daftar tidak membuka detail', () => {
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
  const dock = read('src/components/layout/Dock.jsx')
  assert.ok(dock.includes('if (isScrollLocked()) return'), 'Dock harus mengabaikan scroll selama kunci')
  assert.ok(dock.includes('SCROLL_UNLOCKED') && dock.includes('lastY.current = window.scrollY'), 'Dock harus menyinkronkan posisi gulir saat kunci dilepas')
  const bersama = read('src/pages/Bersama.jsx')
  assert.ok(!bersama.includes('setQuick('), 'setor/tarik dari daftar tidak boleh membuka detail lewat state quick')
  assert.ok(bersama.includes('setPanel({ ...next, gid: id })'), 'openQuick harus menunjuk grup lewat gid di panel')
  assert.ok(/quickGroup && sheet\.data\.type === 'tx'/.test(bersama), 'lembar setor harus dirender di daftar')
  assert.ok(/quickGroup && sheet\.data\.type === 'withdraw'/.test(bersama), 'lembar tarik harus dirender di daftar')
})

check('Panel kategori Catat: geser arah, umpan balik ubin, dan baris kategori', () => {
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
  const add = read('src/components/transaction/AddTransaction.jsx')
  assert.ok(add.includes('kindDir') && add.includes('kindAnim') && add.includes('anim-tab-right') && add.includes('anim-tab-left'))
  assert.ok(add.includes('anim-cat-pick') && add.includes('gerakMs(150)'), 'ubin terpilih belum punya umpan balik')
  assert.ok(add.includes("key={c ? c.id : 'none'}") && add.includes('anim-fade min-w-0 truncate'), 'nilai baris kategori belum memudar masuk')
  assert.ok(add.includes("close(() => setView('walletNew'))"), 'wallet → tambah wallet harus menunggu lembar turun')
  assert.ok(!/layoutId\s*=/.test(add), 'panel Catat tidak boleh memakai layoutId')
})

check('Simpan Catat: tombol aktif punya spinner/centang singkat sebelum selesai', () => {
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
  const pad = read('src/components/ui/AmountPad.jsx')
  const add = read('src/components/transaction/AddTransaction.jsx')
  assert.ok(pad.includes('animate-spin') && pad.includes('motion-reduce:animate-none'), 'spinner harus hormati gerak dikurangi')
  assert.ok(pad.includes('Icon name="check" size={18}') && pad.includes('aria-busy'), 'centang/aria-busy belum ada')
  assert.ok(add.includes('setBusyKind(which)') && add.includes('setOk(true)') && add.includes('gerakMs(180)'))
  assert.ok(add.includes('active={busyKind} done={ok}'), 'SaveBar/AmountPad belum menerima status tombol')
  assert.ok(add.includes('pendingFinish'), 'efek simpan harus diselesaikan saat panel ditutup')
})

check('Menu ⋯ dan pergantian jenis Catat memakai gerak yang sama', () => {
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
  const add = read('src/components/transaction/AddTransaction.jsx')
  assert.ok(add.includes("import { AnimatePresence, motion } from 'motion/react'"))
  assert.ok(add.includes('transition={SLIDE}') && add.includes('<AnimatePresence>'), 'menu ⋯ belum beranimasi masuk/keluar')
  assert.ok(add.includes('key={kind}') && add.includes('kindAnim') && add.includes('setKindDir('), 'isi kartu belum bergeser saat jenis berganti')
  const css = readCss()
  assert.ok(css.includes('@keyframes cat-pick') && css.includes('.anim-cat-pick {'))
  assert.ok(/\.anim-cat-pick\s*\{\s*animation:\s*none/.test(css), 'anim-cat-pick harus mati saat gerak dikurangi')
})

check('Rincian wallet berganti dengan animasi searah kartu yang datang', () => {
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
  const stack = read('src/components/wallet/WalletStack.jsx')
  assert.ok(stack.includes('onTop?.(topId, topDir.current)'), 'WalletStack harus memberi tahu arah pergantian kartu')
  assert.ok(/forward[\s\S]*?topDir\.current = -1/.test(stack) && /backward[\s\S]*?topDir\.current = 1/.test(stack), 'arah geser kiri/kanan harus dibedakan')
  const cards = read('src/components/wallet/WalletCards.jsx')
  assert.ok(cards.includes('dir={topDir}') && (cards.match(/dir=\{topDir\}/g) ?? []).length === 2, 'rincian HP & laptop harus menerima arah')
  const focus = read('src/components/wallet/WalletFocus.jsx')
  assert.ok(/key=\{key\}/.test(focus) && focus.includes("data-dir={dir < 0 ? 'next' : dir > 0 ? 'prev' : 'none'}"), 'rincian dipasang ulang per wallet dengan arah')
  assert.ok(focus.includes('className="wf-swap mt-4"'), 'wadah rincian harus berkelas wf-swap')
  const css = readCss()
  for (const k of ['@keyframes wf-swap-in', '.wf-swap[data-dir="next"]', '.wf-swap[data-dir="prev"]']) assert.ok(css.includes(k), `CSS ${k} belum ada`)
  assert.ok(/html:not\(\[data-gerak="mati"\]\) \.wf-swap > \*[\s\S]*?animation:\s*wf-swap-in[^;]*backwards/.test(css), 'wf-swap harus jalan dan tidak menahan transform permanen')
  assert.match(css, /prefers-reduced-motion: reduce\)\s*\{\s*\.wf-swap > \* \{ animation: none; \}/, 'wf-swap harus mati saat gerak dikurangi')
})

check('Pil SegTabs, Dock, dan Rail memantul kenyal (jelly) dengan satu tempo', () => {
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
  const jelly = read('src/lib/view/jelly.js')
  assert.ok(jelly.includes('export function jelly') && jelly.includes("scale:") && jelly.includes('gerakMs(') && jelly.includes('reduced()'), 'jelly harus lewat WAAPI skala, ikut tingkat gerak, dan mati saat Mati')
  assert.ok(jelly.includes("axis === 'y'") && jelly.includes('el.animate(') && jelly.includes('WeakMap'), 'jelly butuh sumbu X/Y, WAAPI, dan satu animasi aktif per pil')
  assert.ok(jelly.includes('originPil') && jelly.includes('transformOrigin') && jelly.includes('dir = 1'), 'jelly harus melar searah gerak dengan titik tumpu di sisi belakang')
  assert.ok(jelly.includes('along: 0.12') && jelly.includes('along: 0.10') && jelly.includes('tepi ? 0.82 : 1'), 'amplitudo jelly harus terasa jelas dan diredam di tepi')
  assert.ok(jelly.includes("easing: 'linear'"), 'puncak mulur dan pantulan jelly tidak boleh tersamarkan kurva ease-out')
  for (const p of ['src/components/ui/SegTabs.jsx', 'src/components/layout/Dock.jsx', 'src/components/layout/Rail.jsx']) {
    const src = read(p)
    assert.ok(src.includes("from '../../lib/view/jelly'"), p + ' belum memakai jelly')
    assert.ok(src.includes('jelly(pillRef.current') || src.includes('jellyGeser(pillRef.current'), p + ' belum memicu jelly pada pil penanda')
    assert.ok(/prev\w*\.current === \w+/.test(src), p + ' tidak boleh beranimasi saat pertama dipasang')
    assert.ok(src.includes('ref={pillRef}') && src.includes('{pill &&'), p + ' pil penanda harus dirender setelah terukur')
    assert.ok(src.includes('transition: \'none\'') && src.includes('setSiap(true)'), p + ' transisi pil harus mati sampai frame pertama selesai')
  }
  const seg = read('src/components/ui/SegTabs.jsx')
  const dock = read('src/components/layout/Dock.jsx')
  assert.ok(seg.includes('jellyGeser(pillRef.current') && seg.includes('diTepi(') && seg.includes('dir:'), 'SegTabs memakai jelly geser searah dan menjaga pil di tepi')
  assert.ok(dock.includes('jellyGeser(pillRef.current') && dock.includes('dir:') && dock.includes('diTepi('), 'Dock memakai jelly geser searah dan menjaga pil di tepi')
  assert.ok(jelly.includes('export function jellyGeser') && jelly.includes('tepi') && jelly.includes('getComputedStyle(el).scale'), 'jelly geser lembut di tepi dan melanjutkan skala saat klik cepat')
  assert.ok(jelly.includes('GESER_MS = 380') && jelly.includes('EASE_GESER'), 'jelly memakai satu durasi dan kurva')
  const amoled = read('src/styles/amoled.css')
  assert.ok(amoled.includes('transform .38s cubic-bezier(.2, .8, .25, 1)') && amoled.includes('width .38s cubic-bezier(.2, .8, .25, 1)'), 'transisi pil .38s sama dengan jelly')
  const css = readCss()
  assert.ok(!css.includes('cubic-bezier(.22, 1.4, .36, 1)'), 'tidak boleh ada tempo khusus SegTabs yang beda')
  assert.ok(!read('src/styles/amoled.css').includes('.32s') && !read('src/styles/navigasi.css').includes('.32s'), 'tidak boleh ada tempo lama pil/garis tab yang beda')
  assert.ok(css.includes('.tab-indicator') && /\.tab-indicator\s*\{[^}]*transform \.38s cubic-bezier\(\.2, \.8, \.25, 1\)/.test(css), 'garis tab memakai tempo yang sama dengan pil')
  assert.ok(!css.includes('.tap-glow'), 'cahaya titik ketuk sudah dihapus dari CSS')
  const ketuk = read('src/lib/view/ketuk.js')
  assert.ok(ketuk.includes('@capacitor/haptics') && ketuk.includes('export function haptik') && !ketuk.includes('cahayaKetuk'), 'ketukan: hanya getar, cahaya dihapus')
  for (const p of ['src/components/ui/SegTabs.jsx', 'src/components/layout/Dock.jsx']) {
    const src = read(p)
    assert.ok(src.includes('haptik()') && !src.includes('cahayaKetuk'), p + ' hanya memberi getar saat diketuk')
  }
  const rail = read('src/components/layout/Rail.jsx')
  assert.ok(rail.includes("jelly(pillRef.current, 'y',") && rail.includes('tepi: diTepi(') && rail.includes('dir:'), 'Rail memakai sumbu Y searah gerak dan menjaga pil di tepi')
  assert.ok(read('src/lib/view/navAnim.js').includes('NAV_ANIM_MS = 380'), 'ikon navigasi mendarat bersamaan dengan pil')
  assert.ok(jelly.includes('export function jellyCard') && jelly.includes('CARD_JELLY') && jelly.includes('reduced()'), 'kartu wallet butuh pantulan jelly yang ikut tingkat gerak')
  const stack = read('src/components/wallet/WalletStack.jsx')
  assert.ok(stack.includes("from '../../lib/view/jelly'") && stack.includes('jellyCard('), 'WalletStack harus memakai jelly kartu')
  assert.ok(stack.includes('const stretch = Math.min(') && stack.includes('scale(${s}, ${sy})'), 'kartu harus mulur sedikit saat diseret dengan daftar fungsi transform yang sama')
})

check('Mode pilih Riwayat dan pilihan filter bergerak halus', () => {
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
  const css = readCss()
  assert.ok(css.includes('@keyframes pilih-in') && css.includes('.anim-pilih-in'), 'animasi mode pilih belum ada')
  assert.match(css, /html:not\(\[data-gerak="mati"\]\) \.anim-pilih-in\s*\{[^}]*backwards/, 'animasi pilih harus jalan dan tidak menahan transform permanen')
  assert.match(css, /\.anim-pilih-in \{ animation: none; \}/, 'animasi pilih harus mati saat gerak dikurangi')
  const bulk = read('src/components/transaction/BulkSelect.jsx')
  assert.ok(bulk.includes('anim-pilih-in'), 'bilah mode pilih harus memakai animasi masuk')
  const row = read('src/components/transaction/TxRow.jsx')
  assert.ok(row.includes('anim-pilih-in') && row.includes('transition-colors'), 'kotak centang dan baris harus berubah halus')
  const opt = read('src/components/riwayat/FilterOption.jsx')
  assert.ok(opt.includes('transition-colors') && opt.includes('anim-cat-pick'), 'baris pilihan filter harus berubah halus')
  const riw = read('src/pages/Riwayat.jsx')
  assert.ok(riw.includes('anim-pilih-in mx-3 mt-2 grid gap-2'), 'rentang tanggal kustom harus muncul halus')
})

console.log(`OK — ${n} pemeriksaan`)
