/* Uji fase AI: validasi keluaran `paham` sebelum menyentuh form.
   `node tests/test-voice-niat.mjs`. Tanpa jaringan dan tanpa DeepSeek. */

import { askNiat, needsNiat, niatPayload, plainThousands, validateNiat } from '../src/lib/chat/voiceNiat.js'

let fails = 0
const check = (ok, label, got) => {
  if (ok) console.log(`ok   ${label}`)
  else { fails++; console.log(`FAIL ${label}: ${JSON.stringify(got)}`) }
}
const eq = (a, b, label) => check(JSON.stringify(a) === JSON.stringify(b), label, a)

const TODAY = '2026-12-04'
const HEARD = 'aku kemarin beli kopi 9000 pake tunai di kafe ferosa'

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
  debts: [
    { id: 'd-budi', type: 'hutang', contact_name: 'Budi', remaining: 500000, status: 'active' },
    { id: 'd-sari', type: 'piutang', contact_name: 'Sari', remaining: 300000, status: 'active' },
    { id: 'd-lunas', type: 'hutang', contact_name: 'Andi', remaining: 0, status: 'paid' },
  ],
}
const v = (out, ctx = CTX) => validateNiat(out, ctx, TODAY, HEARD)

// ---- kapan AI dipanggil ----
const search = { kind: 'search', query: 'kopi' }
check(needsNiat(HEARD, search), 'kalimat berantakan + nominal → AI', needsNiat(HEARD, search))
check(!needsNiat('kopi', search), 'pencarian tanpa nominal tetap lokal')
check(!needsNiat('cari kopi 9000', search), 'perintah cari tidak dikirim ke AI')
check(!needsNiat('9000', search), 'angka saja tidak dikirim')
check(!needsNiat(HEARD, { kind: 'catat' }), 'yang sudah dikenali lokal tidak dikirim')

// ---- transaksi ----
{
  const r = v({ intent: 'transaction.create', kind: 'pengeluaran', amount: 9000, wallet_id: 'a-tunai', category_id: 'c-makan', date_phrase: 'kemarin', note: 'Kafe Ferosa' })
  eq(r.kind, 'catat', 'transaksi valid')
  eq(r.niat, true, 'ditandai berasal dari AI')
  eq(r.prefill.kind, 'pengeluaran', 'jenis')
  eq(r.prefill.amount, 9000, 'nominal')
  eq(r.prefill.accountId, 'a-tunai', 'wallet')
  eq(r.prefill.categoryId, 'c-makan', 'kategori')
  eq(r.prefill.date, '2026-12-03', 'kemarin → tanggal')
  eq(r.prefill.note, 'Kafe Ferosa', 'catatan')
  check(/AI/.test(r.prefill.hint), 'hint transparan', r.prefill.hint)
}
{
  const r = v({ intent: 'transaction.create', kind: 'pengeluaran', amount: '9000', wallet_id: 'hilang', category_id: 'c-gaji', note: '  Kopi   susu ' })
  eq(r.prefill.amount, 9000, 'nominal string diterima')
  eq(r.prefill.accountId, '', 'wallet tak dikenal → kosong (tidak menebak)')
  eq(r.prefill.categoryId, '', 'kategori beda jenis → kosong')
  eq(r.prefill.note, 'Kopi susu', 'spasi catatan dirapikan')
  check(!('date' in r.prefill), 'tanpa frasa tanggal → tanpa date', r.prefill)
}
{
  const r = v({ intent: 'transaction.create', kind: 'pengeluaran', amount: 10000, wallet_id: 'a-old', category_id: 'c-arsip' })
  eq(r.prefill.accountId, '', 'wallet arsip tidak dipakai')
  eq(r.prefill.categoryId, '', 'kategori arsip tidak dipakai')
}
{
  const r = v({ intent: 'transaction.create', kind: 'transfer', amount: 50000, wallet_id: 'a-bca', to_wallet_id: 'a-tunai' })
  eq(r.prefill.kind, 'transfer', 'transfer')
  eq(r.prefill.toId, 'a-tunai', 'wallet tujuan')
  eq(r.prefill.categoryId, '', 'transfer tanpa kategori')
}
eq(v({ intent: 'transaction.create', kind: 'transfer', amount: 50000, wallet_id: 'a-bca' }), null, 'transfer tanpa tujuan ditolak')
eq(v({ intent: 'transaction.create', kind: 'transfer', amount: 50000, wallet_id: 'a-bca', to_wallet_id: 'a-bca' }), null, 'transfer ke wallet sama ditolak')
eq(v({ intent: 'transaction.create', kind: 'belanja', amount: 5000 }), null, 'jenis tak dikenal ditolak')
for (const [amount, label] of [[0, 'nol'], [50, 'terlalu kecil'], [2_000_000_000, 'di atas batas']]) {
  const r = validateNiat({ intent: 'transaction.create', kind: 'pengeluaran', amount }, CTX, TODAY, 'beli kopi di kafe ferosa')
  eq(r?.kind, 'catat', 'nominal ' + label + ': form tetap dibuka tanpa nominal')
  check(!('amount' in r.prefill), 'nominal ' + label + ' tidak dipakai', r?.prefill)
  check(/Isi nominalnya/.test(r.prefill.toast), 'toast meminta nominal (' + label + ')', r?.prefill?.toast)
}
{
  const r = v({ intent: 'transaction.create', kind: 'pengeluaran', amount: 10000, date_phrase: 'minggu lalu' })
  check(r && !('date' in r.prefill), 'frasa tanggal tak jelas tidak jadi tanggal', r)
}

