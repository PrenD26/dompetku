/* Uji fase 3: beberapa transaksi dalam satu ucapan, tanpa browser/Supabase.
   `node tests/test-voice-batch.mjs`.

   Yang dijaga:
   - hanya dipecah bila SETIAP potongan punya nominal ("makan dan minum" tetap satu);
   - potongan berikutnya boleh tidak mengulang kata perintah/jenis;
   - klarifikasi satu potongan menahan seluruh batch dan bisa diulang;
   - batch yang tidak lengkap menghasilkan pesan, bukan simpan sebagian. */

import { parseVoiceBatch, splitVoiceBatch, MAX_BATCH } from '../src/lib/chat/voiceCapture.js'

let fails = 0
const check = (ok, label, got) => {
  if (ok) console.log(`ok   ${label}`)
  else { fails++; console.log(`FAIL ${label}: ${JSON.stringify(got)}`) }
}

const ACCOUNTS = [
  { id: 'a-tunai', name: 'Tunai', kind: 'tunai', balance: 1000000 },
  { id: 'a-bca', name: 'BCA', kind: 'bank', balance: 5000000 },
]
const CATEGORIES = [
  { id: 'c-makan', name: 'Makanan', kind: 'pengeluaran' },
  { id: 'c-bensin', name: 'Bensin', kind: 'pengeluaran' },
  { id: 'c-tagihan', name: 'Tagihan & Utilitas', kind: 'pengeluaran' },
  { id: 'c-internet', name: 'Tagihan Internet', kind: 'pengeluaran' },
]
const CTX = { accounts: ACCOUNTS, categories: CATEGORIES, rules: [] }
const batch = (text) => parseVoiceBatch(text, CTX, '2026-12-15')

// ---- pemecahan ucapan ----
check(splitVoiceBatch('catat pengeluaran makan 25 ribu tunai') === null, 'satu transaksi: bukan batch')
check(splitVoiceBatch('makan 25 ribu dan parkir 5 ribu') === null, 'bukan perintah catat: tidak dipecah')
check(splitVoiceBatch('catat pengeluaran makan dan minum 25 ribu') === null, '"makan dan minum" satu transaksi')
check(splitVoiceBatch('catat pengeluaran makan 2,5 juta tunai') === null, 'koma desimal bukan pemisah')
{
  const parts = splitVoiceBatch('catat pengeluaran makan 25 ribu tunai, parkir 5 ribu tunai')
  check(parts?.length === 2, 'koma daftar jadi dua potongan', parts)
}

// ---- batch dasar ----
{
  const r = batch('catat pengeluaran makan 25 ribu tunai dan bensin 50 ribu tunai')
  check(r?.kind === 'batch', 'dua transaksi terbaca', r)
  check(r?.items?.length === 2, 'dua baris', r?.items?.length)
  check(r.items[0].amount === 25000 && r.items[0].categoryId === 'c-makan', 'baris 1: Makanan 25rb', r?.items?.[0])
  check(r.items[1].amount === 50000 && r.items[1].categoryId === 'c-bensin', 'baris 2: Bensin 50rb', r?.items?.[1])
  check(r.items.every((it) => it.accountId === 'a-tunai'), 'kedua baris memakai Tunai', r?.items)
}
{
  const r = batch('catat pengeluaran makan 25 ribu dan bensin 50 ribu tunai')
  check(r?.kind === 'batch' && r.items.length === 2, 'jenis tidak perlu diulang', r)
}
{
  const r = batch('catat pengeluaran makan 25 ribu tunai kemarin dan bensin 50 ribu tunai 12 desember')
  check(r?.kind === 'batch' && r.items.length === 2, 'tanggal per potongan', r)
  check(r?.items?.[0]?.date === '2026-12-14', 'potongan 1: kemarin', r?.items?.[0])
  check(r?.items?.[1]?.date === '2026-12-12', 'potongan 2: 12 desember', r?.items?.[1])
}

// ---- klarifikasi satu potongan menahan semuanya ----
{
  const r = batch('catat pengeluaran makan 25 ribu tunai dan tagihan 50 ribu tunai')
  check(r?.kind === 'clarify' && r.batch === true, 'potongan ambigu: chip, bukan simpan', r)
  check(r?.segment === 2, 'menyebut potongan yang ambigu', r?.segment)
  check(r?.text === 'catat pengeluaran makan 25 ribu tunai dan tagihan 50 ribu tunai', 'teks asli disimpan untuk diulang', r?.text)
  check(r?.prefill === undefined, 'tidak menawarkan "Tetap catat" untuk batch', r?.prefill)
}

// ---- batch tak lengkap: pesan, bukan sebagian ----
{
  const r = batch('catat pengeluaran makan 25 ribu tunai dan gopay 10 ribu')
  check(r?.kind === 'error', 'wallet tak dikenal: batch ditahan', r)
  check(/Bagian 2/.test(r?.error ?? ''), 'pesan menyebut bagian yang gagal', r?.error)
}
{
  const r = batch('catat makan 25 ribu dan bensin 50 ribu')
  check(r?.kind === 'error' && /Bagian 1/.test(r.error), 'tanpa jenis: pesan bagian 1', r)
}
{
  const many = 'catat pengeluaran ' + Array.from({ length: MAX_BATCH + 1 }, (_, i) => `kopi ${i + 1} ribu`).join(' dan ')
  const r = batch(many)
  check(r?.kind === 'error' && /Maksimal/.test(r.error), `lebih dari ${MAX_BATCH} ditolak`, r)
}

if (fails) {
  console.log(`\n${fails} gagal`)
  process.exit(1)
}
console.log('\nsemua lulus')
