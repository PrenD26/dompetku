/* Uji perapi struk AI tanpa browser dan tanpa Supabase: `node tests/test-receipt-ai.mjs`.

   Yang dijaga:
   - jalur teks (klien lama): hanya TEKS OCR + kategori yang dikirim (tanpa foto, wallet, atau transaksi);
   - jalur foto (Avara AI menyala): hanya foto + kategori yang dikirim, angka diuji silang
     (item/subtotal ↔ total), total yang tak terbaca tidak diisikan, gagal apa pun → status untuk jatuh ke lokal;
   - angka keluaran AI yang tidak tercetak di teks dibuang (tidak bisa mengarang nominal);
   - total lokal yang yakin tidak ditimpa begitu saja;
   - AI mati / offline / gagal / lambat → hasil lokal tetap dipakai, tanpa melempar;
   - id kategori divalidasi ke daftar pengguna. */

import {
  enrichReceipt, receiptPayload, receiptImagePayload, validateReceipt, validateVisionReceipt, readReceiptImage, buildNote,
} from '../src/lib/scan/receiptAi.js'
import { markedText, parseReceipt, repairAmounts } from '../src/lib/scan/ocr.js'
import { fixLetters, fixToken } from '../src/lib/scan/letters.js'
import { cropTrusted } from '../src/lib/scan/scan.js'
import { reconcileLines } from '../src/lib/scan/reconcile.js'

let fails = 0
const check = (ok, label, got) => {
  if (ok) console.log(`ok   ${label}`)
  else { fails++; console.log(`FAIL ${label}: ${JSON.stringify(got)}`) }
}

const TEXT = `INDOMARET
Jl. Merdeka No 5
12/11/2026 14:01
INDOMIE GORENG 2 x 3.500 7.000
AQUA 600ML 1 x 4.000 4.000
ROTI TAWAR 1 x 16.500 16.500
Subtotal 27.500
PPN 2.750
TOTAL 30.250
TUNAI 50.000
KEMBALI 19.750`
const TODAY = '2026-12-05'
const CTX = {
  accounts: [
    { id: 'w-bca', name: 'BCA', kind: 'bank' },
    { id: 'w-tunai', name: 'Tunai', kind: 'tunai' },
  ],
  categories: [
    { id: 'c-makan', name: 'Makan & Minum', kind: 'pengeluaran' },
    { id: 'c-gaji', name: 'Gaji', kind: 'pemasukan' },
    { id: 'c-lama', name: 'Lama', kind: 'pengeluaran', archived_at: '2026-01-01' },
  ],
}
const GOOD = {
  merchant: 'INDOMARET', date: '2026-11-12', kind: 'pengeluaran', total: 30250, subtotal: 27500, tax: 2750,
  service: null, discount: null, payment: 'tunai', category_id: 'c-makan',
  items: [
    { name: 'INDOMIE GORENG', qty: 2, price: 3500, amount: 7000 },
    { name: 'AQUA 600ML', qty: 1, price: 4000, amount: 4000 },
    { name: 'ROTI TAWAR', qty: 1, price: 16500, amount: 16500 },
  ],
}
const local = parseReceipt(TEXT)
check(local.amount === 30250, 'parser lokal membaca total', local.amount)

// ---- payload ----
{
  const p = receiptPayload(TEXT, { ...CTX, photo: 'x' }, TODAY)
  check(p.text === TEXT && p.today === TODAY && p.source === 'scan', 'payload memuat teks, tanggal, sumber', p)
  check(Object.keys(p).sort().join() === 'categories,source,text,today', 'payload hanya 4 kunci (tanpa foto/wallet)', Object.keys(p))
  check(p.categories.length === 2 && p.categories.every((c) => Object.keys(c).sort().join() === 'id,kind,name'), 'kategori: id/nama/jenis, arsip dibuang', p.categories)
  check(receiptPayload('x'.repeat(9000), CTX, TODAY).text.length === 3000, 'teks dipotong 3000')
}