// ---- hutang / piutang ----
{
  const r = v({ intent: 'debt.create', debt_type: 'piutang', contact: 'Budi', amount: 500000, wallet_id: 'a-tunai', note: 'motor' })
  eq(r.kind, 'debtCreate', 'hutang baru')
  eq(r.type, 'piutang', 'jenis debt')
  eq(r.contact, 'Budi', 'nama')
  eq(r.amount, 500000, 'nominal debt')
  eq(r.walletId, 'a-tunai', 'wallet debt')
}
eq(v({ intent: 'debt.create', debt_type: 'piutang', amount: 500000 }), null, 'debt tanpa nama ditolak')
eq(v({ intent: 'debt.create', debt_type: 'lain', contact: 'Budi', amount: 500000 }), null, 'jenis debt tak dikenal ditolak')
{
  const r = v({ intent: 'debt.pay', debt_type: 'hutang', contact: 'Budi', amount: 200000 })
  eq(r.kind, 'debtPay', 'pelunasan')
  eq(r.debt.id, 'd-budi', 'catatan cocok')
  eq(r.amount, 200000, 'nominal pelunasan')
}
{
  const r = v({ intent: 'debt.pay', debt_type: 'hutang', contact: 'Budi' })
  eq(r.amount, 500000, 'tanpa nominal = lunasi penuh')
}
{
  const r = v({ intent: 'debt.pay', debt_type: 'hutang', contact: 'Citra', amount: 100000 })
  check(r.kind === 'error' && /Tidak ada hutang aktif/.test(r.error), 'nama tak dikenal: pesan, bukan tebakan', r)
}

// ---- di luar lingkup ----
eq(v({ intent: 'unsupported' }), { kind: 'unsupported' }, 'pertanyaan umum ditolak')
eq(v({ intent: 'chat' }), null, 'intent tak dikenal ditolak')
eq(v(null), null, 'keluaran kosong ditolak')

// ---- payload ----
{
  const p = niatPayload(HEARD, CTX, TODAY)
  eq(p.text, HEARD, 'teks dikirim')
  eq(p.today, TODAY, 'tanggal dikirim')
  eq(p.wallets.map((w) => w.id), ['a-tunai', 'a-bca'], 'wallet arsip tidak dikirim')
  eq(p.categories.map((c) => c.id), ['c-makan', 'c-gaji'], 'kategori arsip tidak dikirim')
  check(!('balance' in p.wallets[0]), 'saldo tidak dikirim', p.wallets[0])
}

// ---- pemanggilan ----
{
  const r = await askNiat(HEARD, CTX, TODAY, async (body) => {
    eq(body.text, HEARD, 'invoke menerima payload')
    return { intent: 'transaction.create', kind: 'pengeluaran', amount: 9000 }
  })
  eq(r.kind, 'catat', 'askNiat memvalidasi hasil')
  eq(await askNiat(HEARD, CTX, TODAY, async () => { throw new Error('offline') }), null, 'gagal jaringan → null')
  eq(await askNiat(HEARD, CTX, TODAY, null), null, 'tanpa invoke → null')
}

