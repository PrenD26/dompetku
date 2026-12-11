/* Wallet berinduk (kantong satu bank) tanpa browser: `node tests/test-wallet-induk.mjs` */
import assert from 'node:assert/strict'
import {
  groupByInduk, mergeInduk, orderByInduk, indukKey, kantongName, planInduk,
  indukRoot, kelompokMap, walletLabel, walletLabels, isPindahKantong, pickerRows,
  kantongStoredName, kantongInfo, indukCandidates, isTetap, bisaArsip, archiveTargets, kantongShort,
  newKantong, planPindahSaldo, kantongRenamed, planRenameInduk, planPilihUtama,
} from '../src/lib/finance/walletInduk.js'
import { groupWallets } from '../src/lib/finance/wealthGroups.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

const accounts = [
  { id: 'a', name: 'Dompet', kind: 'tunai', balance: 50000, induk: null },
  { id: 'b', name: 'Krom · Tabungan Utama', kind: 'bank', balance: 136020, induk: 'Krom' },
  { id: 'c', name: 'BCA', kind: 'bank', balance: 2000000, induk: null },
  { id: 'd', name: 'Krom · Tumbas Rokok', kind: 'bank', balance: '3307493', induk: 'krom' },
  { id: 'e', name: 'Jago · Pocket', kind: 'bank', balance: 10, induk: 'Jago' },
]

check('kunci induk tak peduli huruf besar dan tanda baca', () => {
  assert.equal(indukKey(' Krom '), indukKey('KROM'))
  assert.equal(indukKey('Bank-Jago'), indukKey('bank jago'))
})

check('induk ditempel dari baris accounts', () => {
  const m = mergeInduk([{ id: 'x', name: 'A', balance: 1 }, { id: 'y', name: 'B', balance: 2 }], [{ id: 'x', induk: 'Krom' }])
  assert.deepEqual(m.map((a) => a.induk), ['Krom', null])
  assert.deepEqual(mergeInduk(undefined, undefined), [])
})

check('dua wallet atau lebih seinduk jadi satu kelompok; yang sendirian tetap wallet biasa', () => {
  const g = groupByInduk(accounts)
  assert.deepEqual(g.map((e) => e.type), ['wallet', 'induk', 'wallet', 'wallet'])
  const k = g[1]
  assert.equal(k.name, 'Krom')
  assert.deepEqual(k.items.map((a) => a.id), ['b', 'd'])
  assert.equal(k.total, 136020 + 3307493)
})

check('kelompok menempati posisi anggota pertamanya; urutan lain tetap', () => {
  assert.deepEqual(orderByInduk(accounts).map((a) => a.id), ['a', 'b', 'd', 'c', 'e'])
  assert.deepEqual(groupByInduk([]), [])
  assert.deepEqual(groupByInduk(), [])
})

check('Total Kekayaan: kantong satu bank jadi satu baris, jumlah tetap sama', () => {
  const g = groupWallets(accounts)
  const bank = g.find((x) => x.key === 'bank')
  assert.deepEqual(bank.items.map((a) => a.name), ['Krom', 'BCA', 'Jago · Pocket'])
  assert.equal(bank.items[0].sub, '2 kantong')
  assert.equal(g.reduce((s, x) => s + x.total, 0), accounts.reduce((s, a) => s + Number(a.balance), 0))
})

check('tanpa induk, pengelompokan Total Kekayaan tidak berubah', () => {
  const plain = accounts.map((a) => ({ ...a, induk: null }))
  assert.equal(groupWallets(plain).find((x) => x.key === 'bank').items.length, 4)
})

/* ---------- Fase 1: induk_id (wallet utama = induk) ---------- */
const nested = [
  { id: 'cash', name: 'Dompet', kind: 'tunai', balance: 100000, induk_id: null },
  { id: 'bca', name: 'BCA', kind: 'bank', balance: 1000000, induk_id: null },
  { id: 'belanja', name: 'Uang belanja', kind: 'tunai', balance: 40000, induk_id: 'cash' },
  { id: 'lib', name: 'BCA · Liburan', kind: 'bank', balance: 500000, induk_id: 'bca' },
  { id: 'jago', name: 'Jago', kind: 'bank', balance: 7, induk_id: null },
]