// ---- rincian lengkap ----
{
  const r = validateReceipt(GOOD, local, CTX, TODAY, TEXT)
  check(r?.amount === 30250 && r.confidence === 'high', 'total cocok dengan parser lokal → yakin', r)
  check(r?.items.length === 3 && r.items[0].name === 'Indomie Goreng' && r.items[0].qty === 2, 'item dirapikan (huruf kapital → judul)', r?.items)
  check(r?.check.status === 'match', 'item + PPN = total → cocok', r?.check)
  check(r?.merchant === 'Indomaret', 'pedagang dirapikan', r?.merchant)
  check(r?.categoryId === 'c-makan', 'kategori valid dipakai', r?.categoryId)
  check(r?.payment === 'tunai' && r.accountId === 'w-tunai', 'bayar tunai → wallet Tunai', [r?.payment, r?.accountId])
  check(r?.note === 'Indomaret · 3 barang' && r.noteLama === 'Indomaret — Indomie Goreng ×2, Aqua 600ml, Roti Tawar', 'catatan pendek + versi lama', [r?.note, r?.noteLama])
  check(r?.extras.tax === 2750 && r.extras.subtotal === 27500, 'pajak dan subtotal tercetak dipakai', r?.extras)
}

// ---- anti-halusinasi ----
{
  const bad = { ...GOOD, total: 31000, items: [...GOOD.items, { name: 'Rokok', qty: 1, price: 99999, amount: 99999 }], tax: 5555 }
  const r = validateReceipt(bad, local, CTX, TODAY, TEXT)
  check(r?.amount === 30250, 'total AI yang tidak tercetak ditolak, total lokal tetap', r?.amount)
  check(r?.items.length === 3 && !r.items.some((i) => i.name === 'Rokok'), 'item dengan angka karangan dibuang', r?.items)
  check(r?.extras.tax === undefined, 'pajak karangan dibuang', r?.extras)
}
{
  const r = validateReceipt({ ...GOOD, total: 27500 }, local, CTX, TODAY, TEXT)
  check(r?.amount === 30250, 'total lokal yakin tidak ditimpa AI (subtotal ≠ total)', r?.amount)
}
{
  const weak = { amount: 7000, confidence: 'medium', candidates: [{ value: 7000, conf: 50, tier: 3, label: 'x' }], date: null, merchant: '' }
  const r = validateReceipt({ ...GOOD, total: 30250 }, weak, CTX, TODAY, TEXT)
  check(r?.amount === 30250, 'total lokal ragu + rincian cocok → AI dipakai', r?.amount)
  check(r?.candidates[0].value === 30250 && r.candidates.some((c) => c.value === 7000), 'angka AI jadi kandidat, kandidat lokal tetap ada', r?.candidates)
}
{
  const none = { amount: null, confidence: 'low', candidates: [], date: null, merchant: '' }
  const r = validateReceipt(GOOD, none, CTX, TODAY, TEXT)
  check(r?.amount === 30250 && r.confidence === 'high', 'tanpa total lokal → AI mengisi (rincian cocok)', r)
  check(r?.date === '2026-11-12', 'tanggal AI dipakai bila lokal kosong', r?.date)
  const old = validateReceipt({ ...GOOD, date: '2019-01-01' }, none, CTX, TODAY, TEXT)
  check(old?.date === null, 'tanggal di luar jendela ditolak', old?.date)
}

// ---- kategori ----
{
  check(validateReceipt({ ...GOOD, category_id: 'c-gaji' }, local, CTX, TODAY, TEXT)?.categoryId === '', 'kategori jenis lain ditolak')
  check(validateReceipt({ ...GOOD, category_id: 'c-lama' }, local, CTX, TODAY, TEXT)?.categoryId === '', 'kategori arsip ditolak')
  check(validateReceipt({ ...GOOD, category_id: 'c-ngarang' }, local, CTX, TODAY, TEXT)?.categoryId === '', 'id karangan ditolak')
  const income = validateReceipt({ ...GOOD, kind: 'pemasukan', category_id: 'c-gaji' }, local, CTX, TODAY, TEXT)
  check(income?.kind === 'pemasukan' && income.categoryId === 'c-gaji', 'slip gaji → pemasukan + kategori Gaji')
}

// ---- selisih ----
{
  const r = validateReceipt({ ...GOOD, items: GOOD.items.slice(0, 2), tax: null }, local, CTX, TODAY, TEXT)
  check(r?.check.status === 'diff' && r.check.diff === 30250 - 11000, 'item kurang → status selisih dan nilainya', r?.check)
}

