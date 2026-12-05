/* Uji perapi struk AI tanpa browser dan tanpa Supabase: `node tests/test-receipt-ai.mjs`.

   Yang dijaga:
   - hanya TEKS OCR + kategori yang dikirim (tanpa foto, wallet, atau transaksi);
   - angka keluaran AI yang tidak tercetak di teks dibuang (tidak bisa mengarang nominal);
   - total lokal yang yakin tidak ditimpa begitu saja;
   - AI mati / offline / gagal / lambat → hasil lokal tetap dipakai, tanpa melempar;
   - id kategori divalidasi ke daftar pengguna. */

import { enrichReceipt, receiptPayload, validateReceipt, buildNote } from '../src/lib/scan/receiptAi.js'
import { parseReceipt } from '../src/lib/scan/ocr.js'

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
  check(r?.note === 'Indomaret — Indomie Goreng ×2, Aqua 600ml, Roti Tawar', 'catatan dari pedagang + item', r?.note)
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
  check(off.amount === 30250 && off.items.length === 0, 'saklar mati: hasil lokal utuh', off)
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

if (fails) {
  console.log(`\n${fails} gagal`)
  process.exit(1)
}
console.log('\nsemua lulus')
