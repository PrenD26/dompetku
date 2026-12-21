// Google Drive: login izin (Google Identity Services) dan operasi berkas.
// Izin yang diminta hanya "drive.file": aplikasi hanya melihat berkas yang dibuatnya sendiri.
// Di APK jendela izin GIS tidak bisa dibuka dari WebView, jadi izin diminta lewat browser HP
// (lihat `nativeToken` dan driveReturn.js).
import { Capacitor } from '@capacitor/core'
import { App } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { driveAuthUrl, parseDriveReturn, NATIVE_RETURN } from './driveReturn'
import { pilihSimpan } from './cadanganAman'

const SCOPE = 'https://www.googleapis.com/auth/drive.file'
const FOLDER = 'AvaraId'

let gis
const loadGis = () =>
  (gis ??= new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) return resolve()
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => { gis = null; reject(new Error('Gagal memuat layanan Google. Periksa internet.')) }
    document.head.appendChild(s)
  }))

/* Token disimpan di localStorage selama masa berlakunya (±1 jam) supaya membuka menu
   cadangan atau memuat ulang aplikasi tidak memanggil Google lagi. `grant` menandai
   perangkat ini sudah pernah memberi izin: hanya perangkat seperti itu yang boleh
   mencoba jalur diam-diam. */
const TOKEN_KEY = 'avara:drive:token'
const GRANT_KEY = 'avara:drive:grant'

let token = null
const readToken = () => {
  if (token) return token
  try { token = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null') } catch { token = null }
  return token
}
const dropToken = () => {
  token = null
  try { localStorage.removeItem(TOKEN_KEY) } catch { /* abaikan */ }
}

const saveToken = (t, hint) => {
  token = t
  try {
    localStorage.setItem(TOKEN_KEY, JSON.stringify(t))
    localStorage.setItem(GRANT_KEY, hint || '1')
  } catch { /* abaikan */ }
}

// Token yang masih berlaku, tanpa menyentuh Google sama sekali.
export const peekToken = () => {
  const t = readToken()
  return t && t.exp > Date.now() + 60000 ? t.value : null
}
export const hasGrant = (hint) => {
  try { return localStorage.getItem(GRANT_KEY) === (hint || '1') } catch { return false }
}

/* Di APK tidak ada jalur diam-diam (butuh browser), jadi cadangan otomatis hanya jalan selama token
   masih berlaku; selebihnya cukup pengingat. Di web selalu boleh dicoba. */
export const canGoSilent = () => !Capacitor.isNativePlatform() || !!peekToken()

/* ---- APK: izin lewat browser HP ---------------------------------------------------------- */
const PENDING_KEY = 'avara:drive:pending'
const HANDLED_KEY = 'avara:drive:handled'
const PENDING_MS = 10 * 60 * 1000
const CANCELLED = 'Izin Google dibatalkan.'

/* Penunggu hasil izin yang sedang berjalan (satu saja). Bila aplikasi sempat dimatikan Android selama
   di browser, penunggunya hilang; tokennya tetap disimpan dan dipakai ketukan berikutnya. */
let waiter = null

const readPending = () => {
  try {
    const p = JSON.parse(localStorage.getItem(PENDING_KEY) || 'null')
    return p && Date.now() - p.at < PENDING_MS ? p : null
  } catch { return null }
}
const clearPending = () => { try { localStorage.removeItem(PENDING_KEY) } catch { /* abaikan */ } }

const returnMessage = (error) =>
  error === 'access_denied' ? CANCELLED : 'Izin Google gagal diterima. Coba lagi.'

/** Tautan id.avara.app://drive masuk (dipanggil native.js saat aplikasi dibuka atau kembali dari browser). */
export function handleDriveReturn(url) {
  if (!String(url ?? '').startsWith(NATIVE_RETURN)) return
  /* Tautan pembuka bisa terbaca lagi setelah halaman dimuat ulang. */
  if (sessionStorage.getItem(HANDLED_KEY) === url) return
  sessionStorage.setItem(HANDLED_KEY, url)
  Browser.close().catch(() => {})
  const pending = readPending()
  const r = parseDriveReturn(url, pending?.state)
  clearPending()
  if (!r?.token) { waiter?.reject(new Error(returnMessage(r?.error))); return }
  saveToken(r.token, pending.hint)
  waiter?.resolve(r.token.value)
}

export function initDriveReturn() {
  App.addListener('appUrlOpen', ({ url }) => handleDriveReturn(url))
  App.getLaunchUrl().then((r) => handleDriveReturn(r?.url))
}

async function nativeToken({ clientId, hint }) {
  const appUrl = import.meta.env.VITE_APP_URL
  if (!appUrl) throw new Error('VITE_APP_URL belum diisi.')
  const state = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
  localStorage.setItem(PENDING_KEY, JSON.stringify({ state, hint, at: Date.now() }))
  waiter?.reject(new Error(CANCELLED))
  return new Promise((resolve, reject) => {
    let closed = 0
    let sub = null
    const me = {
      resolve: (v) => { end(); resolve(v) },
      reject: (e) => { end(); reject(e) },
    }
    function end() {
      clearTimeout(closed); clearTimeout(limit)
      if (waiter === me) waiter = null
      Promise.resolve(sub).then((h) => h?.remove()).catch(() => {})
    }
    /* Jaga-jaga bila pengguna meninggalkan halaman izin tanpa menutupnya. */
    const limit = setTimeout(() => me.reject(new Error(CANCELLED)), PENDING_MS)
    waiter = me
    /* Browser ditutup pengguna sebelum tautan kembali datang: beri jeda, karena saat izin berhasil
       peristiwa ini bisa tiba lebih dulu daripada tautannya. */
    sub = Browser.addListener('browserFinished', () => {
      clearTimeout(closed)
      closed = setTimeout(() => me.reject(new Error(CANCELLED)), 1500)
    })
    Browser.open({ url: driveAuthUrl({ clientId, appUrl, scope: SCOPE, state, hint }) })
      .catch(() => me.reject(new Error('Browser tidak bisa dibuka.')))
  })
}

// interactive=false: coba diam-diam (gagal kalau perlu persetujuan atau popup diblokir)
export async function getToken({ interactive, hint }) {
  const cached = peekToken()
  if (cached) return cached
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
  if (!clientId) throw new Error('VITE_GOOGLE_CLIENT_ID belum diisi.')
  if (Capacitor.isNativePlatform()) {
    if (!interactive) throw new Error('Perlu izin Google.')
    return nativeToken({ clientId, hint })
  }
  await loadGis()
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPE,
      hint,
      callback: (r) => {
        if (r.error) return reject(new Error(r.error_description || r.error))
        saveToken({ value: r.access_token, exp: Date.now() + Number(r.expires_in) * 1000 }, hint)
        resolve(r.access_token)
      },
      error_callback: (e) => reject(new Error(e?.type === 'popup_closed' ? 'Izin Google dibatalkan.' : e?.type || 'popup')),
    })
    client.requestAccessToken({ prompt: interactive ? '' : 'none' })
  })
}

