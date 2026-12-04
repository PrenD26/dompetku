/* Uji fase 5: hutang/piutang lewat suara, tanpa browser/Supabase.
   `node tests/test-voice-debt.mjs`.

   Yang dijaga:
   - ucapan transaksi biasa tidak pernah direbut;
   - "hutang"/"piutang" tidak pernah tertukar arahnya;
   - nominal, nama, dan wallet terisi;
   - pelunasan hanya untuk catatan aktif yang namanya cocok — tidak menebak;
   - pelunasan tanpa nominal hanya untuk "lunasi", dan tidak boleh melebihi sisa. */

import { parseDebtVoice } from '../src/lib/chat/voiceDebt.js'

let fails = 0
const check = (ok, label, got) => {
  if (ok) console.log(`ok   ${label}`)
  else { fails++; console.log(`FAIL ${label}: ${JSON.stringify(got)}`) }
}
const eq = (a, b, label) => check(JSON.stringify(a) === JSON.stringify(b), label, a)

const T = { id: 'a-tunai', name: 'Tunai', kind: 'tunai', balance: 1000000 }
const BCA = { id: 'a-bca', name: 'BCA', kind: 'bank', balance: 5000000 }
const BCA_D = { id: 'a-bcad', name: 'BCA Digital', kind: 'bank', balance: 1000000 }

const DEBTS = [
  { id: 'd-budi-h', type: 'hutang', contact_name: 'Budi', remaining: 500000, status: 'active', wallet_id: 'a-tunai' },
  { id: 'd-budi-p', type: 'piutang', contact_name: 'Budi', remaining: 200000, status: 'partial', wallet_id: 'a-tunai' },
  { id: 'd-sari-p', type: 'piutang', contact_name: 'Sari', remaining: 300000, status: 'active', wallet_id: 'a-bca' },
  { id: 'd-lunas', type: 'hutang', contact_name: 'Andi', remaining: 0, status: 'paid', wallet_id: 'a-bca' },
]

const CTX = { accounts: [T, BCA, BCA_D], debts: DEBTS }
const p = (text, ctx = CTX) => parseDebtVoice(text, ctx)

// ---- bukan perintah hutang ----
check(p('berapa saldo BCA') === null, 'pertanyaan saldo tidak direbut', p('berapa saldo BCA'))
check(p('catat pengeluaran 25 ribu tunai') === null, 'pengeluaran biasa tidak direbut', p('catat pengeluaran 25 ribu tunai'))
check(p('catat pengeluaran bayar hutang 100 ribu') === null, 'pengeluaran dengan kata hutang tetap transaksi', p('catat pengeluaran bayar hutang 100 ribu'))
check(p('cari transaksi kemarin') === null, 'pencarian tidak direbut', p('cari transaksi kemarin'))

// ---- membuat catatan ----
{
  const r = p('catat hutang 500 ribu ke Budi')
  eq(r.kind, 'debtCreate', 'hutang baru')
  eq(r.type, 'hutang', 'arah hutang')
  eq(r.contact, 'Budi', 'nama')
  eq(r.amount, 500000, 'nominal')
  eq(r.note, '', 'tanpa keterangan')
}
{
  const r = p('catat piutang 300 ribu ke Sari')
  eq(r.type, 'piutang', 'piutang baru')
  eq(r.contact, 'Sari', 'nama piutang')
  const q = p('catat piutang Sari 300 ribu')
  eq(q.contact, 'Sari', 'nama sebelum nominal')
}
{
  const r = p('aku pinjam 200 ribu dari Sari')
  eq(r.type, 'hutang', '"aku pinjam" = hutang')
  eq(r.contact, 'Sari', 'nama setelah "dari"')
  const q = p('aku pinjamkan 200 ribu ke Budi')
  eq(q.type, 'piutang', '"aku pinjamkan" = piutang')
  eq(q.contact, 'Budi', 'nama setelah "ke"')
  const s = p('Budi pinjam 200 ribu')
  eq(s.type, 'piutang', '"Budi pinjam" = piutang')
  eq(s.contact, 'Budi', 'nama sebelum kata pinjam')
}
{
  const r = p('catat hutang 500 ribu ke Budi tunai')
  eq(r.walletId, 'a-tunai', 'wallet disebut')
  eq(r.contact, 'Budi', 'wallet tidak ikut jadi nama')
  eq(p('catat hutang 500 ribu ke Budi bca digital').walletId, 'a-bcad', 'wallet panjang menang')
}
{
  const r = p('catat hutang 500 ribu buat motor ke Budi')
  eq(r.contact, 'Budi', 'nama tetap Benar saat ada keterangan')
  eq(r.note, 'Motor', 'keterangan mengisi catatan')
}
{
  const r = p('catat hutang 500 ribu Budi')
  eq(r.contact, 'Budi', 'nama setelah nominal tanpa "ke"')
}
{
  const r = p('catat hutang 500 ribu ke Budi')
  check(p('catat hutang 500 ribu ke Budi').kind === 'debtCreate', 'contoh valid', r)
  check(/Sebut nama/.test(p('catat hutang 500 ribu tunai').error ?? ''), 'tanpa nama: pesan', p('catat hutang 500 ribu tunai'))
  check(/Sebut nominalnya/.test(p('catat hutang ke Budi').error ?? ''), 'tanpa nominal: pesan', p('catat hutang ke Budi'))
}

// ---- pelunasan ----
{
  const r = p('bayar hutang Budi 200 ribu')
  eq(r.kind, 'debtPay', 'pelunasan hutang')
  eq(r.debt.id, 'd-budi-h', 'catatan yang benar')
  eq(r.amount, 200000, 'nominal pelunasan')
  eq(r.walletId, null, 'wallet tidak disebut: ikut catatan')
}
{
  const r = p('lunasi hutang Budi')
  eq(r.amount, 500000, '"lunasi" tanpa nominal = sisa')
  const s = p('bayar hutang Budi')
  check(s.kind === 'error' && /Sebut nominalnya/.test(s.error), '"bayar" tanpa nominal: pesan', s)
}
{
  eq(p('Budi bayar piutang 100 ribu').debt.id, 'd-budi-p', 'nama di depan + jenis piutang')
  eq(p('bayar hutang Budi 100 ribu tunai').walletId, 'a-tunai', 'wallet pelunasan')
  check(p('bayar hutang Citra 100 ribu').kind === 'error', 'nama tak dikenal tidak ditebak', p('bayar hutang Citra 100 ribu'))
}
{
  const r = p('bayar hutang Andi 100 ribu')
  check(r.kind === 'error' && /Tidak ada hutang aktif/.test(r.error), 'catatan lunas tidak ikut', r)
  const s = p('bayar hutang Budi 900 ribu')
  check(s.kind === 'error' && /melebihi sisa/.test(s.error), 'nominal melebihi sisa ditolak', s)
}
{
  const two = {
    ...CTX,
    debts: [...DEBTS, { id: 'd-budi-h2', type: 'hutang', contact_name: 'Budi', remaining: 100000, status: 'active', wallet_id: 'a-bca' }],
  }
  const r = p('bayar hutang Budi 100 ribu', two)
  check(r.kind === 'error' && /Ada 2 hutang aktif/.test(r.error), 'dua catatan sama: tolak, bukan pilih acak', r)
}

if (fails) {
  console.log(`\n${fails} gagal`)
  process.exit(1)
}
console.log('\nsemua lulus')
