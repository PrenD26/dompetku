import { mergeDuplicates } from '../finance/kategoriMirip.js'
import { supabase } from './supabase'
import { fetchAllTransactions } from '../impor/csv'
import { getToken, hasGrant, canGoSilent, ensureFolder, uploadBackup, pruneBackups } from './drive'

const lastKey = (uid) => `avara:backup:last:${uid}`
const autoKey = (uid) => `avara:backup:auto:${uid}`

export const lastBackupAt = (uid) => localStorage.getItem(lastKey(uid))
export const autoEnabled = (uid) => localStorage.getItem(autoKey(uid)) !== 'off'
export const setAuto = (uid, on) => localStorage.setItem(autoKey(uid), on ? 'on' : 'off')

const today = () => new Date().toLocaleDateString('en-CA')
export const isDue = (uid) => {
  const last = lastBackupAt(uid)
  return !last || new Date(last).toLocaleDateString('en-CA') !== today()
}

/* Jalur diam-diam ke Google (prompt:'none') bisa berkedip sesaat. Dibatasi: hanya
   untuk perangkat yang pernah memberi izin, dan sekali sehari kalau gagal. Selebihnya
   cukup pengingat tanpa popup. */
const failKey = (uid) => `avara:backup:silentfail:${uid}`
// Pengguna lama (sudah pernah mencadangkan) dianggap sudah memberi izin.
const granted = (uid, email) => hasGrant(email) || !!lastBackupAt(uid)
export const silentAllowed = (uid, email) =>
  granted(uid, email) && canGoSilent() && localStorage.getItem(failKey(uid)) !== today()
export const markSilentFail = (uid) => localStorage.setItem(failKey(uid), today())
export const canRemind = (uid, email) => granted(uid, email)

const must = (r) => {
  if (r.error) throw r.error
  return r.data ?? []
}

/* Semua kolom (`*`) dan semua baris: Supabase membatasi satu permintaan 1000 baris. Kolom baru di database
   otomatis ikut tercadang tanpa mengubah berkas ini. */
async function fetchAll(table, key = 'id', filter = (q) => q) {
  const rows = []
  const size = 1000
  for (let start = 0; ; start += size) {
    const part = must(await filter(supabase.from(table).select('*')).order(key).range(start, start + size - 1))
    rows.push(...part)
    if (part.length < size) return rows
  }
}

/* Tabel riwayat statement baru ada setelah migrasi rekonsiliasi. Berkas cadangan
   dari database yang belum diperbarui tetap dibuat tanpa tabel itu. */
const missingTable = (e) =>
  e?.code === 'PGRST205' || e?.code === '42P01' || /does not exist|schema cache|relationship/i.test(e?.message || '')

async function fetchAllOptional(table, key = 'id', filter = (q) => q) {
  try {
    return await fetchAll(table, key, filter)
  } catch (e) {
    if (missingTable(e)) return []
    throw e
  }
}

async function buildBackup(user) {
  const transactions = await fetchAllTransactions()
  const own = (q) => q.eq('user_id', user.id)
  const [
    accounts, categories, investments, trades, budgets, recurring, goals, goalEntries, debts, debtPayments,
    statementImports, statementLines, categoryPrefs, categoryRules, profile,
  ] = await Promise.all([
    fetchAll('accounts'),
    fetchAll('categories', 'id', (q) => q.not('user_id', 'is', null)),
    fetchAll('investments'),
    fetchAll('investment_trades'),
    fetchAll('budgets', 'category_id'),
    fetchAll('recurring'),
    fetchAll('savings_goals', 'id', own),
    fetchAll('savings_goal_entries', 'id', own),
    fetchAll('debts', 'id', own),
    fetchAll('debt_payments', 'id', own),
    fetchAllOptional('statement_imports', 'id', own),
    fetchAllOptional('statement_lines', 'id', own),
    fetchAllOptional('category_prefs', 'category_id', own),
    fetchAllOptional('category_rules', 'id', own),
    supabase.from('profiles').select('payday_day').eq('id', user.id).maybeSingle(),
  ])
  if (profile.error) throw profile.error
  return {
    app: 'avara',
    version: 1,
    createdAt: new Date().toISOString(),
    email: user.email,
    data: {
      accounts,
      categories,
      investments,
      investment_trades: trades,
      transactions,
      budgets,
      recurring,
      savings_goals: goals,
      savings_goal_entries: goalEntries,
      debts,
      debt_payments: debtPayments,
      statement_imports: statementImports,
      statement_lines: statementLines,
      category_prefs: categoryPrefs,
      category_rules: categoryRules,
      profile: { payday_day: profile.data?.payday_day ?? null },
    },
  }
}

