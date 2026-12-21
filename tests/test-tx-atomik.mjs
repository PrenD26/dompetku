/* Transaksi atomik: transfer + biaya admin dalam satu catatan antrean, dan aksi massal lewat fungsi database.
   Jalankan: `node tests/test-tx-atomik.mjs` */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { project } from '../src/lib/data/project.js'
import { buildFeeTx, feeId, hapusMenunggu, ubahMenunggu } from '../src/lib/data/antreanTransfer.js'
import { anakBiaya, buatMassal, snapTx } from '../src/lib/data/txMassal.js'

let n = 0
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }
const ok = (v, msg) => { assert.ok(v, msg); n += 1 }

/* ---------- antrean: transfer + biaya ---------- */
const transfer = { kind: 'transfer', account_id: 'A', to_account_id: 'B', category_id: null, amount: 200, note: null, occurred_on: '2026-12-21', occurred_time: '09:00' }
const item = (id, type, payload, status = 'pending') => ({ id, type, payload, status, createdAt: 0 })
const base = { accounts: [{ id: 'A', balance: 1000 }, { id: 'B', balance: 0 }], txs: [], trades: [], investments: [] }
const bal = (v) => Object.fromEntries(v.accounts.map((a) => [a.id, a.balance]))

let v = project(base, [item('q1', 'transfer_fee', { transfer, fee: 5 })])
eq(bal(v), { A: 795, B: 200 }, 'saldo: transfer + biaya ikut dihitung')
eq(v.txs.map((t) => t.id), ['q1', 'q1-fee'], 'dua baris tampil: transfer dan biaya')
eq(v.txs[1].fee_of, 'q1', 'biaya menunjuk transfernya')
eq(v.txs[1].kind, 'pengeluaran', 'biaya = pengeluaran')
eq(v.txs.every((t) => t.pending), true, 'keduanya ditandai menunggu')

v = project(base, [item('q1', 'transfer_fee', { transfer, fee: 0 })])
eq(bal(v), { A: 800, B: 200 }, 'biaya 0 = hanya transfer')
eq(v.txs.length, 1, 'satu baris')
eq(bal(project(base, [item('q1', 'transfer_fee', { transfer, fee: 5 }, 'failed')])), { A: 1000, B: 0 }, 'yang ditolak diabaikan')

eq(buildFeeTx('t', transfer, 5, 'cat'), {
  kind: 'pengeluaran', account_id: 'A', to_account_id: null, category_id: 'cat', amount: 5,
  note: 'Biaya admin transfer', occurred_on: '2026-12-21', occurred_time: '09:00', fee_of: 't',
}, 'bentuk biaya admin')
eq(feeId('x'), 'x-fee', 'id baris biaya')

/* hapus catatan menunggu */
const q = [item('q1', 'transfer_fee', { transfer, fee: 5 }), item('q2', 'tx', { kind: 'pengeluaran', account_id: 'A', amount: 1 })]
eq(hapusMenunggu(q, 'q1').map((x) => x.id), ['q2'], 'hapus transfer membuang transfer + biaya')
const tanpaBiaya = hapusMenunggu(q, 'q1-fee')
eq(tanpaBiaya.map((x) => [x.id, x.payload.fee ?? null]), [['q1', 0], ['q2', null]], 'hapus baris biaya = biaya 0, transfer tetap')
eq(hapusMenunggu(q, 'tidak-ada'), null, 'id asing = bukan catatan menunggu')
eq(hapusMenunggu([item('t', 'tx', transfer), item('f', 'tx', { fee_of: 't' })], 't').length, 0, 'jalur lama: biaya bertanda fee_of ikut dibuang')

/* ubah catatan menunggu */
const sudah = ubahMenunggu(q, 'q1', { amount: 300 })
eq(sudah[0].payload.transfer.amount, 300, 'ubah nominal transfer')
eq(sudah[0].payload.fee, 5, 'biaya tetap')
eq(ubahMenunggu(q, 'q1', { kind: 'pengeluaran' })[0].payload.fee, 0, 'bukan transfer lagi = tanpa biaya')
eq(ubahMenunggu(q, 'q1-fee', { amount: 7, note: 'x' })[0].payload, { transfer, fee: 7 }, 'ubah baris biaya hanya nominalnya')
eq(ubahMenunggu(q, 'q2', { amount: 9 })[1].payload.amount, 9, 'catatan biasa digabung')
eq(ubahMenunggu(q, 'asing', { amount: 9 }), null, 'id asing = null')
eq(ubahMenunggu([item('q1', 'transfer_fee', { transfer, fee: 5 }, 'failed')], 'q1', { amount: 1 })[0].status, 'pending', 'ubah menghidupkan lagi yang gagal')

