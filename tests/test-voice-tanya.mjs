/* Uji Tanya AI tanpa browser dan tanpa jaringan: `node tests/test-voice-tanya.mjs`.

   Yang dijaga:
   - rencana dari AI diperiksa ketat (id karangan, alat asing, angka karangan di `paham` ditolak);
   - alat `transaksi` dan `rekap` menghitung dari data lokal, bukan dari AI;
   - kasus nyata: setelah "transaksi terbesar bulan kemarin", "itu beneran terbesar atau ada yang
     lain lagi" menampilkan tiga teratas dengan jawaban ya/bukan, dan kata "beneran" tidak membuat
     hasilnya "tidak ada";
   - gagal/timeout/offline menghasilkan null supaya jalur lama yang dipakai. */

import { askVoice } from '../src/lib/chat/voiceAsk.js'
import { askTanya, historyFor, parsePlan, pushTurn, readTanya, runPlan, usesTanya } from '../src/lib/chat/voiceTanya.js'

let fails = 0
const check = (ok, label, got) => {
  if (ok) console.log(`ok   ${label}`)
  else { fails++; console.log(`FAIL ${label}: ${JSON.stringify(got)}`) }
}
const has = (s, part, label) => check(String(s ?? '').includes(part), label, s)

const NOW = new Date(2026, 11, 10, 10, 0, 0) // 10 Des 2026, siklus = bulan kalender
const accounts = [
  { id: 'a-bca', name: 'BCA', kind: 'bank' },
  { id: 'a-tunai', name: 'Tunai', kind: 'tunai' },
  { id: 'a-old', name: 'Mandiri', kind: 'bank', archived_at: '2026-01-01' },
]
const categories = [
  { id: 'c-makan', name: 'Makan', kind: 'pengeluaran' },
  { id: 'c-sewa', name: 'Sewa', kind: 'pengeluaran' },
  { id: 'c-gaji', name: 'Gaji', kind: 'pemasukan' },
]
const tx = (id, kind, amount, note, on, extra = {}) => ({ id, kind, amount, note, occurred_on: on, account_id: 'a-bca', category_id: extra.c ?? null, created_at: `${on}T08:00:00Z`, ...extra })
const txs = [
  tx('t1', 'pengeluaran', 1500000, 'Bayar kos', '2026-11-03', { c: 'c-sewa' }),
  tx('t2', 'pengeluaran', 450000, 'Belanja bulanan', '2026-11-08', { c: 'c-makan' }),
  tx('t3', 'pengeluaran', 120000, 'Kopi dan roti', '2026-11-12', { c: 'c-makan', account_id: 'a-tunai' }),
  tx('t4', 'pengeluaran', 85000, 'Kopi', '2026-11-20', { c: 'c-makan' }),
  tx('t5', 'pemasukan', 5000000, 'Gaji November', '2026-11-25', { c: 'c-gaji' }),
  tx('t6', 'transfer', 900000, 'Pindah saldo', '2026-11-26', { to_account_id: 'a-tunai' }),
  tx('t7', 'pengeluaran', 60000, 'Parkir', '2026-12-02'),
  tx('t8', 'pengeluaran', 2500000, 'Bayar kos', '2026-10-03', { c: 'c-sewa' }),
]
const ctx = { accounts, categories, txs, payday: 1 }
const plan = (extra) => parsePlan({ jenis: 'tanya', alat: 'transaksi', ...extra }, { accounts, categories, text: 'x', history: [] })
const run = (extra, prev = null) => runPlan(plan(extra), ctx, NOW, prev)

/* ---- pemeriksaan rencana ---- */
check(parsePlan(null) === null, 'null ditolak')
check(parsePlan({ jenis: 'tanya', alat: 'hapus_semua' }) === null, 'alat asing ditolak')
check(plan({ wallet_id: 'a-karangan' }) === null, 'id wallet karangan menggagalkan rencana')
check(plan({ wallet_id: 'a-old' }) === null, 'wallet arsip tidak boleh')
check(plan({ kategori_id: 'c-karangan' }) === null, 'id kategori karangan menggagalkan rencana')
check(plan({ wallet_id: 'a-bca' })?.wallet === 'a-bca', 'id wallet sah diterima')
check(plan({ tampil: 99 }).tampil === 10 && plan({ tampil: 0 }).tampil === 1, 'tampil dibatasi 1–10')
check(plan({ dari: '2026-13-40', sampai: '2026-12-01' }).dari === null, 'tanggal tidak sah dibuang')
check(plan({ dari: '2026-12-05', sampai: '2026-12-01' }).sampai === null, 'rentang terbalik dibuang')
check(plan({ urut: 'asal' }).urut === null, 'urutan asing dibuang')
check(plan({ paham: 'transaksi 999 terbesar' }).paham === '', 'angka karangan di paham dibuang')
check(plan({ kata: 'di yang' }).kata === null, 'kata sambung dibuang dari rencana')
check(plan({ kata: 'kopi di' }).kata === 'kopi', 'kata sambung di tepi dibuang, isi tetap')
check(plan({ paham: '3 transaksi terbesar bulan lalu', tampil: 3 }).paham !== '', 'angka dari tampil boleh di paham')
check(parsePlan({ jenis: 'tanya_balik', pertanyaan: 'Yang mana?' }).pertanyaan === 'Yang mana?', 'tanya_balik diterima')
check(parsePlan({ jenis: 'tanya_balik', pertanyaan: '  ' }) === null, 'tanya_balik kosong ditolak')

