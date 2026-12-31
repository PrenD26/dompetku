import assert from 'node:assert/strict'
import { fase, susun, cincin, lamaHari, perHari, ikonKategori, ringkas } from '../src/lib/finance/perjalananLihat.js'

const t = (id, start, end, status = 'active') => ({ id, start, end, status, budget: 400000, links: {} })
assert.equal(lamaHari(t('a', '2026-12-10', '2026-12-12')), 3)
assert.deepEqual(fase(t('a', '2026-12-10', '2026-12-12'), '2026-12-11'), { kode: 'jalan', label: 'Hari 2 dari 3' })
assert.equal(fase(t('a', '2026-12-10', '2026-12-12'), '2026-12-07').label, '3 hari lagi')
assert.equal(fase(t('a', '2026-12-10', '2026-12-12'), '2026-12-09').label, 'Besok berangkat')
assert.equal(fase(t('a', '2026-12-10', '2026-12-12'), '2026-12-20').kode, 'lewat')
assert.equal(fase(t('a', '2026-12-10', '2026-12-12', 'done'), '2026-12-11').kode, 'selesai')

const hari = '2026-12-11'
const s = susun([t('lama', '2026-01-01', '2026-01-03', 'done'), t('lewat', '2026-11-01', '2026-11-02'), t('akan2', '2027-02-01', '2027-02-03'),
  t('akan1', '2027-01-01', '2027-01-03'), t('jalan', '2026-12-10', '2026-12-12'), t('baru', '2026-06-01', '2026-06-03', 'done')], hari)
assert.equal(s.utama.id, 'jalan')
assert.deepEqual(s.lainnya.map((x) => x.id), ['akan1', 'akan2', 'lewat'])
assert.deepEqual(s.riwayat.map((x) => x.id), ['baru', 'lama'])
assert.equal(susun([], hari).utama, null)

assert.equal(cincin(285000, 400000).pct, 71)
assert.equal(cincin(285000, 400000).sisa, 115000)
assert.equal(cincin(450000, 400000).lebih, true)
assert.ok(Math.abs(cincin(450000, 400000).dash - cincin(400000, 400000).dash) < 1e-9)
assert.equal(cincin(100, 0).ada, false)

const g = perHari([{ occurred_on: '2026-12-10' }, { occurred_on: '2026-12-11' }, { occurred_on: '2026-12-10' }])
assert.deepEqual(g.map((x) => [x.tanggal, x.list.length]), [['2026-12-11', 1], ['2026-12-10', 2]])
assert.equal(ikonKategori('Tiket')[0], 'ticket')
assert.equal(ikonKategori('Entah')[0], 'box')
const r = ringkas({ ...t('a', '2026-12-10', '2026-12-12'), links: { x: { category: 'Makanan', share: 100 } } }, [{ id: 'x', kind: 'pengeluaran', amount: 300000, occurred_on: '2026-12-10' }])
assert.equal(r.rataHari, 100000)
console.log('test-perjalanan-lihat: lulus')
