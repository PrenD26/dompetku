/* Memuat semua data Dashboard: server, cache perangkat, dan pengiriman antrean dari
   bilah status. Dipindah dari `Dashboard.jsx` tanpa mengubah perilaku. */
import { useCallback, useEffect } from 'react'
import { supabase } from '../../lib/data/supabase'
import { fetchAllTransactions } from '../../lib/impor/csv'
import { isNetworkError, syncQueue, saveCache, loadCache, saveProfile } from '../../lib/data/offline'
import { mergeInduk } from '../../lib/finance/walletInduk'
import { mergeKartu } from '../../lib/finance/walletKartu'
import { withBuiltinIcons } from '../../lib/finance/kategoriIkon'
import { applyPrefs } from '../../lib/finance/kategoriPref'
import { EMPTY, fetchOpenings } from './data'

export function useDashboardLoad({ userId, syncing, setSyncing, setBase, setCachedAt, setError, setLoaded }) {
  const load = useCallback(async () => {
    const fromCache = async () => {
      const c = await loadCache(userId)
      if (c?.data) { setBase({ ...EMPTY, ...c.data, categories: withBuiltinIcons(c.data.categories ?? []) }); setCachedAt(c.at) }
      setError('')
      setLoaded(true)
    }

    if (!navigator.onLine) return fromCache()

    let txs
    try {
      txs = await fetchAllTransactions()
    } catch (e) {
      if (isNetworkError(e)) return fromCache()
      setError(e.message)
      setLoaded(true)
      return
    }

    const results = await Promise.all([
      supabase.from('account_balances').select('*'),
      fetchOpenings(),
      supabase.from('categories').select('*').order('name'),
      supabase.from('investments').select('*').order('created_at'),
      supabase.from('investment_trades').select('*'),
      supabase.from('budgets').select('*'),
      supabase.from('wealth_snapshots').select('day, saldo, investasi').order('day'),
      supabase.from('recurring').select('*').order('next_due'),
      supabase.from('profiles').select('full_name, avatar_url, payday_day').eq('id', userId).maybeSingle(),
         supabase.from('group_transactions').select('group_id, kind, amount, occurred_on, ref_tx').eq('user_id', userId),
      supabase.from('debts').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
      supabase.from('savings_goals').select('*').order('created_at'),
      supabase.from('savings_goal_entries').select('id, goal_id, account_id, amount, entry_date, note, created_at'),
      supabase.from('category_prefs').select('category_id, icon, hidden, updated_at'),
      supabase.from('category_rules').select('id, kind, keyword, category_id, created_at'),
      supabase.from('category_groups').select('id, kind, name, position'),
      supabase.from('category_group_map').select('category_id, group_id'),
    ])
    /* Preferensi kategori bawaan: tabel opsional (migrasi belum dijalankan = kosong, bukan galat). */
    /* Aturan kategori buatan sendiri: tabel opsional juga. */
    /* Grup kategori: tabel opsional juga. Diambil dari belakang, jadi urutannya terbalik. */
    const mapRes = results.pop()
    const groupsRes = results.pop()
    const rulesRes = results.pop()
    const prefsRes = results.pop()
    if (isNetworkError(prefsRes.error) || isNetworkError(rulesRes.error)) return fromCache()
    if (results.some((r) => isNetworkError(r.error))) return fromCache()

   const [a, o, c, i, tr, b, s, rc, pf, gt, db, gl, ge] = results
    const err = results.find((r) => r.error)?.error
    setError(err ? err.message : '')
    const data = {
      accounts: mergeKartu(mergeInduk(a.data ?? [], o.data ?? []), o.data ?? []),
      openings: o.data ?? [],
      txs,
      categories: applyPrefs(withBuiltinIcons(c.data ?? []), prefsRes.error ? [] : prefsRes.data),
      categoryRules: rulesRes.error ? [] : (rulesRes.data ?? []),
      categoryGroups: groupsRes.error || mapRes.error ? [] : (groupsRes.data ?? []),
      categoryGroupMap: groupsRes.error || mapRes.error ? [] : (mapRes.data ?? []),
      investments: i.data ?? [],
      trades: tr.data ?? [],
      budgets: b.data ?? [],
      snapshots: s.data ?? [],
      recurring: rc.data ?? [],
      profile: pf.data ?? null,
      gtx: gt.data ?? [],
      debts: db.data ?? [],
      goals: gl.data ?? [],
      goalEntries: ge.data ?? [],
    }
    setBase(data)
    if (!err) {
      saveCache(userId, data)
      saveProfile(userId, {
        full_name: data.profile?.full_name ?? null,
        avatar_url: data.profile?.avatar_url ?? null,
        payday_day: data.profile?.payday_day ?? null,
      })
    }
    setCachedAt(null)
    setLoaded(true)
  }, [userId, setBase, setCachedAt, setError, setLoaded])

  useEffect(() => { load() }, [load])

  /* Kirim antrean manual dari bilah status: jalur yang sama dengan tombol di
     kartu Pending, tapi tetap tersedia saat kartu itu tidak terlihat. */
  const syncNow = async () => {
    if (syncing) return
    setSyncing(true)
    try { await syncQueue(userId); await load() } finally { setSyncing(false) }
  }
  return { load, syncNow }
}