// ---- keluaran rusak ----
{
  check(validateReceipt(null, local, CTX, TODAY, TEXT) === null, 'null ditolak')
  check(validateReceipt('teks', local, CTX, TODAY, TEXT) === null, 'bukan objek ditolak')
  check(validateReceipt({ items: [], merchant: '', total: 999999 }, local, CTX, TODAY, TEXT) === null, 'tanpa apa pun yang berguna ditolak')
}

// ---- catatan ----
{
  const many = Array.from({ length: 12 }, (_, i) => ({ name: `Barang nomor ${i + 1}`, qty: 1 }))
  const n = buildNote('Toko Besar', many)
  check(n.length <= 120 && /lainnya\)$/.test(n), 'catatan panjang dipotong dengan "(+n lainnya)"', n)
  check(buildNote('Toko', []) === 'Toko', 'tanpa item: hanya pedagang')
  check(buildNote('', [{ name: 'Kopi', qty: 3 }]) === 'Kopi ×3', 'tanpa pedagang: hanya item')
}

// ---- enrichReceipt: jalur gagal ----
{
  let calls = 0
  const invoke = async () => { calls++; return GOOD }
  const off = await enrichReceipt(local, { text: TEXT, enabled: false, invoke, ctx: CTX, today: TODAY })
  check(off.ai.status === 'off' && calls === 0, 'saklar mati: tidak memanggil AI', [off.ai, calls])
  check(off.amount === 30250 && off.items.length === 3 && off.items[0].qty === 2 && off.items[0].price === 3500, 'saklar mati: hasil lokal utuh, item dari parser lokal', off)
  const offline = await enrichReceipt(local, { text: TEXT, online: false, invoke, ctx: CTX, today: TODAY })
  check(offline.ai.status === 'offline' && calls === 0, 'offline: tidak memanggil AI')
  const short = await enrichReceipt(local, { text: 'abc', invoke, ctx: CTX, today: TODAY })
  check(short.ai.status === 'skip' && calls === 0, 'teks terlalu pendek: dilewati')
  const boom = await enrichReceipt(local, { text: TEXT, invoke: async () => { throw new Error('x') }, ctx: CTX, today: TODAY })
  check(boom.ai.status === 'failed' && boom.amount === 30250, 'AI melempar: hasil lokal dipakai', boom.ai)
  const slow = await enrichReceipt(local, { text: TEXT, invoke: () => new Promise(() => {}), ctx: CTX, today: TODAY, timeoutMs: 20 })
  check(slow.ai.status === 'failed', 'AI lambat: timeout → gagal', slow.ai)
  const junk = await enrichReceipt(local, { text: TEXT, invoke: async () => ({ error: 'bad_output' }), ctx: CTX, today: TODAY })
  check(junk.ai.status === 'rejected' && junk.amount === 30250, 'keluaran sampah ditolak, hasil lokal dipakai', junk.ai)
  const ok = await enrichReceipt(local, { text: TEXT, invoke, ctx: CTX, today: TODAY })
  check(ok.ai.status === 'ok' && calls === 1 && ok.items.length === 3, 'jalur normal: dipanggil sekali, rincian terisi', [ok.ai, calls])
}

// ---- jam, alamat, rincian item ----
{
  check(local.time === '14:01', 'parser lokal membaca jam', local.time)
  check(local.address === 'Jl. Merdeka No 5', 'parser lokal membaca alamat', local.address)
  check(local.items.length === 3 && local.items[2].price === 16500, 'parser lokal membaca item + harga satuan', local.items)
  const two = parseReceipt('ALFAMART\nTgl 05-12-2026 Jam 09.45\nDANCOW 400GR\n2 x 16.500 33.000\nTOTAL 33.000')
  check(two.time === '09:45' && two.items[0]?.qty === 2 && two.items[0].amount === 33000, 'jam berlabel + item dua baris', two)
  const none = parseReceipt('TOKO X\n17.12.2024\nTOTAL 12.000')
  check(none.time === null, 'tanggal bertitik tidak dibaca sebagai jam', none.time)
  const v = validateReceipt({ ...GOOD, time: '14:01', address: 'Jl. Merdeka No 5, Malang', receipt_no: 'INV-9' }, { ...local, time: null }, CTX, TODAY, TEXT)
  check(v.time === '14:01' && v.address && v.receiptNo === '', 'jam dari AI hanya bila tercetak; nomor tak tercetak dibuang', [v.time, v.address, v.receiptNo])
  const bad = validateReceipt({ ...GOOD, time: '23:59' }, { ...local, time: null }, CTX, TODAY, TEXT)
  check(bad.time === null, 'jam karangan AI dibuang', bad.time)
}

