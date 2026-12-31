/* Cocokkan saldo mingguan: jatuh tempo, rencana banyak wallet, jadwal notifikasi.
   Jalankan: `node tests/test-cocok-saldo.mjs` */
import assert from 'node:assert/strict'
import { COCOK_HARI, HARI_COCOK, jadwalCocokSaldo, jatuhCocok, rencanaCocokSaldo } from '../src/lib/finance/cocokSaldo.js'
import { NAMA_SALDO, SISTEM_SALDO } from '../src/lib/finance/kategoriSistem.js'

/* localStorage palsu, dipasang sebelum modul view diimpor. */
const store = new Map()
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)) },
  removeItem: (k) => { store.delete(k) },
}
const view = await import('../src/lib/view/cocokSaldo.js')

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

const cats = () => [
  { id: 1, kind: 'pengeluaran', name: NAMA_SALDO, sistem: SISTEM_SALDO },
  { id: 2, kind: 'pemasukan', name: NAMA_SALDO, sistem: SISTEM_SALDO },
  { id: 3, kind: 'pengeluaran', name: 'Makan' },
]
const BANK = { id: 'b1', name: 'BCA', kind: 'bank', balance: 500_000 }
const TUNAI = { id: 'c1', name: 'Tunai', kind: 'tunai', balance: 100_000 }
const SPL = { id: 's1', name: 'SPayLater', kind: 'paylater', balance: -300_000 }

check('jatuh tempo mingguan: belum pernah, lewat 7 hari, dan ditunda', () => {
  assert.equal(COCOK_HARI, 7)
  assert.equal(jatuhCocok({}, '2026-12-31'), true)
  assert.equal(jatuhCocok({ last: '2026-12-24' }, '2026-12-31'), true)
  assert.equal(jatuhCocok({ last: '2026-12-25' }, '2026-12-31'), false)
  assert.equal(jatuhCocok({ last: '2026-12-25', tunda: '2026-12-31' }, '2026-12-31'), false)
  assert.equal(jatuhCocok({ last: '2026-12-25', tunda: '2026-12-30' }, '2026-12-31'), false, 'masih belum 7 hari')
  assert.equal(jatuhCocok({ last: '2026-12-24', tunda: '2026-12-30' }, '2026-12-31'), true, 'tunda lama tidak menahan')
  assert.equal(jatuhCocok({}, ''), false)
})

check('rencana banyak wallet: selisih, sama, kosong, dan paylater', () => {
  const r = rencanaCocokSaldo({
    accounts: [BANK, TUNAI, SPL],
    targets: { b1: '650000', c1: '', s1: '350000' },
    categories: cats(),
    today: '2026-12-31',
    time: '19:30',
  })
  assert.equal(r.items.length, 2, 'wallet kosong dilewati')
  assert.deepEqual(r.diisi, ['b1', 's1'])
  assert.equal(r.errors.length, 0)
  assert.equal(r.payloads.length, 2)
  const [bank, spl] = r.payloads
  assert.deepEqual([bank.kind, bank.amount, bank.account_id, bank.category_id, bank.occurred_on, bank.occurred_time], ['pemasukan', 150_000, 'b1', 2, '2026-12-31', '19:30'])
  assert.deepEqual([spl.kind, spl.amount, spl.account_id, spl.category_id], ['pengeluaran', 50_000, 's1', 1])
  assert.equal(bank.note, 'Penyesuaian saldo')
})

check('rencana banyak wallet: angka sama tanpa transaksi, migrasi hilang = galat', () => {
  const same = rencanaCocokSaldo({ accounts: [BANK], targets: { b1: '500000' }, categories: cats(), today: '2026-12-31' })
  assert.equal(same.errors.length, 0)
  assert.equal(same.payloads.length, 0)
  assert.equal(same.items.length, 1)
  assert.equal(same.items[0].diff, 0)

  const rusak = rencanaCocokSaldo({ accounts: [BANK], targets: { b1: '600000' }, categories: [cats()[2]], today: '2026-12-31' })
  assert.equal(rusak.payloads.length, 0)
  assert.equal(rusak.errors.length, 1)
  assert.match(rusak.errors[0].error, /Jalankan migrasi terbaru dulu/)
})

check('jadwal notifikasi mingguan APK', () => {
  const j = jadwalCocokSaldo()
  assert.equal(j.on.weekday, HARI_COCOK)
  assert.equal(j.on.hour, 9)
  assert.equal(j.extra.type, 'saldo')
  assert.equal(j.extra.ref, 'cocok')
  assert.ok(j.id > 0)
  assert.match(j.title, /Cocokkan saldo/)
  assert.equal(jadwalCocokSaldo({ jam: 10 }).on.hour, 10)
})

check('penanda perangkat: baca, catat selesai, tunda, dan saklar notifikasi', () => {
  store.clear()
  const uid = 'u1'
  assert.deepEqual(view.bacaCocok(uid), {})
  view.tundaCocok(uid, '2026-12-31')
  assert.equal(view.bacaCocok(uid).tunda, '2026-12-31')
  view.catatCocok(uid, '2026-12-31')
  assert.deepEqual(view.bacaCocok(uid), { last: '2026-12-31', tunda: null })
  assert.equal(jatuhCocok(view.bacaCocok(uid), '2027-01-01'), false)
  assert.equal(jatuhCocok(view.bacaCocok(uid), '2027-01-07'), true)
  assert.equal(view.cocokNotifAktif(uid), false)
  view.setCocokNotifAktif(uid, true)
  assert.equal(view.cocokNotifAktif(uid), true)
  view.setCocokNotifAktif(uid, false)
  assert.equal(view.cocokNotifAktif(uid), false)
  assert.deepEqual(view.bacaCocok(''), {})
})

console.log(`\n${n} pemeriksaan lolos`)
