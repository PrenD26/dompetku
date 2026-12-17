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
