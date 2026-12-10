/* Uji pertanyaan suara tanpa browser dan tanpa Supabase:
   `node tests/test-voice-ask.mjs`.

   Yang dijaga:
   - pertanyaan yang dikenal dijawab dari data (saldo, kategori terbesar,
     perbandingan, sisa anggaran, total pengeluaran);
   - angkanya hanya dari siklus berjalan (`cycleFor`), transfer/pemasukan dan
     wallet arsip tidak ikut;
   - ucapan yang bukan pertanyaan mengembalikan null supaya jalur catat/cari
     yang lama tetap berjalan. */

import { askVoice, followChips } from '../src/lib/chat/voiceAsk.js'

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
  debts: [
    { id: 'd-1', type: 'piutang', contact_name: 'Budi', remaining: 200000, due_date: '2026-12-20', status: 'open', description: 'Pinjam modal' },
    { id: 'd-2', type: 'hutang', contact_name: 'Sari', remaining: 300000, due_date: '2026-12-10', status: 'open', description: 'Bayar servis' },
  ],
  goals: [{ id: 'g-1', name: 'Motor', account_id: 'a-tunai', target_amount: 1000000 }],
  recurring: [
    { id: 'r-1', note: 'Netflix', kind: 'pengeluaran', amount: 54000, next_due: '2026-12-18', active: true },
    { id: 'r-2', note: 'Gaji', kind: 'pemasukan', amount: 5000000, next_due: '2026-12-25', active: true },
  ],
  investments: [{ id: 'i-1', name: 'BBCA', type: 'saham', current_price: 9000 }],
  trades: [{ investment_id: 'i-1', kind: 'beli', quantity: 100, amount: 800000, fee: 0, occurred_on: '2026-01-05' }],
  gtx: [{ group_id: 'grp-1', kind: 'pemasukan', amount: 150000, occurred_on: '2026-11-01', ref_tx: 'x' }],
  balances: { 'a-bca': 2500000, 'a-tunai': 300000 },
  txs: [
    { kind: 'pengeluaran', amount: 500000, category_id: 'c-makan', account_id: 'a-bca', occurred_on: '2026-12-03' },
    { kind: 'pengeluaran', amount: 100000, category_id: 'c-bensin', account_id: 'a-tunai', occurred_on: '2026-12-04' },
    { kind: 'transfer', amount: 700000, occurred_on: '2026-12-05' },
    { kind: 'pemasukan', amount: 1000000, category_id: 'c-gaji', account_id: 'a-bca', occurred_on: '2026-12-06' },
    { kind: 'pengeluaran', amount: 400000, category_id: 'c-makan', account_id: 'a-bca', occurred_on: '2026-11-10' },
    { kind: 'pengeluaran', amount: 200000, category_id: 'c-bensin', account_id: 'a-tunai', occurred_on: '2026-10-05' },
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

// ---- vonis keuangan ----
{
  const r = ask('aku boros nggak')
  check(r?.title === 'Kondisi keuangan', 'pertanyaan boros dijawab vonis', r?.title)
  has(r?.value, 'boros', 'vonis memakai kata boros')
  has(r?.detail, 'Anggaran terpakai', 'vonis menyebut laju anggaran')
  check(ask('keuanganku aman nggak')?.value === r?.value, 'bentuk "keuanganku" dijawab sama')
  check(ask('kondisi keuanganku gimana')?.value === r?.value, 'bentuk "gimana" dijawab sama')
}

// ---- peringkat saldo (slot, bukan nama wallet) ----
{
  const r = ask('wallet apa yang punya saldo paling banyak')
  check(r?.title === 'Saldo terbesar', 'wallet saldo terbanyak: judul', r?.title)
  has(r?.value, '2.500.000', 'wallet saldo terbanyak: nominal')
  has(r?.detail, 'BCA', 'wallet saldo terbanyak: nama')
  check(!String(r?.detail).includes('Mandiri'), 'wallet arsip tidak ikut diperingkat', r?.detail)
}
{
  has(ask('wallet mana yang saldonya paling banyak')?.value, '2.500.000', 'bentuk "-nya" dibaca sebagai peringkat')
  has(ask('saldo paling kecil')?.value, '300.000', 'saldo terkecil')
  has(ask('wallet mana yang punya uang paling banyak')?.value, '2.500.000', 'tanpa kata "saldo": uang = saldo')
  has(ask('berapa jumlah wallet')?.value, '2 wallet', 'jumlah wallet')
}

// ---- ukuran yang dulu jadi kata kunci ("rata", "paling banyak") ----
{
  const r = ask('berapa rata-rata pengeluaran bulan ini')
  has(r?.value, '300.000', 'rata-rata pengeluaran siklus ini')
  has(r?.detail, '2 transaksi', 'rata-rata menyebut jumlah transaksi')
  check(ask('transaksi kopi') === null, 'kata kunci biasa tetap pencarian, bukan jawaban', ask('transaksi kopi'))
  check(ask('kenapa pengeluaran naik') === null, 'pertanyaan terbuka tidak dijawab angka', ask('kenapa pengeluaran naik'))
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

// ---- nama bulan tanpa kata "bulan" ----
{
  const r = ask('transaksi terakhir di bulan november apa')
  check(r?.title === 'Transaksi terakhir', 'transaksi terakhir di bulan november: judul', r?.title)
  has(r?.value, '400.000', 'transaksi terakhir di bulan november: nominal')
  has(r?.detail, 'Nov 2026', 'label bulan ikut tampil')
  has(ask('transaksi terakhir november')?.value, '400.000', 'nama bulan saja dibaca sebagai periode')
  has(ask('transaksi terakhir dibulan november')?.value, '400.000', 'kata menempel "dibulan" dirapikan')
  has(ask('berapa pengeluaran november')?.value, '400.000', 'total pengeluaran nama bulan')
  has(ask('berapa pengeluaran november 2026')?.value, '400.000', 'nama bulan + tahun')
}

// ---- rentang waktu & rincian ----
{
  const r = ask('berapa pengeluaran 3 bulan terakhir')
  has(r?.value, '1.200.000', 'total pengeluaran 3 bulan terakhir')
  has(r?.detail, '3 bulan terakhir', 'label rentang dipakai')
  const largest = ask('pengeluaran terbesar 3 bulan terakhir')
  has(largest?.value, '500.000', 'pengeluaran terbesar rentang')
  const cat = ask('kategori terbesar 3 bulan terakhir')
  has(cat?.title, 'Makanan', 'kategori terbesar rentang')
  has(cat?.value, '900.000', 'nominal kategori terbesar rentang')
  has(cat?.detail, '75%', 'persentase kategori rentang')
  const next = ask('berapa pengeluaran bulan ini')
  const follow = askVoice('kalau 3 bulan terakhir?', CTX, NOW, next?.follow)
  has(follow?.value, '1.200.000', 'lanjutan memakai rentang baru')
}
{
  const r = ask('3 kategori terbesar bulan ini')
  check(r?.title === 'Rincian kategori pengeluaran', 'rincian kategori: judul', r?.title)
  has(r?.value, '600.000', 'rincian kategori: total')
  has(r?.detail, 'Makanan', 'rincian kategori: nama')
  has(r?.detail, 'Bensin', 'rincian kategori: kategori kedua')
  has(r?.detail, '500.000', 'rincian kategori: nominal terbesar')
}
{
  const r = ask('rincian pengeluaran per dompet bulan ini')
  check(r?.title === 'Rincian dompet pengeluaran', 'rincian dompet: judul', r?.title)
  has(r?.value, '600.000', 'rincian dompet: total')
  has(r?.detail, 'BCA', 'rincian dompet: BCA')
  has(r?.detail, 'Tunai', 'rincian dompet: Tunai')
  has(r?.detail, '500.000', 'rincian dompet: nominal BCA')
}
{
  const r = ask('pemasukan dan pengeluaran bulan ini')
  check(r?.caption === 'Surplus', 'arus: surplus', r?.caption)
  has(r?.value, '400.000', 'arus: selisih')
  has(r?.detail, '1.000.000', 'arus: pemasukan')
  has(r?.detail, '600.000', 'arus: pengeluaran')
}
{
  const r = ask('tren pengeluaran 3 bulan terakhir')
  check(r?.title === 'Tren pengeluaran', 'tren: judul', r?.title)
  has(r?.value, '1.200.000', 'tren: total')
  has(r?.detail, 'Okt', 'tren: bulan Oktober')
  has(r?.detail, 'Nov', 'tren: bulan November')
  has(r?.detail, 'Des', 'tren: bulan Desember')
  has(r?.detail, '600.000', 'tren: nominal bulan terakhir')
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

// ---- lanjutan percakapan ----
{
  const kopi = {
    ...CTX,
    txs: [
      { kind: 'pengeluaran', amount: 38000, category_id: 'c-makan', occurred_on: '2026-12-12', note: 'Kopi Kenangan' },
      { kind: 'pengeluaran', amount: 22000, category_id: 'c-makan', occurred_on: '2026-12-10', note: 'Kopi susu' },
      { kind: 'pengeluaran', amount: 45000, category_id: 'c-makan', occurred_on: '2026-11-20', note: 'Kopi lama' },
      { kind: 'pengeluaran', amount: 15000, category_id: 'c-bensin', occurred_on: '2026-12-08', note: 'Bensin' },
    ],
  }
  const first = askVoice('transaksi kopi ada berapa bulan ini', kopi, NOW)
  const last = askVoice('kalau bulan lalu', kopi, NOW, first.follow)
  check(last?.value === '1 transaksi', 'lanjutan: ganti periode', last?.value)
  const total = askVoice('totalnya', kopi, NOW, first.follow)
  has(total?.value, '60.000', 'lanjutan: ganti metrik total')
  const largest = askVoice('kalau yang terbesar', kopi, NOW, first.follow)
  has(largest?.value, '38.000', 'lanjutan: ganti metrik terbesar')
  const income = askVoice('kalau pemasukan', kopi, NOW, first.follow)
  check(income?.value === 'Tidak ada', 'lanjutan: ganti jenis', income?.value)
  const full = askVoice('pengeluaran bulan ini berapa', kopi, NOW, first.follow)
  has(full?.value, '75.000', 'pertanyaan utuh tidak ikut kata kunci lama')
}
{
  const b = ask('saldo BCA')
  const tunai = askVoice('kalau tunai', CTX, NOW, b.follow)
  has(tunai?.value, '300.000', 'lanjutan: ganti wallet')
}
{
  const b = ask('sisa anggaran makan berapa')
  const bensin = askVoice('kalau bensin', CTX, NOW, b.follow)
  check(bensin?.value === 'Belum diatur', 'lanjutan: ganti kategori anggaran', bensin?.value)
}
{
  const c = ask('kategori apa yang paling besar bulan ini')
  const past = askVoice('kalau bulan lalu', CTX, NOW, c.follow)
  has(past?.value, '400.000', 'lanjutan: kategori bulan lalu')
}
{
  const b = ask('saldo BCA')
  check(askVoice('berapa saldo Tunai', CTX, NOW, b.follow)?.title === 'Saldo Tunai', 'pertanyaan utuh tidak dianggap lanjutan', null)
  check(askVoice('kopi', CTX, NOW, b.follow) === null, 'kata kunci polos bukan lanjutan', null)
}

// ---- kekayaan & investasi ----
{
  const r = ask('berapa total kekayaan')
  has(r?.value, '3.850.000', 'total kekayaan = saldo + investasi + bersama')
  const net = ask('kekayaan bersih')
  has(net?.value, '3.750.000', 'kekayaan bersih = aset + piutang - hutang')
  has(net?.detail, '200.000', 'detail menyebut piutang')
  const inv = ask('nilai investasi')
  has(inv?.value, '900.000', 'nilai investasi')
  const gain = ask('untung investasi')
  has(gain?.value, '100.000', 'untung investasi')
  check(ask('nilai emas')?.value === 'Belum ada', 'jenis investasi kosong', null)
}

// ---- hutang & piutang ----
{
  has(ask('total hutang')?.value, '300.000', 'total hutang')
  has(ask('total piutang')?.value, '200.000', 'total piutang')
  const who = ask('hutang ke Sari')
  has(who?.value, '300.000', 'hutang per kontak')
  has(who?.title, 'Sari', 'judul menyebut kontak')
  const due = ask('hutang jatuh tempo')
  has(due?.value, '300.000', 'hutang jatuh tempo')
  has(due?.title, 'telat', 'jatuh tempo lewat ditandai')
}

// ---- tujuan tabungan ----
{
  const r = ask('progres tujuan motor')
  has(r?.value, '300.000', 'saldo tujuan')
  has(r?.detail, '30%', 'persentase tujuan')
  has(ask('total tabungan tujuan')?.value, '300.000', 'total tabungan tujuan')
  check(ask('tabungan bersama') === null, 'tabungan bersama bukan tujuan', null)
}

// ---- tujuan tabungan berbasis alokasi ----
{
  /* Tujuan alokasi tidak punya wallet; progresnya `saved`, bukan saldo wallet. */
  const alloc = { ...CTX, goals: [{ id: 'g-2', name: 'Laptop', account_id: null, saved: 750000, target_amount: 3000000 }] }
  const r = askVoice('progres tujuan laptop', alloc, NOW)
  has(r?.value, '750.000', 'saldo tujuan alokasi')
  has(r?.detail, '25%', 'persentase tujuan alokasi')
  has(askVoice('total tabungan tujuan', alloc, NOW)?.value, '750.000', 'total tujuan alokasi')
}

// ---- transaksi berulang ----
{
  const r = ask('tagihan berikutnya')
  has(r?.value, '54.000', 'tagihan berikutnya')
  has(r?.detail, 'Netflix', 'detail tagihan')
  has(ask('total langganan')?.value, '54.000', 'total langganan')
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

// ---- kartu jawaban: batang pembanding dan saran lanjutan ----
{
  const r = ask('pengeluaran bulan ini dibanding bulan lalu')
  check(r?.bars?.length === 2, 'perbandingan punya dua batang', r?.bars)
  check(r?.bars?.[1]?.amount === 600000 && r?.bars?.[0]?.amount === 400000, 'batang: bulan lalu lalu bulan ini', r?.bars)
  check(ask('kategori terbesar')?.bars === undefined, 'jawaban lain tanpa batang')
}
for (const type of ['compare', 'category', 'balance', 'expense', 'budget', 'tx', undefined]) {
  const chips = followChips(type)
  check(chips.length >= 2 && chips.length <= 3, `saran lanjutan ${type ?? 'umum'}: 2–3 chip`, chips.length)
  for (const c of chips) check(ask(c.text)?.value, `chip "${c.label}" (${type ?? 'umum'}) dijawab`, ask(c.text))
}

if (fails) {
  console.log(`\n${fails} gagal`)
  process.exit(1)
}
console.log('\nsemua lulus')
