import { useEffect, useState } from 'react'
import { supabase } from './supabase'

const qKey = (uid) => `avara:queue:${uid}`
const cKey = (uid) => `cache:${uid}`
const LAST = 'avara:last-user'

const read = (k, fallback) => {
  try { return JSON.parse(localStorage.getItem(k)) ?? fallback } catch { return fallback }
}
const write = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* penyimpanan penuh */ }
}
const notify = () => window.dispatchEvent(new Event('avara:queue'))

// ---- Deteksi masalah jaringan ----
export const isNetworkError = (e) =>
  !!e && (!navigator.onLine || (!e.code && /fetch|network|load failed/i.test(e.message ?? '')))
const isAuthError = (e) => e?.code === 'PGRST301' || /jwt/i.test(e?.message ?? '')

// ---- Antrean (jenis: tx = transaksi, trade = beli/jual investasi, price = perbarui harga) ----
const getQueue = (uid) => read(qKey(uid), []).map((x) => ({ ...x, type: x.type ?? 'tx' }))
const setQueue = (uid, q) => { write(qKey(uid), q); notify() }
export const clearQueue = (uid) => { localStorage.removeItem(qKey(uid)); notify() }
export const removeItem = (uid, id) => setQueue(uid, getQueue(uid).filter((x) => x.id !== id))
export const retryItem = (uid, id) =>
  setQueue(uid, getQueue(uid).map((x) => (x.id === id ? { ...x, status: 'pending', error: null } : x)))
const editItem = (uid, id, payload) =>
  setQueue(uid, getQueue(uid).map((x) => (x.id === id ? { ...x, payload: { ...x.payload, ...payload }, status: 'pending', error: null } : x)))


const insertTx = (tx) => supabase.from('transactions').insert(tx)

const execDebt = async (x) => {
  const p = x.payload
  if (x.type === 'debt_create') {
    const { error } = await supabase.from('debts').insert(p.debt)
    if (error) return { error }
    if (p.cashflow) {
      const { error: txErr } = await insertTx(p.cashflow)
      if (txErr) {
        await supabase.from('debts').delete().eq('id', p.debt.id)
        return { error: txErr }
      }
    }
    return {}
  }
  if (x.type === 'debt_pay') {
    const { data: payment, error: payErr } = await supabase.from('debt_payments').insert(p.payment).select().single()
    if (payErr) return { error: payErr }
    if (p.cashflow) {
      const { error: txErr } = await insertTx(p.cashflow)
      if (txErr) {
        await supabase.from('debt_payments').delete().eq('id', payment.id)
        return { error: txErr }
      }
    }
    const { error: debtErr } = await supabase.from('debts').update(p.debtUpdate).eq('id', p.debtId)
    if (debtErr) return { error: debtErr }
    return {}
  }
  if (x.type === 'debt_edit') {
    let correctionId = null
    if (p.correction) {
      const { error: txErr } = await insertTx(p.correction)
      if (txErr) return { error: txErr }
      correctionId = p.correction.id
    }
    const { error } = await supabase.from('debts').update(p.update).eq('id', p.debtId)
    if (error) {
      if (correctionId) await supabase.from('transactions').delete().eq('id', correctionId)
      return { error }
    }
    return {}
  }
  if (x.type === 'debt_delete') {
    const inserted = []
    for (const tx of p.reversals || []) {
      const { error } = await insertTx(tx)
      if (error) {
        if (inserted.length) await supabase.from('transactions').delete().in('id', inserted)
        return { error }
      }
      inserted.push(tx.id)
    }
    const { error: payErr } = await supabase.from('debt_payments').delete().eq('debt_id', p.debtId)
    if (payErr) {
      if (inserted.length) await supabase.from('transactions').delete().in('id', inserted)
      return { error: payErr }
    }
    const { error } = await supabase.from('debts').delete().eq('id', p.debtId)
    if (error) {
      if (inserted.length) await supabase.from('transactions').delete().in('id', inserted)
      return { error }
    }
    return {}
  }
  return { error: { message: 'Operasi tidak dikenal' } }
}

const execOp = (x) => {
  const p = x.payload
  if (x.type === 'trade') return supabase.from('investment_trades').insert({ id: x.id, ...p })
  if (x.type === 'price')
    return supabase.from('investments')
      .update({
        current_price: p.current_price,
        price_source: 'manual',
        price_updated_at: p.price_updated_at,
        price_set_at: p.price_set_at,
      })
      .eq('id', p.investment_id)
  if (String(x.type || '').startsWith('debt_')) return execDebt(x)
  return supabase.from('transactions').insert({ id: x.id, ...p })
}

