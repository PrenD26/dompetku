/* Pembaruan APK: versi terbaru dibaca dari GitHub Releases, lalu APK diunduh dan
   dibuka dengan pemasang bawaan Android. Catatan rilis berisi teks untuk dibaca orang dan, di komentar HTML, isi version.json. */
import { Capacitor } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { FileTransfer } from '@capacitor/file-transfer'
import { FileOpener } from '@capacitor-community/file-opener'
import { compareVersions, readReleaseBody } from '../util/changelog.js'
import { toast } from './toast.js'

const REPO = import.meta.env?.VITE_GITHUB_REPO
let latest = null

export const isApk = () => Capacitor.isNativePlatform()
export const apkInfo = () => latest?.info ?? null

/** 'available' | 'latest' | 'offline' */
export async function findApkUpdate() {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { cache: 'no-store' })
    if (!res.ok) return 'offline'
    const rel = await res.json()
    const version = String(rel.tag_name ?? '').replace(/^v/, '')
    const url = rel.assets?.find((a) => a.name.endsWith('.apk'))?.browser_download_url
    if (!url || compareVersions(version, __APP_VERSION__) <= 0) return 'latest'
    /* Catatan kosong atau teks bebas: tampil teks umum. */
    const releases = readReleaseBody(rel.body)?.releases ?? []
    latest = { url, info: { version, releases } }
    return 'available'
  } catch { return 'offline' }
}

export async function installApk() {
  if (!latest) return
  try {
    toast('Mengunduh pembaruan…', {
      id: 'apk-dl', duration: 10000,
      action: { label: 'Tautan', href: latest.url },
    })
    const { uri } = await Filesystem.getUri({ directory: Directory.Cache, path: 'Avara.apk' })
    await FileTransfer.downloadFile({ url: latest.url, path: uri })
    await FileOpener.open({ filePath: uri, contentType: 'application/vnd.android.package-archive' })
  } catch {
    toast('Pembaruan gagal diunduh atau dipasang. Coba lagi.', {
      id: 'apk-dl', duration: 8000,
      action: { label: 'Buka tautan', href: latest.url },
    })
  }
}