check('induk_id: wallet utama jadi induk, kantong di belakangnya, termasuk tunai', () => {
  const g = groupByInduk(nested)
  assert.deepEqual(g.map((e) => e.type), ['induk', 'induk', 'wallet'])
  assert.equal(g[0].main.id, 'cash')
  assert.deepEqual(g[0].items.map((a) => a.id), ['cash', 'belanja'])
  assert.deepEqual(g[0].kantong.map((a) => a.id), ['belanja'])
  assert.equal(g[1].name, 'BCA')
  assert.equal(g[1].total, 1500000)
  assert.deepEqual(orderByInduk(nested).map((a) => a.id), ['cash', 'belanja', 'bca', 'lib', 'jago'])
})

check('induk_id: kantong yang induknya diarsipkan tampil sebagai wallet biasa', () => {
  const g = groupByInduk(nested.filter((a) => a.id !== 'bca'))
  assert.deepEqual(g.map((e) => (e.type === 'wallet' ? e.wallet.id : e.key)), ['id:cash', 'lib', 'jago'])
})

check('induk_id menang atas teks induk lama; sisa teks tetap dikelompokkan', () => {
  const mix = [
    { id: 'm', name: 'Krom · Tabungan Utama', kind: 'bank', balance: 1, induk: 'Krom', induk_id: null },
    { id: 'k1', name: 'Krom · Rokok', kind: 'bank', balance: 2, induk: 'Krom', induk_id: 'm' },
    { id: 'x', name: 'Seabank · A', kind: 'bank', balance: 3, induk: 'SeaBank', induk_id: null },
    { id: 'y', name: 'Seabank · B', kind: 'bank', balance: 4, induk: 'seabank', induk_id: null },
  ]
  const g = groupByInduk(mix)
  assert.deepEqual(g.map((e) => e.key), ['id:m', 'seabank'])
  assert.equal(g[0].name, 'Krom')
  assert.equal(g[1].main, null)
})

check('nama kantong di dalam kelompok tanpa awalan bank', () => {
  assert.equal(kantongName({ name: 'Krom · Tumbas Rokok' }, 'Krom'), 'Tumbas Rokok')
  assert.equal(kantongName({ name: 'Uang belanja' }, 'Dompet'), 'Uang belanja')
  assert.equal(kantongName({ name: 'BRI · Gaji' }, 'Krom'), 'BRI · Gaji')
})

check('impor berkantong: kantong utama jadi induk', () => {
  const plan = planInduk([{ id: 'p1', name: 'Tumbas Rokok' }, { id: 'p0', name: 'Tabungan Utama' }, { id: 'p2', name: 'Liburan' }], [], 'Krom')
  assert.deepEqual(plan, { mainId: 'p0', kantongIds: ['p1', 'p2'] })
})

check('impor berkantong: wallet bernama bank yang sudah ada jadi induk', () => {
  const plan = planInduk([{ id: 'p1', name: 'Liburan' }], [{ id: 'w', name: 'blu', induk_id: null }], 'blu')
  assert.deepEqual(plan, { mainId: 'w', kantongIds: ['p1'] })
})

check('impor berkantong: wallet yang sudah berinduk tidak diubah', () => {
  const accts = [{ id: 'p1', name: 'A', induk_id: 'zz' }, { id: 'p2', name: 'B', induk_id: null }]
  assert.deepEqual(planInduk([{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }], accts, ''), null)
  assert.equal(planInduk([], [], 'X'), null)
})

check('induk_id ikut ditempel dari baris accounts', () => {
  const m = mergeInduk([{ id: 'x' }], [{ id: 'x', induk: null, induk_id: 'y' }])
  assert.equal(m[0].induk_id, 'y')
})

/* ---- Fase 2: label, pemilih, Pindah kantong ---- */
const f2 = [
  { id: 'bca', name: 'BCA', kind: 'bank', balance: 1000000, induk_id: null },
  { id: 'lib', name: 'Liburan', kind: 'bank', balance: 500000, induk_id: 'bca' },
  { id: 'dar', name: 'BCA · Darurat', kind: 'bank', balance: 250000, induk_id: 'bca' },
  { id: 'cash', name: 'Dompet', kind: 'tunai', balance: 90000, induk_id: null },
  { id: 'jago', name: 'Jago', kind: 'bank', balance: 7, induk_id: null },
]