// ---- salah baca huruf: penanda, jaring pengaman ----
{
  const row = (n, left, top, conf, text) => ['5', 1, 1, 1, n, 1, left, top, 40, 12, conf, text].join('\t')
  const tsv = ['level\tpage\tblock\tpar\tline\tword\tleft\ttop\twidth\theight\tconf\ttext',
    row(1, 10, 10, 41, '1NDOM1E'), row(2, 60, 10, 92, 'GORENG'), row(3, 120, 10, 30, '7.000'),
    row(1, 10, 40, 80, 'AQUA'), row(2, 60, 40, 55, '600ML')].join('\n')
  const m = markedText(tsv)
  check(m.split('\n')[0] === '⟨1NDOM1E⟩ GORENG 7.000', 'kata huruf berkeyakinan rendah ditandai, yang yakin tidak', m)
  check(!m.includes('⟨7.000⟩'), 'angka murni tidak pernah ditandai', m)
  check(m.split('\n')[1] === 'AQUA ⟨600ML⟩', 'kata campur huruf-angka yang ragu ikut ditandai', m)
  check(markedText('') === '', 'tanpa TSV: kosong')
}
{
  check(fixToken('G0RENG') === 'GORENG' && fixToken('1NDOM1E') === 'INDOMIE', 'angka di dalam kata huruf besar → huruf')
  check(fixToken('Ind0mie') === 'Indomie' && fixToken('Be1i') === 'Beli', 'huruf kecil: 0 → o, 1 → l')
  for (const keep of ['600ML', '3IN1', 'A4', 'Mie5', '350', '1L', '7.000', 'AQU4', 'H2O']) check(fixToken(keep) === keep, `tidak merusak "${keep}"`, fixToken(keep))
  check(fixLetters('INDOM1E G0RENG 2 x 3.500') === 'INDOMIE GORENG 2 x 3.500', 'kalimat: huruf diperbaiki, angka utuh')
  const r = validateReceipt({ ...GOOD, merchant: 'ALF4MART', items: [{ name: 'S0TO AYAM', qty: 1, price: 16500, amount: 16500 }], total: 30250 }, local, CTX, TODAY, TEXT)
  check(r?.items[0].name === 'Soto Ayam', 'nama item keluaran AI yang masih "S0TO" diperbaiki', r?.items)
  check(r?.merchant === 'Alfamart', 'nama pedagang "ALF4MART" diperbaiki dan dirapikan', r?.merchant)
  check(fixToken('RO7I') === 'ROTI', '7 di tengah huruf → T')
  check(r?.items[0].amount === 16500, 'nominal item tidak tersentuh perbaikan huruf', r?.items)
}
{
  let sent = null
  const marked = TEXT.replace('INDOMIE', '⟨1NDOMIE⟩')
  const out = await enrichReceipt(local, { text: TEXT, marked, invoke: async (b) => { sent = b; return GOOD }, ctx: CTX, today: TODAY })
  check(sent?.text.includes('⟨1NDOMIE⟩'), 'AI menerima teks bertanda', sent?.text?.slice(0, 80))
  check(out.ai.status === 'ok' && out.amount === 30250, 'validasi angka tetap terhadap teks polos', out.ai)
  let plain = null
  await enrichReceipt(local, { text: TEXT, invoke: async (b) => { plain = b; return GOOD }, ctx: CTX, today: TODAY })
  check(plain?.text === TEXT, 'tanpa teks bertanda: teks polos dikirim')
}

// ---- jalur foto: payload ----
const IMG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ=='
{
  const p = receiptImagePayload(IMG, { ...CTX, text: 'bocor' }, TODAY)
  check(p.image === IMG && p.today === TODAY && p.source === 'scan-foto', 'payload foto memuat gambar, tanggal, sumber', Object.keys(p))
  check(Object.keys(p).sort().join() === 'categories,image,source,today', 'payload foto hanya 4 kunci (tanpa teks/wallet)', Object.keys(p))
  check(p.categories.length === 2 && p.categories.every((c) => Object.keys(c).sort().join() === 'id,kind,name'), 'payload foto: kategori id/nama/jenis, arsip dibuang', p.categories)
}

