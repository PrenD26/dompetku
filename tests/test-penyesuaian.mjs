/* Penyesuaian saldo + kategori sistem. Jalankan: `node tests/test-penyesuaian.mjs` */
import assert from 'node:assert/strict'
import {
  hitungPenyesuaian, payloadPenyesuaian, rencanaPenyesuaian,
} from '../src/lib/finance/penyesuaian.js'
import {
  SISTEM_SALDO, NAMA_SALDO, isSistem, sistemUntuk, kategoriPilihan, idSistem,
} from '../src/lib/finance/kategoriSistem.js'
import { applyPrefs } from '../src/lib/finance/kategoriPref.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

const BANK = { id: 'b1', name: 'BCA', kind: 'bank', balance: 500_000 }
const SPL = { id: 's1', name: 'SPayLater', kind: 'paylater', balance: -300_000 }
const cats = () => [
  { id: 1, kind: 'pengeluaran', name: NAMA_SALDO, icon: 'scale-balanced', user_id: null, sistem: SISTEM_SALDO },
  { id: 2, kind: 'pemasukan', name: NAMA_SALDO, icon: 'scale-balanced', user_id: null, sistem: SISTEM_SALDO },
  { id: 3, kind: 'pengeluaran', name: 'Makan', icon: 'utensils', user_id: null },
  { id: 4, kind: 'pengeluaran', name: 'Arsip', user_id: 'u1', archived_at: '2026-12-01T00:00:00Z' },
  { id: 5, kind: 'pemasukan', name: 'Gaji', user_id: null },
]

check('kategori sistem: penanda, pencarian per jenis, dan pilihan pengguna', () => {
  const c = cats()
  assert.equal(isSistem(c[0]), true)
  assert.equal(isSistem(c[2]), false)
  assert.equal(sistemUntuk(c, 'pengeluaran')?.id, 1)
  assert.equal(sistemUntuk(c, 'pemasukan')?.id, 2)
  assert.equal(sistemUntuk(c, 'transfer'), null)
  assert.deepEqual(kategoriPilihan(c).map((x) => x.id), [3, 5])
  assert.deepEqual(kategoriPilihan(c, 'pengeluaran').map((x) => x.id), [3])
  assert.deepEqual([...idSistem(c)].sort(), ['1', '2'])
})

check('applyPrefs tidak menyentuh kategori sistem', () => {
  const c = cats()
  const out = applyPrefs(c, [
    { category_id: 1, hidden: true, updated_at: '2026-12-22T01:00:00Z' },
    { category_id: 3, hidden: true, updated_at: '2026-12-22T01:00:00Z' },
  ])
  assert.equal(out[0].archived_at, undefined)
  assert.equal(out[2].archived_at, '2026-12-22T01:00:00Z')
})

check('hitungPenyesuaian wallet biasa: naik = pemasukan, turun = pengeluaran, sama = tanpa transaksi', () => {
  assert.deepEqual(hitungPenyesuaian(BANK, ''), {
    bill: false, now: 500_000, next: null, diff: null, kind: null, amount: null,
  })
  assert.deepEqual(hitungPenyesuaian(BANK, 650_000), {
    bill: false, now: 500_000, next: 650_000, diff: 150_000, kind: 'pemasukan', amount: 150_000,
  })
  assert.deepEqual(hitungPenyesuaian(BANK, 420_000), {
    bill: false, now: 500_000, next: 420_000, diff: -80_000, kind: 'pengeluaran', amount: 80_000,
  })
  const zero = hitungPenyesuaian(BANK, 500_000)
  assert.equal(zero.diff, 0)
  assert.equal(zero.kind, null)
  assert.equal(zero.amount, 0)
})

check('hitungPenyesuaian paylater: tagihan dibaca positif dan jenisnya terbalik', () => {
  const now = hitungPenyesuaian(SPL, '')
  assert.equal(now.bill, true)
  assert.equal(now.now, 300_000)
  const naik = hitungPenyesuaian(SPL, 350_000)
  assert.equal(naik.diff, 50_000)
  assert.equal(naik.kind, 'pengeluaran')
  assert.equal(naik.amount, 50_000)
  const turun = hitungPenyesuaian(SPL, 200_000)
  assert.equal(turun.diff, -100_000)
  assert.equal(turun.kind, 'pemasukan')
  assert.equal(turun.amount, 100_000)
  assert.equal(hitungPenyesuaian(SPL, 300_000).diff, 0)
})

check('payloadPenyesuaian berbentuk transaksi Penyesuaian saldo', () => {
  const p = payloadPenyesuaian({
    accountId: 'b1', kind: 'pengeluaran', amount: -80_000, categoryId: 1,
    occurredOn: '2026-12-22', occurredTime: '14:05',
  })
  assert.deepEqual(p, {
    kind: 'pengeluaran',
    account_id: 'b1',
    to_account_id: null,
    category_id: 1,
    amount: 80_000,
    note: 'Penyesuaian saldo',
    occurred_on: '2026-12-22',
    occurred_time: '14:05',
  })
  assert.equal(payloadPenyesuaian({
    accountId: 'b1', kind: 'pemasukan', amount: 1000, categoryId: 2, occurredOn: '2026-12-22',
  }).occurred_time, null)
})

check('rencanaPenyesuaian memilih kategori sistem sesuai jenis', () => {
  const c = cats()
  const naik = rencanaPenyesuaian({ account: BANK, target: 650_000, categories: c, today: '2026-12-22', time: '09:30' })
  assert.equal(naik.error, null)
  assert.equal(naik.category.id, 2)
  assert.equal(naik.payload.kind, 'pemasukan')
  assert.equal(naik.payload.category_id, 2)
  assert.equal(naik.payload.amount, 150_000)
  assert.equal(naik.payload.occurred_on, '2026-12-22')
  assert.equal(naik.payload.occurred_time, '09:30')

  const turun = rencanaPenyesuaian({ account: BANK, target: 420_000, categories: c, today: '2026-12-22' })
  assert.equal(turun.category.id, 1)
  assert.equal(turun.payload.kind, 'pengeluaran')
  assert.equal(turun.payload.category_id, 1)
  assert.equal(turun.payload.amount, 80_000)

  const spl = rencanaPenyesuaian({ account: SPL, target: 400_000, categories: c, today: '2026-12-22' })
  assert.equal(spl.payload.kind, 'pengeluaran')
  assert.equal(spl.payload.account_id, 's1')
  assert.equal(spl.payload.amount, 100_000)
})

check('rencanaPenyesuaian: selisih 0 tanpa transaksi, angka kosong/kategori hilang = galat', () => {
  const c = cats()
  const same = rencanaPenyesuaian({ account: BANK, target: 500_000, categories: c, today: '2026-12-22' })
  assert.equal(same.error, null)
  assert.equal(same.payload, null)
  assert.equal(same.category, null)

  assert.match(rencanaPenyesuaian({ account: BANK, target: '', categories: c, today: '2026-12-22' }).error, /saldo/)
  assert.match(rencanaPenyesuaian({ account: SPL, target: '', categories: c, today: '2026-12-22' }).error, /tagihan/)
  const missing = rencanaPenyesuaian({ account: BANK, target: 1_000, categories: [c[2]], today: '2026-12-22' })
  assert.match(missing.error, /Jalankan migrasi terbaru dulu/)
  assert.equal(missing.payload, null)
})

console.log(`\n${n} pemeriksaan lolos`)
