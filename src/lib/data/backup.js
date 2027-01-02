import { mergeDuplicates } from '../finance/kategoriMirip.js'
import { supabase } from './supabase'
import { fetchAllTransactions } from '../impor/csv'
import { getToken, hasGrant, canGoSilent, ensureFolder, uploadBackup, pruneBackups } from './drive'
import { tandaiCadangan, periksaCadangan, turunDrastis } from './cadanganAman'
import { bacaPerjalanan, simpanPerjalanan } from '../finance/perjalanan'

const lastKey = (uid) => `avara:backup:last:${uid}`
const autoKey = (uid) => `avara:backup:auto:${uid}`
const countKey = (uid) => `avara:backup:count:${uid}`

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

/* Pengaturan yang disimpan di metadata akun (lihat `prefAkun.js`). */
const KUNCI_AKUN = ['avara_barang', 'avara_target', 'avara_ingin', 'avara_zakat', 'avara_alarm', 'avara_porsi', 'avara_pos']

async function ambilAkun() {
  const { data, error } = await supabase.auth.getUser()
  if (error) throw error
  const meta = data.user?.user_metadata ?? {}
  return Object.fromEntries(KUNCI_AKUN.filter((k) => meta[k] != null).map((k) => [k, meta[k]]))
}

async function buildBackup(user) {
  const transactions = await fetchAllTransactions()
  const own = (q) => q.eq('user_id', user.id)
  const [
    accounts, categories, investments, trades, budgets, recurring, goals, goalEntries, debts, debtPayments,
    statementImports, statementLines, categoryPrefs, categoryRules, categoryGroups, categoryGroupMap, watchlist, profile,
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
    fetchAllOptional('category_groups', 'id', own),
    fetchAllOptional('category_group_map', 'category_id', own),
    fetchAllOptional('watchlist_items', 'code', own),
    supabase.from('profiles').select('payday_day').eq('id', user.id).maybeSingle(),
  ])
  if (profile.error) throw profile.error
  const akun = await ambilAkun()
  return tandaiCadangan({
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
      category_groups: categoryGroups,
      category_group_map: categoryGroupMap,
      watchlist_items: watchlist,
      profile: { payday_day: profile.data?.payday_day ?? null },
      akun,
      /* Perjalanan hanya tersimpan di perangkat. Sengaja tidak masuk `counts`, supaya aplikasi versi lama
         tetap bisa membaca berkas ini. */
      perjalanan: bacaPerjalanan(user.id),
    },
  })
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
  /* Cadangan otomatis tidak boleh menggantikan salinan sehat dengan data yang tiba-tiba jauh lebih sedikit
     (mis. akun baru dipulihkan setengah jalan). Cadangan manual tetap jalan: pengguna yang menekan tombolnya. */
  const total = payload.data.transactions.length
  if (!interactive && turunDrastis(Number(localStorage.getItem(countKey(user.id)) || 0), total)) {
    throw new Error('Cadangan otomatis dilewati: jumlah transaksi turun drastis dibanding cadangan sebelumnya. Periksa datamu, lalu cadangkan manual.')
  }
  const folder = await ensureFolder(tk)
  await uploadBackup(tk, folder, `avara-${stamp()}.json`, JSON.stringify(payload))
  await pruneBackups(tk, folder).catch(() => {})
  const at = new Date().toISOString()
  localStorage.setItem(lastKey(user.id), at)
  localStorage.setItem(countKey(user.id), String(total))
  return { at, counts: { transaksi: payload.data.transactions.length } }
}

/* Async karena checksum dihitung dengan WebCrypto. Berkas yang terpotong, berubah, atau rusak ditolak di sini,
   sebelum ada data yang diganti. */
export async function parseBackup(text) {
  let j
  try { j = JSON.parse(text) } catch { throw new Error('Berkas bukan cadangan Avara yang valid.') }
  if (!['dompetku', 'avara'].includes(j?.app) || j?.version !== 1 || !j?.data) throw new Error('Berkas bukan cadangan Avara yang valid.')
  return periksaCadangan(j)
}