// ---- jalur foto: validasi (tanpa teks OCR, angka diuji silang) ----
const VGOOD = { ...GOOD, time: '14:01', receipt_no: 'INV-2026-0042', address: 'Jl. Merdeka No 5' }
{
  const r = validateVisionReceipt(VGOOD, CTX, TODAY)
  check(r?.amount === 30250 && r.confidence === 'high', 'item + PPN = total → yakin', [r?.amount, r?.confidence])
  check(r?.check.status === 'match', 'rincian cocok dengan total', r?.check)
  check(r?.merchant === 'Indomaret' && r.items[0].name === 'Indomie Goreng' && r.items.length === 3, 'nama dirapikan', r?.items)
  check(r?.date === '2026-11-12' && r.time === '14:01' && r.receiptNo === 'INV-2026-0042', 'tanggal, jam, nomor struk', [r?.date, r?.time, r?.receiptNo])
  check(r?.categoryId === 'c-makan' && r.payment === 'tunai' && r.accountId === 'w-tunai', 'kategori valid dan wallet tunai', [r?.categoryId, r?.accountId])
  check(r?.ai?.status === 'ok' && r.ai.mode === 'vision', 'ditandai jalur foto', r?.ai)
  check(r?.note === 'Indomaret · 3 barang' && r.noteLama === 'Indomaret — Indomie Goreng ×2, Aqua 600ml, Roti Tawar', 'catatan pendek + versi lama', [r?.note, r?.noteLama])
}
{
  const r = validateVisionReceipt({ ...VGOOD, total: 30000 }, CTX, TODAY)
  check(r?.amount === 30000 && r.confidence === 'medium', 'total tidak cocok rincian → perlu dicek', [r?.amount, r?.confidence])
  check(r?.check.status === 'diff' && r.check.diff === 250, 'selisih dilaporkan', r?.check)
}
{
  const single = validateVisionReceipt({ merchant: 'Transfer BCA', kind: 'pengeluaran', total: 50000, items: [] }, CTX, TODAY)
  check(single?.amount === 50000 && single.confidence === 'medium' && single.check.status === 'none', 'total tanpa pembanding → perlu dicek', [single?.amount, single?.confidence])
  const sub = validateVisionReceipt({ total: 30250, subtotal: 27500, tax: 2750, items: [] }, CTX, TODAY)
  check(sub?.confidence === 'high', 'subtotal + pajak = total → yakin walau tanpa item', sub?.confidence)
  const noTotal = validateVisionReceipt({ merchant: 'Indomaret', total: null, items: VGOOD.items }, CTX, TODAY)
  check(noTotal?.amount === null && noTotal.confidence === 'low', 'total tak terbaca tidak diisikan sendiri', [noTotal?.amount, noTotal?.confidence])
  check(noTotal?.candidates.length === 1 && noTotal.candidates[0].value === 27500, 'jumlah item jadi usulan, bukan isian', noTotal?.candidates)
}
{
  check(validateVisionReceipt({ merchant: 'Toko', total: null, items: [] }, CTX, TODAY) === null, 'tanpa total dan item → ditolak')
  check(validateVisionReceipt({ error: 'bad_output' }, CTX, TODAY) === null, 'galat dari fungsi → ditolak')
  check(validateVisionReceipt(null, CTX, TODAY) === null && validateVisionReceipt([], CTX, TODAY) === null, 'bukan objek → ditolak')
  const junk = validateVisionReceipt({ total: 1000, items: [{ name: 'A', amount: 0 }, { name: '', amount: 500 }, { name: 'Roti', amount: -5 }], category_id: 'c-gaji', payment: 'koin', date: '2010-01-01', time: '25:99', receipt_no: '??' }, CTX, TODAY)
  check(junk?.items.length === 0, 'item tak valid dibuang', junk?.items)
  check(junk?.categoryId === '' && junk.payment === null && junk.date === null && junk.time === null && junk.receiptNo === '', 'kategori beda jenis, bayar asing, tanggal basi, jam dan nomor rusak → kosong', junk)
}