async function api(url, tk, opts = {}) {
  const res = await fetch(url, { ...opts, headers: { Authorization: `Bearer ${tk}`, ...(opts.headers ?? {}) } })
  if (res.status === 401) dropToken()
  if (!res.ok) {
    let msg = `Google Drive menolak permintaan (${res.status})`
    try {
      const j = await res.json()
      const reason = j?.error?.errors?.[0]?.reason
      if (reason === 'accessNotConfigured' || /has not been used|disabled/i.test(j?.error?.message ?? ''))
        msg = 'Google Drive API belum diaktifkan di Google Cloud untuk project ini.'
      else if (j?.error?.message) msg = j.error.message
    } catch { /* abaikan */ }
    throw new Error(msg)
  }
  return opts.raw ? res.text() : res.json()
}

export async function ensureFolder(tk) {
  const q = encodeURIComponent(`name='${FOLDER}' and mimeType='application/vnd.google-apps.folder' and trashed=false`)
  const found = await api(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)&pageSize=1`, tk)
  if (found.files?.length) return found.files[0].id
  const created = await api('https://www.googleapis.com/drive/v3/files?fields=id', tk, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: FOLDER, mimeType: 'application/vnd.google-apps.folder' }),
  })
  return created.id
}

export async function listBackups(tk, folderId) {
  const q = encodeURIComponent(`'${folderId}' in parents and trashed=false`)
  const r = await api(
    `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=createdTime%20desc&pageSize=50&fields=files(id,name,createdTime,size)`,
    tk
  )
  return r.files ?? []
}

export async function uploadBackup(tk, folderId, name, text) {
  const boundary = 'avara' + Math.random().toString(36).slice(2)
  const meta = JSON.stringify({ name, parents: [folderId], mimeType: 'application/json' })
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${text}\r\n--${boundary}--`
  return api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,createdTime', tk, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  })
}

export const downloadBackup = (tk, id) =>
  api(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`, tk, { raw: true })

/* Retensi bertingkat (`pilihSimpan`): 7 terbaru, satu per minggu selama 5 minggu, satu per bulan selama 6 bulan.
   Dulu hanya 14 terbaru, jadi cadangan rusak yang terbuat beberapa hari berturut-turut bisa menghabiskan semua
   salinan yang sehat. */
export async function pruneBackups(tk, folderId) {
  const files = await listBackups(tk, folderId)
  const simpan = pilihSimpan(files)
  for (const f of files.filter((x) => !simpan.has(x.id))) {
    await fetch(`https://www.googleapis.com/drive/v3/files/${f.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tk}` },
    }).catch(() => {})
  }
}
