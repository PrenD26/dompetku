/* Kantong wallet (docs/kantong.md). Kantong adalah wallet biasa yang menunjuk wallet induknya lewat
   `accounts.induk_id`; wallet induk itu sendiri adalah kantong utama ("BCA" = saldo utama BCA, dengan kantong
   "Liburan" dan "Darurat"). Semua jenis wallet boleh punya kantong, termasuk tunai. Hanya satu tingkat.

   Cadangan lama: kolom teks `accounts.induk` ("Krom"). Wallet yang belum punya induk_id tapi berteks induk sama
   (tanpa peduli huruf besar dan tanda baca) tetap dikelompokkan seperti sebelumnya, tanpa wallet induk.

   Murni (tanpa React/DOM/jaringan): diuji lewat `node tests/test-wallet-induk.mjs`. */

/** Kunci perbandingan nama induk: huruf kecil tanpa spasi/tanda baca. */
export const indukKey = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

/** Menempelkan `induk` dan `induk_id` dari baris `accounts` ke daftar wallet (yang berasal dari `account_balances`). */
export function mergeInduk(accounts = [], rows = []) {
  const byId = new Map((rows || []).map((r) => [r.id, r]))
  return (accounts || []).map((a) => {
    const r = byId.get(a.id)
    return { ...a, induk: r?.induk ?? a.induk ?? null, induk_id: r?.induk_id ?? a.induk_id ?? null }
  })
}

const SEP = ' · '
/** Nama bank dari nama wallet kantong hasil impor ("Krom · Tumbas Rokok" → "Krom"). */
const bankPart = (name) => String(name ?? '').split(SEP)[0].trim()

/** Nama kelompok: teks induk lama bila ada, kalau tidak nama wallet induk tanpa nama kantongnya. */
export function indukName(main) {
  return String(main?.induk || bankPart(main?.name) || '').trim()
}

/** Nama pendek kantong di dalam kelompoknya: awalan nama bank dibuang ("Krom · Tumbas Rokok" → "Tumbas Rokok"). */
export function kantongName(a, groupName) {
  const name = String(a?.name ?? '').trim()
  const i = name.indexOf(SEP)
  if (i < 0) return name
  const head = name.slice(0, i)
  return groupName && indukKey(head) === indukKey(groupName) ? name.slice(i + SEP.length).trim() || name : name
}

/**
 * Daftar wallet → entri berurutan: `{ type: 'wallet', wallet }` atau
 * `{ type: 'induk', key, name, main, items, kantong, total }`.
 *
 * - `main`: wallet induk (null untuk kelompok cadangan berteks `induk`).
 * - `items`: semua anggota, induk lebih dulu; `kantong`: anggota selain induk.
 * Kelompok menempati posisi anggota pertamanya. Kantong yang induknya tidak ada di daftar (diarsipkan)
 * tampil sebagai wallet biasa.
 */
export function groupByInduk(accounts = []) {
  const list = (accounts || []).filter(Boolean)
  const ids = new Set(list.map((a) => a.id))
  const children = new Map()
  for (const a of list) {
    if (!a.induk_id || !ids.has(a.induk_id) || a.induk_id === a.id) continue
    if (!children.has(a.induk_id)) children.set(a.induk_id, [])
    children.get(a.induk_id).push(a)
  }
  const isMain = (a) => children.has(a.id) && !(a.induk_id && ids.has(a.induk_id))
  const linked = (a) => isMain(a) || (a.induk_id && ids.has(a.induk_id) && isMain(list.find((x) => x.id === a.induk_id)))

  /* Cadangan teks: hanya wallet yang belum masuk kelompok induk_id. */
  const textMembers = new Map()
  for (const a of list) {
    if (linked(a)) continue
    const k = a.induk ? indukKey(a.induk) : ''
    if (!k) continue
    if (!textMembers.has(k)) textMembers.set(k, [])
    textMembers.get(k).push(a)
  }

  const out = []
  const done = new Set()
  const total = (items) => items.reduce((s, x) => s + (Number(x.balance) || 0), 0)
  for (const a of list) {
    if (linked(a)) {
      const main = isMain(a) ? a : list.find((x) => x.id === a.induk_id)
      const key = 'id:' + main.id
      if (done.has(key)) continue
      done.add(key)
      const kantong = children.get(main.id)
      const items = [main, ...kantong]
      out.push({ type: 'induk', key, name: indukName(main), main, items, kantong, total: total(items) })
      continue
    }
    const k = a.induk ? indukKey(a.induk) : ''
    const members = k ? textMembers.get(k) : null
    if (!members || members.length < 2) { out.push({ type: 'wallet', wallet: a }); continue }
    if (done.has(k)) continue
    done.add(k)
    out.push({ type: 'induk', key: k, name: String(members[0].induk).trim(), main: null, items: members, kantong: members, total: total(members) })
  }
  return out
}

/** Daftar rata dengan anggota satu induk berdampingan, induk lebih dulu (untuk pemilih wallet). */
export const orderByInduk = (accounts = []) => groupByInduk(accounts)
  .flatMap((e) => (e.type === 'wallet' ? [e.wallet] : e.items))

const UTAMA = /(tabungan utama|rekening utama|main pocket|\butama\b)/i

/**
 * Impor statement berkantong: wallet mana yang jadi induk dan mana yang jadi kantongnya.
 * `pockets`: [{ id, name }] (id wallet hasil impor), `accounts`: wallet yang sudah ada, `bank`: nama bank.
 * Urutan pilihan induk: kantong bernama utama → wallet yang sudah ada bernama sama dengan bank → kantong pertama.
 * Wallet yang sudah berinduk atau sudah punya kantong tidak diubah. Null bila tidak ada yang perlu dikaitkan.
 */
export function planInduk(pockets = [], accounts = [], bank = '') {
  const list = (pockets || []).filter((p) => p && p.id)
  if (list.length < 1) return null
  const byId = new Map((accounts || []).map((a) => [a.id, a]))
  const hasKids = (id) => (accounts || []).some((a) => a.induk_id === id)
  const free = (id) => !byId.get(id)?.induk_id
  let main = list.find((p) => UTAMA.test(p.name) && free(p.id))?.id
  if (!main && bank) {
    const named = (accounts || []).find((a) => !a.archived_at && !a.induk_id && indukKey(a.name) === indukKey(bank))
    if (named && !list.some((p) => p.id === named.id)) main = named.id
  }
  if (!main && list.length >= 2) main = list.find((p) => free(p.id))?.id
  if (!main || !free(main)) return null
  const kantong = list.map((p) => p.id).filter((id) => id !== main && free(id) && !hasKids(id))
  return kantong.length ? { mainId: main, kantongIds: kantong } : null
}