check('label wallet: induk, kantong, wallet biasa', () => {
  assert.equal(walletLabel(f2[0], f2), 'BCA')
  assert.equal(walletLabel(f2[1], f2), 'BCA · Liburan')
  assert.equal(walletLabel(f2[2], f2), 'BCA · Darurat')
  assert.equal(walletLabel(f2[3], f2), 'Dompet')
  assert.equal(walletLabel(null, f2), '')
  assert.equal(walletLabels(f2).lib, 'BCA · Liburan')
})

check('label wallet: induk hasil impor tampil sebagai nama banknya', () => {
  const krom = [
    { id: 'm', name: 'Krom · Tabungan Utama', kind: 'bank', balance: 1, induk: 'Krom', induk_id: null },
    { id: 'k', name: 'Krom · Tumbas Rokok', kind: 'bank', balance: 2, induk: 'Krom', induk_id: 'm' },
  ]
  assert.equal(walletLabel(krom[0], krom), 'Krom')
  assert.equal(walletLabel(krom[1], krom), 'Krom · Tumbas Rokok')
})

check('label wallet: induk yang diarsipkan tetap terbaca bila ikut di daftar, kalau tidak nama polos', () => {
  assert.equal(walletLabel(f2[1], f2), 'BCA · Liburan')
  assert.equal(walletLabel(f2[1], f2.filter((a) => a.id !== 'bca')), 'Liburan')
})

check('kelompok: induk dan kantong satu kunci, wallet lepas tidak punya', () => {
  const k = kelompokMap(f2)
  assert.equal(k.bca, k.lib)
  assert.equal(k.lib, k.dar)
  assert.equal(k.cash, undefined)
  assert.equal(indukRoot(f2[3], f2), null)
  const text = [{ id: 'x', induk: 'Sea Bank' }, { id: 'y', induk: 'seabank' }]
  assert.equal(kelompokMap(text).x, kelompokMap(text).y)
})

check('Pindah kantong: hanya transfer dua wallet satu kelompok', () => {
  const k = kelompokMap(f2)
  assert.equal(isPindahKantong({ kind: 'transfer', account_id: 'bca', to_account_id: 'lib' }, k), true)
  assert.equal(isPindahKantong({ kind: 'transfer', account_id: 'lib', to_account_id: 'dar' }, k), true)
  assert.equal(isPindahKantong({ kind: 'transfer', account_id: 'bca', to_account_id: 'jago' }, k), false)
  assert.equal(isPindahKantong({ kind: 'transfer', account_id: 'cash', to_account_id: 'jago' }, k), false)
  assert.equal(isPindahKantong({ kind: 'transfer', account_id: 'bca', to_account_id: 'lib', group_id: 'g' }, k), false)
  assert.equal(isPindahKantong({ kind: 'transfer', account_id: 'bca', to_account_id: null }, k), false)
  assert.equal(isPindahKantong({ kind: 'pengeluaran', account_id: 'bca', to_account_id: 'lib' }, k), false)
  assert.equal(isPindahKantong({ kind: 'transfer', account_id: 'bca', to_account_id: 'lib' }), false)
})

check('pemilih wallet: induk utama, kantong menjorok dengan nama pendek', () => {
  const rows = pickerRows(f2)
  assert.deepEqual(rows.map((r) => r.role), ['utama', 'kantong', 'kantong', 'wallet', 'wallet'])
  assert.deepEqual(rows.map((r) => r.name), ['BCA', 'Liburan', 'Darurat', 'Dompet', 'Jago'])
  assert.equal(rows[0].wallet.id, 'bca')
  assert.equal(rows[0].sub, 'Utama')
  assert.equal(rows[1].sub, 'Kantong')
})

check('pemilih wallet: kelompok teks lama tanpa induk diberi judul yang tak bisa dipilih', () => {
  const rows = pickerRows([
    { id: 'x', name: 'Seabank · A', kind: 'bank', balance: 3, induk: 'SeaBank', induk_id: null },
    { id: 'y', name: 'Seabank · B', kind: 'bank', balance: 4, induk: 'seabank', induk_id: null },
  ])
  assert.deepEqual(rows.map((r) => r.role), ['judul', 'kantong', 'kantong'])
  assert.equal(rows[0].wallet, null)
  assert.deepEqual(rows.slice(1).map((r) => r.name), ['A', 'B'])
})