/* ---- kasus nyata: lanjutan "itu beneran terbesar?" ---- */
const first = askVoice('transaksi terbesar bulan kemarin', ctx, NOW)
has(first.value, '5.000.000', 'jawaban pertama (parser lokal) terbesar bulan lalu: gaji 5 juta')
check(first.follow.topId === 't5', 'jawaban terbesar mencatat id teratas', first.follow)

const cek = run({ periode: 'bulan lalu', urut: 'terbesar', tampil: 3, cek: true, paham: '3 transaksi terbesar bulan lalu' }, first.follow)
has(cek.speak, 'Ya, itu yang terbesar.', 'dijawab "Ya" bila id teratas sama')
check(cek.rows.length === 3 && cek.rows[0].id === 't5', 'tiga transaksi terbesar bulan lalu', cek.rows?.map((r) => r.id))
check(cek.rows.map((r) => r.id).join() === 't5,t1,t2', 'urut menurun nominal, transfer tidak ikut', cek.rows?.map((r) => r.id))
check(cek.rows[0].type === 'pemasukan', 'baris membawa `type` untuk TxRow')
check(cek.understood === '3 transaksi terbesar bulan lalu', 'kalimat pemahaman ikut tampil')
has(cek.brief, 'dari 5 transaksi', 'ringkasan untuk giliran berikutnya memuat jumlah total')

const bukan = run({ periode: 'bulan lalu', urut: 'terbesar', tampil: 3, cek: true }, { ...first.follow, topId: 't2' })
has(bukan.speak, 'Bukan, yang terbesar ternyata', 'dijawab "Bukan" bila id berbeda')
const bedaPeriode = run({ periode: 'bulan ini', urut: 'terbesar', tampil: 3, cek: true }, first.follow)
check(!/^(Ya|Bukan)/.test(bedaPeriode.speak), 'tanpa saringan yang sama tidak ada vonis ya/bukan', bedaPeriode.speak)

/* kata "beneran" bukan nama transaksi */
const beneran = run({ periode: 'bulan lalu', urut: 'terbesar', kata: 'beneran' })
has(beneran.value, '5.000.000', 'kata yang tak ada di catatan dibuang, hasil tetap ada')
has(beneran.detail, 'tidak ada di catatanmu', 'pengguna diberi tahu kata itu diabaikan')
const kopi = run({ periode: 'bulan lalu', hitung: 'total', kata: 'kopi', tipe: 'pengeluaran' })
has(kopi.value, '205.000', 'kata kunci yang ada tetap dipakai (kopi = 120.000 + 85.000)')
check(!/tidak ada di catatanmu/.test(kopi.detail), 'kata yang ada tidak ditandai', kopi.detail)

