// Google Drive: login izin (Google Identity Services) dan operasi berkas.
// Izin yang diminta hanya "drive.file": aplikasi hanya melihat berkas yang dibuatnya sendiri.
const SCOPE = 'https://www.googleapis.com/auth/drive.file'
const FOLDER = 'AvaraId'
const KEEP = 14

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

// Token yang masih berlaku, tanpa menyentuh Google sama sekali.
export const peekToken = () => {
  const t = readToken()
  return t && t.exp > Date.now() + 60000 ? t.value : null
}
export const hasGrant = (hint) => {
  try { return localStorage.getItem(GRANT_KEY) === (hint || '1') } catch { return false }
}

// interactive=false: coba diam-diam (gagal kalau perlu persetujuan atau popup diblokir)
export async function getToken({ interactive, hint }) {
  const cached = peekToken()
  if (cached) return cached
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
  if (!clientId) throw new Error('VITE_GOOGLE_CLIENT_ID belum diisi.')
  await loadGis()
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPE,
      hint,
      callback: (r) => {
        if (r.error) return reject(new Error(r.error_description || r.error))
        token = { value: r.access_token, exp: Date.now() + Number(r.expires_in) * 1000 }
        try {
          localStorage.setItem(TOKEN_KEY, JSON.stringify(token))
          localStorage.setItem(GRANT_KEY, hint || '1')
        } catch { /* abaikan */ }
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

// Simpan 14 cadangan terbaru, hapus yang lebih lama
export async function pruneBackups(tk, folderId) {
  const files = await listBackups(tk, folderId)
  for (const f of files.slice(KEEP)) {
    await fetch(`https://www.googleapis.com/drive/v3/files/${f.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tk}` },
    }).catch(() => {})
  }
}
