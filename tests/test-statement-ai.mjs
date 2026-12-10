/* Uji impor dengan Avara AI + wallet otomatis: `node tests/test-statement-ai.mjs`.
   Pemanggilan AI di-inject (palsu), jadi tidak butuh jaringan. */
import {
  CHUNK, detectWalletLocal, enrichPayload, enrichRows, headText, identifyWallet, matchWallet, maskDigits,
  revertAi, safeNote, validateEnrich, validateIdentity,
} from '../src/lib/impor/statementAi.js'
import {
  finalizeRows, headFromMatrix, headFromPages, markAiDuplicates, parseImportFile, planSaldo,
} from '../src/lib/impor/impor.js'

let fails = 0
const check = (ok, label, got) => {
  if (ok) console.log(`ok   ${label}`)
  else { fails++; console.log(`FAIL ${label}${got === undefined ? '' : ': ' + JSON.stringify(got)}`) }
}
const eq = (a, b, label) => check(JSON.stringify(a) === JSON.stringify(b), label, JSON.stringify(a) === JSON.stringify(b) ? undefined : { got: a, want: b })

console.log('--- kepala dokumen ---')
eq(maskDigits('Rekening 1234567890123'), 'Rekening ••••0123', 'nomor rekening disamarkan')
eq(maskDigits('Telp 0812-3456-7890'), 'Telp ••••7890', 'nomor dengan strip disamarkan')
eq(maskDigits('Saldo Rp 1.234.567'), 'Saldo Rp 1.234.567', 'nominal berformat tidak disamarkan')
eq(headText(['  SeaBank  ', '', 'No. Rek 9876543210']), 'SeaBank\nNo. Rek ••••3210', 'kepala dokumen: rapi dan aman')
check(headText(['x'.repeat(5000)]).length <= 1200, 'kepala dokumen dipotong')

console.log('--- wallet dari kepala dokumen (lokal) ---')
eq(detectWalletLocal('REKENING KORAN\nSeaBank\nPeriode 01 OCT 2026')?.name, 'SeaBank', 'SeaBank dikenali')
eq(detectWalletLocal('Laporan\nSea Bank Indonesia')?.name, 'SeaBank', 'dua kata digabung: Sea Bank')
eq(detectWalletLocal('Riwayat Transaksi GoPay')?.kind, 'ewallet', 'GoPay = e-wallet')
eq(detectWalletLocal('Mutasi Rekening BCA Tahapan')?.name, 'BCA', 'BCA dikenali di tengah kalimat')
eq(detectWalletLocal('sumber dana: gaji bulanan'), null, '"dana" huruf kecil bukan e-wallet DANA')
eq(detectWalletLocal(''), null, 'kosong → null')
eq(detectWalletLocal('Tanggal Keterangan Debit Kredit Saldo'), null, 'judul kolom bukan wallet')

console.log('--- cocokkan ke wallet yang ada ---')
{
  const acc = [{ id: 'a', name: 'BCA' }, { id: 'b', name: 'Tunai' }, { id: 'c', name: 'Sea Bank' }]
  eq(matchWallet(acc, 'bca')?.id, 'a', 'nama sama (besar-kecil tak penting)')
  eq(matchWallet(acc, 'SeaBank')?.id, 'c', '"SeaBank" cocok dengan "Sea Bank"')
  eq(matchWallet(acc, 'GoPay'), null, 'tidak ada → null')
  eq(matchWallet(acc, ''), null, 'nama kosong → null')
}

console.log('--- validasi identitas AI ---')
{
  const head = 'PT Bank Krom Indonesia\nLaporan rekening Budi'
  eq(validateIdentity({ wallet: 'Krom', kind: 'bank' }, head), { name: 'Krom', kind: 'bank', source: 'ai' }, 'nama tertulis di kepala → diterima')
  eq(validateIdentity({ wallet: 'Mandiri', kind: 'bank' }, head), null, 'nama karangan AI ditolak')
  eq(validateIdentity({ wallet: null }, head), null, 'null ditolak')
  eq(validateIdentity('Krom', head), null, 'bukan objek ditolak')
  eq(validateIdentity({ wallet: 'Krom', kind: 'apa' }, head)?.kind, 'bank', 'jenis tak valid → tebak dari nama')
}