/* ---- alat transaksi ---- */
has(run({ periode: 'bulan lalu', hitung: 'jumlah' }).value, '5 transaksi', 'jumlah transaksi bulan lalu (transfer ikut sebagai transaksi)')
has(run({ periode: 'bulan lalu', hitung: 'total', tipe: 'pengeluaran' }).value, '2.155.000', 'total pengeluaran bulan lalu')
has(run({ periode: 'bulan lalu', hitung: 'rata', tipe: 'pengeluaran' }).value, '538.750', 'rata-rata pengeluaran bulan lalu')
has(run({ periode: 'bulan lalu', urut: 'terkecil', tipe: 'pengeluaran' }).value, '85.000', 'pengeluaran terkecil')
has(run({ periode: 'bulan lalu', urut: 'terbesar', tipe: 'pengeluaran', lewati: 1 }).title, 'ke-2', 'yang kedua terbesar')
has(run({ periode: 'bulan lalu', urut: 'terbesar', tipe: 'pengeluaran', lewati: 1 }).value, '450.000', 'nilai yang kedua terbesar')
has(run({ urut: 'terbaru' }).value, '60.000', 'transaksi terakhir (semua waktu)')
has(run({ periode: 'bulan lalu', wallet_id: 'a-tunai', hitung: 'total', tipe: 'pengeluaran' }).value, '120.000', 'saringan wallet')
has(run({ periode: 'bulan lalu', kategori_id: 'c-makan', hitung: 'total' }).value, '655.000', 'saringan kategori')
has(run({ periode: 'bulan lalu', min: 400000, tipe: 'pengeluaran', tampil: 5 }).title, '2 pengeluaran', 'batas nominal minimum')
has(run({ dari: '2026-11-01', sampai: '2026-11-10', hitung: 'jumlah' }).value, '2 transaksi', 'rentang tanggal dari AI dipakai bila frasa tak ada')
has(run({ periode: 'november', dari: '2025-11-01', sampai: '2025-11-30', hitung: 'total', tipe: 'pengeluaran' }).value, 'Tidak ada', 'tanggal dari AI menang untuk tahun yang dimaksud')
has(run({ periode: 'bulan lalu', dari: '2020-01-01', sampai: '2020-01-31', hitung: 'total', tipe: 'pengeluaran' }).value, '2.155.000', 'frasa siklus gajian tetap milik lokal')
has(run({ periode: 'bulan lalu', kata: 'tidakadasama', hitung: 'jumlah' }).value, '5 transaksi', 'semua kata asing → tanpa kata kunci, bukan "tidak ada"')
has(run({ periode: 'bulan ini', tipe: 'pemasukan' }).value, 'Tidak ada', 'kosong dijawab jujur')
has(run({ periode: 'november', hitung: 'total', tipe: 'pengeluaran' }).value, '2.155.000', 'nama bulan tanpa kata "bulan" dibaca sebagai periode')
has(run({ periode: 'november 2026', hitung: 'total', tipe: 'pengeluaran' }).value, '2.155.000', 'nama bulan + tahun')
has(run({ periode: 'bulan 11', hitung: 'total', tipe: 'pengeluaran' }).value, '2.155.000', 'bulan bernomor')
has(run({ periode: 'november', hitung: 'jumlah', kata: 'di' }).value, '5 transaksi', 'kata sambung AI tidak mengosongkan hasil')
const aneh = run({ periode: 'zzz qqq' })
check(aneh?.value !== 'Maksudmu?', 'periode tak terbaca tetap dijawab, bukan pertanyaan balik', aneh)
has(aneh?.detail, 'semua waktu', 'periode tak terbaca jatuh ke semua waktu', aneh?.detail)
has(aneh?.detail, 'belum kupahami', 'pengguna diberi tahu periodenya diabaikan', aneh?.detail)

/* ---- alat rekap ---- */
const rk = runPlan(parsePlan({ jenis: 'tanya', alat: 'rekap', periode: 'bulan lalu', per: 'kategori' }, { accounts, categories }), ctx, NOW)
check(rk.bars.map((b) => b.label).join() === 'Sewa,Makan', 'rekap per kategori urut terbesar', rk.bars)
has(rk.value, '2.155.000', 'rekap: total pengeluaran')
const rb = runPlan(parsePlan({ jenis: 'tanya', alat: 'rekap', per: 'bulan', ukuran: 'total', tipe: 'pengeluaran' }, { accounts, categories }), ctx, NOW)
check(rb.bars[0].label === 'Desember 2026', 'rekap per bulan: terbaru dulu', rb.bars)
const rj = runPlan(parsePlan({ jenis: 'tanya', alat: 'rekap', per: 'wallet', ukuran: 'jumlah', periode: 'bulan lalu' }, { accounts, categories }), ctx, NOW)
check(rj.bars[0].label === 'BCA' && rj.bars[0].text === '3×', 'rekap per wallet dengan jumlah', rj.bars)

/* ---- alat laporan tahunan ---- */
check(parsePlan({ jenis: 'tanya', alat: 'laporan', tahun: 2026 }, { accounts, categories })?.tahun === 2026, 'alat laporan menerima tahun')
check(parsePlan({ jenis: 'tanya', alat: 'laporan', tahun: 'x' }, { accounts, categories })?.tahun === null, 'tahun tidak sah dibuang')
const lap = runPlan(parsePlan({ jenis: 'tanya', alat: 'laporan', tahun: 2026 }, { accounts, categories }), ctx, NOW)
has(lap.title, '2026', 'laporan tahunan memakai tahun yang diminta')
has(lap.value, '4.715.000', 'total pengeluaran setahun (Oktober, November, Desember)')
check(lap.bars?.[0]?.label === 'Sewa' && lap.bars[0].strong, 'kategori terbesar jadi batang utama', lap.bars)
has(lap.detail, 'Sewa', 'rincian menyebut kategori terbesar')
has(lap.speak, 'Oktober', 'ucapan menyebut bulan paling boros')
const kosong = runPlan(parsePlan({ jenis: 'tanya', alat: 'laporan', tahun: 2024 }, { accounts, categories }), ctx, NOW)
check(kosong.value === 'Belum ada', 'tahun tanpa transaksi dijawab jujur', kosong)

