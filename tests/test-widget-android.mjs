/* Widget layar utama Android: isi teks enam widget (src/lib/view/widgetPayload.js) dan
   sambungan native di repo (plugin, provider, layout, drawable, manifest, Pengaturan).
   Jalankan: `npm run test:widget-apk` */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import {
  payloadWidget, payloadKekayaan, payloadAnggaran, payloadTujuan, payloadBulan, payloadWidgets,
} from '../src/lib/view/widgetPayload.js'

let n = 0
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }
const ok = (v, msg) => { assert.ok(v, msg); n += 1 }
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const ada = (p) => existsSync(new URL('../' + p, import.meta.url))
const tanpaAngka = (s) => !/\d/.test(String(s))

/* ---- Ringkasan: Total Kekayaan + sisa anggaran ---- */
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
ok(tanpaAngka(samar.nilai + samar.nilai2), 'tidak ada angka tersisa saat samar')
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
eq(payloadWidget({ kekayaan: 1000, waktu: 'bukan tanggal' }).waktu, '')
eq(payloadWidget({ kekayaan: 0, budgetLimit: 100000, budgetUsed: 100000, budgetPct: 50 }).persen, 50)

/* ---- Kekayaan (2x2): nilai + perubahan bulan ini ---- */
const naik = payloadKekayaan({
  kekayaan: 12450000, wealthMonth: { diff: 320000, pct: 2.64, up: true }, gelap: true, waktu: jam,
})
eq(naik.kosong, false)
eq(naik.nilai, 'Rp 12,4 jt', 'nilai 2x2 diringkas agar muat')
eq(naik.delta, '▲ 2,6%')
eq(naik.sub, '+Rp 320.000')
eq(naik.warna, 'hijau')
eq(naik.waktu, 'Diperbarui 17.45')

const turun = payloadKekayaan({ kekayaan: 9000000, wealthMonth: { diff: -500000, pct: -5.26, up: false } })
eq(turun.delta, '▼ 5,3%')
eq(turun.sub, '-Rp 500.000')
eq(turun.warna, 'merah')

const tanpaPersen = payloadKekayaan({ kekayaan: 9000000, wealthMonth: { diff: 50000, pct: 0, up: true } })
eq(tanpaPersen.delta, '▲ Rp 50.000', 'tanpa persen, selisih nominal yang tampil')
eq(tanpaPersen.warna, 'hijau')

const tetap = payloadKekayaan({ kekayaan: 9000000, wealthMonth: { diff: 0, pct: 0, up: true } })
eq(tetap.delta, '—')
eq(tetap.sub, 'Tidak berubah bulan ini')
eq(tetap.warna, 'netral')

const tanpaRiwayat = payloadKekayaan({ kekayaan: 9000000, wealthMonth: null })
eq(tanpaRiwayat.sub, 'Belum ada riwayat bulan ini')
eq(tanpaRiwayat.warna, 'netral')

const kekayaanSamar = payloadKekayaan({
  kekayaan: 12450000, wealthMonth: { diff: 320000, pct: 2.64, up: true }, masked: true, gelap: false,
})
ok(tanpaAngka(kekayaanSamar.nilai + kekayaanSamar.delta + kekayaanSamar.sub), 'kekayaan samar tanpa angka')
eq(kekayaanSamar.warna, 'netral')
eq(kekayaanSamar.gelap, false)

const kekayaanKosong = payloadKekayaan({ kosong: true })
eq(kekayaanKosong.kosong, true)
eq(kekayaanKosong.nilai, 'Buka Avara')
eq(kekayaanKosong.warna, 'netral')