check('Total Kekayaan: wallet berkantong satu baris yang membawa isinya (Utama dulu)', () => {
  const g = groupWallets(f2).find((x) => x.key === 'bank')
  const bca = g.items.find((i) => i.name === 'BCA')
  assert.equal(bca.amount, 1750000)
  assert.deepEqual(bca.children.map((c) => c.name), ['BCA', 'Liburan', 'Darurat'])
  assert.deepEqual(bca.children.map((c) => c.sub), ['Utama', 'Kantong', 'Kantong'])
  assert.equal(bca.children.reduce((s, c) => s + c.amount, 0), bca.amount)
  assert.equal(g.items.find((i) => i.name === 'Jago').children, undefined)
})


/* ---------- Fase 4: kelola kantong ---------- */
const f4 = [
  { id: 'bca', name: 'BCA', kind: 'bank', balance: 1000000, induk_id: null },
  { id: 'lib', name: 'BCA · Liburan', kind: 'bank', balance: 500000, induk_id: 'bca' },
  { id: 'dar', name: 'BCA · Darurat', kind: 'bank', balance: 0, induk_id: 'bca' },
  { id: 'dom', name: 'Dompet', kind: 'tunai', balance: 50000, induk_id: null },
  { id: 'jag', name: 'Jago', kind: 'bank', balance: 10, induk_id: null },
  { id: 'old', name: 'Krom · Tabungan Utama', kind: 'bank', balance: 5, induk: 'Krom', induk_id: null },
  { id: 'ex', name: 'Krom · Extra', kind: 'bank', balance: 6, induk: 'Krom', induk_id: null },
]

check('nama simpanan kantong memakai awalan induk dan tidak digandakan', () => {
  assert.equal(kantongStoredName('BCA', 'Liburan'), 'BCA · Liburan')
  assert.equal(kantongStoredName('BCA', 'BCA · Liburan'), 'BCA · Liburan')
  assert.equal(kantongStoredName('BCA', '  '), '')
  assert.equal(kantongStoredName('', 'Liburan'), 'Liburan')
})

check('peran wallet: induk, kantong, biasa, dan kelompok teks lama', () => {
  assert.equal(kantongInfo(f4[0], f4).role, 'induk')
  assert.deepEqual(kantongInfo(f4[0], f4).kids.map((k) => k.id), ['lib', 'dar'])
  const k = kantongInfo(f4[1], f4)
  assert.equal(k.role, 'kantong')
  assert.equal(k.parent.id, 'bca')
  assert.equal(kantongInfo(f4[3], f4).role, 'biasa')
  assert.equal(kantongInfo(f4[3], f4).legacy, null)
  const old = kantongInfo(f4[5], f4)
  assert.equal(old.role, 'biasa')
  assert.equal(old.legacy.name, 'Krom')
  assert.deepEqual(old.legacy.items.map((x) => x.id), ['old', 'ex'])
})

check('kantong yang diarsipkan tidak dihitung sebagai kantong aktif', () => {
  const l = f4.map((a) => (a.id === 'lib' || a.id === 'dar' ? { ...a, archived_at: '2026-12-01' } : a))
  assert.equal(kantongInfo(l[0], l).role, 'biasa')
  assert.equal(bisaArsip(l[0], l).ok, true)
})

check('induk dengan kantong aktif tidak bisa diarsip atau dihapus; kantong dan wallet biasa bisa', () => {
  const r = bisaArsip(f4[0], f4)
  assert.equal(r.ok, false)
  assert.match(r.reason, /2 kantong/)
  assert.equal(bisaArsip(f4[1], f4).ok, true)
  assert.equal(bisaArsip(f4[4], f4).ok, true)
})

check('wallet tunai bawaan tetap, kantong tunai tidak', () => {
  const l = [...f4, { id: 'ub', name: 'Dompet · Uang belanja', kind: 'tunai', balance: 0, induk_id: 'dom' }]
  assert.equal(isTetap(l[3], l), true)
  assert.equal(isTetap(l[7], l), false)
  assert.equal(isTetap(l[0], l), false)
})

check('calon induk: bukan diri sendiri, bukan kantong; kosong bila wallet sudah berkantong atau berinduk', () => {
  assert.deepEqual(indukCandidates(f4[4], f4).map((a) => a.id), ['bca', 'dom', 'old', 'ex'])
  assert.deepEqual(indukCandidates(f4[0], f4), [])
  assert.deepEqual(indukCandidates(f4[1], f4), [])
  assert.deepEqual(indukCandidates(null, f4), [])
})

