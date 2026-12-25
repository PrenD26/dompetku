import assert from 'node:assert/strict'
import { bersihkan, gabung, keHasil, pasangIsiSaldo } from '../src/lib/impor/layar.js'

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
console.log('OK')
