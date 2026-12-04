/* Uji mikrofon "cari atau catat" tanpa browser dan tanpa Supabase:
   `node tests/test-voice-capture.mjs`.

   Yang dijaga:
   - ucapan TANPA kata perintah tetap jadi pencarian, persis seperti sebelum fitur ini;
   - ucapan dengan kata perintah menghasilkan `prefill` yang cocok dengan bentuk yang dibaca
     form Catat (`AddTransaction`): kind, accountId, toId, categoryId, amount, note, date;
   - nominal terbaca dari bentuk yang biasa dikeluarkan pengenal suara (angka, singkatan,
     kata), dan angka kecil di catatan ("beli 2 kopi") tidak dikira nominal;
   - salah dengar tidak diam-diam jadi transaksi: yang tak lengkap jadi error, bukan tebakan. */

import { parseVoice, parseSpokenAmount, tokenize, findAmount, VOICE_EXAMPLE } from '../src/lib/chat/voiceCapture.js'

let fails = 0
const check = (ok, label, got) => {
  if (ok) console.log(`ok   ${label}`)
  else { fails++; console.log(`FAIL ${label}: ${JSON.stringify(got)}`) }
}
const eq = (a, b, label) => check(JSON.stringify(a) === JSON.stringify(b), label, a)

const T = { id: 'a-tunai', name: 'Tunai', kind: 'tunai' }
const BCA = { id: 'a-bca', name: 'BCA', kind: 'bank' }
const DANA = { id: 'a-dana', name: 'DANA', kind: 'ewallet' }
const OLD = { id: 'a-old', name: 'Mandiri', kind: 'bank', archived_at: '2026-01-01' }
const CATS = [
  { id: 'c-makan', name: 'Makanan', kind: 'pengeluaran' },
  { id: 'c-gaji', name: 'Gaji', kind: 'pemasukan' },
  { id: 'c-bensin', name: 'Bensin', kind: 'pengeluaran' },
]
const CTX = { accounts: [T, BCA, DANA, OLD], categories: CATS }
const DAY = '2026-12-04'
const v = (text, ctx = CTX) => parseVoice(text, ctx, DAY)

// ---- contoh dari permintaan ----
{
  const r = v('tambah pemasukan gaji tunai 2 juta')
  check(r.kind === 'catat', 'contoh bawaan jadi perintah catat', r)
  eq(r.prefill.kind, 'pemasukan', 'jenis pemasukan')
  eq(r.prefill.amount, 2000000, '2 juta = 2000000')
  eq(r.prefill.accountId, 'a-tunai', 'wallet tunai')
  eq(r.prefill.note, 'Gaji', 'catatan tanpa kata wallet/nominal, huruf awal besar')
  eq(r.prefill.categoryId, 'c-gaji', 'kategori Gaji cocok dari catatan')
  check(!('date' in r.prefill), 'tanpa kata tanggal: form memakai hari ini', r.prefill)
  check(r.prefill.hint.includes('tambah pemasukan gaji tunai 2 juta'), 'hint memuat teks yang terdengar', r.prefill.hint)
  eq(v(VOICE_EXAMPLE).prefill, r.prefill, 'VOICE_EXAMPLE sama dengan contoh di atas')
}

// ---- huruf besar, tanda baca, kata pembuka ----
{
  const a = v('Tambah pemasukan gaji tunai 2 juta.')
  const b = v('Tolong catat pemasukan gaji tunai 2 juta!')
  eq(a.prefill.amount, 2000000, 'huruf besar + titik di akhir')
  eq(b.prefill.amount, 2000000, '"tolong" di depan perintah')
  eq(a.prefill.note, b.prefill.note, 'catatan sama')
}