const stamp = () => {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
}

/* Unduh cadangan sebagai berkas JSON (tanpa Google Drive). Dipakai "Simpan ke
   file" dan lembar konflik akun tamu. */
export async function saveBackupFile(user) {
  const payload = await buildBackup(user)
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `avara-cadangan-${today()}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export async function backupNow(user, { interactive }) {
  if (!navigator.onLine) throw new Error('Cadangan butuh internet.')
  const tk = await getToken({ interactive, hint: user.email })
  const payload = await buildBackup(user)
  const folder = await ensureFolder(tk)
  await uploadBackup(tk, folder, `avara-${stamp()}.json`, JSON.stringify(payload))
  await pruneBackups(tk, folder).catch(() => {})
  const at = new Date().toISOString()
  localStorage.setItem(lastKey(user.id), at)
  return { at, counts: { transaksi: payload.data.transactions.length } }
}

export function parseBackup(text) {
  let j
  try { j = JSON.parse(text) } catch { throw new Error('Berkas bukan cadangan Avara yang valid.') }
  if (!['dompetku', 'avara'].includes(j?.app) || j?.version !== 1 || !j?.data) throw new Error('Berkas bukan cadangan Avara yang valid.')
  return j
}

/* Seluruh pemulihan berjalan di satu RPC (satu transaksi database): gagal di tengah berarti tidak ada
   data yang berubah. */
export async function restoreBackup(payload) {
  const p = await restoreRpc(payload)
  await restorePrefs(p.data?.category_prefs)
  await restoreRules(p.data?.category_rules)
}

/* Kategori bawaan yang disembunyikan/diganti ikonnya (`category_prefs`) tidak ikut RPC pemulihan. Dipulihkan
   di sini lewat upsert biasa (RLS menjaga hanya milik sendiri). Gagal tidak membatalkan pemulihan data. */
async function restorePrefs(rows) {
  if (!Array.isArray(rows) || !rows.length) return
  const by = new Map()
  for (const r of rows) {
    if (!r?.category_id) continue
    by.set(String(r.category_id), {
      category_id: r.category_id, icon: r.icon ?? null, hidden: Boolean(r.hidden),
      updated_at: r.updated_at ?? new Date().toISOString(),
    })
  }
  if (!by.size) return
  try {
    await supabase.from('category_prefs').upsert([...by.values()], { onConflict: 'user_id,category_id' })
  } catch { /* tabel belum ada atau jaringan putus: pengaturan kategori bawaan kembali ke standar */ }
}

/* Aturan kategori buatan sendiri juga tidak ikut RPC pemulihan. Pemulihan = mengganti: aturan yang ada dihapus
   lalu diisi dari cadangan (cadangan lama tanpa kunci ini tidak menyentuh aturan sama sekali). Id kategori sudah
   dipetakan `mergeDuplicates`; baris yang kategorinya tidak ada dilewati. Gagal tidak membatalkan pemulihan. */
async function restoreRules(rows) {
  if (!Array.isArray(rows)) return
  try {
    const cats = await supabase.from('categories').select('id')
    const ada = new Set((cats.data ?? []).map((c) => String(c.id)))
    const by = new Map()
    for (const r of rows) {
      if (!r?.category_id || !r.keyword || !ada.has(String(r.category_id))) continue
      by.set(`${r.kind}|${r.keyword}`, { kind: r.kind, keyword: r.keyword, category_id: r.category_id })
    }
    await supabase.from('category_rules').delete().not('id', 'is', null)
    if (by.size) await supabase.from('category_rules').insert([...by.values()])
  } catch { /* tabel belum ada atau jaringan putus: aturan buatan sendiri kosong */ }
}

async function restoreRpc(payload) {
  const builtin = await supabase.from('categories').select('id,kind,name').is('user_id', null)
  if (builtin.error) throw builtin.error
  const p = { ...payload, data: mergeDuplicates(payload.data, builtin.data) }
  const missing = (e) => e?.code === 'PGRST202' || e?.code === '42883'
  const v3 = await supabase.rpc('restore_backup_v3', { p })
  if (!v3.error) return p
  /* Database belum menjalankan migrasi rekonsiliasi: pulihkan data lama dengan v2. */
  if (missing(v3.error)) {
    const v2 = await supabase.rpc('restore_backup_v2', { p })
    if (!v2.error) return p
    if (missing(v2.error)) throw new Error('Database belum diperbarui, jadi pemulihan dibatalkan. Data tidak berubah.')
    throw v2.error
  }
  throw v3.error
}