check('sisa saldo kantong yang diarsipkan ditawarkan ke induknya dulu', () => {
  assert.deepEqual(archiveTargets(f4[2], f4).map((a) => a.id), ['bca', 'lib', 'dom', 'jag', 'old', 'ex'])
  assert.deepEqual(archiveTargets(f4[4], f4).map((a) => a.id), ['bca', 'lib', 'dar', 'dom', 'old', 'ex'])
})

check('nama pendek kantong', () => {
  assert.equal(kantongShort(f4[1], f4[0]), 'Liburan')
  assert.equal(kantongShort(f4[4], null), 'Jago')
})

check('kantong baru: jenis sama dengan induk, nama berawalan induk, tunai boleh', () => {
  const r = newKantong(f4[0], 'Mobil', f4, 250000)
  assert.deepEqual(r.row, { name: 'BCA · Mobil', kind: 'bank', opening_balance: 250000, induk_id: 'bca' })
  const t = newKantong(f4[3], 'Uang belanja', f4)
  assert.deepEqual(t.row, { name: 'Dompet · Uang belanja', kind: 'tunai', opening_balance: 0, induk_id: 'dom' })
})

check('kantong baru ditolak: nama kosong, kembar (huruf besar/kecil), saldo minus', () => {
  assert.match(newKantong(f4[0], '  ', f4).error, /wajib/)
  assert.match(newKantong(f4[0], 'liburan', f4).error, /sudah dipakai/)
  assert.match(newKantong(f4[0], 'BCA · DARURAT', f4).error, /sudah dipakai/)
  assert.match(newKantong(f4[0], 'Mobil', f4, -1).error, /minus/)
})

check('pindah saldo ke kantong baru: boleh sampai habis, tidak lebih', () => {
  assert.deepEqual(planPindahSaldo(f4[0], ''), { amount: 0 })
  assert.deepEqual(planPindahSaldo(f4[0], '250000'), { amount: 250000 })
  assert.deepEqual(planPindahSaldo(f4[0], 1000000), { amount: 1000000 })
  assert.match(planPindahSaldo(f4[0], 1000001).error, /tidak cukup/)
  assert.match(planPindahSaldo(f4[4], 11).error, /tidak cukup/)
})

check('ganti nama kantong tetap berawalan induknya', () => {
  assert.equal(kantongRenamed(f4[0], 'Liburan Bali'), 'BCA · Liburan Bali')
  assert.equal(kantongRenamed(null, ' Baru '), 'Baru')
})

check('induk diganti nama: kantong berawalan lama ikut, yang tanpa awalan tidak', () => {
  const l = [...f4, { id: 'x', name: 'Bonus', kind: 'bank', balance: 0, induk_id: 'bca' }]
  assert.deepEqual(planRenameInduk(l[0], 'BCA Utama', l), [
    { id: 'lib', name: 'BCA Utama · Liburan' },
    { id: 'dar', name: 'BCA Utama · Darurat' },
  ])
  assert.deepEqual(planRenameInduk(l[0], 'bca', l), [])
  assert.deepEqual(planRenameInduk(l[4], 'Jago 2', l), [])
})

check('kelompok teks lama memilih wallet utama: anggota lain diberi induk_id', () => {
  const g = kantongInfo(f4[5], f4).legacy
  assert.deepEqual(planPilihUtama(g, 'old'), ['ex'])
  assert.deepEqual(planPilihUtama(g, 'ex'), ['old'])
  assert.deepEqual(planPilihUtama(g, 'zzz'), [])
  assert.deepEqual(planPilihUtama(null, 'old'), [])
})

check('setelah utama dipilih, kelompok teks lama menjadi kelompok berinduk', () => {
  const l = f4.map((a) => (a.id === 'ex' ? { ...a, induk_id: 'old' } : a))
  const k = groupByInduk(l).find((e) => e.key === 'id:old')
  assert.equal(k.main.id, 'old')
  assert.equal(kantongInfo(l[5], l).role, 'induk')
  assert.equal(kantongInfo(l[6], l).role, 'kantong')
})

console.log(`OK — ${n} pemeriksaan`)
