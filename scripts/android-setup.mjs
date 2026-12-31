/* Dijalankan di CI setelah `npx cap add android` (folder android/ tidak di-commit). */
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs'

const file = 'android/app/src/main/AndroidManifest.xml'
const add = [
  '<uses-permission android:name="android.permission.CAMERA" />',
  '<uses-permission android:name="android.permission.RECORD_AUDIO" />',
  '<uses-feature android:name="android.hardware.camera" android:required="false" />',
  '<uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />',
  /* Menu Catat dari notifikasi: minta pengecualian hemat baterai supaya pendengar tidak dimatikan sistem. */
  '<uses-permission android:name="android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS" />',
  /* Sidik jari di layar kunci (BiometricPrompt). */
  '<uses-permission android:name="android.permission.USE_BIOMETRIC" />',
  /* Notifikasi tetap "Catat cepat" (Android 13+ meminta izin) dan memunculkannya lagi setelah HP restart. */
  '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />',
  '<uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />',
  /* Getar halus saat mengetuk menu dan segmen (@capacitor/haptics). */
  '<uses-permission android:name="android.permission.VIBRATE" />',
]
let xml = readFileSync(file, 'utf8')
if (!xml.includes('</manifest>')) throw new Error('AndroidManifest.xml tidak dikenali')
for (const line of add) {
  if (!xml.includes(line)) xml = xml.replace('</manifest>', `    ${line}\n</manifest>`)
}
/* Suara jawaban AI (AvaraSuaraPlugin.java): sejak Android 11 aplikasi harus menyatakan ingin melihat layanan TTS,
   kalau tidak TextToSpeech gagal terhubung ke mesin suara. */
if (!xml.includes('TTS_SERVICE')) {
  xml = xml.replace('</manifest>', `    <queries>
        <intent>
            <action android:name="android.intent.action.TTS_SERVICE" />
        </intent>
    </queries>
</manifest>`)
}
/* Tautan id.avara.app://login (login Google), id.avara.app://drive (izin Google Drive),
   dan id.avara.app://update (notifikasi pembaruan) untuk kembali ke aplikasi. */
if (!xml.includes('android:host="drive"')) {
  if (!xml.includes('</activity>')) throw new Error('MainActivity tidak ditemukan')
  xml = xml.replace('</activity>', `    <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="id.avara.app" android:host="login" />
                <data android:scheme="id.avara.app" android:host="drive" />
                <data android:scheme="id.avara.app" android:host="update" />
            </intent-filter>
        </activity>`)
}
/* Menu Bagikan: gambar, PDF, CSV, dan Excel masuk ke impor statement (AvaraBagikanPlugin.java). */
if (!xml.includes('android.intent.action.SEND_MULTIPLE')) {
  if (!xml.includes('</activity>')) throw new Error('MainActivity tidak ditemukan')
  xml = xml.replace('</activity>', `    <intent-filter android:label="Impor ke Avara">
                <action android:name="android.intent.action.SEND" />
                <action android:name="android.intent.action.SEND_MULTIPLE" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="image/*" />
                <data android:mimeType="application/pdf" />
                <data android:mimeType="text/csv" />
                <data android:mimeType="text/comma-separated-values" />
                <data android:mimeType="text/x-csv" />
                <data android:mimeType="application/csv" />
                <data android:mimeType="application/vnd.ms-excel" />
                <data android:mimeType="application/vnd.ms-excel.sheet.macroEnabled.12" />
                <data android:mimeType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" />
            </intent-filter>
        </activity>`)
}
/* Pendengar notifikasi (Catat dari notifikasi di Pengaturan). Kode Java-nya ada di scripts/android-native/. */
if (!xml.includes('AvaraNotifPendengar')) {
  if (!xml.includes('</application>')) throw new Error('Tag application tidak ditemukan')
  xml = xml.replace('</application>', `    <service
            android:name=".AvaraNotifPendengar"
            android:exported="true"
            android:label="Avara"
            android:permission="android.permission.BIND_NOTIFICATION_LISTENER_SERVICE">
            <intent-filter>
                <action android:name="android.service.notification.NotificationListenerService" />
            </intent-filter>
        </service>
    </application>`)
}
/* Catat cepat tanpa membuka aplikasi: ubin di panel pengaturan cepat (AvaraCatatTile.java) dan pintasan tahan-lama
   ikon aplikasi (res/xml/shortcuts.xml). Keduanya membuka id.avara.app://catat, ditangani src/lib/view/catatLink.js. */