// Simpan: langsung kirim kalau online, masuk antrean kalau offline atau jaringan putus
export async function saveOp(uid, type, payload, id = crypto.randomUUID()) {
  const item = { id, type, payload, status: 'pending', error: null, createdAt: Date.now() }
  if (navigator.onLine) {
    const { error } = await execOp(item)
    if (!error) return { queued: false }
    if (!isNetworkError(error)) return { error }
  }
  setQueue(uid, [...getQueue(uid), item])
  return { queued: true }
}
export const saveTransaction = (uid, payload) => saveOp(uid, 'tx', payload)

/* Kategori "Biaya admin": dicari menurut nama, dibuat bila belum ada. Offline dan belum ada = tanpa kategori. */
async function feeCategoryId() {
  if (!navigator.onLine) return null
  const { data: found, error } = await supabase.from('categories').select('id')
    .eq('kind', 'pengeluaran').ilike('name', 'Biaya admin').limit(1)
  if (error) return null
  if (found?.[0]) return found[0].id
  const { data, error: err } = await supabase.from('categories')
    .insert({ kind: 'pengeluaran', name: 'Biaya admin' }).select('id').single()
  return err ? null : data.id
}

/* Transfer + biaya admin opsional (docs/peningkatan-kualitas.md, fase 5). Biaya = pengeluaran dari wallet asal pada tanggal
   yang sama, menunjuk transfernya lewat `fee_of`; dikirim sesudah transfer (antrean berurutan). Bila biaya gagal tersimpan,
   transfernya tetap ada dan hasilnya membawa `feeError`. */
export async function saveTransfer(uid, payload, fee = 0) {
  const id = crypto.randomUUID()
  const res = await saveOp(uid, 'tx', payload, id)
  if (res.error || !(fee > 0)) return res
  const feeTx = {
    kind: 'pengeluaran',
    account_id: payload.account_id,
    to_account_id: null,
    category_id: await feeCategoryId(),
    amount: fee,
    note: 'Biaya admin transfer',
    occurred_on: payload.occurred_on,
    occurred_time: payload.occurred_time,
    fee_of: id,
  }
  const r2 = await saveOp(uid, 'tx', feeTx)
  if (!r2.error) return { queued: Boolean(res.queued || r2.queued) }
  const migrasi = /column|schema cache|fee_of/i.test(r2.error.message || '')
  return { ...res, feeError: migrasi ? 'Jalankan migrasi terbaru dulu' : r2.error.message }
}

/* Ubah transaksi. Yang masih di antrean cukup ditambal payload-nya (nanti
   dikirim sebagai satu insert); yang sudah ada di server diperbarui langsung.
   Mengubah transaksi server butuh internet — Dashboard sudah menolaknya lebih
   dulu di `onEdit`, jadi di sini tidak ada jalur antrean baru untuk update. */
export async function editTransaction(uid, tx, payload) {
  if (tx.pending) {
    editItem(uid, tx.id, payload)
    return { queued: true }
  }
  const { error } = await supabase.from('transactions')
    .update({ ...payload, updated_at: new Date().toISOString() }).eq('id', tx.id)
  return error ? { error } : {}
}

let syncing = false
export async function syncQueue(uid) {
  if (syncing || !navigator.onLine) return { sent: 0 }
  const pending = getQueue(uid).filter((x) => x.status === 'pending')
  if (pending.length === 0) return { sent: 0 }
  syncing = true
  let sent = 0
  try {
    for (const item of pending) {
      const { error } = await execOp(item)
      if (!error || error.code === '23505') {
        removeItem(uid, item.id)
        sent++
      } else if (isNetworkError(error) || isAuthError(error)) {
        break
      } else {
        setQueue(uid, getQueue(uid).map((x) => (x.id === item.id ? { ...x, status: 'failed', error: error.message } : x)))
      }
    }
  } finally {
    syncing = false
  }
  return { sent }
}

