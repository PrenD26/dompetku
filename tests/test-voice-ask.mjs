/* Uji pertanyaan suara tanpa browser dan tanpa Supabase:
   `node tests/test-voice-ask.mjs`.

   Yang dijaga:
   - pertanyaan yang dikenal dijawab dari data (saldo, kategori terbesar,
     perbandingan, sisa anggaran, total pengeluaran);
   - angkanya hanya dari siklus berjalan (`cycleFor`), transfer/pemasukan dan
     wallet arsip tidak ikut;
   - ucapan yang bukan pertanyaan mengembalikan null supaya jalur catat/cari
     yang lama tetap berjalan. */

import { askVoice } from '../src/lib/chat/voiceAsk.js'

let fails = 0
const check = (ok, label, got) => {
  if (ok) console.log(`ok   ${label}`)
  else { fails++; console.log(`FAIL ${label}: ${JSON.stringify(got)}`) }
}
const has = (s, part, label) => check(String(s ?? '').includes(part), label, s)

const NOW = new Date(2026, 11, 15, 10, 0, 0)
const CTX = {
  payday: 1,
  accounts: [
    { id: 'a-bca', name: 'BCA', kind: 'bank', balance: 2500000 },
    { id: 'a-tunai', name: 'Tunai', kind: 'tunai', balance: 300000 },
    { id: 'a-old', name: 'Mandiri', kind: 'bank', balance: 9000000, archived_at: '2026-01-01' },
  ],
  categories: [
    { id: 'c-makan', name: 'Makanan', kind: 'pengeluaran' },
    { id: 'c-bensin', name: 'Bensin', kind: 'pengeluaran' },
    { id: 'c-gaji', name: 'Gaji', kind: 'pemasukan' },
  ],
  budgets: [{ category_id: 'c-makan', amount: 600000 }],
  txs: [
    { kind: 'pengeluaran', amount: 500000, category_id: 'c-makan', occurred_on: '2026-12-03' },
    { kind: 'pengeluaran', amount: 100000, category_id: 'c-bensin', occurred_on: '2026-12-04' },
    { kind: 'transfer', amount: 700000, occurred_on: '2026-12-05' },
    { kind: 'pemasukan', amount: 1000000, occurred_on: '2026-12-06' },
    { kind: 'pengeluaran', amount: 400000, category_id: 'c-makan', occurred_on: '2026-11-10' },
  ],
}
const ask = (text) => askVoice(text, CTX, NOW)

// ---- saldo ----
{
  const r = ask('berapa saldo BCA')
  has(r?.value, '2.500.000', 'saldo wallet BCA')
  check(r?.title === 'Saldo BCA', 'judul menyebut wallet', r?.title)
  has(r?.speak, '2.500.000 rupiah', 'kalimat TTS memakai rupiah')
}
{
  const r = ask('saldo')
  has(r?.value, '2.800.000', 'tanpa nama wallet: total saldo (arsip tidak ikut)')
  check(r?.title === 'Total saldo', 'judul total saldo', r?.title)
}
{
  const r = ask('berapa saldo biri')
  check(r?.value === 'Tidak ketemu', 'wallet tak dikenal tidak ditebak', r)
  has(r?.detail, 'BCA', 'saran nama wallet')
}

// ---- kategori terbesar ----
{
  const r = ask('kategori apa yang paling besar bulan ini')
  has(r?.title, 'Makanan', 'kategori terbesar = Makanan')
  has(r?.value, '500.000', 'nominal kategori terbesar')
  has(r?.detail, '83%', 'persentase dari pengeluaran')
}

// ---- bandingkan bulan ini vs bulan lalu ----
{
  const r = ask('bandingkan pengeluaran bulan ini dengan bulan lalu')
  has(r?.value, '600.000', 'total pengeluaran siklus ini')
  has(r?.detail, '400.000', 'total siklus lalu')
  has(r?.detail, '50%', 'perubahan 50%')
  has(r?.speak, 'naik', 'TTS menyebut arah perubahan')
}

// ---- sisa anggaran ----
{
  const r = ask('sisa anggaran makan berapa')
  has(r?.title, 'Makanan', 'anggaran menemukan kategori dari sebagian nama')
  has(r?.value, '100.000', 'sisa = 600rb - 500rb')
}

