/* Dijalankan di CI setelah `npx cap add android` (folder android/ tidak di-commit). */
import { readFileSync, writeFileSync } from 'node:fs'

const file = 'android/app/src/main/AndroidManifest.xml'
const add = [
  '<uses-permission android:name="android.permission.CAMERA" />',
  '<uses-feature android:name="android.hardware.camera" android:required="false" />',
  '<uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />',
]
let xml = readFileSync(file, 'utf8')
if (!xml.includes('</manifest>')) throw new Error('AndroidManifest.xml tidak dikenali')
for (const line of add) {
  if (!xml.includes(line)) xml = xml.replace('</manifest>', `    ${line}\n</manifest>`)
}
/* Tautan id.avara.app://login untuk kembali dari login Google. */
if (!xml.includes('android:scheme="id.avara.app"')) {
  if (!xml.includes('</activity>')) throw new Error('MainActivity tidak ditemukan')
  xml = xml.replace('</activity>', `    <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="id.avara.app" android:host="login" />
            </intent-filter>
        </activity>`)
}
writeFileSync(file, xml)
console.log('Izin Android ditambahkan.')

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
