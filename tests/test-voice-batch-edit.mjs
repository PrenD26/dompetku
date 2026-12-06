/* Uji logika tinjau & edit banyak transaksi dari suara, tanpa browser/Supabase.
   `node tests/test-voice-batch-edit.mjs`.

   Yang dijaga:
   - saldo diperiksa untuk seluruh baris, dengan baris penyebabnya;
   - nominal besar ditandai, usulan sepersepuluh, tanda hilang setelah diperiksa;
   - catatan salah dengar diusulkan dari nama kategori, kata yang benar dibiarkan;
   - hapus bisa diurungkan ke posisi semula;
   - ucapan ulang hanya mengubah satu baris, jenis dan wallet lama dipertahankan. */

import {
  BIG_AMOUNT, blankItem, firstProblem, flagAmount, flaggedRows, patchAt, redictate,
  removeAt, restoreAt, rowProblem, shortages, suggestNote, totals,
} from '../src/lib/chat/voiceBatchEdit.js'

let fails = 0
const check = (ok, label, got) => {
  if (ok) console.log(`ok   ${label}`)
  else { fails++; console.log(`FAIL ${label}: ${JSON.stringify(got)}`) }
}

const ACCOUNTS = [
  { id: 'a-tunai', name: 'Tunai', kind: 'tunai', balance: 70000 },
  { id: 'a-dana', name: 'Dana', kind: 'ewallet', balance: 1250000 },
]
const CATEGORIES = [
  { id: 'c-makan', name: 'Makanan', kind: 'pengeluaran' },
  { id: 'c-parkir', name: 'Parkir', kind: 'pengeluaran' },
  { id: 'c-gaji', name: 'Gaji', kind: 'pemasukan' },
  { id: 'c-lama', name: 'Bensin', kind: 'pengeluaran', archived_at: '2026-01-01' },
]
const CTX = { accounts: ACCOUNTS, categories: CATEGORIES, rules: [] }

const ROWS = [
  { kind: 'pengeluaran', accountId: 'a-dana', toId: '', categoryId: 'c-makan', amount: 25000, note: 'Kopi susu' },
  { kind: 'pengeluaran', accountId: 'a-tunai', toId: '', categoryId: 'c-makan', amount: 30000, note: 'Makan siang' },
  { kind: 'pemasukan', accountId: 'a-dana', toId: '', categoryId: 'c-gaji', amount: 20000000, note: 'Gajih bulanan' },
  { kind: 'transfer', accountId: 'a-tunai', toId: 'a-dana', categoryId: '', amount: 50000, note: '' },
]

// ---- total ----
{
  const t = totals(ROWS)
  check(t.out === 55000 && t.in === 20000000, 'total: transfer tidak dihitung', t)
}

// ---- saldo ----
{
  const s = shortages(ROWS, ACCOUNTS)
  check(s.length === 1 && s[0].account.id === 'a-tunai', 'Tunai kurang', s)
  check(s[0].spend === 80000 && s[0].short === 10000, 'keluar 80rb, kurang 10rb', s[0])
  check(JSON.stringify(s[0].rows) === '[1,3]', 'baris penyebab: 2 dan 4 (indeks 1, 3)', s[0].rows)
  check(shortages(ROWS.slice(0, 1), ACCOUNTS).length === 0, 'aman bila cukup')
  const masukDulu = [
    { kind: 'pemasukan', accountId: 'a-tunai', amount: 100000 },
    { kind: 'pengeluaran', accountId: 'a-tunai', amount: 150000 },
  ]
  check(shortages(masukDulu, ACCOUNTS).length === 0, 'pemasukan di batch yang sama ikut dihitung')
}

// ---- penanda nominal ----
{
  const f = flagAmount(ROWS[2])
  check(f?.suggest === 2000000, 'Rp20 juta ditandai, usulan Rp2 juta', f)
  check(flagAmount({ amount: BIG_AMOUNT - 1 }) === null, 'di bawah batas tidak ditandai')
  check(flagAmount({ amount: BIG_AMOUNT + 5 }).suggest === null, 'tak bulat: tanpa usulan', flagAmount({ amount: BIG_AMOUNT + 5 }))
  check(flagAmount({ amount: 20000000, checked: true }) === null, 'sudah diperiksa: tanda hilang')
  check(JSON.stringify(flaggedRows(ROWS)) === '[2]', 'satu baris ditandai', flaggedRows(ROWS))
}

// ---- usulan catatan ----
check(suggestNote('Gajih bulanan', CATEGORIES, 'pemasukan') === 'Gaji bulanan', 'Gajih → Gaji', suggestNote('Gajih bulanan', CATEGORIES, 'pemasukan'))
check(suggestNote('bayar parki', CATEGORIES, 'pengeluaran') === 'bayar parkir', 'parki → parkir, huruf kecil terjaga', suggestNote('bayar parki', CATEGORIES, 'pengeluaran'))
check(suggestNote('Gaji bulanan', CATEGORIES, 'pemasukan') === null, 'kata yang sudah benar dibiarkan')
check(suggestNote('Parkir motor', CATEGORIES, 'pengeluaran') === null, 'kata persis kategori tidak diusulkan')
check(suggestNote('gajih', CATEGORIES, 'pengeluaran') === null, 'kategori jenis lain tidak dipakai')
check(suggestNote('bensin pertalite', CATEGORIES, 'pengeluaran') === null, 'kategori yang diarsipkan diabaikan')
check(suggestNote('', CATEGORIES) === null, 'catatan kosong')