console.log('--- identifyWallet ---')
{
  let calls = 0
  const invoke = async () => { calls++; return { wallet: 'Zeta Mandala', kind: 'bank' } }
  const local = await identifyWallet('SeaBank\nPeriode', { invoke })
  eq([local?.name, local?.source, calls], ['SeaBank', 'lokal', 0], 'lokal menang, AI tidak dipanggil')
  const viaAi = await identifyWallet('PT Bank Zeta Mandala', { invoke })
  eq([viaAi?.name, viaAi?.source, calls], ['Zeta Mandala', 'ai', 1], 'lokal tak ketemu → AI')
  eq((await identifyWallet('Bank Krom Indonesia', { invoke }))?.source, 'lokal', 'bank di katalog dikenali tanpa AI')
  eq(await identifyWallet('PT Bank Zeta Mandala', { invoke, enabled: false }), null, 'AI mati → null')
  eq(await identifyWallet('PT Bank Zeta Mandala', { invoke, online: false }), null, 'offline → null')
  eq(await identifyWallet('PT Bank Zeta Mandala', { invoke: async () => { throw new Error('x') } }), null, 'AI galat → null')
  eq(await identifyWallet('PT Bank Zeta Mandala', { invoke: () => new Promise(() => {}), timeoutMs: 20 }), null, 'AI lambat → null')
}

console.log('--- keterangan aman ---')
eq(safeNote('Tokopedia', 'TRSF E-BANKING DB 0112/FTSCY/WS95051 TOKOPEDIA'), 'Tokopedia', 'merchant dari keterangan asli')
eq(safeNote('Indomaret · Pembayaran QRIS', 'QRIS INDOMARET 12345 Pembayaran QRIS'), 'Indomaret · Pembayaran QRIS', 'merchant + jenis')
eq(safeNote('Top up GoPay', 'TOPUP GOPAY 081234'), 'Top up GoPay', 'kata gabungan ("topup") bisa ditelusuri')
eq(safeNote('Tokopedia 150000', 'TRSF TOKOPEDIA'), '', 'angka baru ditolak')
eq(safeNote('Starbucks Reserve', 'TRSF TOKOPEDIA'), '', 'nama karangan ditolak')
eq(safeNote('', 'abc'), '', 'kosong ditolak')
eq(safeNote('12345', 'abc 12345'), '', 'tanpa huruf ditolak')

console.log('--- validasi rapikan ---')
{
  const rows = [
    { note: 'TRSF TOKOPEDIA', kind: 'pengeluaran', amount: 50000, date: '2026-10-01' },
    { note: 'GAJI OKT', kind: 'pemasukan', amount: 5000000, date: '2026-10-25' },
  ]
  const cats = [
    { id: 'c1', name: 'Belanja', kind: 'pengeluaran' },
    { id: 'c2', name: 'Gaji', kind: 'pemasukan' },
  ]
  const ok = validateEnrich({ items: [
    { i: 0, note: 'Tokopedia', category_id: 'c1', amount: 1 },
    { i: 1, note: 'Gaji Oktober', category_id: 'c1' },
    { i: 7, note: 'x' }, { i: 'a' }, { i: 0, note: 'dobel' },
  ] }, rows, cats)
  eq(ok.get(0), { note: 'Tokopedia', category_id: 'c1' }, 'baris 0 diterima (nominal dari AI diabaikan)')
  eq(ok.get(1), { note: 'Gaji Oktober' }, 'kategori beda jenis ditolak, keterangan tetap')
  eq(ok.size, 2, 'indeks liar dan dobel dibuang')
  eq(validateEnrich({ items: 'x' }, rows, cats).size, 0, 'bentuk salah → kosong')
  eq(validateEnrich(null, rows, cats).size, 0, 'null → kosong')
  eq(validateEnrich({ items: [{ i: 0, category_id: 'tidak-ada' }] }, rows, cats).size, 0, 'id kategori karangan ditolak')

  const payload = enrichPayload(rows, [...cats, { id: 'x', name: 'Lama', kind: 'pengeluaran', archived_at: '2026-01-01' }], '2026-12-10')
  eq([payload.mode, payload.items.length, payload.categories.length], ['rapikan', 2, 2], 'payload: kategori arsip tidak dikirim')
  eq(payload.items[0], { i: 0, d: '2026-10-01', a: 50000, k: 'out', n: 'TRSF TOKOPEDIA' }, 'payload: hanya tanggal, nominal, arah, keterangan')
  check(!JSON.stringify(payload).includes('account'), 'payload: tanpa wallet')
}

