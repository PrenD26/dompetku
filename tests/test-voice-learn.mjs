/* Uji kebiasaan suara: pelajaran dari kalimat yang sudah disimpan.
   `node tests/test-voice-learn.mjs`. Tanpa jaringan, tanpa AI, tanpa localStorage. */

import { lessonFrom, lessonKey, lessonStats, MAX_LESSONS, recallLesson, rememberLesson } from '../src/lib/chat/voiceLearn.js'

let fails = 0
const check = (ok, label, got) => {
  if (ok) console.log(`ok   ${label}`)
  else { fails++; console.log(`FAIL ${label}: ${JSON.stringify(got)}`) }
}
const eq = (a, b, label) => check(JSON.stringify(a) === JSON.stringify(b), label, a)

const TODAY = '2026-12-04'
const CTX = {
  accounts: [
    { id: 'a-tunai', name: 'Tunai', kind: 'tunai' },
    { id: 'a-bca', name: 'BCA', kind: 'bank' },
    { id: 'a-old', name: 'Lama', kind: 'bank', archived_at: '2026-01-01' },
  ],
  categories: [
    { id: 'c-makan', name: 'Makan & Minum', kind: 'pengeluaran' },
    { id: 'c-gaji', name: 'Gaji', kind: 'pemasukan' },
    { id: 'c-arsip', name: 'Arsip', kind: 'pengeluaran', archived_at: '2026-01-01' },
  ],
}
const HEARD = 'kemarin beli kopi 9000 di ferosa pake bca'
const FINAL = { kind: 'pengeluaran', account_id: 'a-bca', to_account_id: null, category_id: 'c-makan', note: 'Kafe Ferosa' }

// ---- pola kalimat ----
const key = lessonKey(HEARD, TODAY)
check(key === 'bca beli di ferosa kopi pakai', 'pola: tanpa nominal, tanggal, urutan', key)
eq(lessonKey('beli kopi di ferosa pakai bca 12 ribu', TODAY), key, 'nominal & urutan berbeda → pola sama')
eq(lessonKey('aku tadi beli kopi di ferosa pakai bca 9000 tanggal 2', TODAY), key, 'kata pengisi + tanggal dibuang')
check(lessonKey('beli kopi 9000', TODAY) === '', 'dua kata terlalu umum → tanpa pola', lessonKey('beli kopi 9000', TODAY))
check(lessonKey('kopi 9000', TODAY) === '', 'satu kata tidak diingat', lessonKey('kopi 9000', TODAY))
check(lessonKey('beli kopi di ferosa pakai tunai', TODAY) !== key, 'wallet berbeda → pola berbeda')
check(lessonKey('', TODAY) === '' && lessonKey(null, TODAY) === '', 'kosong/null aman')

// ---- nilai yang diingat ----
const les = lessonFrom(FINAL)
eq(les, { kind: 'pengeluaran', accountId: 'a-bca', toId: '', categoryId: 'c-makan', note: 'Kafe Ferosa' }, 'nilai akhir form diringkas')
check(lessonFrom({ ...FINAL, kind: 'x' }) === null, 'jenis tidak dikenal ditolak')
check(lessonFrom({ ...FINAL, account_id: '' }) === null, 'tanpa wallet ditolak')
check(lessonFrom({ kind: 'transfer', account_id: 'a', to_account_id: 'a' }) === null, 'transfer ke wallet sama ditolak')
eq(lessonFrom({ kind: 'transfer', account_id: 'a-tunai', to_account_id: 'a-bca', category_id: 'c-makan', note: ' x ' }),
  { kind: 'transfer', accountId: 'a-tunai', toId: 'a-bca', categoryId: '', note: 'x' }, 'transfer: tanpa kategori')

// ---- simpan & ulang ----
let store = rememberLesson({ items: {}, hits: 0 }, key, les, 1)
eq(store.items[key].n, 1, 'pertama kali n=1')
store = rememberLesson(store, key, les, 2)
eq(store.items[key].n, 2, 'nilai sama → n naik')
store = rememberLesson(store, key, { ...les, categoryId: '' }, 3)
eq([store.items[key].n, store.items[key].categoryId], [1, ''], 'koreksi menimpa dan n kembali 1')
store = rememberLesson(store, key, les, 4)
eq(rememberLesson(store, '', les), store, 'tanpa pola tidak menyimpan')
eq(rememberLesson(store, key, null), store, 'tanpa nilai tidak menyimpan')

