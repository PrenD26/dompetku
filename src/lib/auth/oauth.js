import { Capacitor } from '@capacitor/core'
import { App } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { supabase } from '../data/supabase'
import { toast } from '../view/toast'

/* Login Google. Di web: dialihkan seperti biasa. Di APK: Google dibuka di browser HP
   (login dari dalam WebView diblokir), lalu kembali lewat tautan khusus aplikasi. */
const NATIVE_REDIRECT = 'id.avara.app://login'
const HANDLED = 'avara:oauth-url'

async function start(method, credentials = {}) {
  const native = Capacitor.isNativePlatform()
  const res = await supabase.auth[method]({
    ...credentials,
    provider: 'google',
    options: { redirectTo: native ? NATIVE_REDIRECT : window.location.origin, skipBrowserRedirect: native },
  })
  if (native && !res.error && res.data?.url) await Browser.open({ url: res.data.url })
  return res
}

export const googleSignIn = () => start('signInWithOAuth')
export const googleLink = () => start('linkIdentity')

async function finish(url) {
  if (!url?.startsWith(NATIVE_REDIRECT)) return
  /* Tautan pembuka bisa terbaca lagi setelah halaman dimuat ulang. */
  if (sessionStorage.getItem(HANDLED) === url) return
  sessionStorage.setItem(HANDLED, url)
  Browser.close().catch(() => {})
  const u = new URL(url)
  const code = u.searchParams.get('code')
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (error) toast('Login gagal. Coba lagi.')
    return
  }
  /* Gagal (mis. akun Google sudah dipakai): teruskan ke penanganan yang sama dengan web. */
  window.location.replace(window.location.origin + '/' + u.search + u.hash)
}

export function initOAuthReturn() {
  App.addListener('appUrlOpen', ({ url }) => finish(url))
  App.getLaunchUrl().then((r) => finish(r?.url))
}