console.log('--- enrichRows ---')
{
  const cats = [
    { id: 'c1', name: 'Belanja', kind: 'pengeluaran' },
    { id: 'c3', name: 'Makan', kind: 'pengeluaran' },
  ]
  const mk = (n, note, extra = {}) => ({ date: '2026-10-0' + n, amount: 1000 * n, kind: 'pengeluaran', note, include: true, category_id: '', ...extra })
  const rows = [
    mk(1, 'TRSF TOKOPEDIA'),
    mk(2, 'QRIS WARUNG MAKAN'),
    mk(3, 'TRSF TOKOPEDIA', { category_id: 'c3' }),   // sudah punya kategori
    mk(4, 'TRSF BUDI', { pair: { source: 'file' } }),   // transfer: dilewati
    mk(5, 'DUP', { duplicate: true, include: false }),  // tidak dipilih: dilewati
  ]
  const seen = []
  const invoke = async (body) => {
    seen.push(body)
    return { items: body.items.map((it) => ({
      i: it.i,
      note: it.n.includes('TOKOPEDIA') ? 'Tokopedia' : 'Warung Makan',
      category_id: it.n.includes('TOKOPEDIA') ? 'c1' : 'c3',
    })) }
  }
  const out = await enrichRows(rows, { categories: cats, invoke })
  eq(seen.length, 1, 'satu paket untuk 3 baris layak')
  eq(seen[0].items.length, 3, 'hanya baris layak yang dikirim')
  eq([out.rows[0].note, out.rows[0].rawNote, out.rows[0].noteAi, out.rows[0].category_id], ['Tokopedia', 'TRSF TOKOPEDIA', true, 'c1'], 'baris 0 dirapikan + kategori diisi')
  eq(out.rows[0].categoryGuessed, true, 'kategori AI ditandai ditebak')
  eq(out.rows[2].category_id, 'c3', 'kategori yang sudah ada tidak ditimpa')
  eq(out.rows[2].note, 'Tokopedia', 'keterangan baris berkategori tetap dirapikan')
  eq([out.rows[3].note, out.rows[4].note], ['TRSF BUDI', 'DUP'], 'pasangan transfer dan baris tak dipilih tidak disentuh')
  eq([out.rows[0].amount, out.rows[0].date, out.rows[0].kind], [1000, '2026-10-01', 'pengeluaran'], 'nominal, tanggal, jenis tak berubah')
  eq([out.noted, out.categorized, out.failed], [3, 2, false], 'hitungan')
  eq(rows[0].note, 'TRSF TOKOPEDIA', 'baris asli tidak dimutasi')

  const back = revertAi(out.rows)
  eq([back[0].note, back[0].category_id, back[0].noteAi], ['TRSF TOKOPEDIA', '', false], 'kembalikan: keterangan & kategori AI hilang')
  eq(back[2].category_id, 'c3', 'kembalikan: kategori lama tetap')

  // pecah per paket
  const many = Array.from({ length: 5 }, (_, i) => mk(i + 1, 'TRSF TOKOPEDIA ' + (i + 1)))
  let n = 0
  await enrichRows(many, { categories: cats, invoke: async (b) => { n++; return { items: [] } }, chunk: 2 })
  eq(n, 3, '5 baris, paket 2 → 3 panggilan')
  check(CHUNK >= 20, 'paket bawaan cukup besar')

  // gagal sebagian
  let k = 0
  const flaky = await enrichRows(many, { categories: cats, chunk: 2, invoke: async (b) => {
    if (++k === 2) throw new Error('putus')
    return { items: b.items.map((it) => ({ i: it.i, note: 'Tokopedia' })) }
  } })
  eq(flaky.failed, true, 'sebagian gagal ditandai')
  eq(flaky.rows.map((r) => r.noteAi === true), [true, true, false, false, true], 'paket yang gagal dipakai apa adanya')

  // dimatikan / offline
  let called = 0
  const spy = async () => { called++; return { items: [] } }
  eq((await enrichRows(rows, { categories: cats, invoke: spy, enabled: false })).rows, rows, 'AI mati → baris sama')
  eq((await enrichRows(rows, { categories: cats, invoke: spy, online: false })).rows, rows, 'offline → baris sama')
  eq(called, 0, 'AI mati/offline: tidak ada panggilan')
  const bad = await enrichRows(rows, { categories: cats, invoke: async () => 'rusak' })
  eq([bad.noted, bad.categorized], [0, 0], 'keluaran rusak tidak mengubah apa pun')

  // batas jumlah baris
  const big = Array.from({ length: 7 }, (_, i) => mk(i + 1, 'TRSF TOKOPEDIA'))
  const capped = await enrichRows(big, { categories: cats, invoke: async () => ({ items: [] }), maxRows: 5 })
  eq(capped.skipped, 2, 'baris di atas batas dilaporkan')
}

