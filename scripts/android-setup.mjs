/* Dijalankan di CI setelah `npx cap add android` (folder android/ tidak di-commit). */
import { readFileSync, writeFileSync } from 'node:fs'

const file = 'android/app/src/main/AndroidManifest.xml'
const add = [
  '<uses-permission android:name="android.permission.CAMERA" />',
  '<uses-feature android:name="android.hardware.camera" android:required="false" />',
]
let xml = readFileSync(file, 'utf8')
if (!xml.includes('</manifest>')) throw new Error('AndroidManifest.xml tidak dikenali')
for (const line of add) {
  if (!xml.includes(line)) xml = xml.replace('</manifest>', `    ${line}\n</manifest>`)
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