// ---- pengeluaran, wallet di mana pun, kata sambung ----
{
  const r = v('catat pengeluaran makan siang 25 ribu dana')
  eq(r.prefill.kind, 'pengeluaran', 'jenis pengeluaran')
  eq(r.prefill.amount, 25000, '25 ribu')
  eq(r.prefill.accountId, 'a-dana', 'wallet dana')
  eq(r.prefill.note, 'Makan siang', 'catatan')
  const p = v('catat pengeluaran bensin seratus lima puluh ribu pakai dana')
  eq(p.prefill.amount, 150000, 'seratus lima puluh ribu')
  eq(p.prefill.accountId, 'a-dana', 'wallet setelah "pakai"')
  eq(p.prefill.note, 'Bensin', '"pakai" dibuang dari catatan')
  eq(p.prefill.categoryId, 'c-bensin', 'kategori Bensin')
  const q = v('tambah pengeluaran 30 ribu untuk makan siang di bca')
  eq(q.prefill.accountId, 'a-bca', 'nominal di depan, wallet di belakang')
  eq(q.prefill.note, 'Makan siang', '"untuk" di depan dan "di" di belakang dibuang dari catatan')
}

// ---- wallet tidak disebut: urutan bawaan ----
{
  const last = v('catat pengeluaran parkir 5 ribu', { ...CTX, lastAccountId: 'a-bca' })
  eq(last.prefill.accountId, 'a-bca', 'tanpa wallet: wallet transaksi terakhir')
  const none = v('catat pengeluaran parkir 5 ribu')
  eq(none.prefill.accountId, 'a-tunai', 'tanpa wallet dan tanpa riwayat: Tunai')
  const arch = v('catat pengeluaran parkir 5 ribu', { ...CTX, lastAccountId: 'a-old' })
  eq(arch.prefill.accountId, 'a-tunai', 'wallet terakhir yang diarsipkan tidak dipakai')
  const only = v('catat pengeluaran parkir 5 ribu', { accounts: [BCA], categories: [] })
  eq(only.prefill.accountId, 'a-bca', 'tanpa Tunai: wallet pertama')
}

// ---- bentuk nominal ----
eq(parseSpokenAmount('2 juta'), 2000000, '2 juta')
eq(parseSpokenAmount('2,5 juta'), 2500000, '2,5 juta')
eq(parseSpokenAmount('2.5 juta'), 2500000, '2.5 juta (titik desimal)')
eq(parseSpokenAmount('Rp2.000.000'), 2000000, 'Rp2.000.000 menempel')
eq(parseSpokenAmount('Rp 2.000.000'), 2000000, 'Rp 2.000.000 terpisah')
eq(parseSpokenAmount('2.000.000 rupiah'), 2000000, 'kata "rupiah" di belakang')
eq(parseSpokenAmount('2jt'), 2000000, '2jt menempel')
eq(parseSpokenAmount('25rb'), 25000, '25rb menempel')
eq(parseSpokenAmount('100k'), 100000, '100k')
eq(parseSpokenAmount('25.000'), 25000, '25.000')
eq(parseSpokenAmount('15000'), 15000, '15000 telanjang')
eq(parseSpokenAmount('2 juta 500 ribu'), 2500000, '2 juta 500 ribu')
eq(parseSpokenAmount('dua juta lima ratus ribu'), 2500000, 'dua juta lima ratus ribu')
eq(parseSpokenAmount('dua puluh lima ribu'), 25000, 'dua puluh lima ribu')
eq(parseSpokenAmount('seratus dua puluh lima ribu'), 125000, 'seratus dua puluh lima ribu')
eq(parseSpokenAmount('lima belas ribu'), 15000, 'lima belas ribu')
eq(parseSpokenAmount('dua belas ribu'), 12000, 'dua belas ribu')
eq(parseSpokenAmount('sebelas ribu'), 11000, 'sebelas ribu')
eq(parseSpokenAmount('sepuluh ribu'), 10000, 'sepuluh ribu')
eq(parseSpokenAmount('seribu lima ratus'), 1500, 'seribu lima ratus')
eq(parseSpokenAmount('seribu'), 1000, 'seribu')
eq(parseSpokenAmount('sejuta'), 1000000, 'sejuta')
eq(parseSpokenAmount('setengah juta'), 500000, 'setengah juta')
eq(parseSpokenAmount('dua setengah juta'), 2500000, 'dua setengah juta')
eq(parseSpokenAmount('tiga ratus ribu'), 300000, 'tiga ratus ribu')
eq(parseSpokenAmount('satu miliar'), 1000000000, 'satu miliar')
eq(parseSpokenAmount('seratus'), 100, 'seratus (batas bawah)')
eq(parseSpokenAmount('ribu'), null, 'satuan tanpa angka bukan nominal')
eq(parseSpokenAmount('dua'), null, 'angka kecil bukan nominal')
eq(parseSpokenAmount('50'), null, '50 telanjang bukan nominal')
eq(parseSpokenAmount('makan siang'), null, 'tanpa angka')
eq(parseSpokenAmount(''), null, 'kosong')