export function usePending(uid) {
  const [q, setQ] = useState(() => getQueue(uid))
  useEffect(() => {
    const refresh = () => setQ(getQueue(uid))
    refresh()
    window.addEventListener('avara:queue', refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener('avara:queue', refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [uid])
  return q
}

// Tampilan = data server + catatan yang masih menunggu dikirim
export function project(d, queue) {
  const delta = {}
  const add = (id, v) => { if (id) delta[id] = (delta[id] ?? 0) + v }
  const applyTx = (p) => {
    const a = Number(p.amount)
    if (p.kind === 'pemasukan') add(p.account_id, a)
    else if (p.kind === 'pengeluaran') add(p.account_id, -a)
    else { add(p.account_id, -a); add(p.to_account_id, a) }
  }
  const newTxs = []
  const newTrades = []
  const prices = {}
  let debts = d.debts ? [...d.debts] : undefined
  for (const x of queue) {
    if (x.status !== 'pending') continue
    const p = x.payload
    const created_at = new Date(x.createdAt).toISOString()
    if (x.type === 'tx') {
      applyTx(p)
      newTxs.push({ ...p, id: x.id, pending: true, created_at })
    } else if (x.type === 'trade') {
      const a = Number(p.amount)
      const f = Number(p.fee || 0)
      if (p.account_id) add(p.account_id, p.kind === 'beli' ? -(a + f) : a - f)
      newTrades.push({ ...p, id: x.id, pending: true, created_at })
    } else if (x.type === 'price') {
      prices[p.investment_id] = p
    } else if (x.type === 'debt_create' && debts) {
      if (p.cashflow) applyTx(p.cashflow)
      if (p.debt && !debts.some((d2) => d2.id === p.debt.id)) debts.unshift({ ...p.debt, pending: true })
    } else if (x.type === 'debt_pay' && debts) {
      if (p.cashflow) applyTx(p.cashflow)
      debts = debts.map((d2) => (d2.id === p.debtId ? { ...d2, ...(p.debtUpdate || {}), pending: true } : d2))
    } else if (x.type === 'debt_edit' && debts) {
      if (p.correction) applyTx(p.correction)
      debts = debts.map((d2) => (d2.id === p.debtId ? { ...d2, ...(p.update || {}), pending: true } : d2))
    } else if (x.type === 'debt_delete' && debts) {
      for (const tx of p.reversals || []) applyTx(tx)
      debts = debts.filter((d2) => d2.id !== p.debtId)
    }
  }
  return {
    accounts: d.accounts.map((a) => ({ ...a, balance: Number(a.balance) + (delta[a.id] ?? 0) })),
    txs: [...newTxs, ...d.txs],
    trades: [...d.trades, ...newTrades],
    investments: d.investments.map((i) =>
      prices[i.id]
        ? { ...i, current_price: prices[i.id].current_price, price_source: 'manual', price_updated_at: prices[i.id].price_updated_at }
        : i
    ),
    ...(debts ? { debts } : {}),
  }
}

// ---- Data terakhir di HP (IndexedDB) supaya semua halaman bisa dibuka offline ----
const openDb = () =>
  new Promise((resolve, reject) => {
    const r = indexedDB.open('avara', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('kv')
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })

const idb = async (mode, fn) => {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('kv', mode)
    const req = fn(tx.objectStore('kv'))
    tx.oncomplete = () => resolve(req.result)
    tx.onerror = () => reject(tx.error)
  })
}

export const saveCache = (uid, data) =>
  idb('readwrite', (s) => s.put({ at: Date.now(), data }, cKey(uid))).catch(() => {})
export const loadCache = (uid) => idb('readonly', (s) => s.get(cKey(uid))).catch(() => null)
export const clearCache = (uid) => idb('readwrite', (s) => s.delete(cKey(uid))).catch(() => {})

/* Profil ringkas di localStorage: dibaca sinkron saat app dibuka supaya nama & foto
   tidak sempat tampil sebagai default sebelum tabel profiles selesai diambil. */
const pKey = (uid) => `avara:profile:${uid}`
export const readProfile = (uid) => read(pKey(uid), null)
export const saveProfile = (uid, patch) => write(pKey(uid), { ...(read(pKey(uid)) || {}), ...patch })

export const rememberUser = (u) =>
  write(LAST, {
    id: u.id,
    email: u.email,
    is_anonymous: u.is_anonymous === true,
    user_metadata: { full_name: u.user_metadata?.full_name, avatar_url: u.user_metadata?.avatar_url },
  })
export const readLastUser = () => read(LAST, null)
export const forgetUser = () => {
  const u = read(LAST, null)
  if (u) {
    idb('readwrite', (s) => s.delete(cKey(u.id))).catch(() => {})
    localStorage.removeItem(pKey(u.id))
  }
  localStorage.removeItem(LAST)
}
