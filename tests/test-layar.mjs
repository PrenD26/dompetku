import assert from 'node:assert/strict'
import { bersihkan, gabung, keHasil, pasangIsiSaldo, bacaLayar, isGambar } from '../src/lib/impor/layar.js'
import { startBatch, susunBerkas, tambahBerkas } from '../src/lib/impor/antrean.js'

const b = (date, amount, title = 'Pembayaran', detail = 'Toko', sign = '-', status = '') => ({ date, amount, title, detail, sign, status })
const a = bersihkan({ rows: [
  b('2026-12-19', 15760, 'Pembayaran', 'Shopee Marketplace', '-', 'Gagal'),
  b('2026-12-19', 20000, 'Isi Saldo', 'Dari Bank Transfer - SeaBank', '+'),
] })
const c = bersihkan({ rows: [
  b('2026-12-18', 18020, 'Pembayaran', 'Shopee Marketplace'),
  b(null, 46995, 'Listrik PLN'),
] })
const d = bersihkan({ rows: [
  { date: '2026-12-18' },
  b('2026-12-18', 18020, 'Pembayaran', 'Shopee Marketplace'),
  b('2026-12-07', 4000), b('2026-12-07', 4000),
] })
const m = gabung([d, a, c])
assert.equal(m.celah.length >= 1, true)
const m2 = gabung([[b('2026-12-18', 50000, 'Isi Saldo'), b('2026-12-18', 18020)], [b('2026-12-18', 18020), b('2026-12-07', 4000), b('2026-12-07', 4000)]])
assert.equal(m2.ganda, 1)
assert.equal(m2.rows.length, 4, 'pembelian kembar tetap dua')
const h = keHasil(gabung([a]))
assert.equal(h.rows.length, 1, 'gagal tidak dicatat')
const rows = h.rows.map((r) => ({ ...r, include: true, account_id: 'sp' }))
const p = pasangIsiSaldo(rows, [{ id: 'sp', name: 'ShopeePay' }, { id: 'sb', name: 'SeaBank' }])
assert.equal(p.rows[0].kind, 'transfer')
assert.equal(p.rows[0].pair.fromAccountId, 'sb')
assert.equal(pasangIsiSaldo(rows, [{ id: 'sp', name: 'ShopeePay' }]).warnings.length, 1)
/* Gagal sesaat diulang; bacaan yang berhasil tidak diulang saat mencoba lagi. */
const shot = (name) => ({ name, size: 1, lastModified: 1, type: 'image/png' })
const ok = { rows: [b('2026-12-18', 1000)] }
const cache = new Map()
const opt = (invoke) => ({ invoke, toDataUrl: async (f) => f.name, today: '2026-12-25', cache, wait: async () => {} })
let n = 0
await bacaLayar([shot('1')], opt(async () => { n += 1; if (n < 3) throw new Error('putus'); return ok }))
assert.equal(n, 3)
n = 0
const galat = Object.assign(new Error('x'), { context: new Response(JSON.stringify({ error: 'upstream_unreachable' })) })
await assert.rejects(bacaLayar([shot('1'), shot('2')], opt(async () => { n += 1; throw galat })), /ke-2.*terlalu lama/)
assert.equal(n, 3, 'gambar pertama diambil dari cache')

/* Screenshot tambahan digabung; dokumen masuk antrean. */
const awal = startBatch(susunBerkas([shot('1')], isGambar))
const t = tambahBerkas(awal, [shot('2'), { name: 'a.csv' }], isGambar)
assert.equal(t.ulang, true)
assert.equal(t.batch.files[0].gambar.length, 2)
assert.equal(t.batch.files.length, 2)
assert.equal(tambahBerkas(awal, [], isGambar).batch, awal)
console.log('OK')