// ---- total pengeluaran ----
{
  const r = ask('berapa pengeluaran bulan ini')
  has(r?.value, '600.000', 'total pengeluaran bulan ini')
  has(r?.detail, '2 transaksi', 'jumlah transaksi')
  const past = ask('berapa pengeluaran bulan lalu')
  has(past?.value, '400.000', 'bulan lalu memakai siklus sebelumnya')
}

// ---- transaksi terbesar ----
{
  const r = ask('transaksi terbesar kita bulan lalu apa sih')
  check(r?.title === 'Transaksi terbesar', 'judul transaksi terbesar', r?.title)
  has(r?.value, '400.000', 'transaksi terbesar bulan lalu')
  has(r?.detail, 'Makanan', 'detail terbesar menyebut kategori')
  const now = ask('transaksi terbesar bulan ini')
  has(now?.value, '1.000.000', 'transaksi terbesar bulan ini (pemasukan ikut)')
}

// ---- jumlah transaksi dengan kata kunci ----
{
  const kopi = {
    ...CTX,
    txs: [
      { kind: 'pengeluaran', amount: 38000, category_id: 'c-makan', occurred_on: '2026-12-12', note: 'Kopi Kenangan' },
      { kind: 'pengeluaran', amount: 22000, category_id: 'c-makan', occurred_on: '2026-12-10', note: 'Kopi susu' },
      { kind: 'pengeluaran', amount: 45000, category_id: 'c-makan', occurred_on: '2026-11-20', note: 'Kopi lama' },
    ],
  }
  const r = askVoice('transaksi kopi ada berapa ya bulan ini', kopi, NOW)
  check(r?.value === '2 transaksi', 'hitung transaksi kopi bulan ini', r?.value)
  has(r?.detail, '60.000', 'total kopi bulan ini')
  const past = askVoice('transaksi kopi ada berapa ya bulan lalu', kopi, NOW)
  check(past?.value === '1 transaksi', 'hitung kopi bulan lalu', past?.value)
  const total = askVoice('total transaksi kopi bulan ini', kopi, NOW)
  has(total?.value, '60.000', 'total transaksi kopi bulan ini')
}

// ---- bukan pertanyaan: jalur lama ----
for (const t of ['makan siang', 'catat pengeluaran 25 ribu', 'pindah saldo bri ke bca 5 juta', 'transfer 50 ribu dari tunai ke dana', 'berapa lama', 'kopi bulan ini']) {
  check(ask(t) === null, `bukan pertanyaan: "${t}"`, ask(t))
}

// ---- perintah buat data (bukan pencarian mentah) ----
{
  const r = ask('buat kategori kopi susu')
  check(r?.kind === 'newCategory', 'buat kategori → newCategory', r)
  check(r?.name === 'kopi susu', 'nama kategori', r?.name)
  check(r?.categoryKind === 'pengeluaran', 'default jenis pengeluaran', r?.categoryKind)
}
{
  const r = ask('buat kategori pemasukan hadiah')
  check(r?.kind === 'newCategory', 'buat kategori pemasukan → newCategory', r)
  check(r?.name === 'hadiah', 'nama tanpa kata jenis', r?.name)
  check(r?.categoryKind === 'pemasukan', 'jenis pemasukan dari ucapan', r?.categoryKind)
}
{
  const r = ask('tambah kategori hadiah pemasukan')
  check(r?.name === 'hadiah', 'jenis di akhir ucapan', r?.name)
  check(r?.categoryKind === 'pemasukan', 'jenis pemasukan di akhir', r?.categoryKind)
}
{
  const r = ask('tambah wallet BCA bank')
  check(r?.kind === 'newWallet', 'tambah wallet → newWallet', r)
  check(r?.name === 'bca', 'nama wallet', r?.name)
  check(r?.walletKind === 'bank', 'jenis wallet bank', r?.walletKind)
}
{
  const r = ask('tambah anggaran makan 500 ribu')
  check(r?.kind === 'newBudget', 'tambah anggaran → newBudget', r)
  check(r?.name === 'makan', 'nama kategori anggaran', r?.name)
  check(r?.amount === 500000, 'nominal anggaran', r?.amount)
}
{
  const r = ask('buat anggaran transport')
  check(r?.kind === 'newBudget', 'buat anggaran tanpa nominal', r)
  check(r?.name === 'transport', 'nama tanpa nominal', r?.name)
  check(r?.amount == null, 'amount null', r?.amount)
}

if (fails) {
  console.log(`\n${fails} gagal`)
  process.exit(1)
}
console.log('\nsemua lulus')
