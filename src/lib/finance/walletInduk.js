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

/* ---- Fase 2: mencatat transaksi (docs/kantong.md) ---- */

/** Kunci kelompok sebuah wallet: induk_id (atau id-nya sendiri bila ia punya kantong), cadangan teks `induk`. Null bila tak berkelompok. */
export function indukRoot(a, accounts = []) {
  if (!a) return null
  const list = accounts || []
  if (a.induk_id && a.induk_id !== a.id && list.some((x) => x.id === a.induk_id)) return 'id:' + a.induk_id
  if (list.some((x) => x.induk_id === a.id)) return 'id:' + a.id
  const k = a.induk ? indukKey(a.induk) : ''
  return k ? 't:' + k : null
}

/** { [id wallet]: kunci kelompok } hanya untuk wallet yang berkelompok. Dipakai untuk mengenali "Pindah kantong". */
export function kelompokMap(accounts = []) {
  const list = (accounts || []).filter(Boolean)
  const out = {}
  for (const a of list) {
    const r = indukRoot(a, list)
    if (r) out[a.id] = r
  }
  return out
}

/**
 * Label wallet di riwayat dan detail transaksi: "BCA · Liburan" untuk kantong, nama induk untuk wallet utama
 * ("Krom · Tabungan Utama" → "Krom"), nama biasa untuk wallet lain. `accounts` sebaiknya termasuk wallet arsip.
 */
export function walletLabel(a, accounts = []) {
  if (!a) return ''
  const name = String(a.name ?? '').trim()
  const list = accounts || []
  const parent = a.induk_id && a.induk_id !== a.id ? list.find((x) => x.id === a.induk_id) : null
  if (parent) {
    const g = indukName(parent)
    const k = kantongName(a, g)
    return g && k && indukKey(k) !== indukKey(g) ? `${g}${SEP}${k}` : name
  }
  if (list.some((x) => x.induk_id === a.id)) return indukName(a) || name
  return name
}

/** { [id wallet]: label } untuk seluruh daftar (pengganti peta id → nama polos). */
export function walletLabels(accounts = []) {
  const list = (accounts || []).filter(Boolean)
  return Object.fromEntries(list.map((a) => [a.id, walletLabel(a, list)]))
}

/** Transfer dua wallet di satu kelompok = "Pindah kantong" (data tetap kind = 'transfer'). Tabungan bersama bukan. */
export function isPindahKantong(x, kelompok = {}) {
  if (!x || x.kind !== 'transfer' || x.group_id) return false
  const a = x.account_id
  const b = x.to_account_id
  if (!a || !b || a === b) return false
  return !!kelompok?.[a] && kelompok[a] === kelompok[b]
}

/**
 * Baris pemilih wallet (transaksi): kelompok dengan induk jadi baris "utama" (nama induk), kantongnya menjorok
 * di bawahnya dengan nama pendek. Kelompok teks lama tanpa induk diberi `judul` yang tidak bisa dipilih.
 * Elemen: `{ role: 'wallet' | 'utama' | 'kantong' | 'judul', wallet?, name, sub }`; memilih `utama` = memilih induk.
 */
export function pickerRows(accounts = []) {
  const rows = []
  for (const e of groupByInduk(accounts)) {
    if (e.type === 'wallet') { rows.push({ role: 'wallet', wallet: e.wallet, name: e.wallet.name, sub: null }); continue }
    if (e.main) rows.push({ role: 'utama', wallet: e.main, name: e.name, sub: 'Utama' })
    else rows.push({ role: 'judul', wallet: null, name: e.name, sub: null })
    for (const a of e.kantong) rows.push({ role: 'kantong', wallet: a, name: kantongName(a, e.name), sub: 'Kantong' })
  }
  return rows
}

/* ---- Fase 4: kelola kantong (docs/kantong.md) ---- */

const aktif = (a) => !a?.archived_at

/** Nama simpanan kantong: "BCA · Liburan". Awalan induk yang sudah diketik pengguna tidak digandakan. */
export function kantongStoredName(groupName, short) {
  const g = String(groupName ?? '').trim()
  let s = String(short ?? '').trim()
  if (g && s.startsWith(g + SEP)) s = s.slice(g.length + SEP.length).trim()
  if (!s) return ''
  return g ? `${g}${SEP}${s}` : s
}

/**
 * Peran sebuah wallet di daftar `accounts` (yang aktif saja):
 * `role`: 'kantong' (punya induk aktif), 'induk' (punya kantong aktif), atau 'biasa';
 * `parent`: wallet induk (kantong); `kids`: kantong aktifnya (induk);
 * `legacy`: kelompok teks lama tanpa wallet utama, `{ key, name, items }`, bila wallet ini anggotanya.
 */
export function kantongInfo(a, accounts = []) {
  const list = (accounts || []).filter((x) => x && aktif(x))
  const parent = a?.induk_id && a.induk_id !== a.id ? list.find((x) => x.id === a.induk_id) || null : null
  const kids = a ? list.filter((x) => x.induk_id === a.id && x.id !== a.id) : []
  const role = parent ? 'kantong' : kids.length ? 'induk' : 'biasa'
  let legacy = null
  if (a && role === 'biasa') {
    const g = groupByInduk(list).find((e) => e.type === 'induk' && !e.main && e.items.some((x) => x.id === a.id))
    if (g) legacy = { key: g.key, name: g.name, items: g.items }
  }
  return { role, parent, kids, legacy }
}