// ---- hapus + urungkan ----
{
  const { items, removed } = removeAt(ROWS, 1)
  check(items.length === 3 && !items.includes(ROWS[1]), 'baris dibuang', items.length)
  check(removed?.index === 1 && removed.item === ROWS[1], 'baris yang dibuang dicatat', removed)
  const back = restoreAt(items, removed)
  check(back.length === 4 && back[1] === ROWS[1] && back[3] === ROWS[3], 'urungkan: posisi semula', back.map((r) => r.note))
  check(restoreAt([], removed).length === 1, 'daftar sudah kosong: tetap kembali')
  check(removeAt(ROWS, 9).removed === null && removeAt(ROWS, 9).items === ROWS, 'indeks di luar daftar: tak berubah')
  check(restoreAt(ROWS, null) === ROWS, 'urungkan tanpa catatan: tak berubah')
}

// ---- ubah satu baris ----
{
  const next = patchAt(ROWS, 2, { amount: 2000000, checked: true })
  check(next[2].amount === 2000000 && next[2].note === 'Gajih bulanan', 'baris 3 berubah', next[2])
  check(next[0] === ROWS[0] && next[1] === ROWS[1] && next[3] === ROWS[3], 'baris lain tak tersentuh')
  check(ROWS[2].amount === 20000000, 'daftar asal tak diubah (tak mutasi)')
}

// ---- baris kosong + validasi ----
{
  const b = blankItem({ accounts: ACCOUNTS, lastAccountId: 'a-dana', today: '2026-12-06' })
  check(b.kind === 'pengeluaran' && b.accountId === 'a-dana' && b.date === '2026-12-06', 'baris kosong memakai wallet terakhir', b)
  check(blankItem({ accounts: ACCOUNTS }).accountId === 'a-tunai', 'tanpa wallet terakhir: wallet pertama')
  check(/nominal belum diisi/.test(rowProblem(b, 5) ?? ''), 'nominal 0 ditolak', rowProblem(b, 5))
  check(/Baris 5/.test(rowProblem(b, 5)), 'pesan menyebut nomor baris')
  check(rowProblem({ ...b, amount: 1000 }, 1) === null, 'baris lengkap lolos')
  check(/tujuan/.test(rowProblem({ kind: 'transfer', accountId: 'a', toId: 'a', amount: 5 }, 2) ?? ''), 'transfer ke wallet sama ditolak')
  check(firstProblem(ROWS) === null, 'batch lengkap lolos')
  check(/Baris 5/.test(firstProblem([...ROWS, b]) ?? ''), 'galat pertama dilaporkan', firstProblem([...ROWS, b]))
}

// ---- ucapan ulang satu baris ----
{
  const row = { ...ROWS[2], amount: 20000000 }
  const r = redictate(row, 'dua juta gaji bulanan', CTX, '2026-12-06')
  check(r.kind === 'ok', 'ucapan ulang terbaca', r)
  check(r.patch?.amount === 2000000, 'nominal diganti 2 juta', r.patch)
  check(r.patch?.kind === 'pemasukan' && r.patch?.categoryId === 'c-gaji', 'jenis tetap, kategori Gaji', r.patch)
  check(r.patch?.accountId === 'a-dana', 'wallet lama dipakai bila tidak disebut', r.patch)
  check(r.patch?.checked === false, 'hasil suara belum dianggap diperiksa', r.patch)
}
{
  const r = redictate(ROWS[1], 'lima belas ribu tunai', CTX, '2026-12-06')
  check(r.kind === 'ok' && r.patch.amount === 15000 && r.patch.accountId === 'a-tunai', 'wallet yang disebut dipakai', r)
}
{
  const r = redictate(ROWS[3], '20 ribu dari tunai ke dana', CTX, '2026-12-06')
  check(r.kind === 'ok' && r.patch.kind === 'transfer' && r.patch.amount === 20000 && r.patch.toId === 'a-dana', 'transfer: tujuan terbaca', r)
  check(r.kind === 'ok' && r.patch.categoryId === '', 'transfer tanpa kategori', r)
}
{
  const r = redictate(ROWS[0], 'halo apa kabar', CTX, '2026-12-06')
  check(r.kind === 'error', 'bukan transaksi: pesan galat', r)
  check(redictate(ROWS[0], '   ', CTX, '').kind === 'error', 'ucapan kosong: galat')
}

if (fails) { console.log(`\n${fails} gagal`); process.exit(1) }
console.log('\nsemua lulus')