// ---- dipakai lagi tanpa AI ----
const r = recallLesson('beli kopi di ferosa pakai bca 12 ribu', store, CTX, TODAY)
check(r && r.prefill.amount === 12000 && r.prefill.accountId === 'a-bca' && r.prefill.categoryId === 'c-makan' && r.prefill.note === 'Kafe Ferosa',
  'pola sama, nominal baru dibaca dari ucapan', r)
eq(r?.prefill.learn, { key }, 'prefill membawa pola agar koreksi berikutnya ikut dipelajari')
check(r && !('date' in r.prefill), 'tanpa frasa tanggal → tanggal bawaan form')
eq(recallLesson('kemarin beli kopi di ferosa pake bca 9000', store, CTX, TODAY)?.prefill.date, '2026-12-03', 'kemarin dibaca dari ucapan baru')
eq(recallLesson('beli kopi di ferosa pakai bca', store, CTX, TODAY), null, 'tanpa nominal → tidak dipakai')
eq(recallLesson('minggu lalu beli kopi di ferosa pakai bca 9000', store, CTX, TODAY)?.prefill?.amount ?? null, null, 'frasa bukan satu hari → tidak ditebak')
eq(recallLesson('beli teh di warung pakai bca 9000', store, CTX, TODAY), null, 'pola lain → tidak cocok')
eq(recallLesson('beli kopi di ferosa pakai bca 9000', { items: {} }, CTX, TODAY), null, 'belum ada pelajaran')
eq(recallLesson('beli kopi di ferosa pakai bca 9000', null, CTX, TODAY), null, 'store null aman')

// ---- pelajaran basi ----
const noWallet = { ...CTX, accounts: CTX.accounts.filter((a) => a.id !== 'a-bca') }
eq(recallLesson('beli kopi di ferosa pakai bca 9000', store, noWallet, TODAY), null, 'wallet dihapus → dilewati')
const arch = { ...CTX, accounts: CTX.accounts.map((a) => (a.id === 'a-bca' ? { ...a, archived_at: 'x' } : a)) }
eq(recallLesson('beli kopi di ferosa pakai bca 9000', store, arch, TODAY), null, 'wallet diarsipkan → dilewati')
const noCat = { ...CTX, categories: [] }
eq(recallLesson('beli kopi di ferosa pakai bca 9000', store, noCat, TODAY)?.prefill.categoryId, '', 'kategori hilang → kolomnya kosong, sisanya tetap')
const wrongKind = { ...CTX, categories: [{ id: 'c-makan', name: 'Makan', kind: 'pemasukan' }] }
eq(recallLesson('beli kopi di ferosa pakai bca 9000', store, wrongKind, TODAY)?.prefill.categoryId, '', 'kategori beda jenis → dikosongkan')

// ---- transfer ----
const tKey = lessonKey('pindah ke bca tarik atm 500000', TODAY)
const tStore = rememberLesson({ items: {}, hits: 0 }, tKey, lessonFrom({ kind: 'transfer', account_id: 'a-tunai', to_account_id: 'a-bca' }), 1)
const tr = recallLesson('tarik atm pindah ke bca 1 juta', tStore, CTX, TODAY)
check(tr?.prefill.kind === 'transfer' && tr.prefill.toId === 'a-bca' && tr.prefill.amount === 1000000, 'transfer dipakai ulang', tr)
const tGone = { ...CTX, accounts: CTX.accounts.filter((a) => a.id !== 'a-tunai') }
eq(recallLesson('tarik atm pindah ke bca 1 juta', tStore, tGone, TODAY), null, 'transfer: wallet asal hilang → dilewati')

// ---- batas ----
let big = { items: {}, hits: 0 }
for (let i = 0; i < MAX_LESSONS + 20; i += 1) big = rememberLesson(big, `kata${i} lain`, les, i)
eq(lessonStats(big).patterns, MAX_LESSONS, 'dibatasi MAX_LESSONS')
check(!big.items['kata0 lain'] && big.items[`kata${MAX_LESSONS + 19} lain`], 'yang tertua dibuang dulu')
eq(lessonStats({ items: { a: 1 }, hits: 3 }), { patterns: 1, hits: 3 }, 'statistik')

console.log(fails ? `\n${fails} gagal` : '\nsemua lulus')
process.exit(fails ? 1 : 0)
