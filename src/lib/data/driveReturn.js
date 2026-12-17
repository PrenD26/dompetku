/* Izin Google Drive di APK. Jendela izin Google (GIS) tidak bisa dibuka dari WebView, jadi izin diminta
   di browser HP: Google → halaman perantara di situs Avara (public/drive-callback.html) → tautan
   `id.avara.app://drive#access_token=…` yang membuka kembali aplikasi. Berkas ini murni (tanpa
   Capacitor/browser) supaya bisa diuji di Node. Alur lengkapnya ada di drive.js. */

export const NATIVE_RETURN = 'id.avara.app://drive'
export const DRIVE_CALLBACK_PATH = '/drive-callback.html'

/** Alamat halaman izin Google (alur token, sama seperti yang dipakai GIS di balik layar). */
export function driveAuthUrl({ clientId, appUrl, scope, state, hint }) {
  const q = new URLSearchParams({
    client_id: clientId,
    redirect_uri: String(appUrl).replace(/\/+$/, '') + DRIVE_CALLBACK_PATH,
    response_type: 'token',
    scope,
    state,
    include_granted_scopes: 'true',
  })
  if (hint) q.set('login_hint', hint)
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`
}

/** Tautan kembali → { token: { value, exp } } | { error } | null (bukan tautan Drive). `now` untuk uji. */
export function parseDriveReturn(url, state, now = Date.now()) {
  if (!String(url ?? '').startsWith(NATIVE_RETURN)) return null
  const raw = url.slice(NATIVE_RETURN.length).replace(/^[#?/]+/, '')
  const p = new URLSearchParams(raw)
  if (!state || p.get('state') !== state) return { error: 'state' }
  if (p.get('error')) return { error: p.get('error') }
  const value = p.get('access_token')
  const secs = Number(p.get('expires_in'))
  if (!value || !(secs > 0)) return { error: 'kosong' }
  return { token: { value, exp: now + secs * 1000 } }
}