/* ---- Anggaran (4x2): cincin, sisa, jatah harian ---- */
const aman = payloadAnggaran({
  budgetLimit: 2000000, budgetUsed: 1150000, budgetPct: 57.5,
  safe: { left: 850000, perDay: 42500, until: '25 Des', over: false, days: 20, limit: 2000000, spent: 1150000 },
  gelap: true,
})
eq(aman.ada, true)
eq(aman.label, 'Sisa anggaran')
eq(aman.nilai, 'Rp 850.000')
eq(aman.persen, 58)
eq(aman.ringTeks, '58%')
eq(aman.ringSub, 'terpakai')
eq(aman.perHari, 'Rp 42.500 / hari')
eq(aman.sampai, 's.d. 25 Des')
eq(aman.nada, 'aman')

const waspada = payloadAnggaran({
  budgetLimit: 1000000, budgetUsed: 900000, budgetPct: 90,
  safe: { left: 100000, perDay: 5000, until: '5 Jan', over: false },
})
eq(waspada.nada, 'waspada')
eq(waspada.perHari, 'Rp 5.000 / hari')

const over = payloadAnggaran({
  budgetLimit: 1000000, budgetUsed: 1200000, budgetPct: 120,
  safe: { left: -200000, perDay: 0, until: '25 Des', over: true },
})
eq(over.label, 'Lewat anggaran')
eq(over.nilai, 'Rp 200.000')
eq(over.persen, 100, 'cincin dijepit 100')
eq(over.nada, 'lewat')
eq(over.perHari, 'Jatah harian habis')
eq(over.sampai, '')

const anggaranSamar = payloadAnggaran({
  budgetLimit: 1000000, budgetUsed: 1200000, budgetPct: 120,
  safe: { left: -200000, perDay: 0, until: '25 Des', over: true }, masked: true,
})
ok(tanpaAngka(anggaranSamar.nilai + anggaranSamar.ringTeks + anggaranSamar.perHari), 'anggaran samar tanpa angka')
eq(anggaranSamar.persen, -1, 'cincin samar tanpa isi')
eq(anggaranSamar.nada, 'kosong', 'warna tidak membocorkan status saat samar')
eq(anggaranSamar.label, 'Sisa anggaran')
eq(anggaranSamar.sampai, '')

const tanpaAnggaran = payloadAnggaran({ budgetLimit: 0, budgetUsed: 50000, budgetPct: 0 })
eq(tanpaAnggaran.ada, false)
eq(tanpaAnggaran.persen, -1)
eq(tanpaAnggaran.nilai, '—')
eq(tanpaAnggaran.perHari, 'Atur di menu Anggaran')
eq(tanpaAnggaran.nada, 'kosong')

const anggaranKosong = payloadAnggaran({ kosong: true })
eq(anggaranKosong.kosong, true)
eq(anggaranKosong.ada, false)
eq(anggaranKosong.persen, -1)
eq(anggaranKosong.perHari, 'Buka Avara untuk menyegarkan')

/* ---- Tujuan (4x2): satu tujuan terdekat selesai ---- */
const tujuan = payloadTujuan({
  goals: [
    { id: 'g2', name: 'Laptop', target_amount: 15000000, saved: 3000000 },
    { id: 'g1', name: 'Dana darurat', target_amount: 10000000, saved: 6500000 },
  ],
})
eq(tujuan.ada, true)
eq(tujuan.nama, 'Dana darurat', 'memilih progres tertinggi yang belum selesai')
eq(tujuan.sub, 'Rp 6,5 jt dari Rp 10 jt')
eq(tujuan.persen, 65)
eq(tujuan.nilai, 'Rp 6,5 jt')
eq(tujuan.dari, 'dari Rp 10 jt')
eq(tujuan.persenTeks, '65%')
eq(tujuan.selesai, false)
eq(tujuan.warna, 'ungu')

const tujuanHampir = payloadTujuan({
  goals: [
    { id: 'g1', name: 'Dana darurat', target_amount: 10000000, saved: 10000000 },
    { id: 'g2', name: 'Laptop', target_amount: 15000000, saved: 3000000 },
  ],
})
eq(tujuanHampir.nama, 'Laptop', 'tujuan selesai tidak mengalahkan yang belum')

