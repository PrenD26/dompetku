/* Uji jembatan notifikasi → transaksi tanpa browser dan tanpa Supabase:
   `node tests/test-quick-capture.mjs`.

   Yang dijaga: pemetaan hasil `parseChat` ke kolom `transactions` harus sama
   dengan yang ditulis bot (`handle.js`) dan panel Catat (`AddTransaction`).
   Kalau nama kolom bergeser di salah satu tempat, transaksi dari notifikasi
   akan tercatat dengan wallet/kategori kosong — mahal untuk ditemukan manual. */

import { parseQuick, quickPayload, QUICK_EXAMPLE } from '../src/lib/chat/quickCapture.js'

let fails = 0
const check = (ok, label, got) => {
  if (ok) console.log(`ok   ${label}`)
  else { fails++; console.log(`FAIL ${label}: ${JSON.stringify(got)}`) }
}
const eq = (a, b, label) => check(JSON.stringify(a) === JSON.stringify(b), label, a)

const T = { id: 'a-tunai', name: 'Tunai', kind: 'tunai' }
const BCA = { id: 'a-bca', name: 'BCA', kind: 'bank' }
const DANA = { id: 'a-dana', name: 'DANA', kind: 'ewallet' }
const ACCOUNTS = [T, BCA, DANA]
const CATS = [
  { id: 'c-makan', name: 'Makanan', kind: 'pengeluaran' },
  { id: 'c-gaji', name: 'Gaji', kind: 'pemasukan' },
]
const CTX = { accounts: ACCOUNTS, categories: CATS }
const DAY = '2026-11-12'

// ---- jalur utama ----
{
  const r = parseQuick(QUICK_EXAMPLE, CTX, DAY)
  check(r.ok, 'contoh bawaan terbaca', r)
  eq(r.payload, {
    kind: 'pengeluaran',
    account_id: 'a-tunai',
    to_account_id: null,
    category_id: 'c-makan',
    amount: 5000,
    note: 'makanan',
    occurred_on: DAY,
  }, 'payload persis kolom transactions')
}

// ---- wallet di posisi mana pun ----
{
  const a = parseQuick('-5000 tunai makanan', CTX, DAY)
  const b = parseQuick('-5000 makanan tunai', CTX, DAY)
  eq(a.payload, b.payload, 'wallet depan/belakang menghasilkan payload sama')
  eq(b.payload.note, 'makanan', 'nama wallet dibuang dari catatan')
}

// ---- pemasukan + singkatan nominal ----
{
  const r = parseQuick('+6rb gaji bca', CTX, DAY)
  check(r.ok, 'pemasukan terbaca', r)
  eq(r.payload.kind, 'pemasukan', 'jenis pemasukan')
  eq(r.payload.amount, 6000, '6rb = 6000')
  eq(r.payload.account_id, 'a-bca', 'wallet bank')
  eq(r.payload.category_id, 'c-gaji', 'kategori ikut jenis')
}

// ---- transfer ----
{
  const r = parseQuick('pindah 50rb tunai>dana', CTX, DAY)
  check(r.ok, 'transfer terbaca', r)
  eq(r.payload.kind, 'transfer', 'jenis transfer')
  eq([r.payload.account_id, r.payload.to_account_id], ['a-tunai', 'a-dana'], 'arah transfer')
  eq(r.payload.category_id, null, 'transfer tanpa kategori')
}

// ---- wallet cadangan ----
{
  const missing = parseQuick('-5000 makanan', CTX, DAY)
  check(!missing.ok, 'tanpa wallet & tanpa riwayat ditolak', missing)
  check(String(missing.error).includes('Wallet mana?'), 'pesan menanyakan wallet', missing.error)

  const withLast = parseQuick('-5000 makanan', { ...CTX, lastAccountId: 'a-bca' }, DAY)
  check(withLast.ok, 'wallet terakhir dipakai kalau tidak disebut', withLast)
  eq(withLast.payload.account_id, 'a-bca', 'memakai lastAccountId')
}

// ---- penolakan yang harus sampai ke layar ----
{
  const gopay = parseQuick('-5000 gopay makanan', CTX, DAY)
  check(!gopay.ok, 'merek asing ditolak', gopay)
  eq(gopay.code, 'wallet_unknown', 'kode wallet_unknown')

  const two = parseQuick('-5000 tunai dana makanan', CTX, DAY)
  check(!two.ok, 'dua wallet ditolak', two)
  eq(two.code, 'ambiguous_wallet', 'kode ambiguous_wallet')

  const noSign = parseQuick('5000 makan', CTX, DAY)
  check(!noSign.ok, 'tanpa +/- ditolak', noSign)
  eq(noSign.code, 'sign', 'kode sign')

  eq(parseQuick('   ', CTX, DAY).ok, false, 'teks kosong ditolak')
}

// ---- perintah bot tidak berlaku di sheet ----
{
  const saldo = parseQuick('saldo', CTX, DAY)
  check(!saldo.ok, 'perintah saldo tidak dicatat', saldo)
  check(String(saldo.error).includes('hanya ada di bot'), 'saldo diarahkan ke bot', saldo.error)

  const batal = parseQuick('batal', CTX, DAY)
  check(!batal.ok, 'perintah batal tidak dicatat', batal)
  check(String(batal.error).includes('hanya ada di bot'), 'batal diarahkan ke bot', batal.error)
}

// ---- pemetaan langsung ----
{
  const parsed = { kind: 'pengeluaran', accountId: 'a-tunai', amount: 1000, note: null }
  eq(quickPayload(parsed, DAY), {
    kind: 'pengeluaran', account_id: 'a-tunai', to_account_id: null,
    category_id: null, amount: 1000, note: null, occurred_on: DAY,
  }, 'field opsional jadi null, bukan undefined')
}

console.log(fails ? `\n${fails} pemeriksaan gagal` : '\nsemua pemeriksaan lolos')
process.exit(fails ? 1 : 0)
