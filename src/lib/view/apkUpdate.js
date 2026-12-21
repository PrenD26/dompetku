/* Pembaruan APK: versi terbaru dibaca dari feed rilis GitHub (tanpa API yang dibatasi
   kuota per IP), lalu APK diunduh dan dibuka dengan pemasang bawaan Android. Catatan
   rilis diambil dari CHANGELOG.md pada tag rilis itu. */
import { Capacitor, CapacitorHttp } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { FileTransfer } from '@capacitor/file-transfer'
import { FileOpener } from '@capacitor-community/file-opener'
import { compareVersions, parseChangelog } from '../util/changelog.js'
import { toast } from './toast.js'

const REPO = import.meta.env?.VITE_GITHUB_REPO
let latest = null

export const isApk = () => Capacitor.isNativePlatform()
export const apkInfo = () => latest?.info ?? null

/** Rilis teratas dari feed Atom GitHub -> { tag, version } atau null. */
export function parseLatestRelease(xml) {
  const entry = /<entry\b[\s\S]*?<\/entry>/.exec(String(xml ?? ''))?.[0]
  const href = entry && /href="[^"]*\/releases\/tag\/([^"]+)"/.exec(entry)?.[1]
  if (!href) return null
  let tag
  try { tag = decodeURIComponent(href.replace(/&amp;/g, '&')) } catch { return null }
  const version = tag.replace(/^v/, '')
  return /^\d+\.\d+\.\d+$/.test(version) ? { tag, version } : null
}

async function fetchText(url) {
  if (isApk()) {
    /* HTTP native tidak kena CORS WebView untuk halaman github.com. */
    const res = await CapacitorHttp.get({
      url, responseType: 'text', connectTimeout: 15000, readTimeout: 20000,
    })
    if (!(res.status >= 200 && res.status < 300)) throw new Error(`HTTP ${res.status}`)
    return typeof res.data === 'string' ? res.data : JSON.stringify(res.data ?? '')
  }
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.text()
}

/** 'available' | 'latest' | 'offline' */
export async function findApkUpdate() {
  try {
    const rel = parseLatestRelease(await fetchText(`https://github.com/${REPO}/releases.atom`))
    if (!rel) return 'offline'
    if (compareVersions(rel.version, __APP_VERSION__) <= 0) { latest = null; return 'latest' }
    const url = `https://github.com/${REPO}/releases/download/${encodeURIComponent(rel.tag)}/Avara.apk`
    let releases = []
    try {
      const md = await fetchText(`https://raw.githubusercontent.com/${REPO}/${encodeURIComponent(rel.tag)}/CHANGELOG.md`)
      releases = parseChangelog(md).slice(0, 5)
    } catch { /* catatan gagal dimuat: modal tetap tampil dengan teks umum */ }
    latest = { url, info: { version: rel.version, releases } }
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
