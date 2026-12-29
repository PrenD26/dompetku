/* Widget layar utama Android: isi teks (payloadWidget) dan sambungan native di repo.
   Jalankan: `npm run test:widget-apk` */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { payloadWidget } from '../src/lib/view/widgetPayload.js'

let n = 0
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }
const ok = (v, msg) => { assert.ok(v, msg); n += 1 }
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

/* ---- isi widget: Total Kekayaan + sisa anggaran ---- */
const jam = new Date(2026, 11, 29, 17, 45)
const normal = payloadWidget({
  kekayaan: 12450000, budgetLimit: 2000000, budgetUsed: 1150000, budgetPct: 57.5,
  masked: false, gelap: true, waktu: jam,
})
eq(normal.kosong, false)
eq(normal.judul, 'Total Kekayaan')
eq(normal.nilai, 'Rp 12.450.000', 'nominal penuh yang muat')
eq(normal.label2, 'Sisa anggaran')
eq(normal.nilai2, 'Rp 850.000', 'sisa = batas - terpakai')
eq(normal.persen, 58, 'persen dibulatkan dan dijepit')
eq(normal.lewat, false)
eq(normal.waktu, 'Diperbarui 17.45')
eq(normal.gelap, true)
eq(normal.samar, false)

const lewat = payloadWidget({ kekayaan: 500000, budgetLimit: 1000000, budgetUsed: 1200000, budgetPct: 120, waktu: jam })
eq(lewat.nilai2, 'Lewat Rp 200.000', 'kelebihan ditulis Lewat')
eq(lewat.lewat, true)
eq(lewat.persen, 100, 'persen dijepit 100')

const kosongAnggaran = payloadWidget({ kekayaan: 500000, budgetLimit: 0, budgetUsed: 50000, budgetPct: 0, waktu: jam })
eq(kosongAnggaran.nilai2, 'Belum ada anggaran')
eq(kosongAnggaran.persen, -1, 'bilah disembunyikan tanpa anggaran')
eq(kosongAnggaran.lewat, false)

/* mode samar: tidak ada satu digit pun di kedua nominal, bilah ikut disembunyikan */
const samar = payloadWidget({
  kekayaan: 12450000, budgetLimit: 2000000, budgetUsed: 1150000, budgetPct: 57.5, masked: true, waktu: jam,
})
eq(samar.samar, true)
eq(samar.nilai, '••••••')
eq(samar.nilai2, '••••••')
eq(/\d/.test(samar.nilai + samar.nilai2), false, 'tidak ada angka tersisa saat samar')
eq(samar.persen, -1, 'bilah progres tidak membocorkan rasio saat samar')
const samarTanpa = payloadWidget({ kekayaan: 500000, masked: true, waktu: jam })
eq(samarTanpa.nilai2, 'Belum ada anggaran', 'keterangan bukan angka tetap tampil')
eq(samarTanpa.persen, -1)

/* angka sangat besar diringkas agar muat di kartu 4x2 */
const besar = payloadWidget({ kekayaan: 1234567890, budgetLimit: 0, budgetUsed: 0 })
eq(besar.nilai, 'Rp 1,23 M')
ok(!besar.nilai.includes('\u00A0'), 'spasi biasa, bukan spasi tak putus')

/* kosong (keluar akun / belum ada data) + tema terang */
const kosong = payloadWidget({ kosong: true, gelap: false })
eq(kosong.kosong, true)
eq(kosong.judul, 'Ringkasan belum tersedia')
eq(kosong.nilai, 'Buka Avara')
eq(kosong.persen, -1)
eq(kosong.waktu, '')
eq(kosong.gelap, false)
eq(kosong.samar, false)

/* waktu tidak valid tidak membuat teks "NaN" */
const tanpaJam = payloadWidget({ kekayaan: 1000, waktu: 'bukan tanggal' })
eq(tanpaJam.waktu, '')
eq(payloadWidget({ kekayaan: 0, budgetLimit: 100000, budgetUsed: 100000, budgetPct: 50 }).persen, 50)