// ---- angka kecil di catatan tidak dikira nominal ----
{
  const r = v('catat pengeluaran beli 2 kopi 50 ribu')
  eq(r.prefill.amount, 50000, 'nominal = deret terbesar')
  eq(r.prefill.note, 'Beli 2 kopi', 'angka kecil tetap di catatan')
  const s = v('catat pengeluaran makan satu porsi dua puluh ribu')
  eq(s.prefill.amount, 20000, '"satu" di catatan tidak mengganggu')
  eq(s.prefill.note, 'Makan satu porsi', 'kata bilangan kecil tetap di catatan')
}

// ---- tokenizer ----
eq(tokenize('Rp2.000.000,'), ['rp', '2.000.000'], 'tokenize: Rp menempel + koma akhir')
eq(tokenize('"2jt"'), ['2', 'jt'], 'tokenize: tanda kutip + singkatan menempel')
eq(tokenize('  a   b '), ['a', 'b'], 'tokenize: spasi ganda')
eq(findAmount(tokenize('gaji 2 juta')), { start: 1, end: 3, value: 2000000 }, 'findAmount: posisi deret')

// ---- pindah antar wallet ----
{
  const r = v('catat pindah 50 ribu dari tunai ke dana')
  check(r.kind === 'catat', 'transfer terbaca', r)
  eq(r.prefill.kind, 'transfer', 'jenis transfer')
  eq(r.prefill.amount, 50000, 'nominal transfer')
  eq(r.prefill.accountId, 'a-tunai', 'wallet asal')
  eq(r.prefill.toId, 'a-dana', 'wallet tujuan')
  eq(r.prefill.categoryId, '', 'transfer tanpa kategori')
  const k = v('tambah transfer 1 juta dari bca ke tunai kemarin')
  eq(k.prefill.amount, 1000000, 'transfer 1 juta')
  eq(k.prefill.accountId, 'a-bca', 'asal bca')
  eq(k.prefill.toId, 'a-tunai', 'tujuan tunai')
  eq(k.prefill.date, '2026-12-03', '"kemarin" = sehari sebelum hari ini')
  const p = v('catat pindahkan lima puluh ribu tunai ke dana')
  eq(p.prefill.amount, 50000, '"pindahkan" + nominal kata')
  eq(p.prefill.toId, 'a-dana', 'tujuan tanpa kata "dari"')
}

// ---- tanggal ----
{
  const a = v('catat pengeluaran bensin 20 ribu kemarin')
  eq(a.prefill.date, '2026-12-03', 'kemarin')
  eq(a.prefill.note, 'Bensin', '"kemarin" dibuang dari catatan')
  const b = v('catat pengeluaran bensin 20 ribu hari ini')
  check(!('date' in b.prefill), '"hari ini" tidak mengisi tanggal', b.prefill)
  eq(b.prefill.note, 'Bensin', '"hari ini" dibuang dari catatan')
  const c = parseVoice('catat pengeluaran bensin 20 ribu kemarin', CTX, '2026-03-01')
  eq(c.prefill.date, '2026-02-28', 'kemarin melewati batas bulan')
  const d = parseVoice('catat pengeluaran bensin 20 ribu kemarin', CTX, '2027-01-01')
  eq(d.prefill.date, '2026-12-31', 'kemarin melewati batas tahun')
  const e = parseVoice('catat pengeluaran bensin 20 ribu kemarin', CTX, '')
  check(!('date' in e.prefill), 'tanpa tanggal hari ini: tidak mengarang tanggal', e.prefill)
}

