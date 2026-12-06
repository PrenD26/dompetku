/* Uji perintah suara ubah & hapus transaksi: `node tests/test-voice-edit.mjs`.

   Yang dijaga: target dipilih dari data yang ada, perubahan hanya disiapkan
   (tidak disimpan), hapus selalu lewat konfirmasi, dan pertanyaan lain tidak
   ikut berubah. */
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
  ],
  categories: [
    { id: 'c-makan', name: 'Makanan', kind: 'pengeluaran' },
    { id: 'c-bensin', name: 'Bensin', kind: 'pengeluaran' },
    { id: 'c-gaji', name: 'Gaji', kind: 'pemasukan' },
  ],
  txs: [
    { id: 't1', kind: 'pengeluaran', amount: 38000, category_id: 'c-makan', account_id: 'a-bca', occurred_on: '2026-12-12', note: 'Kopi Kenangan' },
    { id: 't2', kind: 'pengeluaran', amount: 22000, category_id: 'c-makan', account_id: 'a-bca', occurred_on: '2026-12-10', note: 'Kopi susu' },
    { id: 't3', kind: 'pengeluaran', amount: 45000, category_id: 'c-makan', account_id: 'a-tunai', occurred_on: '2026-11-20', note: 'Kopi lama' },
    { id: 't4', kind: 'pengeluaran', amount: 15000, category_id: 'c-bensin', account_id: 'a-tunai', occurred_on: '2026-12-08', note: 'Bensin' },
    { id: 't5', kind: 'pemasukan', amount: 1000000, category_id: 'c-gaji', account_id: 'a-bca', occurred_on: '2026-12-06', note: 'Gaji' },
  ],
}
const ask = (text) => askVoice(text, CTX, NOW)

// ---- hapus ----
{
  const r = ask('hapus transaksi kopi terakhir')
  check(r?.kind === 'deleteTx', 'hapus: minta konfirmasi', r?.kind)
  check(r?.tx?.id === 't1', 'hapus: transaksi terbaru', r?.tx?.id)
  check(r?.options?.some((o) => o.id === 'hapus'), 'hapus: ada tombol hapus', r?.options)
  check(r?.options?.some((o) => o.id === 'batal'), 'hapus: ada tombol batal', r?.options)
  has(r?.detail, 'Kopi Kenangan', 'hapus: detail menyebut catatan')
}
{
  const r = ask('hapus transaksi 22 ribu')
  check(r?.kind === 'deleteTx' && r?.tx?.id === 't2', 'hapus: cocok lewat nominal', r?.tx?.id)
}
{
  const r = ask('hapus transaksi kopi 20 november')
  check(r?.kind === 'deleteTx' && r?.tx?.id === 't3', 'hapus: cocok lewat tanggal', r?.tx?.id)
}
{
  const r = ask('hapus transaksi kopi')
  check(r?.kind === 'txPick', 'hapus: beberapa cocok → pilih', r?.kind)
  check(r?.options?.length === 3, 'hapus: tiga pilihan teratas', r?.options?.length)
  check(r?.options?.[0]?.answer?.kind === 'deleteTx', 'hapus: pilihan membuka konfirmasi', r?.options?.[0]?.answer?.kind)
}
{
  const r = ask('hapus transaksi')
  check(r?.kind !== 'deleteTx' && r?.kind !== 'txPick', 'hapus: tanpa target tidak menebak', r?.kind)
  has(r?.detail, 'Contoh', 'hapus: beri contoh')
}
{
  const r = ask('hapus transaksi listrik')
  check(r?.kind !== 'deleteTx' && r?.value === 'Tidak ketemu', 'hapus: tidak ketemu tidak menebak', r)
}

// ---- ubah ----
{
  const r = ask('ubah nominal kopi terakhir jadi 30 ribu')
  check(r?.kind === 'editTx', 'ubah nominal: siapkan form', r?.kind)
  check(r?.tx?.id === 't1', 'ubah nominal: transaksi benar', r?.tx?.id)
  check(r?.tx?.amount === 30000, 'ubah nominal: nilai baru', r?.tx?.amount)
  check(r?.tx?.note === 'Kopi Kenangan', 'ubah nominal: field lain tetap', r?.tx?.note)
}
{
  const r = ask('ubah kategori kopi terakhir jadi Bensin')
  check(r?.kind === 'editTx' && r?.tx?.category_id === 'c-bensin', 'ubah kategori', r?.tx?.category_id)
  check(r?.tx?.amount === 38000, 'ubah kategori: nominal tetap', r?.tx?.amount)
}
{
  const r = ask('ubah dompet kopi terakhir jadi Tunai')
  check(r?.kind === 'editTx' && r?.tx?.account_id === 'a-tunai', 'ubah dompet', r?.tx?.account_id)
}
{
  const r = ask('ubah tanggal kopi terakhir jadi 1 desember')
  check(r?.kind === 'editTx' && r?.tx?.occurred_on === '2026-12-01', 'ubah tanggal', r?.tx?.occurred_on)
}
{
  const r = ask('ubah catatan kopi terakhir jadi kopi pagi')
  check(r?.kind === 'editTx' && r?.tx?.note === 'kopi pagi', 'ubah catatan', r?.tx?.note)
}
{
  const r = ask('ubah kategori kopi terakhir jadi listrik')
  check(r?.kind !== 'editTx', 'ubah kategori tak dikenal tidak menebak', r?.kind)
  check(r?.value === 'Belum jelas' || r?.kind === 'clarify', 'ubah kategori tak dikenal: belum jelas', r)
}
{
  const r = ask('ubah nominal kopi jadi 30 ribu')
  check(r?.kind !== 'editTx', 'ubah: target ambigu tidak menebak', r?.kind)
  has(r?.detail, 'terakhir', 'ubah: minta lebih spesifik')
}
{
  const r = ask('ubah nominal kopi terakhir')
  check(r?.kind !== 'editTx', 'ubah tanpa nilai tidak menebak', r?.kind)
}

// ---- jalur lain tetap ----
{
  const r = ask('berapa pengeluaran bulan ini')
  check(r?.title === 'Pengeluaran bulan ini', 'pertanyaan pengeluaran tetap dijawab', r?.title)
}
check(ask('kopi bulan ini') === null, 'kata kunci polos tetap bukan perintah', ask('kopi bulan ini'))
check(ask('ganti bahasa jadi inggris') === null, 'perintah non-transaksi tidak direbut', ask('ganti bahasa jadi inggris'))

if (fails) { console.log(`${fails} gagal`); process.exit(1) }
console.log('semua lulus')