/* ---- sambungan native: plugin, provider, manifest, resource ---- */
const plugin = read('scripts/android-native/AvaraWidgetPlugin.java')
ok(plugin.includes('@CapacitorPlugin(name = "AvaraWidget")'), 'nama plugin AvaraWidget')
for (const m of ['perbarui', 'hapus', 'pasang', 'requestPinAppWidget']) ok(plugin.includes(m), `plugin memuat ${m}`)
ok(read('scripts/android-native/MainActivity.java').includes('registerPlugin(AvaraWidgetPlugin.class)'), 'plugin didaftarkan di MainActivity')

const provider = read('scripts/android-native/AvaraWidgetProvider.java')
ok(provider.includes('extends AppWidgetProvider'), 'provider AppWidget')
ok(provider.includes('id.avara.app://catat?jenis=keluar'), 'tombol Catat membuka form pengeluaran')
ok(provider.includes('id.avara.app://ai?mic=1'), 'tombol AI membuka halaman AI dengan mik')
ok(provider.includes('setBackgroundResource') && provider.includes('avara_widget_bg_terang'), 'latar ikut tema')
ok(provider.includes('setOnClickPendingIntent(R.id.avara_widget_akar'), 'area widget membuka aplikasi')

const payload = read('src/lib/view/widgetPayload.js')
for (const key of ['kosong', 'judul', 'nilai', 'label2', 'nilai2', 'persen', 'lewat', 'waktu', 'gelap']) {
  ok(plugin.includes(`"${key}"`), `plugin membaca ${key}`)
  ok(payload.includes(key), `payload menyiapkan ${key}`)
}

const setup = read('scripts/android-setup.mjs')
ok(setup.includes('AvaraWidgetProvider'), 'receiver widget ditambahkan ke manifest')
ok(setup.includes('android.appwidget.action.APPWIDGET_UPDATE'), 'intent-filter appwidget')
ok(setup.includes('android.appwidget.provider'), 'meta-data appwidget.provider')
ok(setup.includes("scripts/android-widget/res"), 'resource widget disalin saat build')
for (const f of [
  'scripts/android-widget/res/layout/avara_widget.xml',
  'scripts/android-widget/res/drawable/avara_widget_bg_gelap.xml',
  'scripts/android-widget/res/drawable/avara_widget_bg_terang.xml',
  'scripts/android-widget/res/drawable/avara_widget_tombol.xml',
  'scripts/android-widget/res/xml/avara_widget_info.xml',
  'scripts/android-widget/res/values/avara_widget.xml',
]) ok(existsSync(new URL('../' + f, import.meta.url)), `ada ${f}`)

const info = read('scripts/android-widget/res/xml/avara_widget_info.xml')
ok(info.includes('android:minWidth="250dp"') && info.includes('android:minHeight="110dp"'), 'ukuran minimum 4x2')
ok(info.includes('android:updatePeriodMillis="0"'), 'tidak memakai jadwal pembaruan sistem')
ok(info.includes('@layout/avara_widget'), 'layout widget terpasang')
const layout = read('scripts/android-widget/res/layout/avara_widget.xml')
for (const id of ['akar', 'judul', 'nilai', 'baris2', 'label2', 'nilai2', 'bilah', 'waktu', 'catat', 'ai']) {
  ok(layout.includes(`@+id/avara_widget_${id}`), `layout punya id ${id}`)
  ok(provider.includes(`R.id.avara_widget_${id}`), `provider memakai id ${id}`)
}

/* aplikasi mengirim data hanya di APK Android, mengosongkan saat keluar, dan punya tombol pasang */
const dash = read('src/pages/dashboard/useDashboardData.js')
ok(dash.includes('sinkronWidget(') && dash.includes('payloadWidget('), 'Dashboard mengirim data widget')
ok(dash.includes("addEventListener('avara:tema'"), 'widget ikut tema')
ok(read('src/pages/dashboard/useTxActions.js').includes('hapusWidget'), 'keluar akun mengosongkan widget')
const settings = read('src/components/settings/Settings.jsx')
ok(settings.includes('Widget beranda') && settings.includes('pasangWidgetBeranda'), 'baris Pasang widget di Pengaturan')
const bridge = read('src/lib/view/widgetAndroid.js')
ok(bridge.includes('isNativePlatform') && bridge.includes('registerPlugin'), 'jembatan hanya aktif di APK')
ok(read('src/lib/view/theme.js').includes("new Event('avara:tema')"), 'pergantian tema memberi sinyal')

console.log(`OK - ${n} pemeriksaan`)
