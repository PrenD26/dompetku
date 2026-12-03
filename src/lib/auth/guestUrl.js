/* Membaca galat OAuth dari URL setelah kembali dari Google.
   Supabase menaruhnya di query (`?error=…`) atau hash (`#error=…`) tergantung
   alur. Murni (tanpa DOM) supaya bisa diuji: tests/test-guest.mjs.

   `conflict` = identitas Google itu sudah milik akun lain, yaitu kasus "tautkan
   akun tapi akun Google-nya sudah punya data". */
export function parseAuthError(search = '', hash = '') {
  const q = new URLSearchParams(String(search).replace(/^\?/, ''))
  const h = new URLSearchParams(String(hash).replace(/^#/, ''))
  const get = (k) => q.get(k) || h.get(k) || ''
  const error = get('error')
  const code = get('error_code')
  const description = get('error_description')
  if (!error && !code && !description) return null
  const conflict = code === 'identity_already_exists'
    || /already\s+(been\s+)?linked|identity.*already exists/i.test(description)
  return { error, code, description, conflict }
}