/* Seluruh pemulihan berjalan di satu RPC (satu transaksi database): gagal di tengah berarti tidak ada
   data yang berubah. */
export async function restoreBackup(payload, userId) {
  const { p, minus } = await restoreRpc(payload)
  /* Bagian di luar RPC dipulihkan satu per satu; yang gagal dilaporkan ke pengguna, bukan dibuang diam-diam. */
  const gagal = []
  if (!(await restorePrefs(p.data?.category_prefs))) gagal.push('pengaturan kategori bawaan')
  if (!(await restoreRules(p.data?.category_rules))) gagal.push('aturan kategori')
  if (!(await restoreGrup(p.data?.category_groups, p.data?.category_group_map))) gagal.push('grup kategori')
  if (!(await restoreWatchlist(p.data?.watchlist_items))) gagal.push('daftar pantauan')
  if (!(await restoreAkun(p.data?.akun))) gagal.push('pengaturan akun')
  if (!restorePerjalanan(userId, p.data?.perjalanan)) gagal.push('perjalanan')
  return { gagal, minus }
}

/* Hanya kunci yang ada di berkas yang ditimpa; yang tidak ada dibiarkan. */
async function restoreAkun(akun) {
  const isi = Object.fromEntries(KUNCI_AKUN.filter((k) => akun?.[k] != null).map((k) => [k, akun[k]]))
  if (!Object.keys(isi).length) return true
  try {
    const r = await supabase.auth.updateUser({ data: isi })
    return !r.error
  } catch { return false }
}

/* Digabung per id: perjalanan di cadangan menggantikan yang sama, yang dibuat sesudahnya tetap ada. */
function restorePerjalanan(userId, rows) {
  if (!userId || !Array.isArray(rows) || !rows.length) return true
  try {
    const dari = rows.filter((t) => t?.id)
    const ids = new Set(dari.map((t) => t.id))
    simpanPerjalanan(userId, [...dari, ...bacaPerjalanan(userId).filter((t) => !ids.has(t.id))])
    return true
  } catch { return false /* penyimpanan penuh */ }
}

/* Kategori bawaan yang disembunyikan/diganti ikonnya (`category_prefs`) tidak ikut RPC pemulihan. Dipulihkan
   di sini lewat upsert biasa (RLS menjaga hanya milik sendiri). Gagal tidak membatalkan pemulihan data. */
async function restorePrefs(rows) {
  if (!Array.isArray(rows) || !rows.length) return true
  const by = new Map()
  for (const r of rows) {
    if (!r?.category_id) continue
    by.set(String(r.category_id), {
      category_id: r.category_id, icon: r.icon ?? null, hidden: Boolean(r.hidden),
      updated_at: r.updated_at ?? new Date().toISOString(),
    })
  }
  if (!by.size) return true
  try {
    const r = await supabase.from('category_prefs').upsert([...by.values()], { onConflict: 'user_id,category_id' })
    return !r.error || missingTable(r.error)
  } catch { return false /* jaringan putus: pengaturan kategori bawaan kembali ke standar */ }
}

/* Aturan kategori buatan sendiri juga tidak ikut RPC pemulihan. Pemulihan = mengganti: aturan yang ada dihapus
   lalu diisi dari cadangan (cadangan lama tanpa kunci ini tidak menyentuh aturan sama sekali). Id kategori sudah
   dipetakan `mergeDuplicates`; baris yang kategorinya tidak ada dilewati. Gagal tidak membatalkan pemulihan. */
async function restoreRules(rows) {
  if (!Array.isArray(rows)) return true
  try {
    const cats = await supabase.from('categories').select('id')
    if (cats.error) return false
    const ada = new Set((cats.data ?? []).map((c) => String(c.id)))
    const by = new Map()
    for (const r of rows) {
      if (!r?.category_id || !r.keyword || !ada.has(String(r.category_id))) continue
      by.set(`${r.kind}|${r.keyword}`, { kind: r.kind, keyword: r.keyword, category_id: r.category_id })
    }
    /* Aturan lama disimpan dulu: bila mengisi dari cadangan gagal, aturan lama dikembalikan, bukan dibiarkan kosong. */
    const lama = await supabase.from('category_rules').select('kind,keyword,category_id')
    if (lama.error) return missingTable(lama.error)
    const del = await supabase.from('category_rules').delete().not('id', 'is', null)
    if (del.error) return missingTable(del.error)
    if (by.size) {
      const ins = await supabase.from('category_rules').insert([...by.values()])
      if (ins.error) {
        if (lama.data?.length) await supabase.from('category_rules').insert(lama.data)
        return false
      }
    }
    return true
  } catch { return false /* jaringan putus: aturan buatan sendiri bisa kosong */ }
}