if (!xml.includes('AvaraCatatTile')) {
  if (!xml.includes('</application>')) throw new Error('Tag application tidak ditemukan')
  xml = xml.replace('</application>', `    <service
            android:name=".AvaraCatatTile"
            android:exported="true"
            android:icon="@drawable/ic_tile_catat"
            android:label="Catat Avara"
            android:permission="android.permission.BIND_QUICK_SETTINGS_TILE">
            <intent-filter>
                <action android:name="android.service.quicksettings.action.QS_TILE" />
            </intent-filter>
        </service>
    </application>`)
}
/* Ubin "Tanya Avara AI" di panel pengaturan cepat (AvaraAiTile.java): membuka id.avara.app://ai?mic=1. */
if (!xml.includes('AvaraAiTile')) {
  if (!xml.includes('</application>')) throw new Error('Tag application tidak ditemukan')
  xml = xml.replace('</application>', `    <service
            android:name=".AvaraAiTile"
            android:exported="true"
            android:icon="@drawable/ic_tile_ai"
            android:label="Tanya Avara AI"
            android:permission="android.permission.BIND_QUICK_SETTINGS_TILE">
            <intent-filter>
                <action android:name="android.service.quicksettings.action.QS_TILE" />
            </intent-filter>
        </service>
    </application>`)
}
/* Notifikasi tetap "Catat cepat" dengan kolom balas: penerima balasan dan penerima boot (AvaraBalasReceiver.java, AvaraBootReceiver.java). */
if (!xml.includes('AvaraBalasReceiver')) {
  if (!xml.includes('</application>')) throw new Error('Tag application tidak ditemukan')
  xml = xml.replace('</application>', `    <receiver android:name=".AvaraBalasReceiver" android:exported="false" />
        <receiver android:name=".AvaraBootReceiver" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
            </intent-filter>
        </receiver>
    </application>`)
}
/* Widget layar utama Avara (AvaraWidgetProvider dan turunannya). Dicari pemilih widget
   lewat intent-filter APPWIDGET_UPDATE dan meta-data appwidget.provider. Satu receiver
   per jenis widget. */
const WIDGET_RECEIVERS = [
  ['AvaraWidgetProvider', 'avara_widget_label', 'avara_widget_info'],
  ['AvaraWidgetKekayaan', 'avara_widget_kekayaan_label', 'avara_widget_kekayaan_info'],
  ['AvaraWidgetAnggaran', 'avara_widget_anggaran_label', 'avara_widget_anggaran_info'],
  ['AvaraWidgetTujuan', 'avara_widget_tujuan_label', 'avara_widget_tujuan_info'],
  ['AvaraWidgetBulan', 'avara_widget_bulan_label', 'avara_widget_bulan_info'],
  ['AvaraWidgetCepat', 'avara_widget_cepat_label', 'avara_widget_cepat_info'],
]
if (!xml.includes('</application>')) throw new Error('Tag application tidak ditemukan')
for (const [kelas, label, info] of WIDGET_RECEIVERS) {
  if (xml.includes(`android:name=".${kelas}"`)) continue
  xml = xml.replace('</application>', `    <receiver
            android:name=".${kelas}"
            android:exported="false"
            android:label="@string/${label}">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/${info}" />
        </receiver>
    </application>`)
}
if (!xml.includes('android.app.shortcuts')) {
  if (!xml.includes('</activity>')) throw new Error('MainActivity tidak ditemukan')
  xml = xml.replace('</activity>', `    <meta-data android:name="android.app.shortcuts" android:resource="@xml/shortcuts" />
        </activity>`)
}
writeFileSync(file, xml)
console.log('Izin Android ditambahkan.')

/* Kode native: plugin Capacitor lokal + pendengar notifikasi. MainActivity bawaan Capacitor kosong, jadi ditimpa
   dengan yang mendaftarkan plugin; kalau berkasnya tidak ada, build dihentikan agar tidak diam-diam tanpa plugin. */