/* ---- tanya balik ---- */
check(runPlan({ jenis: 'tanya_balik', pertanyaan: 'Transaksi yang mana?' }, ctx, NOW).value === 'Maksudmu?', 'tanya_balik jadi kartu')

/* ---- riwayat ---- */
let turns = []
const t0 = 1_000_000
turns = pushTurn(turns, { ...first, asked: 'transaksi terbesar bulan kemarin', speak: 'x' }, t0)
turns = pushTurn(turns, { ...cek, asked: 'itu beneran terbesar', speak: 'y' }, t0 + 20_000)
check(historyFor(turns, t0 + 30_000).length === 2, 'dua giliran nyambung')
check(historyFor(turns, t0 + 20_000 + 6 * 60_000).length === 0, 'lewat 5 menit tidak dibawa')
check(historyFor(turns, t0 + 30_000)[1].plan.urut === 'terbesar', 'rencana giliran sebelumnya ikut dibawa')
let many = []
for (let i = 0; i < 9; i += 1) many = pushTurn(many, { speak: 's', title: `j${i}` }, t0 + i)
check(many.length === 5, 'riwayat maksimal 5 giliran')
check(pushTurn(turns, turns[1].ref, t0 + 40_000).length === 2, 'jawaban yang sama tidak dicatat dua kali')

/* ---- pembacaan keluaran AI ---- */
const hist = historyFor(turns, t0 + 30_000)
const rd = readTanya({ jenis: 'tanya', alat: 'transaksi', urut: 'terbesar' }, { text: 'itu beneran terbesar', accounts, categories, history: hist })
check(rd?.plan?.urut === 'terbesar', 'rencana sah dibaca')
const kal = readTanya({ jenis: 'kalimat', text: 'saldo bca', uses_context: false }, { text: 'eh saldo bca dong', accounts, categories })
check(kal?.rapi?.text === 'saldo bca', 'jenis kalimat → jalur lama', kal)
check(readTanya({ jenis: 'kalimat', text: 'beli kopi 25000' }, { text: 'beli kopi' }) === null, 'kalimat dengan angka karangan ditolak')
check(readTanya({ text: 'saldo bca' }, { text: 'saldo bca dong' })?.rapi?.text === 'saldo bca', 'bentuk lama {text} tetap diterima')
check(readTanya({ jenis: 'tanya', alat: 'transaksi', wallet_id: 'x' }, { text: 'a', accounts, categories }) === null, 'rencana rusak tidak jatuh ke jalur kalimat')
check(readTanya('bukan objek', {}) === null && readTanya(null, {}) === null, 'sampah → null')

/* ---- jaringan ---- */
check(await askTanya('a b c', { accounts, categories, txs }, async () => { throw new Error('offline') }) === null, 'error jaringan → null')
const t1 = Date.now()
check(await askTanya('a b c', { accounts, categories, txs }, () => new Promise(() => {}), 60) === null, 'timeout → null')
check(Date.now() - t1 < 500, 'timeout tidak menggantung')
let sent
await askTanya('itu beneran terbesar', { turns, accounts, categories, txs }, async (b) => { sent = b; return {} })
check(sent.mode === 'tanya' && sent.text === 'itu beneran terbesar', 'mode dan teks terkirim')
check(!sent.wallets.some((w) => w.id === 'a-old'), 'wallet arsip tidak dikirim')
check(sent.kosakata.includes('kopi') && sent.kosakata.includes('kos'), 'kosakata catatan ikut terkirim', sent.kosakata)
check(JSON.stringify(sent).includes('1500000') === false, 'nominal transaksi tidak ikut terkirim')

/* ---- kapan AI dipakai ---- */
check(usesTanya('itu beneran transaksi terbesar atau ada yang lain lagi'), 'pertanyaan spontan → Tanya AI')
check(!usesTanya('beli bakso 15 ribu tunai'), 'perintah catat → jalur lama')
check(!usesTanya('tolong catat gaji 5 juta'), 'perintah dengan awalan sopan → jalur lama')
check(usesTanya('saldo bca berapa'), 'pertanyaan saldo → Tanya AI (jadi kalimat baku)')

if (fails) { console.log(`\n${fails} gagal`); process.exit(1) }
console.log('\nvoice-tanya: lulus')