// ---- nominal berformat Indonesia ("9.000") ----
{
  eq(plainThousands('beli kopi 9.000 di feroza'), 'beli kopi 9000 di feroza', 'titik ribuan dibuang')
  eq(plainThousands('transfer 1.500.000 ke bca'), 'transfer 1500000 ke bca', 'titik ribuan bertingkat')
  eq(plainThousands('porsi 1.5 dan 2,5 juta'), 'porsi 1.5 dan 2,5 juta', 'desimal tidak disentuh')
  eq(niatPayload('kemarin beli kopi 9.000 pakai bca', CTX, TODAY).text, 'kemarin beli kopi 9000 pakai bca', 'payload memakai nominal tanpa titik')

  const said = 'kemarin beli kopi 9.000 di feroza pakai bca'
  const bad = validateNiat({ intent: 'transaction.create', kind: 'pengeluaran', amount: 9, wallet_id: 'a-bca' }, CTX, TODAY, said)
  eq(bad?.prefill?.amount, 9000, 'AI keliru 9 → nominal dari ucapan (9000)')
  const ok = validateNiat({ intent: 'transaction.create', kind: 'pengeluaran', amount: 12000 }, CTX, TODAY, said)
  eq(ok?.prefill?.amount, 12000, 'nominal AI yang masuk akal tetap dipakai')
  {
  const r = validateNiat({ intent: 'transaction.create', kind: 'pengeluaran', amount: 9 }, CTX, TODAY, 'beli kopi di feroza')
  eq(r?.kind, 'catat', 'tanpa nominal di ucapan: form terbuka')
  check(!('amount' in r.prefill) && /Isi nominalnya/.test(r.prefill.toast), 'tanpa nominal di ucapan: nominal kosong + pesan', r?.prefill)
}
  eq(validateNiat({ intent: 'debt.pay', debt_type: 'hutang', contact: 'Budi', amount: 7 }, CTX, TODAY, 'bayar hutang budi'), null, 'pelunasan: nominal rusak tidak jadi lunas penuh')
  eq(validateNiat({ intent: 'debt.pay', debt_type: 'hutang', contact: 'Budi' }, CTX, TODAY, 'lunasi hutang budi')?.kind, 'debtPay', 'pelunasan tanpa nominal tetap jalan')
}

// ---- buat kategori / wallet / anggaran via AI ----
{
  const r = v({ intent: 'category.create', name: 'Kopi Susu', kind: 'pengeluaran' })
  eq(r?.kind, 'newCategory', 'category.create → newCategory')
  eq(r?.name, 'Kopi Susu', 'nama kategori AI')
  eq(r?.categoryKind, 'pengeluaran', 'jenis kategori default pengeluaran')
}
{
  const r = v({ intent: 'wallet.create', name: 'BCA', wallet_kind: 'bank' })
  eq(r?.kind, 'newWallet', 'wallet.create → newWallet')
  eq(r?.name, 'BCA', 'nama wallet AI')
  eq(r?.walletKind, 'bank', 'jenis wallet AI')
}
{
  const r = v({ intent: 'budget.set', name: 'Makan', amount: 500000 })
  eq(r?.kind, 'newBudget', 'budget.set → newBudget')
  eq(r?.name, 'Makan', 'nama anggaran AI')
  eq(r?.amount, 500000, 'nominal anggaran AI')
}
{
  const r = v({ intent: 'budget.set', name: 'Transport' })
  eq(r?.kind, 'newBudget', 'budget.set tanpa nominal')
  eq(r?.amount, null, 'amount null ok')
}
check(needsNiat('buat kategori hobi gaming', search), 'perintah buat kategori → AI tanpa nominal')
check(needsNiat('tambah wallet OVO', search), 'perintah buat wallet → AI tanpa nominal')
check(needsNiat('atur anggaran makan', search), 'perintah anggaran → AI tanpa nominal')
check(needsNiat('lunasi hutang budi', search), 'kalimat hutang ≥ 3 kata → AI tanpa nominal')
check(!needsNiat('hutang budi', search), 'hutang dua kata tetap pencarian')
check(!needsNiat('cari hutang budi bulan ini', search), 'perintah cari tidak ke AI walau ada kata hutang')

if (fails) {
  console.log(`\n${fails} gagal`)
  process.exit(1)
}
console.log('\nsemua lulus')