const tujuanSelesai = payloadTujuan({
  goals: [{ id: 'g1', name: 'Liburan', target_amount: 5000000, saved: 5200000 }],
})
eq(tujuanSelesai.selesai, true)
eq(tujuanSelesai.persen, 100)
eq(tujuanSelesai.warna, 'hijau')

const tujuanSamar = payloadTujuan({
  goals: [{ id: 'g1', name: 'Dana darurat', target_amount: 10000000, saved: 6500000 }],
  masked: true,
})
ok(tanpaAngka(tujuanSamar.sub + tujuanSamar.persenTeks), 'tujuan samar tanpa angka')
eq(tujuanSamar.persen, -1)
eq(tujuanSamar.warna, 'netral')

const tujuanKosongDaftar = payloadTujuan({ goals: [] })
eq(tujuanKosongDaftar.ada, false)
eq(tujuanKosongDaftar.nama, 'Belum ada tujuan')
eq(tujuanKosongDaftar.persen, -1)
const tujuanBelumDimuat = payloadTujuan({ kosong: true })
eq(tujuanBelumDimuat.kosong, true)
eq(tujuanBelumDimuat.ada, false)

/* ---- Bulan ini (2x2): pengeluaran vs bulan lalu ---- */
const bulanNaik = payloadBulan({ bulanIni: { now: 2850000, before: 2540000, pct: 12 }, waktu: jam })
eq(bulanNaik.kosong, false)
eq(bulanNaik.nilai, 'Rp 2,85 jt')
eq(bulanNaik.delta, '▲ 12%')
eq(bulanNaik.sub, 'dari bulan lalu')
eq(bulanNaik.warna, 'merah', 'pengeluaran naik ditandai merah')
eq(bulanNaik.waktu, 'Diperbarui 17.45')

const bulanTurun = payloadBulan({ bulanIni: { now: 1500000, before: 2000000, pct: -25 } })
eq(bulanTurun.delta, '▼ 25%')
eq(bulanTurun.warna, 'hijau', 'pengeluaran turun ditandai hijau')

const bulanSama = payloadBulan({ bulanIni: { now: 2000000, before: 2000000, pct: 0 } })
eq(bulanSama.delta, '—')
eq(bulanSama.sub, 'Sama dengan bulan lalu')
eq(bulanSama.warna, 'netral')

const bulanTanpaPembanding = payloadBulan({ bulanIni: { now: 2000000, before: 0, pct: null } })
eq(bulanTanpaPembanding.sub, 'Belum ada pembanding')
eq(bulanTanpaPembanding.warna, 'netral')

const bulanSamar = payloadBulan({ bulanIni: { now: 2850000, before: 2540000, pct: 12 }, masked: true })
ok(tanpaAngka(bulanSamar.nilai + bulanSamar.delta + bulanSamar.sub), 'bulan samar tanpa angka')
eq(bulanSamar.warna, 'netral')

const bulanKosong = payloadBulan({ bulanIni: null })
eq(bulanKosong.kosong, true)
eq(bulanKosong.nilai, 'Buka Avara')
eq(bulanKosong.warna, 'netral')

/* ---- Semua widget dalam satu panggilan ---- */
const semua = payloadWidgets({
  kekayaan: 12450000, wealthMonth: { diff: 320000, pct: 2.64, up: true },
  budgetLimit: 2000000, budgetUsed: 1150000, budgetPct: 57.5,
  safe: { left: 850000, perDay: 42500, until: '25 Des', over: false },
  goals: [{ id: 'g1', name: 'Dana darurat', target_amount: 10000000, saved: 6500000 }],
  bulanIni: { now: 2850000, before: 2540000, pct: 12 },
  masked: false, gelap: false, waktu: jam,
})
eq(Object.keys(semua).sort(), ['anggaran', 'bulan', 'cepat', 'kekayaan', 'ringkasan', 'tujuan'])
eq(semua.gelap, undefined, 'gelap tidak ikut di tingkat atas')
for (const k of ['ringkasan', 'kekayaan', 'anggaran', 'tujuan', 'bulan', 'cepat']) {
  eq(semua[k].gelap, false, `tema terang diteruskan ke ${k}`)
  eq(semua[k].samar ?? false, false)
}
eq(semua.cepat.gelap, false)
eq(Object.keys(semua.cepat).length, 1, 'Catat cepat hanya butuh tema')