/** Wallet yang boleh menampung `a` sebagai kantong: aktif, bukan `a` sendiri, belum jadi kantong. Kosong bila `a` sendiri sudah berkantong atau berinduk. */
export function indukCandidates(a, accounts = []) {
  if (!a) return []
  const list = (accounts || []).filter((x) => x && aktif(x))
  if (a.induk_id && list.some((x) => x.id === a.induk_id)) return []
  if (list.some((x) => x.induk_id === a.id)) return []
  return list.filter((x) => x.id !== a.id && !(x.induk_id && list.some((y) => y.id === x.induk_id)))
}

/** Wallet utama tunai bawaan tidak bisa diganti nama atau diarsipkan; kantong tunai bisa. */
export function isTetap(a, accounts = []) {
  return a?.kind === 'tunai' && kantongInfo(a, accounts).role !== 'kantong'
}

/** Induk dengan kantong aktif tidak boleh diarsipkan atau dihapus. `{ ok, reason }`. */
export function bisaArsip(a, accounts = []) {
  const { role, kids } = kantongInfo(a, accounts)
  if (role !== 'induk') return { ok: true, reason: '' }
  const n = kids.length
  return { ok: false, reason: `Masih punya ${n} kantong. Arsipkan atau lepas kantongnya dulu.` }
}

/** Wallet tujuan sisa saldo saat `a` diarsipkan: induknya lebih dulu (kantong), lalu wallet lain berurutan. */
export function archiveTargets(a, accounts = []) {
  const list = orderByInduk((accounts || []).filter((x) => x && aktif(x) && x.id !== a?.id))
  const pid = a?.induk_id
  const i = pid ? list.findIndex((x) => x.id === pid) : -1
  return i > 0 ? [list[i], ...list.slice(0, i), ...list.slice(i + 1)] : list
}

/** Nama pendek kantong untuk ditampilkan/diedit. */
export function kantongShort(a, parent) {
  return parent ? kantongName(a, indukName(parent)) : String(a?.name ?? '').trim()
}

/**
 * Baris `accounts` untuk kantong baru di bawah `induk`. Jenis sama dengan induk. `{ error }` bila nama kosong,
 * sudah dipakai (nama simpanan atau nama pendek di kelompok yang sama), atau saldo awal tidak sah.
 */
export function newKantong(induk, short, accounts = [], opening = 0) {
  const group = indukName(induk)
  const stored = kantongStoredName(group, short)
  if (!stored) return { error: 'Nama kantong wajib diisi' }
  const shortKey = indukKey(kantongName({ name: stored }, group))
  const clash = (accounts || []).some((x) => indukKey(x.name) === indukKey(stored)
    || (x.induk_id === induk.id && indukKey(kantongName(x, group)) === shortKey))
  if (clash) return { error: 'Nama itu sudah dipakai' }
  const open = Number(opening) || 0
  if (open < 0) return { error: 'Saldo awal tidak boleh minus' }
  return { row: { name: stored, kind: induk.kind, opening_balance: Math.round(open), induk_id: induk.id } }
}

/** Jumlah yang dipindahkan dari induk ke kantong baru: kosong = 0; tak boleh melebihi saldo induk. `{ amount }` atau `{ error }`. */
export function planPindahSaldo(induk, amount) {
  const n = Math.round(Number(amount) || 0)
  if (n <= 0) return { amount: 0 }
  const saldo = Number(induk?.balance) || 0
  if (n > saldo) return { error: 'Saldo wallet induk tidak cukup untuk dipindahkan' }
  return { amount: n }
}

/**
 * Nama simpanan kantong saat namanya diganti. `short` = nama pendek baru; `parent` induknya (null bila tak berinduk,
 * lalu nama dipakai apa adanya).
 */
export function kantongRenamed(parent, short) {
  return parent ? kantongStoredName(indukName(parent), short) : String(short ?? '').trim()
}

/**
 * Induk diganti nama: kantong yang awalan namanya sama dengan nama kelompok lama ikut diganti ("BCA · Liburan" →
 * "BCA Utama · Liburan"). Mengembalikan `[{ id, name }]` untuk yang berubah.
 */
export function planRenameInduk(main, newName, accounts = []) {
  const list = (accounts || []).filter((x) => x && x.induk_id === main?.id)
  const oldG = indukName(main)
  const newG = indukName({ ...main, name: newName })
  if (!oldG || !newG || indukKey(oldG) === indukKey(newG)) return []
  return list
    .map((k) => {
      const short = kantongName(k, oldG)
      return short === String(k.name ?? '').trim() ? null : { id: k.id, name: kantongStoredName(newG, short) }
    })
    .filter(Boolean)
}

/** Kelompok teks lama memilih wallet utama: id anggota lain yang diberi `induk_id`. Kosong bila pilihan tidak sah. */
export function planPilihUtama(group, mainId) {
  const items = group?.items || []
  if (!items.some((x) => x.id === mainId)) return []
  return items.filter((x) => x.id !== mainId && !x.induk_id).map((x) => x.id)
}
