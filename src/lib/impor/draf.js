/* Draf impor: hasil periksa yang belum disimpan. Satu draf per akun, hanya di perangkat ini, hangus 7 hari.
   Murni kecuali `storage` (bawaan localStorage) supaya bisa diuji: `node tests/test-draf-serupa.mjs`. */
import { dedupeKey } from './duplikat.js'

export const UMUR_DRAF = 7 * 864e5
const kunciDraf = (userId) => `avara:impor-draf:${userId || 'tamu'}`
const toko = () => (typeof localStorage === 'undefined' ? null : localStorage)

/* Kunci duplikat sebuah baris, dengan keterangan rapi maupun asli bank. */
const kunciBaris = (r) => [...new Set([dedupeKey(r), dedupeKey({ ...r, note: r.rawNote ?? r.note })])]

function hitung(txs) {
  const n = new Map()
  for (const t of txs || []) {
    if (!t || t.pending) continue
    const k = dedupeKey(t)
    n.set(k, (n.get(k) || 0) + 1)
  }
  return n
}

export function simpanDraf(userId, data, txs, { storage = toko(), now = Date.now() } = {}) {
  const n = hitung(txs)
  const sudah = {}
  for (const r of data.rows) for (const k of kunciBaris(r)) if (n.has(k)) sudah[k] = n.get(k)
  try {
    storage.setItem(kunciDraf(userId), JSON.stringify({ ...data, sudah, v: 1, at: now }))
    return true
  } catch { return false }
}

export function hapusDraf(userId, { storage = toko() } = {}) {
  try { storage.removeItem(kunciDraf(userId)) } catch { /* penyimpanan diblokir */ }
}

export function bacaDraf(userId, { storage = toko(), now = Date.now() } = {}) {
  try {
    const d = JSON.parse(storage.getItem(kunciDraf(userId)))
    if (d?.v === 1 && Array.isArray(d.rows) && d.rows.length && now - d.at < UMUR_DRAF) return d
    if (d) hapusDraf(userId, { storage })
  } catch { /* rusak atau diblokir */ }
  return null
}

/* Baris yang tercatat SETELAH draf disimpan (diketik manual, impor lain) ditandai sudah ada. Hanya selisihnya
   yang dihitung, jadi keputusan "catat baru" untuk catatan yang memang sudah ada waktu itu tidak diubah. */
export function tandaiSusulan(rows, sudah = {}, txs = []) {
  const n = hitung(txs)
  const sisa = new Map([...n].map(([k, v]) => [k, v - (sudah[k] || 0)]))
  return rows.map((r) => {
    if (!r.include || r.pair || r.pairedInto != null) return r
    const k = kunciBaris(r).find((x) => sisa.get(x) > 0)
    if (!k) return r
    sisa.set(k, sisa.get(k) - 1)
    return { ...r, duplicate: true, include: false }
  })
}
