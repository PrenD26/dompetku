/* Wallet berinduk: kantong sebuah bank (Krom, blu) dikelompokkan di bawah nama banknya. Induk hanyalah teks
   di kolom `accounts.induk` ("Krom"), bukan wallet lain, jadi tidak ada wallet induk yang harus dibuat,
   diarsipkan, atau dihapus. Dua wallet atau lebih dengan induk yang sama (tanpa peduli huruf besar dan tanda
   baca) tampil sebagai satu kelompok; wallet yang sendirian tetap tampil sebagai wallet biasa.

   Murni (tanpa React/DOM/jaringan): diuji lewat `node tests/test-wallet-induk.mjs`. */

/** Kunci perbandingan nama induk: huruf kecil tanpa spasi/tanda baca. */
export const indukKey = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

/** Menempelkan `induk` dari baris `accounts` ({ id, induk }) ke daftar wallet (yang berasal dari `account_balances`). */
export function mergeInduk(accounts = [], rows = []) {
  const byId = new Map((rows || []).map((r) => [r.id, r.induk ?? null]))
  return (accounts || []).map((a) => ({ ...a, induk: byId.get(a.id) ?? a.induk ?? null }))
}

/**
 * Daftar wallet → entri berurutan: `{ type: 'wallet', wallet }` atau
 * `{ type: 'induk', key, name, items, total }`. Kelompok menempati posisi anggota pertamanya.
 */
export function groupByInduk(accounts = []) {
  const members = new Map()
  for (const a of accounts || []) {
    const k = a.induk ? indukKey(a.induk) : ''
    if (!k) continue
    if (!members.has(k)) members.set(k, [])
    members.get(k).push(a)
  }
  const out = []
  const done = new Set()
  for (const a of accounts || []) {
    const k = a.induk ? indukKey(a.induk) : ''
    const list = k ? members.get(k) : null
    if (!list || list.length < 2) { out.push({ type: 'wallet', wallet: a }); continue }
    if (done.has(k)) continue
    done.add(k)
    out.push({
      type: 'induk',
      key: k,
      name: String(list[0].induk).trim(),
      items: list,
      total: list.reduce((s, x) => s + (Number(x.balance) || 0), 0),
    })
  }
  return out
}

/** Daftar rata dengan anggota satu induk berdampingan (untuk pemilih wallet). */
export const orderByInduk = (accounts = []) => groupByInduk(accounts)
  .flatMap((e) => (e.type === 'wallet' ? [e.wallet] : e.items))
