/* Pengaturan notifikasi APK: tautan pembaruan, tombol pembaruan sejajar, halaman
   Notifikasi, dan pemeriksaan pembaruan di latar belakang. Jalankan: `node tests/test-notif-settings.mjs` */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { handleUpdateLink, parseUpdateLink, takeUpdate } from '../src/lib/view/updateLink.js'

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
let n = 0
const check = (v, msg) => { assert.ok(v, msg); n += 1 }

/* tautan id.avara.app://update -> minta buka lembar pembaruan */
assert.deepEqual(parseUpdateLink('id.avara.app://update'), { ok: true })
assert.deepEqual(parseUpdateLink('id.avara.app://update?t=123'), { ok: true })
assert.deepEqual(parseUpdateLink('id.avara.app://update/?t=1'), { ok: true })
assert.equal(parseUpdateLink('id.avara.app://update-lain'), null)
assert.equal(parseUpdateLink('id.avara.app://login'), null)
assert.equal(parseUpdateLink(undefined), null)
assert.equal(handleUpdateLink('id.avara.app://login'), false)
assert.equal(takeUpdate(), null)
assert.equal(handleUpdateLink('id.avara.app://update?t=9'), true)
assert.ok(takeUpdate(), 'permintaan tersimpan sekali')
assert.equal(takeUpdate(), null)
n += 10

/* tombol pembaruan sejajar: Nanti saja kiri, Perbarui sekarang kanan */
const prompt = read('src/components/layout/UpdatePrompt.jsx')
const gridAt = prompt.indexOf('grid grid-cols-2 gap-2')
const perbaruiAt = prompt.indexOf('Perbarui sekarang', gridAt)
const nantiAt = prompt.indexOf('Nanti saja', gridAt)
check(gridAt > -1, 'tombol pembaruan dua kolom')
check(nantiAt > gridAt && perbaruiAt > nantiAt, 'urutan tombol kiri ke kanan')
check(prompt.includes('useUpdateLinkRequest'), 'UpdatePrompt membaca tautan pembaruan')
check(read('src/lib/view/native.js').includes('handleUpdateLink(url)'), 'native.js meneruskan tautan update')

/* halaman Pengaturan > Notifikasi */
const settings = read('src/components/settings/Settings.jsx')
check(settings.includes('NotifSettings'), 'Settings memuat halaman Notifikasi')
check(settings.includes("view === 'notifs'"), 'rute halaman Notifikasi ada')
check(settings.includes('MENU.notifs'), 'baris menu Notifikasi memakai menu bersama')
check(settings.includes('<Row icon="av-receipt" tint="amber" title="Catat otomatis"'), 'ikon Catat otomatis bukan lonceng')
const ns = read('src/components/settings/NotifSettings.jsx')
for (const t of ['Izin notifikasi', 'Pengingat jatuh tempo', 'Pembaruan aplikasi', 'Catat cepat', 'notifMintaIzin', 'notifBukaIzin', 'notifUpdate']) {
  check(ns.includes(t), `NotifSettings memuat ${t}`)
}
check(ns.includes('pajak aset'), 'saklar pengingat menyebut pajak aset')
const notifPage = read('src/components/settings/NotifPage.jsx')
check(notifPage.includes('Akses notifikasi'), 'akses ShopeePay tetap di halaman Catat otomatis')
check(!notifPage.includes('notifCatatCepat') && !notifPage.includes('Catat cepat lewat notifikasi'), 'saklar Catat cepat pindah')
check(!read('src/components/budget/FiturRows.jsx').includes('pengingat'), 'saklar Pengingat pindah dari Anggaran')

/* worker latar belakang + izin plugin */
const worker = read('scripts/android-native/AvaraUpdateWorker.java')
check(worker.includes('extends Worker'), 'worker memakai WorkManager')
check(worker.includes('AvaraUpdate.terakhir(c)'), 'versi yang sudah diberitahukan tidak diulang')
const upd = read('scripts/android-native/AvaraUpdate.java')
check(upd.includes('PeriodicWorkRequest') && upd.includes('NetworkType.CONNECTED'), 'jadwal harian berjaringan')
check(upd.includes('releases.atom'), 'feed rilis GitHub dibaca native')
check(upd.includes('id.avara.app://update'), 'notifikasi membawa tautan update')
check(upd.includes('ExistingPeriodicWorkPolicy.KEEP'), 'jadwal tidak digandakan')
const plugin = read('scripts/android-native/AvaraNotifPlugin.java')
check(plugin.includes('mintaIzinNotif') && plugin.includes('updateNotif') && plugin.includes('"update"'), 'plugin menyediakan izin dan saklar update')
const setup = read('scripts/android-setup.mjs')
check(setup.includes('androidx.work:work-runtime'), 'WorkManager ditambahkan ke Gradle')
check(setup.includes('android:host="update"'), 'host update ada di manifest')
check(setup.includes('AvaraUpdateRepo.java') && setup.includes('VITE_GITHUB_REPO'), 'repo GitHub ditanam saat build')
const workflow = read('.github/workflows/apk.yml')
check(/run: node scripts\/android-setup\.mjs\r?\n\s+env:\r?\n\s+VITE_GITHUB_REPO:/.test(workflow), 'env repo tersedia untuk android-setup')
check(read('scripts/android-native/MainActivity.java').includes('AvaraUpdate.pastikan(this)'), 'jadwal dipasang saat aplikasi dibuka')
check(read('scripts/android-native/AvaraBootReceiver.java').includes('AvaraUpdate.pastikan(c)'), 'jadwal dipasang ulang setelah HP restart')

console.log(`OK - ${n} pemeriksaan`)