console.log('--- duplikat setelah dirapikan AI ---')
{
  const existing = [{ account_id: 'w', occurred_on: '2026-10-01', amount: 1000, note: 'Tokopedia' }]
  const rows = [
    { account_id: 'w', date: '2026-10-01', amount: 1000, note: 'Tokopedia', rawNote: 'TRSF TOKOPEDIA', noteAi: true, include: true },
    { account_id: 'w', date: '2026-10-01', amount: 1000, note: 'Tokopedia', rawNote: 'TRSF TOKOPEDIA 2', noteAi: true, include: true },
    { account_id: 'w', date: '2026-10-02', amount: 1000, note: 'Tokopedia', noteAi: true, include: true },
  ]
  const out = markAiDuplicates(rows, existing)
  eq(out.map((r) => !!r.duplicate), [true, true, false], 'cocok dengan catatan lama → duplikat; hari lain bukan')
  const twin = markAiDuplicates(rows.slice(1, 3).map((r) => ({ ...r, date: '2026-10-09' })), [])
  eq(twin.map((r) => !!r.duplicate), [false, false], 'dua baris kembar dalam berkas tidak saling menandai')
}

console.log('--- wallet cadangan vs wallet dari berkas ---')
{
  const accounts = [{ id: 'a', name: 'BCA' }, { id: 'b', name: 'OVO' }]
  const raw = [
    { wallet_name: 'OVO', kind: 'pengeluaran', note: 'a' },
    { wallet_name: null, kind: 'pengeluaran', note: 'b' },
    { wallet_name: 'Tidak Ada', kind: 'pengeluaran', note: 'c' },
  ]
  const fin = finalizeRows(raw, { accounts, categories: [], fallbackAccount: 'a' })
  eq(fin.map((r) => r.account_id), ['b', 'a', 'a'], 'wallet dari berkas menang, sisanya wallet cadangan')
  eq(fin.map((r) => r.accountMatched), [true, false, false], 'hanya kecocokan nama yang dianggap cocok (baris lain ikut wallet tujuan)')
}

