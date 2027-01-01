import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { buatPenyimpan } from './antreanSimpan.js'
import { buildFeeTx, hapusMenunggu, ubahMenunggu } from './antreanTransfer.js'
import { toast } from '../view/toast'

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

// ---- Antrean (jenis: tx = transaksi baru, tx_edit / tx_delete = ubah / hapus transaksi yang sudah di server,
//      trade = beli/jual investasi, price = perbarui harga, debt_* = operasi hutang,
//      transfer_fee = transfer + biaya admin dalam satu catatan) ----
/* Penyimpanan antrean: localStorage + salinan di IndexedDB, dan tulis yang gagal dilaporkan, bukan ditelan
   (lihat antreanSimpan.js). `idb` didefinisikan di bawah; baru dipanggil saat antrean ditulis. */
const bKey = (uid) => `queue:${uid}`
const simpan = buatPenyimpan({
  ls: {
    getItem: (k) => localStorage.getItem(k),
    setItem: (k, v) => localStorage.setItem(k, v),
    removeItem: (k) => localStorage.removeItem(k),
  },
  kunci: qKey,
  cadangan: {
    simpan: (uid, list) => idb('readwrite', (s) => s.put(list, bKey(uid))).then(() => true),
    baca: (uid) => idb('readonly', (s) => s.get(bKey(uid))),
  },
  onChange: notify,
  onPenuh: () => toast.warn(
    'Memori HP hampir penuh. Catatan offline disimpan di cadangan; kirim segera saat online dan kosongkan ruang HP.',
    { id: 'antrean-penuh', duration: 8000 },
  ),
})
const PENUH = { message: 'Memori HP penuh, catatan tidak bisa disimpan saat offline. Kosongkan ruang HP atau sambungkan internet, lalu coba lagi.' }
const getQueue = (uid) => simpan.baca(uid).map((x) => ({ ...x, type: x.type ?? 'tx' }))
const setQueue = (uid, q) => { simpan.tulis(uid, q) }
/* Tulis antrean baru dan pastikan benar-benar tersimpan; bila tidak, kembalikan ke isi semula dan beri tahu pemanggil. */
const simpanAman = async (uid, sebelum, sesudah) => {
  if (await simpan.tulis(uid, sesudah)) return true
  simpan.tulis(uid, sebelum)
  return false
}
/** Jumlah catatan di antrean (menunggu + ditolak). */
export const queueSize = (uid) => getQueue(uid).length
export const clearQueue = (uid) => { simpan.hapus(uid) }
export const removeItem = (uid, id) => setQueue(uid, getQueue(uid).filter((x) => x.id !== id))
/* "Coba lagi" atas catatan yang bentrok (diubah di perangkat lain) berarti pengguna memilih menimpa. */
export const retryItem = (uid, id) =>
  setQueue(uid, getQueue(uid).map((x) => (x.id === id
    ? { ...x, status: 'pending', error: null, ...(x.conflict ? { conflict: false, force: true } : {}) }
    : x)))

const insertTx = (tx) => supabase.from('transactions').insert(tx)

/* Operasi hutang berjalan sebagai SATU transaksi database lewat fungsi RPC (fase 6). Bila fungsinya belum ada
   (migrasi belum dijalankan), jatuh ke cara berurutan lama di `execDebtLegacy`. */
const rpcMissing = (e) =>
  e?.code === 'PGRST202' || e?.code === '42883'
  || (/debt_(create|pay|edit|delete)|transfer_with_fee/.test(e?.message || '') && /could not find|does not exist/i.test(e?.message || ''))

const debtRpc = (x) => {
  const p = x.payload
  if (x.type === 'debt_create') return ['debt_create', { p_debt: p.debt, p_cashflow: p.cashflow ?? null }]
  if (x.type === 'debt_pay')
    return ['debt_pay', { p_debt_id: p.debtId, p_payment: p.payment, p_cashflow: p.cashflow ?? null, p_debt_update: p.debtUpdate ?? {} }]
  if (x.type === 'debt_edit')
    return ['debt_edit', { p_debt_id: p.debtId, p_correction: p.correction ?? null, p_update: p.update ?? {} }]
  if (x.type === 'debt_delete') return ['debt_delete', { p_debt_id: p.debtId, p_reversals: p.reversals ?? [] }]
  return null
}