/* ---- sambungan native: plugin, provider, manifest, resource ---- */
const plugin = read('scripts/android-native/AvaraWidgetPlugin.java')
ok(plugin.includes('@CapacitorPlugin(name = "AvaraWidget")'), 'nama plugin AvaraWidget')
for (const m of ['perbarui', 'hapus', 'pasang', 'requestPinAppWidget']) ok(plugin.includes(m), `plugin memuat ${m}`)
ok(plugin.includes('getObject("widgets")'), 'plugin membaca payload bersarang widgets')
ok(plugin.includes('call.getString("jenis"') && plugin.includes('AvaraWidgetProvider.kelas(jenis)'),
  'pasang memilih provider menurut jenis')
ok(plugin.includes('segarkanSemua') && plugin.includes('ALL_PREFS'), 'semua widget disegarkan dan dikosongkan')
ok(read('scripts/android-native/MainActivity.java').includes('registerPlugin(AvaraWidgetPlugin.class)'), 'plugin didaftarkan di MainActivity')

const provider = read('scripts/android-native/AvaraWidgetProvider.java')
ok(provider.includes('extends AppWidgetProvider'), 'provider AppWidget')
for (const s of ['id.avara.app://catat?jenis=keluar', 'id.avara.app://ai?mic=1']) {
  ok(provider.includes(s) || read('scripts/android-native/AvaraWidgetCepat.java').includes(s), `tautan ${s}`)
}
ok(provider.includes('setBackgroundResource') && provider.includes('avara_widget_bg_terang'), 'latar ikut tema')
ok(provider.includes('setOnClickPendingIntent(R.id.avara_widget_akar'), 'area widget membuka aplikasi')
ok(provider.includes('bilahBitmap') && provider.includes('drawRoundRect'), 'bilah progres digambar di Java')
ok(provider.includes('bilahBitmap') && read('scripts/android-native/AvaraWidgetAnggaran.java').includes('setImageViewBitmap'),
  'bitmap bilah dipasang ke ImageView')
for (const k of ['ringkasan', 'kekayaan', 'anggaran', 'tujuan', 'bulan', 'cepat']) {
  ok(provider.includes(`"${k}"`), `prefFor/kelas mengenal ${k}`)
}