// ---- jalur foto: readReceiptImage ----
{
  let sent = null
  const ok = await readReceiptImage(IMG, { invoke: async (b) => { sent = b; return VGOOD }, ctx: CTX, today: TODAY })
  check(ok.status === 'ok' && ok.result?.amount === 30250, 'AI membaca foto → hasil dipakai', [ok.status, ok.result?.amount])
  check(sent?.image === IMG && !('text' in sent), 'yang dikirim foto, bukan teks', Object.keys(sent ?? {}))
  let calls = 0
  const invoke = async () => { calls++; return VGOOD }
  const skip = await readReceiptImage('', { invoke, ctx: CTX, today: TODAY })
  const bad = await readReceiptImage('http://x/y.jpg', { invoke, ctx: CTX, today: TODAY })
  const noInvoke = await readReceiptImage(IMG, { ctx: CTX, today: TODAY })
  const huge = await readReceiptImage('data:image/jpeg;base64,' + 'A'.repeat(3_100_000), { invoke, ctx: CTX, today: TODAY })
  check([skip, bad, noInvoke, huge].every((x) => x.status === 'skip' && x.result === null) && calls === 0, 'gambar kosong/salah/terlalu besar → skip tanpa memanggil AI', [skip, bad, noInvoke, huge].map((x) => x.status))
  const off = await readReceiptImage(IMG, { online: false, invoke, ctx: CTX, today: TODAY })
  check(off.status === 'offline' && off.result === null && calls === 0, 'offline → tidak memanggil AI', off.status)
  const boom = await readReceiptImage(IMG, { invoke: async () => { throw new Error('x') }, ctx: CTX, today: TODAY })
  check(boom.status === 'failed' && boom.result === null, 'invoke melempar → failed', boom.status)
  const slow = await readReceiptImage(IMG, { invoke: () => new Promise(() => {}), ctx: CTX, today: TODAY, timeoutMs: 20 })
  check(slow.status === 'failed' && slow.result === null, 'terlalu lambat → failed', slow.status)
  const junk = await readReceiptImage(IMG, { invoke: async () => ({ error: 'bad_output' }), ctx: CTX, today: TODAY })
  check(junk.status === 'rejected' && junk.result === null, 'keluaran rusak → rejected', junk.status)
}

// ---- jalur foto gagal: alasan ikut dilaporkan ----
{
  const boom = await readReceiptImage(IMG, { invoke: async () => { throw new Error('upstream_error · 400 · model tidak mendukung gambar') }, ctx: CTX, today: TODAY })
  check(boom.status === 'failed' && boom.detail.includes('upstream_error'), 'galat fungsi ikut sebagai detail', boom)
  const junk = await readReceiptImage(IMG, { invoke: async () => ({ merchant: 'X', foo: 1 }), ctx: CTX, today: TODAY })
  check(junk.status === 'rejected' && /merchant,foo/.test(junk.detail), 'keluaran yang ditolak: kunci yang diterima ditampilkan', junk.detail)
  const err = await readReceiptImage(IMG, { invoke: async () => ({ error: 'bad_output' }), ctx: CTX, today: TODAY })
  check(err.detail === 'bad_output', 'kode galat dari fungsi dipakai sebagai detail', err.detail)
}

// ---- nol bergaris pada printer termal ----
{
  const fix = (s) => repairAmounts(s)
  check(fix('Total Belanja Rp 19. aaa') === 'Total Belanja Rp 19.000', 'aaa setelah pemisah ribuan → 000', fix('Total Belanja Rp 19. aaa'))
  check(fix('1 LBR x Rp 4, 000 Rp 4, aaa') === '1 LBR x Rp 4,000 Rp 4,000', 'koma + spasi dirapatkan, huruf → 0', fix('1 LBR x Rp 4, 000 Rp 4, aaa'))
  check(fix('Rp 15.088') === 'Rp 15.000' && fix('Rp 20.008') === 'Rp 20.000' && fix('Rp 5. 888') === 'Rp 5.000', 'kelompok 088/008/888 → 000')
  check(fix('Rp 4.800') === 'Rp 4.800' && fix('Rp 4.880') === 'Rp 4.880' && fix('Rp 1.250.000') === 'Rp 1.250.000', 'nominal sungguhan tidak diubah')
  check(fix('3, 5 kg') === '3, 5 kg' && fix('Wisnu Farma') === 'Wisnu Farma', 'teks biasa tidak tersentuh')
  const got = parseReceipt('Wisnu Farma\n1 LBR x Rp 4, 000 Rp 4, aaa\nTotal Belanja Rp 19. aaa\nBayar Rp 20, 20a\nKembali Rp 1,000')
  check(got.amount === 19000, 'parser membaca total dari keluaran OCR nota termal', got.amount)
}