const execDebt = async (x) => {
  const call = debtRpc(x)
  if (!call) return { error: { message: 'Operasi tidak dikenal' } }
  const { error } = await supabase.rpc(call[0], call[1])
  if (error && rpcMissing(error)) return execDebtLegacy(x)
  return error ? { error } : {}
}

const execDebtLegacy = async (x) => {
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

/* Ubah / hapus transaksi yang sudah ada di server. `baseUpdatedAt` = `updated_at` yang dilihat pengguna saat mengubah.
   Bila baris di server sudah berubah sejak itu (perangkat lain), operasi TIDAK menimpa diam-diam: catatan ditandai
   bentrok dan pengguna memilih "Coba lagi" (timpa) atau "Hapus" (buang). Baris yang sudah tidak ada = selesai. */
const CONFLICT = 'AVARA_CONFLICT'
const guarded = async (x, q, msg) => {
  const p = x.payload
  const { data, error } = await (p.baseUpdatedAt && !x.force ? q.eq('updated_at', p.baseUpdatedAt) : q).select('id')
  if (error) return { error }
  if (data?.length) return {}
  const { data: row, error: e2 } = await supabase.from('transactions').select('id').eq('id', p.txId).maybeSingle()
  if (e2) return { error: e2 }
  return row ? { error: { code: CONFLICT, message: msg } } : {}
}
const execTxEdit = (x) =>
  guarded(x, supabase.from('transactions').update({ ...x.payload.changes, updated_at: new Date().toISOString() }).eq('id', x.payload.txId),
    'Transaksi ini diubah di perangkat lain. Coba lagi untuk menimpanya.')
const execTxDelete = (x) =>
  guarded(x, supabase.from('transactions').delete().eq('id', x.payload.txId),
    'Transaksi ini diubah di perangkat lain. Coba lagi untuk tetap menghapusnya.')

/* Transfer + biaya admin dalam SATU transaksi database. Bila fungsinya belum ada (migrasi belum dijalankan), jatuh ke cara
   berurutan lama; kegagalan biaya membatalkan transfernya supaya tidak tersisa transfer tanpa biaya. */
const execTransferFee = async (x) => {
  const { transfer, fee } = x.payload
  const { error } = await supabase.rpc('transfer_with_fee', { p_transfer: { id: x.id, ...transfer }, p_fee: fee > 0 ? fee : 0 })
  if (!error) return {}
  if (!rpcMissing(error)) return { error }
  const { error: e1 } = await insertTx({ id: x.id, ...transfer })
  if (e1) return { error: e1 }
  if (!(fee > 0)) return {}
  const { error: e2 } = await insertTx(buildFeeTx(x.id, transfer, fee, await feeCategoryId()))
  if (e2) {
    await supabase.from('transactions').delete().eq('id', x.id)
    return { error: e2 }
  }
  return {}
}

const execOp = (x) => {
  const p = x.payload
  if (x.type === 'transfer_fee') return execTransferFee(x)
  if (x.type === 'tx_edit') return execTxEdit(x)
  if (x.type === 'tx_delete') return execTxDelete(x)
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
  const sebelum = getQueue(uid)
  if (!await simpanAman(uid, sebelum, [...sebelum, item])) return { error: PENUH }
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
   yang sama, menunjuk transfernya lewat `fee_of`. Transfer dan biayanya disimpan atau diantre sebagai SATU catatan
   (`transfer_fee`) dan dikirim dalam satu transaksi database, jadi tidak ada transfer tanpa biaya, dan kategori
   "Biaya admin" dicari atau dibuat di server (tetap benar saat offline). */
export async function saveTransfer(uid, payload, fee = 0) {
  if (!(fee > 0)) return saveOp(uid, 'tx', payload)
  return saveOp(uid, 'transfer_fee', { transfer: payload, fee })
}

const snap = (t) => ({
  kind: t.kind,
  account_id: t.account_id,
  to_account_id: t.to_account_id ?? null,
  category_id: t.category_id ?? null,
  amount: t.amount,
  note: t.note ?? null,
  occurred_on: t.occurred_on,
  occurred_time: t.occurred_time ?? null,
})
const editFor = (items, txId) => items.find((x) => x.type === 'tx_edit' && x.payload.txId === txId)
const newItem = (type, payload) =>
  ({ id: crypto.randomUUID(), type, payload, status: 'pending', error: null, createdAt: Date.now() })

/* Ubah transaksi (fase 6).
   - Belum terkirim (masih di antrean): cukup tambal payload-nya.
   - Sudah di server: online = diperbarui langsung; offline atau jaringan putus = masuk antrean `tx_edit` yang menyimpan
     `old` (isi yang dilihat pengguna, untuk menghitung saldo tampilan) dan `baseUpdatedAt` (untuk mendeteksi bentrok).
   - Sudah ada catatan ubah yang menunggu: digabung, `old` dan `baseUpdatedAt` tetap yang pertama. */
export async function editTransaction(uid, tx, payload) {
  const items = getQueue(uid)
  const lokal = ubahMenunggu(items, tx.id, payload)
  if (lokal) {
    setQueue(uid, lokal)
    return { queued: true }
  }
  const prev = editFor(items, tx.id)
  if (prev?.status === 'pending') {
    setQueue(uid, items.map((x) => (x.id === prev.id
      ? { ...x, payload: { ...x.payload, changes: { ...x.payload.changes, ...payload } }, error: null }
      : x)))
    return { queued: true }
  }
  const rest = prev ? items.filter((x) => x.id !== prev.id) : items
  if (navigator.onLine) {
    const { error } = await supabase.from('transactions')
      .update({ ...payload, updated_at: new Date().toISOString() }).eq('id', tx.id)
    if (!error) { if (prev) setQueue(uid, rest); return {} }
    if (!isNetworkError(error)) return { error }
  }
  const dibuat = newItem('tx_edit', { txId: tx.id, changes: payload, old: snap(tx), baseUpdatedAt: tx.updated_at ?? null })
  if (!await simpanAman(uid, items, [...rest, dibuat])) return { error: PENUH }
  return { queued: true }
}

/* Hapus transaksi (fase 6). Hasil: `{}` terhapus, `{ local: true }` hanya membuang catatan yang belum terkirim,
   `{ queued: true, itemId }` menunggu dikirim (Urungkan = buang catatan itu), `{ error }` gagal. */
export async function deleteTransaction(uid, t) {
  const items = getQueue(uid)
  const lokal = hapusMenunggu(items, t.id)
  if (lokal) {
    setQueue(uid, lokal)
    return { local: true }
  }
  const prev = editFor(items, t.id)
  const rest = prev ? items.filter((x) => x.id !== prev.id) : items
  if (navigator.onLine) {
    const { error } = await supabase.from('transactions').delete().eq('id', t.id)
    if (!error) { if (prev) setQueue(uid, rest); return {} }
    if (!isNetworkError(error)) return { error }
  }
  const item = newItem('tx_delete', {
    txId: t.id,
    old: prev ? prev.payload.old : snap(t),
    baseUpdatedAt: prev ? prev.payload.baseUpdatedAt : (t.updated_at ?? null),
  })
  if (!await simpanAman(uid, items, [...rest, item])) return { error: PENUH }
  return { queued: true, itemId: item.id }
}

/* Sekali per pengguna per sesi: minta penyimpanan tetap (supaya HP tidak membuang data saat ruang menipis) dan
   pulihkan antrean dari cadangan bila localStorage kehilangan atau merusaknya. */
const siap = new Set()
const siapkan = async (uid) => {
  if (siap.has(uid)) return
  siap.add(uid)
  try { navigator.storage?.persist?.() } catch { /* tidak didukung */ }
  await simpan.pulihkan(uid)
}

let syncing = false
export async function syncQueue(uid) {
  await siapkan(uid)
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
        setQueue(uid, getQueue(uid).map((x) => (x.id === item.id
          ? { ...x, status: 'failed', error: error.message, conflict: error.code === CONFLICT }
          : x)))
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

// Tampilan = data server + catatan yang masih menunggu dikirim (logika murni di project.js agar bisa diuji lewat Node)
export { project } from './project.js'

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
    user_metadata: {
      full_name: u.user_metadata?.full_name,
      avatar_url: u.user_metadata?.avatar_url,
      avara_pos: u.user_metadata?.avara_pos,
      avara_porsi: u.user_metadata?.avara_porsi,
      avara_alarm: u.user_metadata?.avara_alarm,
      avara_ingin: u.user_metadata?.avara_ingin,
      avara_zakat: u.user_metadata?.avara_zakat,
      avara_barang: u.user_metadata?.avara_barang,
      avara_target: u.user_metadata?.avara_target,
    },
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