const widgetFiles = [
  ['AvaraWidgetProvider', '', 'avara_widget', 'avara_widget_bg_gelap', '250dp', '110dp'],
  ['AvaraWidgetKekayaan', 'kekayaan', 'avara_widget_kekayaan', 'avara_widget_bg_kekayaan_gelap', '110dp', '110dp'],
  ['AvaraWidgetAnggaran', 'anggaran', 'avara_widget_anggaran', 'avara_widget_bg_anggaran_gelap', '250dp', '110dp'],
  ['AvaraWidgetTujuan', 'tujuan', 'avara_widget_tujuan', 'avara_widget_bg_tujuan_gelap', '250dp', '110dp'],
  ['AvaraWidgetBulan', 'bulan', 'avara_widget_bulan', 'avara_widget_bg_bulan_gelap', '110dp', '110dp'],
  ['AvaraWidgetCepat', 'cepat', 'avara_widget_cepat', 'avara_widget_bg_cepat_gelap', '250dp', '52dp'],
]
for (const [kelas, jenis, layoutName, bgGelap, minW, minH] of widgetFiles) {
  const java = read(`scripts/android-native/${kelas}.java`)
  if (jenis) {
    ok(java.includes('extends AvaraWidgetProvider'), `${kelas} turunan AvaraWidgetProvider`)
    ok(java.includes(`PREF_${jenis.toUpperCase()}`), `${kelas} memakai prefs sendiri`)
    ok(java.includes(`avara_widget_bg_${jenis}_gelap`) && java.includes(`avara_widget_bg_${jenis}_terang`),
      `${kelas} memakai latar tema sendiri`)
  }
  ok(ada(`scripts/android-widget/res/layout/${layoutName}.xml`), `ada layout ${layoutName}`)
  const layout = read(`scripts/android-widget/res/layout/${layoutName}.xml`)
  ok(layout.includes('@+id/avara_widget_akar'), `${layoutName} punya id akar`)
  ok(layout.includes('@drawable/' + bgGelap), `${layoutName} memakai latar ${bgGelap}`)
  ok(ada(`scripts/android-widget/res/drawable/${bgGelap}.xml`), `ada latar ${bgGelap}`)
  ok(ada(`scripts/android-widget/res/drawable/${bgGelap.replace(/_gelap$/, '_terang')}.xml`),
    `ada latar ${bgGelap.replace(/_gelap$/, '_terang')}`)
  for (const s of ['hijau', 'merah', 'ungu', 'netral']) {
    ok(ada(`scripts/android-widget/res/drawable/avara_widget_pill_${s}.xml`), `ada pill ${s}`)
    ok(ada(`scripts/android-widget/res/drawable/avara_widget_pill_${s}_terang.xml`), `ada pill ${s} terang`)
  }
  const infoPath = `scripts/android-widget/res/xml/${jenis ? layoutName + '_info' : 'avara_widget_info'}.xml`
  ok(ada(infoPath), `ada ${infoPath}`)
  const info = read(infoPath)
  ok(info.includes(`android:minWidth="${minW}"`) && info.includes(`android:minHeight="${minH}"`),
    `${kelas} berukuran minimum ${minW} x ${minH}`)
  ok(info.includes('android:updatePeriodMillis="0"'), `${kelas} tanpa jadwal pembaruan sistem`)
  ok(info.includes(`@layout/${layoutName}`), `${kelas} memakai layout ${layoutName}`)
  ok(info.includes('@string/'), `${kelas} punya keterangan pemilih widget`)
}

/* id yang dipakai Java harus ada di layout masing-masing */
const idPerWidget = [
  ['AvaraWidgetProvider', 'avara_widget', ['judul', 'nilai', 'baris2', 'label2', 'nilai2', 'bilah', 'waktu', 'catat', 'ai']],
  ['AvaraWidgetKekayaan', 'avara_widget_kekayaan', ['judul', 'nilai', 'delta', 'sub']],
  ['AvaraWidgetAnggaran', 'avara_widget_anggaran', ['judul', 'label', 'nilai', 'bilah', 'gambar', 'perhari', 'sampai']],
  ['AvaraWidgetTujuan', 'avara_widget_tujuan', ['judul', 'nama', 'nilai', 'sub', 'persen', 'bilah', 'gambar']],
  ['AvaraWidgetBulan', 'avara_widget_bulan', ['judul', 'nilai', 'delta', 'sub']],
  ['AvaraWidgetCepat', 'avara_widget_cepat', ['keluar', 'masuk', 'ai', 'buka', 'label_keluar', 'label_masuk', 'label_ai', 'label_buka']],
]
for (const [kelas, layoutName, ids] of idPerWidget) {
  const layout = read(`scripts/android-widget/res/layout/${layoutName}.xml`)
  const java = read(`scripts/android-native/${kelas}.java`)
  for (const id of ids) {
    const full = `${layoutName}_${id}`
    ok(layout.includes(`@+id/${full}`), `${layoutName} punya id ${id}`)
    if (id !== 'baris2') ok(java.includes(`R.id.${full}`), `${kelas} memakai id ${id}`)
  }
}
const layoutCepat = read('scripts/android-widget/res/layout/avara_widget_cepat.xml')
for (const d of ['ic_shortcut_keluar', 'ic_shortcut_masuk', 'ic_shortcut_ai', 'ic_stat_avara']) {
  ok(layoutCepat.includes(`@drawable/${d}`), `Catat cepat memakai ikon ${d}`)
}
ok(read('scripts/android-native/AvaraWidgetCepat.java').includes('id.avara.app://catat?jenis=masuk'),
  'Catat cepat membuka pemasukan')