const javaDir = 'android/app/src/main/java/id/avara/app'
if (!existsSync(`${javaDir}/MainActivity.java`)) throw new Error('MainActivity.java bawaan Capacitor tidak ditemukan')
if (!existsSync('scripts/android-native')) throw new Error('Folder scripts/android-native tidak ditemukan')
cpSync('scripts/android-native', javaDir, { recursive: true })
/* Repo GitHub untuk AvaraUpdateWorker.java (dibaca dari env build yang sama dengan VITE_GITHUB_REPO). */
const repo = process.env.VITE_GITHUB_REPO
if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('VITE_GITHUB_REPO belum diisi atau tidak dikenali')
writeFileSync(`${javaDir}/AvaraUpdateRepo.java`, `package id.avara.app;\n\n/* Dibuat scripts/android-setup.mjs dari VITE_GITHUB_REPO. */\nfinal class AvaraUpdateRepo {\n    static final String REPO = ${JSON.stringify(repo)};\n\n    private AvaraUpdateRepo() { }\n}\n`)
console.log('Kode native Avara dipasang.')

/* Sidik jari (androidx.biometric) dan pemeriksaan pembaruan latar (androidx.work). */
const app = 'android/app/build.gradle'
let appGradle = readFileSync(app, 'utf8')
const deps = [
  ['androidx.biometric', 'implementation "androidx.biometric:biometric:1.1.0"', 'Dependensi biometrik ditambahkan.'],
  ['androidx.work', 'implementation "androidx.work:work-runtime:2.9.1"', 'Dependensi WorkManager ditambahkan.'],
]
for (const [penanda, baris, pesan] of deps) {
  if (appGradle.includes(penanda)) continue
  if (!/dependencies\s*\{/.test(appGradle)) throw new Error('Blok dependencies di app/build.gradle tidak ditemukan')
  appGradle = appGradle.replace(/dependencies\s*\{/, (m) => `${m}\n    ${baris}`)
  writeFileSync(app, appGradle)
  console.log(pesan)
}

/* Nomor versi APK mengikuti package.json: 4.5.2 → versionCode 452. */
const gradle = 'android/app/build.gradle'
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const code = Number(version.split('.').join(''))
const before = readFileSync(gradle, 'utf8')
const after = before
  .replace(/versionCode \d+/, `versionCode ${code}`)
  .replace(/versionName "[^"]*"/, `versionName "${version}"`)
if (after === before) throw new Error('build.gradle tidak dikenali')
writeFileSync(gradle, after)
console.log(`Versi APK ${version} (${code}).`)

/* Ikon aplikasi: timpa ikon bawaan Capacitor dengan logo Avara. Berkas PNG-nya dirender dari
   public/pwa-512.png dan public/pwa-maskable-512.png (ikon biasa, bulat, dan lapisan depan ikon adaptif). */
const icons = 'scripts/android-icons'
if (!existsSync(icons)) throw new Error('Folder scripts/android-icons tidak ditemukan')
cpSync(icons, 'android/app/src/main/res', { recursive: true })
console.log('Ikon Avara dipasang.')

/* Resource widget layar utama: layout, latar, info appwidget, dan label (scripts/android-widget/res). */
const widgetRes = 'scripts/android-widget/res'
if (!existsSync(widgetRes)) throw new Error('Folder resource widget tidak ditemukan')
cpSync(widgetRes, 'android/app/src/main/res', { recursive: true })
console.log('Resource widget dipasang.')

/* Gradle di CI: lebih cepat dan tahan jaringan lambat. Batas unduhan bawaan Gradle hanya 30 dtk,
   sehingga satu server yang lambat sudah cukup menggagalkan build. Nilai yang sudah ada di
   gradle.properties bawaan Capacitor (mis. jvmargs) ditimpa, sisanya ditambahkan. */
const propsFile = 'android/gradle.properties'
let props = existsSync(propsFile) ? readFileSync(propsFile, 'utf8') : ''
const wanted = {
  'org.gradle.jvmargs': '-Xmx3g -Dfile.encoding=UTF-8',
  'org.gradle.parallel': 'true',
  'org.gradle.caching': 'true',
  'systemProp.org.gradle.internal.http.connectionTimeout': '120000',
  'systemProp.org.gradle.internal.http.socketTimeout': '120000',
  'systemProp.org.gradle.internal.repository.max.retries': '5',
}
for (const [key, value] of Object.entries(wanted)) {
  const re = new RegExp(`^${key.replace(/\./g, '\\.')}\\s*=.*$`, 'm')
  props = re.test(props) ? props.replace(re, `${key}=${value}`) : `${props.replace(/\s*$/, '\n')}${key}=${value}\n`
}
writeFileSync(propsFile, props)
console.log('Pengaturan Gradle CI dipasang.')