// ---- pemulih nol dengan aritmetika struk ----
{
  const bad = ['Wisnu Farma', '1 PKS IJO', '1 TUBE x Rp 15.800 Rp 15.009', '2 MIXAGRIP TAB', '1 LBR x Rp 4.888 Rp 4.880', 'Total Belanja Rp 19.804', 'Bayar Rp 28.880', 'Kembali Rp 1.880']
  const out = reconcileLines(bad)
  check(out[2] === '1 TUBE x Rp 15.000 Rp 15.000' && out[4] === '1 LBR x Rp 4.000 Rp 4.000', 'harga dan jumlah item dipulihkan', out)
  check(out[5] === 'Total Belanja Rp 19.000' && out[6] === 'Bayar Rp 20.000' && out[7] === 'Kembali Rp 1.000', 'total, bayar, kembali dipulihkan', out.slice(5))
  check(out[0] === bad[0] && out[1] === bad[1] && out[3] === bad[3], 'baris lain tidak tersentuh')
  const real = ['KOPI 1 x 4.800 4.800', 'ROTI 1 x 9.900 9.900', 'Total Rp 14.700', 'Bayar Rp 20.000', 'Kembali Rp 5.300']
  check(reconcileLines(real).join() === real.join(), 'nota yang sudah cocok (4.800, 9.900) tidak disentuh')
  const ppn = ['KOPI 1 x 4.888 4.888', 'PPN 880', 'Total Rp 5.380']
  check(reconcileLines(ppn).join() === ppn.join(), 'ada pajak/diskon → tidak disentuh')
  const none = ['KOPI 1 x 4.800 4.800', 'Total Rp 5.900']
  check(reconcileLines(none).join() === none.join(), 'tanpa penyelesaian yang cocok → tidak disentuh')
  check(reconcileLines(null).length === 0 && reconcileLines(['a']).join() === 'a', 'masukan kosong aman')
  const got = parseReceipt(bad.join('\n'))
  check(got.amount === 19000 && got.items.map((i) => i.amount).join() === '15000,4000', 'parser memakai hasil pemulihan', [got.amount, got.items])
}

// ---- potong otomatis: hasil deteksi yang mencurigakan tidak dipakai ----
{
  /* Kasus nyata: nota di genggaman tangan. Kotaknya menempel ke tiga sisi foto dan memutar 16° → kolom nominal terpotong. */
  const hand = { area: 0.906, quad: [[0.063, 0.077], [1, 0.234], [0.83, 1], [0, 0.843]] }
  check(cropTrusted(hand) === false, 'kotak menempel tepi foto → seluruh foto dipakai', hand)
  const tight = { area: 0.52, quad: [[0.2, 0.1], [0.8, 0.11], [0.79, 0.9], [0.21, 0.89]] }
  check(cropTrusted(tight) === true, 'kertas di tengah foto → boleh dipotong')
  const oneEdge = { area: 0.6, quad: [[0.2, 0.1], [1, 0.12], [0.8, 0.9], [0.2, 0.88]] }
  check(cropTrusted(oneEdge) === true, 'satu sudut menyentuh tepi → masih boleh')
  const wide = { area: 0.9, quad: [[0.05, 0.05], [0.95, 0.05], [0.95, 0.95], [0.05, 0.95]] }
  check(cropTrusted(wide) === false, 'kotak hampir sebesar foto → tidak ada gunanya dipotong')
  check(cropTrusted(null) === false && cropTrusted({}) === false, 'tanpa hasil deteksi → tidak dipotong')
}

if (fails) {
  console.log(`\n${fails} gagal`)
  process.exit(1)
}
console.log('\nsemua lulus')
