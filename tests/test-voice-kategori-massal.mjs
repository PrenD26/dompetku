/* Uji perintah suara pindah kategori massal: `node tests/test-voice-kategori-massal.mjs`.

   Yang dijaga: wajib kata "semua", transaksi tujuan hanya yang sejenis dan belum di kategori itu, aksi hanya
   disiapkan dengan konfirmasi (tidak menyimpan), dan perintah ubah satu transaksi tidak ikut direbut. */
import { askVoice } from '../src/lib/chat/voiceAsk.js'
import { kategoriMassalSpec } from '../src/lib/chat/voiceKategoriMassal.js'

let fails = 0
const check = (ok, label, got) => {
  if (ok) console.log(`ok   ${label}`)
  else { fails++; console.log(`FAIL ${label}: ${JSON.stringify(got)}`) }
}

const NOW = new Date(2026, 11, 15, 10, 0, 0)
const CTX = {
  payday: 1,
  accounts: [{ id: 'a-bca', name: 'BCA', kind: 'bank', balance: 2500000 }],
  categories: [
    { id: 'c-makan', name: 'Makanan', kind: 'pengeluaran' },
    { id: 'c-trans', name: 'Transportasi', kind: 'pengeluaran' },
    { id: 'c-trip', name: 'Transport online', kind: 'pengeluaran' },
    { id: 'c-gaji', name: 'Gaji', kind: 'pemasukan' },
    { id: 'c-hadiah', name: 'Hadiah', kind: 'pemasukan' },
    { id: 'c-belanja', name: 'Belanja online', kind: 'pengeluaran' },
    { id: 'c-sis', name: 'Penyesuaian saldo', kind: 'pengeluaran', sistem: 'penyesuaian_saldo' },
  ],
  txs: [
    { id: 't1', kind: 'pengeluaran', amount: 20000, category_id: 'c-makan', account_id: 'a-bca', occurred_on: '2026-12-12', note: 'Gojek 1' },
    { id: 't2', kind: 'pengeluaran', amount: 25000, category_id: null, account_id: 'a-bca', occurred_on: '2026-12-10', note: 'Gojek 2' },
    { id: 't3', kind: 'pengeluaran', amount: 30000, category_id: 'c-trans', account_id: 'a-bca', occurred_on: '2026-12-09', note: 'Gojek 3' },
    { id: 't4', kind: 'pemasukan', amount: 50000, category_id: 'c-hadiah', account_id: 'a-bca', occurred_on: '2026-12-08', note: 'Gojek bonus' },
    { id: 't5', kind: 'transfer', amount: 10000, category_id: null, account_id: 'a-bca', occurred_on: '2026-12-07', note: 'Gojek transfer' },
    { id: 't6', kind: 'pengeluaran', amount: 5000, category_id: 'c-sis', account_id: 'a-bca', occurred_on: '2026-12-06', note: 'Gojek selisih' },
    { id: 't7', kind: 'pengeluaran', amount: 15000, category_id: 'c-makan', account_id: 'a-bca', occurred_on: '2026-12-05', note: 'Bakso' },
  ],
}
const ask = (text) => askVoice(text, CTX, NOW)

// ---- kerangka ----
{
  const s = kategoriMassalSpec('pindahkan semua transaksi gojek ke transportasi')
  check(s?.target === 'gojek' && s?.value === 'transportasi', 'spec: target dan tujuan', s)
  check(kategoriMassalSpec('pindahkan gojek ke transportasi') === null, 'spec: tanpa "semua" bukan perintah massal')
  check(kategoriMassalSpec('ubah semua nominal gojek jadi 30 ribu') === null, 'spec: bidang lain bukan urusan kategori')
  check(kategoriMassalSpec('semua gojek') === null, 'spec: tanpa tujuan')
}

// ---- jawaban ----
{
  const r = ask('pindahkan semua gojek ke transportasi')
  check(r?.kind === 'bulkCategory', 'jawaban: minta konfirmasi', r?.kind)
  check(r?.categoryId === 'c-trans', 'jawaban: kategori tujuan', r?.categoryId)
  const ids = (r?.rows ?? []).map((t) => t.id).sort()
  check(JSON.stringify(ids) === JSON.stringify(['t1', 't2']), 'jawaban: hanya yang belum di tujuan, sejenis, bukan transfer/sistem', ids)
  check(r?.options?.some((o) => o.id === 'pindah') && r?.options?.some((o) => o.id === 'pindah_aturan') && r?.options?.some((o) => o.id === 'batal'),
    'jawaban: pilihan pindah, pindah + aturan, batal', r?.options)
  check(String(r?.detail).includes('lainnya dilewati'), 'jawaban: menyebut yang dilewati', r?.detail)
}
{
  const r = ask('ubah semua kategori bakso jadi transportasi')
  check(r?.kind === 'bulkCategory' && r.rows.length === 1 && r.rows[0].id === 't7', 'varian "ubah semua kategori … jadi …"', r)
}
{
  const r = ask('masukkan semua gojek ke gaji')
  check(r?.kind === 'bulkCategory' && r.rows.length === 1 && r.rows[0].id === 't4', 'kategori pemasukan hanya memindah pemasukan', r)
}
{
  const r = ask('pindahkan semua gojek ke online')
  check(r?.kind === 'clarify', 'tujuan ambigu: klarifikasi dulu', r?.kind)
  check((r?.options ?? []).every((o) => o.answer?.kind === 'bulkCategory'), 'klarifikasi: tiap pilihan sudah siap dikonfirmasi', r?.options)
}
{
  const r = ask('pindahkan semua bakso ke makanan')
  check(r?.kind !== 'bulkCategory' && /Tidak ada yang dipindah/.test(r?.value ?? ''), 'sudah di kategori tujuan: tidak ada yang dipindah', r)
}
{
  const r = ask('pindahkan semua xyz ke makanan')
  check(r?.value === 'Tidak ketemu', 'tanpa transaksi cocok', r)
  const k = ask('pindahkan semua gojek ke kategori yang tidak ada')
  check(k?.value === 'Kategori tidak ketemu', 'kategori tujuan tidak ada', k)
  const s = ask('pindahkan semua ke transportasi')
  check(/Sebutkan transaksinya/.test(s?.value ?? ''), 'tanpa target: minta disebutkan', s)
}
// ---- tidak merebut perintah lain ----
{
  const r = ask('ubah kategori gojek terakhir jadi makanan')
  check(r?.kind !== 'bulkCategory', 'ubah satu transaksi tidak direbut', r?.kind)
  const d = ask('hapus transaksi bakso terakhir')
  check(d?.kind === 'deleteTx', 'hapus tetap lewat konfirmasi', d?.kind)
}

if (fails) { console.log(`\n${fails} gagal`); process.exit(1) }
console.log('\nsemua lolos')
