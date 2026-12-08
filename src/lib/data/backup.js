import { supabase } from './supabase'
import { fetchAllTransactions } from '../impor/csv'
import { getToken, hasGrant, ensureFolder, uploadBackup, pruneBackups } from './drive'
import { isGoalColor, isGoalIcon } from '../finance/goalLook'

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
  granted(uid, email) && localStorage.getItem(failKey(uid)) !== today()
export const markSilentFail = (uid) => localStorage.setItem(failKey(uid), today())
export const canRemind = (uid, email) => granted(uid, email)

const must = (r) => {
  if (r.error) throw r.error
  return r.data ?? []
}

async function buildBackup(user) {
  const transactions = await fetchAllTransactions()
  const [accounts, categories, investments, trades, budgets, recurring, goals, goalEntries, profile] = await Promise.all([
    supabase.from('accounts').select('id, name, kind, opening_balance, archived_at'),
    supabase.from('categories').select('id, kind, name, icon').not('user_id', 'is', null),
    supabase.from('investments').select('*'),
    supabase.from('investment_trades').select('*'),
    supabase.from('budgets').select('category_id, amount'),
    supabase.from('recurring').select('*'),
    supabase.from('savings_goals').select('id, name, target_amount, target_date, account_id, icon, color, note'),
    supabase.from('savings_goal_entries').select('goal_id, account_id, amount, entry_date, note'),
    supabase.from('profiles').select('payday_day').eq('id', user.id).maybeSingle(),
  ])
  return {
    app: 'avara',
    version: 1,
    createdAt: new Date().toISOString(),
    email: user.email,
    data: {
      accounts: must(accounts),
      categories: must(categories),
      investments: must(investments),
      investment_trades: must(trades),
      transactions,
      budgets: must(budgets),
      recurring: must(recurring),
      savings_goals: must(goals),
      savings_goal_entries: must(goalEntries),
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

/* `restore_backup` adalah RPC lama yang tidak mengenal tabel baru, jadi
   tujuan tabungan (beserta alokasinya) dan tanggal gajian dipulihkan dari klien
   setelah RPC selesai. Tujuan lama dihapus dulu (alokasinya ikut terhapus), jadi
   tujuan berbasis wallet tidak bertabrakan dengan wallet yang sama. Id tujuan
   dibuat baru dan alokasi dipetakan dari id lama di cadangan. Cadangan lama
   tanpa alokasi memulihkan tujuan lama apa adanya. */
async function restoreExtras(payload) {
  const { data: auth } = await supabase.auth.getUser()
  const uid = auth?.user?.id
  if (!uid) return

  const goals = payload?.data?.savings_goals
  if (Array.isArray(goals)) {
    const { error: delErr } = await supabase.from('savings_goals').delete().eq('user_id', uid)
    if (delErr) throw delErr
    if (goals.length) {
      const ids = new Map()
      const rows = goals
        .filter((g) => Number(g?.target_amount) > 0)
        .map((g) => {
          const id = crypto.randomUUID()
          if (g.id) ids.set(g.id, id)
          return {
            id,
            user_id: uid,
            name: String(g.name || '').slice(0, 80),
            target_amount: Number(g.target_amount),
            target_date: g.target_date || null,
            account_id: g.account_id || null,
            icon: isGoalIcon(g.icon) ? g.icon : null,
            color: isGoalColor(g.color) ? g.color : null,
            note: g.note ? String(g.note).slice(0, 200) : null,
          }
        })
      if (rows.length) {
        const { error } = await supabase.from('savings_goals').insert(rows)
        if (error) throw error
      }

      const entries = Array.isArray(payload?.data?.savings_goal_entries) ? payload.data.savings_goal_entries : []
      const entryRows = entries
        .filter((x) => ids.has(x?.goal_id) && Number(x.amount) !== 0)
        .map((x) => ({
          user_id: uid,
          goal_id: ids.get(x.goal_id),
          account_id: x.account_id || null,
          amount: Number(x.amount),
          entry_date: x.entry_date || new Date().toLocaleDateString('en-CA'),
          note: x.note ? String(x.note).slice(0, 120) : null,
        }))
      if (entryRows.length) {
        const { error } = await supabase.from('savings_goal_entries').insert(entryRows)
        if (error) throw error
      }
    }
  }

  if (payload?.data?.profile && 'payday_day' in payload.data.profile) {
    const day = Number(payload.data.profile.payday_day)
    const { error } = await supabase.from('profiles')
      .update({ payday_day: day >= 2 && day <= 31 ? day : null })
      .eq('id', uid)
    if (error) throw error
  }
}

export async function restoreBackup(payload) {
  const { error } = await supabase.rpc('restore_backup', { p: payload })
  if (error) throw error
  await supabase.rpc('restore_deposit_terms', { p: payload })
  await restoreExtras(payload)
}