// ---- tanggal luwes (fase 4) ----
{
  const a = v('catat pengeluaran bensin 20 ribu kemarin lusa')
  eq(a.prefill.date, '2026-12-02', 'kemarin lusa = dua hari lalu')
  eq(a.prefill.note, 'Bensin', '"kemarin lusa" dibuang dari catatan')

  eq(v('catat pengeluaran bensin 20 ribu tanggal 12').prefill.date, '2026-11-12', 'tanggal 12 yang belum lewat = bulan lalu')
  eq(v('catat pengeluaran bensin 20 ribu tanggal 4').prefill.note, 'Bensin', 'tanggal hari ini dibuang dari catatan')
  check(!('date' in v('catat pengeluaran bensin 20 ribu tanggal 4').prefill), 'tanggal hari ini tidak mengisi tanggal')
  eq(v('catat pengeluaran bensin 20 ribu tanggal 31').prefill.date, '2026-10-31', 'tanggal 31 melewati bulan yang lebih pendek')
  eq(v('catat pengeluaran bensin 20 ribu 12 desember').prefill.date, '2026-12-12', 'bulan disebut: tahun berjalan')
  eq(v('catat pengeluaran bensin 20 ribu 1 des 2025').prefill.date, '2025-12-01', 'bulan + tahun')
  eq(v('catat pengeluaran bensin 20 ribu 12/11/2026').prefill.date, '2026-11-12', 'tanggal angka')
  eq(v('catat pengeluaran bensin 20 ribu tanggal 12').prefill.note, 'Bensin', 'frasa tanggal dibuang dari catatan')

  const r = v('catat pengeluaran bensin 20 ribu minggu lalu')
  check(r.kind === 'error' && r.code === 'date', 'rentang minggu ditolak, bukan jadi catatan', r)
  check(/Sebut satu tanggal/.test(r.error ?? ''), 'pesan menjelaskan caranya', r?.error)
  check(v('catat pengeluaran bensin 20 ribu bulan lalu').kind === 'error', 'rentang bulan ditolak', v('catat pengeluaran bensin 20 ribu bulan lalu'))
  check(v('catat pengeluaran bensin 20 ribu bulan desember').kind === 'error', 'bulan tanpa tanggal ditolak', v('catat pengeluaran bensin 20 ribu bulan desember'))
}

// ---- kata perintah lain + sisipan ----
{
  eq(v('masukkan pemasukan bonus 1 juta bca').prefill.amount, 1000000, '"masukkan"')
  eq(v('tambah transaksi baru pengeluaran parkir 2 ribu').prefill.kind, 'pengeluaran', '"transaksi baru" disisipkan')
  eq(v('catat satu pengeluaran parkir 2 ribu').prefill.amount, 2000, '"satu" sebelum jenis dibuang')
  eq(v('catat satu juta pemasukan bonus').prefill.amount, 1000000, '"satu juta" tetap nominal')
  eq(v('tambah pendapatan freelance 3 juta bca').prefill.kind, 'pemasukan', '"pendapatan" = pemasukan')
}

// ---- BUKAN perintah: tetap jadi pencarian, teks utuh ----
for (const q of ['makan siang', 'pengeluaran bulan lalu', 'gaji', 'transfer ke dana', '', 'constructor', 'BBCA', '50000']) {
  const r = v(q)
  check(r.kind === 'search' && r.query === q, `pencarian: "${q}"`, r)
}
eq(v('  makan siang  ').query, 'makan siang', 'pencarian dipangkas spasinya')
eq(v('cari transaksi tanggal 12').query, 'tanggal 12', '"cari transaksi" di awal dibuang, maksudnya tetap')
eq(v('Cari transaksi pada tanggal 12 Desember.').query, 'tanggal 12 Desember.', '"pada" ikut dibuang')
eq(v('cari BBCA').query, 'BBCA', '"cari" saja dibuang')
eq(v('cari transaksi').query, '', 'hanya kata perintah: kolom kosong, bukan mencari "cari transaksi"')