/* ---------- aksi massal ---------- */
const palsu = ({ rpcError = null, rpcData } = {}) => {
  const calls = []
  const builder = (table, op, payload) => ({
    in: async (col, ids) => { calls.push({ via: 'tabel', table, op, payload, ids }); return { error: null } },
  })
  return {
    calls,
    rpc: async (fn, args) => { calls.push({ via: 'rpc', fn, args }); return rpcData === undefined ? { error: rpcError } : { data: rpcData, error: rpcError } },
    from: (table) => ({
      delete: () => builder(table, 'delete'),
      insert: async (payload) => { calls.push({ via: 'tabel', table, op: 'insert', payload }); return { error: null } },
      update: (payload) => builder(table, 'update', payload),
    }),
  }
}
const ids = Array.from({ length: 120 }, (_, i) => `id${i}`)
const rows = [
  { id: 'b', kind: 'pengeluaran', account_id: 'A', amount: 5, occurred_on: '2026-12-20', created_at: '2026-12-20T10:00:00Z', fee_of: 'a' },
  { id: 'a', kind: 'transfer', account_id: 'A', to_account_id: 'B', amount: 100, occurred_on: '2026-12-20', created_at: '2026-12-20T09:00:00Z', fx_currency: 'USD', fx_amount: 6, fx_rate: 16000 },
]

let d = palsu()
eq(await buatMassal(d).hapus(ids), {}, 'hapus berhasil')
eq(d.calls.length, 1, 'satu panggilan untuk 120 id (bukan 3 potongan)')
eq(d.calls[0], { via: 'rpc', fn: 'tx_bulk_delete', args: { p_ids: ids } }, 'memakai fungsi database')

d = palsu()
await buatMassal(d).pulihkan(rows)
eq(d.calls[0].args.p_rows.map((r) => r.id), ['a', 'b'], 'pulihkan berurutan menurut created_at (transfer dulu, lalu biayanya)')
eq(d.calls[0].args.p_rows[1].fee_of, 'a', 'fee_of ikut dipulihkan')
eq(d.calls[0].args.p_rows[0].fx_currency, 'USD', 'kurs asing ikut dipulihkan')
eq('fee_of' in snapTx({ id: 'x', kind: 'pengeluaran', account_id: 'A', amount: 1, occurred_on: '2026-01-01' }), false, 'kolom opsional tidak dikirim bila kosong')

d = palsu()
await buatMassal(d).kategori([{ id: 'a', category_id: 'c1' }, { id: 'b', category_id: null }])
eq(d.calls[0], { via: 'rpc', fn: 'tx_set_category', args: { p_rows: [{ id: 'a', category_id: 'c1' }, { id: 'b', category_id: null }] } }, 'kategori satu panggilan')

/* galat sungguhan tidak memicu cara lama (jangan menjalankan ulang yang sudah dibatalkan database) */
d = palsu({ rpcError: { code: '23514', message: 'saldo minus' } })
eq((await buatMassal(d).hapus(ids)).error.message, 'saldo minus', 'galat diteruskan')
eq(d.calls.length, 1, 'tanpa cara lama')

/* fungsi belum ada (migrasi belum dijalankan) → cara lama per 50 */
d = palsu({ rpcError: { code: 'PGRST202', message: 'Could not find the function public.tx_bulk_delete' } })
eq(await buatMassal(d).hapus(ids), {}, 'mundur ke cara lama')
eq(d.calls.filter((c) => c.via === 'tabel').map((c) => c.ids.length), [50, 50, 20], 'dipecah per 50')
d = palsu({ rpcError: { code: '42883', message: 'function does not exist' } })
await buatMassal(d).kategori([{ id: 'a', category_id: 'c1' }, { id: 'b', category_id: 'c1' }, { id: 'c', category_id: null }])
eq(d.calls.filter((c) => c.via === 'tabel').map((c) => [c.payload.category_id, c.ids]), [['c1', ['a', 'b']], [null, ['c']]], 'kategori lama dikelompokkan per kategori')
d = palsu({ rpcError: { code: 'PGRST202', message: 'x' } })
await buatMassal(d).pulihkan(rows)
eq(d.calls.find((c) => c.op === 'insert').payload.map((r) => r.id), ['a', 'b'], 'pulihkan cara lama tetap berurutan')

