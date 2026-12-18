/* Alias koreksi suara: kata yang sering salah didengar → wallet/kategori yang
   dimaksud (kind `account`/`category`), atau kata biasa yang dibetulkan (kind `term`, mis. "kopo" → "kopi"). Hanya dicatat saat pengguna MENEKAN pilihan, bukan dari tebakan
   parser; diterapkan pada kata utuh sebelum ucapan dibaca.

   Bagian peta (rememberAlias/applyAliases kecil) murni supaya bisa diuji di
   Node; hanya pembaca/penulis localStorage yang menyentuh perangkat. */

const KEY = (uid) => `avara:voice-alias:${uid}`
const MAX = 200

export const normalize = (text) => String(text ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

const read = (uid) => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY(uid)) || '{}')
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {}
  } catch {
    return {}
  }
}

const write = (uid, map) => {
  try { localStorage.setItem(KEY(uid), JSON.stringify(map)) } catch { /* mode privat */ }
}

export const readAliases = (uid) => read(uid)

/** Peta baru dengan satu koreksi. `heard` disimpan sebagai frasa lowercase. */
export function rememberAlias(map, heard, kind, id) {
  const key = normalize(heard)
  if (!key || !id) return map
  const entries = Object.entries(map).filter(([k]) => k !== key).slice(-(MAX - 1))
  return { ...Object.fromEntries(entries), [key]: { kind, id } }
}

/** Simpan koreksi ke perangkat pengguna. */
export const saveAlias = (uid, heard, kind, id) => write(uid, rememberAlias(read(uid), heard, kind, id))

/** Peta tanpa satu koreksi. */
export function dropAlias(map, heard) {
  const next = { ...map }
  delete next[normalize(heard)]
  return next
}

/** Lupakan satu koreksi, atau semuanya. */
export const forgetAlias = (uid, heard) => write(uid, dropAlias(read(uid), heard))
export function forgetAliases(uid) {
  try { localStorage.removeItem(KEY(uid)) } catch { /* mode privat */ }
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Ganti kata yang sudah dikoreksi dengan nama resminya.
 *  → { text, used: [{ heard, name }] }. Entitas yang sudah dihapus dilewati. */
export function applyAliases(text, map, ctx = {}) {
  let out = String(text ?? '')
  const used = []
  for (const [heard, ref] of Object.entries(map || {})) {
    const pool = ref?.kind === 'account' ? ctx.accounts
      : ref?.kind === 'category' ? (ctx.categories ?? []).filter((x) => !x.archived_at && !x.sistem)
        : null
    /* `term`: kata biasa yang dikoreksi pengguna ("kopo" → "kopi"); `id` memuat kata penggantinya. */
    const item = ref?.kind === 'term' && typeof ref.id === 'string' && ref.id
      ? { name: ref.id }
      : (pool ?? []).find((x) => x.id === ref?.id)
    if (!item) continue
    const parts = heard.split(' ').filter(Boolean).map(escapeRe)
    if (!parts.length) continue
    const re = new RegExp(`(^|[^a-z0-9])${parts.join('\\s+')}(?![a-z0-9])`, 'gi')
    if (!re.test(out)) continue
    out = out.replace(re, `$1${item.name}`)
    used.push({ heard, name: item.name })
  }
  return { text: out, used }
}