// ---- asisten suara: pertanyaan dan nominal diucapkan ----
eq(v('cari transaksi 20juta').query, '20000000', '"20juta" jadi angka utuh')
eq(v('cari transaksi dua puluh juta').query, '20000000', '"dua puluh juta" jadi angka utuh')
eq(v('pemasukan 2 juta').query, 'pemasukan 2000000', 'nominal bersatuan jadi angka, kata lain tetap')
eq(v('bensin 20 ribu').query, 'bensin 20000', '"20 ribu" jadi 20000')
eq(v('cari transaksi Rp2.000.000').query, '2.000.000', '"Rp" dibuang')
eq(v('apa ada transaksi hari ini').query, 'hari ini', 'pertanyaan "apa ada transaksi hari ini" → hari ini')
eq(v('ada transaksi kemarin nggak').query, 'kemarin', 'penutup "nggak" dibuang')
eq(v('hari ini ada transaksi apa saja').query, 'hari ini', 'kata tanya di tengah/akhir dibuang')
eq(v('cari transaksi bulan 12 2026').query, 'bulan 12 2026', 'bulan dan tahun tidak digabung jadi nominal')
eq(v('cari transaksi tanggal 12').query, 'tanggal 12', 'tanggal polos tidak dikira nominal')

// ---- pindah saldo tanpa kata "catat" ----
{
  const ctx = { accounts: [T, { id: 'a-bri', name: 'BRI', kind: 'bank' }, BCA, DANA], categories: CATS }
  const t = (text) => parseVoice(text, ctx, DAY)
  for (const q of ['transfer saldo bri ke bca 5 juta', 'pindah saldo bri ke bca 5 juta', 'pindahkan 5 juta dari bri ke bca', 'tf bri ke bca 5 juta',
    'transfer dari bri ke bca 5 juta', 'Tolong pindahkan saldo dari BRI ke BCA 5 juta.', 'catat transfer saldo bri ke bca 5 juta']) {
    const r = t(q)
    check(r.kind === 'catat' && r.prefill.kind === 'transfer' && r.prefill.accountId === 'a-bri' && r.prefill.toId === 'a-bca' && r.prefill.amount === 5000000,
      `pindah tanpa \"catat\": ${q}`, r)
    check(r.kind !== 'catat' || r.prefill.note === '', `kata \"saldo\" tidak jadi catatan: ${q}`, r.prefill?.note)
  }
  const s1 = t('transfer ke dana'); check(s1.kind === 'search' && s1.query === 'transfer ke dana', 'tanpa nominal: tetap pencarian', s1)
  const s2 = t('transfer bulan lalu'); check(s2.kind === 'search', 'tanpa "ke": tetap pencarian', s2)
  const e = t('pindah saldo bri ke bni 5 juta'); check(e.kind === 'error' && e.code === 'wallet_unknown', 'wallet tujuan tak dikenal: error, bukan tebakan', e)
  const e2 = t('pindah saldo bri ke bri 5 juta'); check(e2.kind === 'error' && e2.code === 'same_wallet', 'asal = tujuan: error', e2)
}

// ---- asisten suara: batas nominal dan pertanyaan total ----
eq(v('di atas 1 juta').query, 'di atas 1000000', '\"di atas\" di awal tidak dibuang')
eq(v('cari transaksi kurang dari 50 ribu').query, 'kurang dari 50000', 'kurang dari 50 ribu')
eq(v('berapa pengeluaran bulan ini').query, 'pengeluaran bulan ini', '\"berapa\" dibuang, maksud tetap')
eq(v('total pemasukan bulan lalu').query, 'pemasukan bulan lalu', '\"total\" dibuang')