/* ---------- jumlah baris yang benar-benar terkena ---------- */
d = palsu({ rpcData: 3 })
eq(await buatMassal(d).hapus(['a', 'b', 'c', 'd', 'e']), { count: 3, hilang: 2 }, 'hapus: 2 dari 5 sudah tidak ada -> dilaporkan')
d = palsu({ rpcData: 2 })
eq(await buatMassal(d).kategori([{ id: 'a', category_id: 'k' }, { id: 'b', category_id: 'k' }]), { count: 2, hilang: 0 }, 'kategori: semua kena -> hilang 0')
d = palsu({ rpcData: 9 })
eq((await buatMassal(d).hapus(['a'])).hilang, 0, 'jumlah lebih besar dari yang diminta tidak jadi minus')
d = palsu()
eq(await buatMassal(d).hapus(['a']), {}, 'fungsi lama tanpa angka: tetap {} (tanpa laporan)')

/* ---------- Urungkan: biaya admin yang ikut terhapus (cascade) dipulihkan ---------- */
const semua = [
  { id: 't', kind: 'transfer', amount: 100 },
  { id: 'f', kind: 'pengeluaran', amount: 5, fee_of: 't' },
  { id: 'f2', kind: 'pengeluaran', amount: 5, fee_of: 't', pending: true },
  { id: 'x', kind: 'pengeluaran', amount: 9 },
]
eq(anakBiaya(semua, [semua[0]]).map((t) => t.id), ['f'], 'biaya tersimpan ikut dipulihkan; yang masih menunggu kirim tidak (belum ada di server)')
eq(anakBiaya(semua, [semua[0], semua[1]]), [], 'biaya yang sudah terpilih sendiri tidak dobel')
eq(anakBiaya(semua, [semua[3]]), [], 'baris biasa tidak punya anak')
eq(anakBiaya(undefined, [semua[0]]), [], 'daftar kosong aman')
const ua = readFileSync(new URL('../src/pages/dashboard/useTxActions.js', import.meta.url), 'utf8')
ok(/const anak = anakBiaya\(txs, \[t\]\)/.test(ua) && /undoRemove\(\[t, \.\.\.anak\]\)/.test(ua), 'hapus satu baris: Urungkan membawa biaya adminnya')
ok(/massal\.pulihkan\(rows\)/.test(ua) && !/from\('transactions'\)\.insert\(payload\)/.test(ua), 'Urungkan satu baris memakai jalur atomik (bukan insert lama)')
ok(/hilang/.test(ua), 'pesan hapus/ubah massal menyebut baris yang sudah tidak ada')
ok(readFileSync(new URL('../src/pages/Dashboard.jsx', import.meta.url), 'utf8').includes('txs: view.txs'), 'Dashboard mengoper daftar transaksi ke useTxActions')

/* ---------- migrasi ---------- */
const sql = readFileSync(new URL('../supabase/migrations/20261224120000_transaksi_atomik.sql', import.meta.url), 'utf8')
for (const fn of ['tx_bulk_delete(p_ids uuid[])', 'tx_bulk_restore(p_rows jsonb)', 'tx_set_category(p_rows jsonb)', 'transfer_with_fee(p_transfer jsonb, p_fee numeric default 0)']) {
  ok(sql.includes(`function public.${fn}`), `migrasi mendefinisikan ${fn}`)
}
ok(!/security definer/i.test(sql), 'security invoker: RLS tetap berlaku')
ok(/grant execute on function public\.transfer_with_fee\(jsonb, numeric\) to authenticated/.test(sql), 'hak execute authenticated')
ok(/revoke execute on function public\.tx_bulk_delete\(uuid\[\]\) from public, anon/.test(sql), 'dicabut dari anon')
const nama = readFileSync(new URL('../supabase/migrations/20261223120000_kunci_fungsi_rpc.sql', import.meta.url), 'utf8')
ok(nama.length > 0, 'migrasi sebelumnya terbaca')

console.log(`OK: ${n} pemeriksaan`)