console.log('--- saldo 0 / wallet baru ---')
{
  const fresh = { id: 'baru:seabank', name: 'SeaBank', kind: 'bank', balance: 0, opening_balance: 0, pending: true }
  const rows = (list) => list.map(([date, kind, amount]) => ({ account_id: fresh.id, date, kind, amount, include: true }))

  // statement dari nol: awal 0 → akhir 50.000
  let p = planSaldo({ mode: 'samakan', meta: { awal: 0, akhir: 50000, tanggal: '2026-10-31' }, accountId: fresh.id, account: fresh,
    rows: rows([['2026-10-05', 'pemasukan', 80000], ['2026-10-20', 'pengeluaran', 30000]]) })
  eq([p.opening, p.before, p.after, p.warnings.length], [0, 0, 50000, 0], 'wallet baru, statement mulai dari 0: saldo awal 0, tanpa peringatan')

  // statement yang awalnya sudah berisi (SeaBank 915 → 237)
  p = planSaldo({ mode: 'samakan', meta: { awal: 915, akhir: 237, tanggal: '2026-10-31' }, accountId: fresh.id, account: fresh,
    rows: rows([['2026-10-05', 'pengeluaran', 678]]) })
  eq([p.opening, p.after], [915, 237], 'wallet baru, statement mulai dari 915: saldo awal 915 terisi otomatis')

  // saldo awal statement 0 dengan mode "awal" tidak dianggap "tidak terbaca"
  p = planSaldo({ mode: 'awal', meta: { awal: 0, akhir: 50000, tanggal: '2026-10-31' }, accountId: fresh.id, account: fresh,
    rows: rows([['2026-10-05', 'pemasukan', 50000]]) })
  eq([p.opening, p.warnings.length], [0, 0], 'mode awal: saldo awal 0 sah')

  // saldo akhir statement 0 (rekening dikuras)
  p = planSaldo({ mode: 'samakan', meta: { awal: 100000, akhir: 0, tanggal: '2026-10-31' }, accountId: fresh.id, account: fresh,
    rows: rows([['2026-10-05', 'pengeluaran', 100000]]) })
  eq([p.opening, p.after, p.warnings.length], [100000, 0, 0], 'saldo akhir 0 sah (bukan "tidak terbaca")')
}

console.log('--- kepala dokumen dari berkas ---')
{
  const items = [
    { str: 'SeaBank', x: 40, y: 800, w: 60, h: 12 },
    { str: 'Periode 01 OCT 2026', x: 40, y: 780, w: 120, h: 10 },
  ]
  eq(headFromPages([items]), ['SeaBank', 'Periode 01 OCT 2026'], 'PDF: baris teratas halaman 1')
  eq(headFromPages([]), [], 'PDF kosong')
  eq(headFromMatrix([['GoPay', ''], ['Periode', 'Oktober'], ['Tanggal', 'Keterangan', 'Jumlah']], 2), ['GoPay', 'Periode Oktober'], 'tabel: baris di atas judul kolom')

  const csv = 'Laporan GoPay\nPeriode;Oktober 2026\ntanggal;keterangan;jumlah\n01/10/2026;Kopi;25000\n'
  const file = { name: 'gopay.csv', type: 'text/csv', text: async () => csv }
  const res = await parseImportFile(file)
  check(res.rows.length === 1 && Array.isArray(res.head), 'parseImportFile CSV mengembalikan head', res.head)
  eq(detectWalletLocal(headText(res.head))?.name, 'GoPay', 'CSV: wallet dikenali dari baris di atas tabel')
}

console.log(fails ? `\n${fails} GAGAL` : '\nSEMUA LULUS')
process.exit(fails ? 1 : 0)