// ---- kategori dari nama yang diucapkan ----
{
  const C = [...CATS, { id: 'c-mm', name: 'Makan & Minum', kind: 'pengeluaran' }, { id: 'c-tag', name: 'Tagihan & Utilitas', kind: 'pengeluaran' },
    { id: 'c-old', name: 'Hiburan', kind: 'pengeluaran', archived_at: '2026-01-01' }]
  const ctx = { accounts: [T, BCA], categories: C.filter((c) => c.id !== 'c-makan') }
  const p = (t) => parseVoice(t, ctx, DAY)
  eq(p('catat pengeluaran 5000 tunai makan dan minum').prefill.categoryId, 'c-mm', '"makan dan minum" cocok dengan "Makan & Minum"')
  eq(p('catat pengeluaran 5000 tunai makan minum').prefill.categoryId, 'c-mm', 'tanpa "dan" juga cocok')
  eq(p('catat pengeluaran 5000 tunai minum dan makan').prefill.categoryId, 'c-mm', 'urutan kata bebas')
  eq(p('catat pengeluaran 5000 tunai makan siang').prefill.categoryId, 'c-mm', 'sebagian nama, hanya satu kategori cocok: terisi')
  eq(p('catat pengeluaran 20 ribu tagihan listrik').prefill.categoryId, 'c-tag', '"tagihan" ~ "Tagihan & Utilitas"')
  eq(p('catat pengeluaran 20 ribu parkir').prefill.categoryId, '', 'tak ada yang cocok: kosong, tidak menebak')
  eq(p('catat pengeluaran 20 ribu bensin').prefill.categoryId, 'c-bensin', 'nama utuh tetap cocok')
  eq(p('catat pengeluaran 20 ribu hiburan').prefill.categoryId, '', 'kategori yang diarsipkan dilewati')
  eq(p('catat pemasukan 20 ribu makan dan minum').prefill.categoryId, '', 'jenis beda (pemasukan) tidak memakai kategori pengeluaran')
  const dua = { accounts: [T], categories: [{ id: 'x1', name: 'Makan & Minum', kind: 'pengeluaran' }, { id: 'x2', name: 'Makan di Luar', kind: 'pengeluaran' }] }
  eq(parseVoice('catat pengeluaran 5000 tunai makan siang', dua, DAY).prefill.categoryId, '', 'dua kategori sebagian cocok: tidak memilih salah satu')
  eq(parseVoice('catat pengeluaran 5000 tunai makan dan minum', dua, DAY).prefill.categoryId, 'x1', 'nama utuh menang atas yang sebagian')
}

// ---- tak lengkap/ditolak: error, bukan tebakan ----
{
  const a = v('tambah gaji tunai 2 juta')
  check(a.kind === 'error' && a.code === 'kind', 'tanpa jenis: error', a)
  check(a.error.includes('pemasukan') && a.error.includes('tambah gaji tunai 2 juta'), 'pesan menyebut pilihan + teks yang terdengar', a.error)
  const b = v('tambah pemasukan gaji tunai')
  check(b.kind === 'error' && b.code === 'amount', 'tanpa nominal: error', b)
  const c = v('catat pengeluaran parkir dua')
  check(c.kind === 'error' && c.code === 'amount', 'angka kecil saja: error nominal', c)
  const d = v('tambah pemasukan gaji bni 2 juta')
  check(d.kind === 'error' && d.code === 'wallet_unknown', 'wallet dikenal tapi tak ada: ditolak, tidak dialihkan', d)
  const e = v('catat pindah 50 ribu tunai')
  check(e.kind === 'error' && e.code === 'transfer_format', 'pindah tanpa tujuan: error', e)
  check(e.error.includes('dari tunai ke dana') && !e.error.includes('>'), 'pesan pindah memakai bahasa ucapan, bukan sintaks bot', e.error)
  const f = v('catat pindah 50 ribu dari tunai ke tunai')
  check(f.kind === 'error' && f.code === 'same_wallet', 'asal = tujuan: error', f)
  const g = v('tambah pemasukan gaji 2 juta', { accounts: [], categories: [] })
  check(g.kind === 'error' && g.code === 'no_accounts', 'belum punya wallet: error', g)
  const h = v('tambah pemasukan gaji 5 miliar')
  check(h.kind === 'error' && h.code === 'too_large', 'melebihi batas nominal: error', h)
  const i = v('tambah')
  check(i.kind === 'error', 'perintah saja: error', i)
}

// ---- teks panjang dipotong di pesan ----
{
  const long = 'tambah gaji ' + 'x'.repeat(200)
  const r = v(long)
  check(r.kind === 'error' && r.error.length < 260, 'teks terdengar dipotong di pesan error', r.error.length)
}

console.log(fails ? `\n${fails} GAGAL` : '\nSemua lolos')
process.exit(fails ? 1 : 0)