/* Grup kategori juga di luar RPC. Pemulihan = mengganti (cadangan lama tanpa kunci ini tidak menyentuh apa pun):
   grup dan petanya dihapus lalu diisi dari cadangan dengan id yang sama; kategori yang sudah tidak ada dilewati.
   Gagal di tengah mengembalikan grup yang lama. */
async function restoreGrup(groups, map) {
  if (!Array.isArray(groups)) return true
  try {
    const cats = await supabase.from('categories').select('id')
    if (cats.error) return false
    const ada = new Set((cats.data ?? []).map((c) => String(c.id)))
    const oldG = await supabase.from('category_groups').select('id,kind,name,position')
    if (oldG.error) return missingTable(oldG.error)
    const oldM = await supabase.from('category_group_map').select('category_id,group_id')
    const del = await supabase.from('category_groups').delete().not('id', 'is', null)
    if (del.error) return missingTable(del.error)
    const kembalikan = async () => {
      if (oldG.data?.length) await supabase.from('category_groups').insert(oldG.data)
      if (oldM.data?.length) await supabase.from('category_group_map').insert(oldM.data)
    }
    const gs = groups
      .filter((g) => g?.id && g.name && (g.kind === 'pengeluaran' || g.kind === 'pemasukan'))
      .map((g) => ({ id: g.id, kind: g.kind, name: g.name, position: g.position ?? 0 }))
    const idGrup = new Set(gs.map((g) => g.id))
    const by = new Map()
    for (const m of Array.isArray(map) ? map : []) {
      if (m?.category_id && idGrup.has(m.group_id) && ada.has(String(m.category_id))) by.set(String(m.category_id), { category_id: m.category_id, group_id: m.group_id })
    }
    if (gs.length) {
      const a = await supabase.from('category_groups').insert(gs)
      if (a.error) { await kembalikan(); return false }
    }
    if (by.size) {
      const b = await supabase.from('category_group_map').insert([...by.values()])
      if (b.error) { await supabase.from('category_groups').delete().not('id', 'is', null); await kembalikan(); return false }
    }
    return true
  } catch { return false /* jaringan putus: grup bisa kosong */ }
}

/* Daftar pantauan saham hanya ditambahkan (kode yang sudah ada dibiarkan), tidak menghapus pantauan baru yang
   dibuat sesudah cadangan. */
async function restoreWatchlist(rows) {
  if (!Array.isArray(rows) || !rows.length) return true
  const kode = [...new Set(rows.map((r) => String(r?.code ?? '').trim()).filter(Boolean))].map((code) => ({ code }))
  if (!kode.length) return true
  try {
    const r = await supabase.from('watchlist_items').upsert(kode, { onConflict: 'user_id,code', ignoreDuplicates: true })
    return !r.error || missingTable(r.error)
  } catch { return false }
}

async function restoreRpc(payload) {
  const builtin = await supabase.from('categories').select('id,kind,name').is('user_id', null)
  if (builtin.error) throw builtin.error
  const p = { ...payload, data: mergeDuplicates(payload.data, builtin.data) }
  /* Tanpa jalur mundur ke v3/v2: keduanya memutar balik catatan wallet milik tabungan bersama. */
  const r = await supabase.rpc('restore_backup_v4', { p })
  if (!r.error) return { p, minus: r.data?.minus ?? 0 }
  if (r.error.code === 'PGRST202' || r.error.code === '42883') {
    throw new Error('Database belum diperbarui, jadi pemulihan dibatalkan. Data tidak berubah.')
  }
  throw r.error
}