ok(read('scripts/android-native/AvaraWidgetProvider.java').includes('id.avara.app://catat?jenis=keluar'),
  'Ringkasan membuka pengeluaran')

const setup = read('scripts/android-setup.mjs')
for (const [kelas] of widgetFiles) ok(setup.includes(`'${kelas}'`), `receiver ${kelas} ditambahkan ke manifest`)
for (const [kelas, jenis, layoutName] of widgetFiles) {
  ok(setup.includes(jenis ? `'${layoutName}_info'` : `'avara_widget_info'`), `manifest ${kelas} memakai info yang benar`)
}
ok(setup.includes('android.appwidget.action.APPWIDGET_UPDATE'), 'intent-filter appwidget')
ok(setup.includes('android.appwidget.provider'), 'meta-data appwidget.provider')
ok(setup.includes('scripts/android-widget/res'), 'resource widget disalin saat build')

const strings = read('scripts/android-widget/res/values/avara_widget.xml')
for (const s of ['avara_widget_label', 'avara_widget_kekayaan_label', 'avara_widget_anggaran_label',
  'avara_widget_tujuan_label', 'avara_widget_bulan_label', 'avara_widget_cepat_label']) {
  ok(strings.includes(`name="${s}"`), `string ${s} ada`)
  ok(setup.includes(s), `manifest memakai string ${s}`)
}

/* aplikasi mengirim data hanya di APK Android, mengosongkan saat keluar, dan punya pemilih widget */
const dash = read('src/pages/dashboard/useDashboardData.js')
ok(dash.includes('sinkronWidget(') && dash.includes('payloadWidgets('), 'Dashboard mengirim semua widget')
const awalPanggil = dash.indexOf('payloadWidgets(')
const panggilWidget = dash.slice(awalPanggil, awalPanggil + 400)
for (const k of ['wealthMonth', 'safe', 'goals', 'bulanIni', 'masked', 'gelap']) {
  ok(panggilWidget.includes(k), `Dashboard meneruskan ${k}`)
}
ok(dash.includes("addEventListener('avara:tema'"), 'widget ikut tema')
ok(read('src/pages/dashboard/useTxActions.js').includes('hapusWidget'), 'keluar akun mengosongkan widget')

const settings = read('src/components/settings/Settings.jsx')
for (const k of ['ringkasan', 'kekayaan', 'anggaran', 'tujuan', 'bulan', 'cepat']) {
  ok(settings.includes(`key: '${k}'`), `Pengaturan menawarkan widget ${k}`)
}
ok(settings.includes('Widget beranda') && settings.includes('WIDGET_HOME'), 'baris Widget beranda di Pengaturan')
ok(settings.includes("setChoice('widgets')") && settings.includes('pasangWidget(w.key)'), 'pemilih widget membuka lembar')
ok(settings.includes('mintaPasangWidget(jenis)'), 'tombol pasang meneruskan jenis widget')

const bridge = read('src/lib/view/widgetAndroid.js')
ok(bridge.includes('isNativePlatform') && bridge.includes('registerPlugin'), 'jembatan hanya aktif di APK')
ok(bridge.includes('Native.perbarui({ widgets: payloads })') && bridge.includes("key === 'waktu'"),
  'payload terkirim tanpa memicu ulang karena waktu')
ok(bridge.includes('pasangWidget(jenis') && bridge.includes('Native.pasang({ jenis })'), 'jembatan meneruskan jenis')
ok(read('src/lib/view/theme.js').includes("new Event('avara:tema')"), 'pergantian tema memberi sinyal')

const utama = read('scripts/android-native/MainActivity.java')
ok(utama.includes('setVerticalScrollBarEnabled(false)'), 'scrollbar bawaan Android dimatikan')

console.log(`OK - ${n} pemeriksaan`)
