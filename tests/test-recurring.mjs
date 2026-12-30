/* Jadwal berulang multi-frekuensi + tawaran jadwal gaji (docs/peningkatan-kualitas.md, fase 3).
   Jalankan: `npm run test:berulang` */
import assert from 'node:assert/strict'
import {
  alignDue, cadenceLabel, cadenceOf, firstDue, hargaNaik, nextDate, occurrence, perLabel, perMonth, scheduleOf,
} from '../src/lib/finance/recurring.js'
import { detectJadwal, detectSalary } from '../src/lib/finance/gaji.js'

const at = (day) => new Date(`${day}T12:00:00`)
let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

check('baris lama tanpa freq dibaca bulanan tiap 1 kali', () => {
  assert.deepEqual(cadenceOf({ day_of_month: 15, next_due: '2026-11-15' }), { freq: 'bulanan', interval: 1, day: 15 })
  assert.deepEqual(cadenceOf({}), { freq: 'bulanan', interval: 1, day: 1 })
  assert.deepEqual(cadenceOf({ freq: 'ngawur', interval: 99, day_of_month: 40 }), { freq: 'bulanan', interval: 12, day: 31 })
  assert.equal(cadenceOf({ next_due: '2026-11-20' }).day, 20, 'tanpa day_of_month ikut tanggal jatuh tempo')
})

check('occurrence dan firstDue bulanan tidak berubah', () => {
  assert.equal(occurrence(2027, 1, 31), '2027-02-28')
  assert.equal(firstDue(20, at('2026-11-15')), '2026-11-20')
  assert.equal(firstDue(10, at('2026-11-15')), '2026-12-10')
  assert.equal(firstDue(15, at('2026-11-15')), '2026-11-15', 'hari ini ikut')
})

check('mingguan dan dua mingguan maju per hari', () => {
  assert.equal(nextDate('2026-11-20', { freq: 'mingguan' }), '2026-11-27')
  assert.equal(nextDate('2026-12-28', { freq: 'mingguan' }), '2027-01-04')
  assert.equal(nextDate('2026-11-20', { freq: 'dua_mingguan' }), '2026-12-04')
  assert.equal(nextDate('2026-11-20', { freq: 'mingguan', interval: 3 }), '2026-12-11')
})

check('bulanan menjepit tanggal 31 lalu kembali ke 31', () => {
  const r = { freq: 'bulanan', day_of_month: 31 }
  assert.equal(nextDate('2027-01-31', r), '2027-02-28')
  assert.equal(nextDate('2027-02-28', r), '2027-03-31')
  assert.equal(nextDate('2026-12-31', r), '2027-01-31', 'ganti tahun')
  assert.equal(nextDate('2027-01-15', { freq: 'bulanan', day_of_month: 15, interval: 2 }), '2027-03-15')
})

check('kuartalan maju tiga bulan, tahunan dua belas bulan', () => {
  assert.equal(nextDate('2026-11-30', { freq: 'kuartalan', day_of_month: 30 }), '2027-02-28')
  assert.equal(nextDate('2027-02-28', { freq: 'kuartalan', day_of_month: 30 }), '2027-05-30')
  assert.equal(nextDate('2026-03-15', { freq: 'tahunan', day_of_month: 15 }), '2027-03-15')
})

check('tahunan 29 Februari menjepit di tahun biasa dan kembali di tahun kabisat', () => {
  const r = { freq: 'tahunan', day_of_month: 29 }
  assert.equal(nextDate('2028-02-29', r), '2029-02-28')
  assert.equal(nextDate('2031-02-28', r), '2032-02-29')
})

check('alignDue: tanggal belum lewat dipakai apa adanya, yang lewat maju sesuai irama', () => {
  assert.equal(alignDue('2026-11-20', { freq: 'mingguan' }, at('2026-11-15')), '2026-11-20')
  assert.equal(alignDue('2026-11-15', { freq: 'mingguan' }, at('2026-11-15')), '2026-11-15', 'hari ini ikut')
  assert.equal(alignDue('2026-10-02', { freq: 'dua_mingguan' }, at('2026-11-15')), '2026-11-27')
  assert.equal(alignDue('2026-01-10', { freq: 'kuartalan', day_of_month: 10 }, at('2026-11-15')), '2027-01-10')
  assert.equal(alignDue('2025-12-24', { freq: 'tahunan', day_of_month: 24 }, at('2026-11-15')), '2026-12-24')
})

check('scheduleOf mingguan: semua kejadian sampai akhir siklus', () => {
  const r = { freq: 'mingguan', next_due: '2026-11-18', day_of_month: 18 }
  assert.deepEqual(scheduleOf(r, '2026-11-15', '2026-11-30').map((e) => e.date), ['2026-11-18', '2026-11-25'])
  assert.deepEqual(scheduleOf(r, '2026-11-15', '2026-11-17'), [])
})

check('scheduleOf bulanan sama seperti dulu', () => {
  const r = { day_of_month: 20, next_due: '2026-11-20' }
  assert.deepEqual(scheduleOf(r, '2026-11-15', '2026-11-30'), [{ date: '2026-11-20', overdue: false }])
  assert.deepEqual(scheduleOf(r, '2026-11-15', '2027-01-31').map((e) => e.date), ['2026-11-20', '2026-12-20', '2027-01-20'])
  assert.deepEqual(scheduleOf({ ...r, next_due: null }, '2026-11-15', '2026-11-30'), [])
})

check('scheduleOf terlambat: satu kejadian hari ini, lalu kejadian berikutnya tetap ikut', () => {
  const r = { freq: 'mingguan', next_due: '2026-11-08', day_of_month: 8 }
  const out = scheduleOf(r, '2026-11-15', '2026-11-30')
  assert.deepEqual(out.map((e) => [e.date, e.overdue]), [
    ['2026-11-15', true], ['2026-11-15', false], ['2026-11-22', false], ['2026-11-29', false],
  ])
  const monthly = scheduleOf({ day_of_month: 10, next_due: '2026-11-10' }, '2026-11-15', '2026-11-30')
  assert.deepEqual(monthly, [{ date: '2026-11-15', overdue: true }])
})

check('scheduleOf kuartalan dan tahunan hanya muncul bila jatuh dalam rentang', () => {
  const q = { freq: 'kuartalan', next_due: '2026-12-10', day_of_month: 10 }
  assert.deepEqual(scheduleOf(q, '2026-11-15', '2026-11-30'), [])
  assert.deepEqual(scheduleOf(q, '2026-11-15', '2026-12-31').map((e) => e.date), ['2026-12-10'])
  const y = { freq: 'tahunan', next_due: '2026-11-24', day_of_month: 24 }
  assert.deepEqual(scheduleOf(y, '2026-11-15', '2026-11-30').map((e) => e.date), ['2026-11-24'])
})

check('perMonth menyetarakan nominal ke per bulan', () => {
  assert.equal(perMonth({ amount: 100000 }), 100000, 'bulanan')
  assert.equal(perMonth({ amount: 100000, freq: 'mingguan' }), 433333)
  assert.equal(perMonth({ amount: 100000, freq: 'dua_mingguan' }), 216667)
  assert.equal(perMonth({ amount: 300000, freq: 'kuartalan' }), 100000)
  assert.equal(perMonth({ amount: 1200000, freq: 'tahunan' }), 100000)
  assert.equal(perMonth({ amount: 200000, freq: 'bulanan', interval: 2 }), 100000)
  assert.equal(perMonth({ amount: 'x' }), 0)
})

check('label jadwal memakai bahasa awam', () => {
  assert.equal(cadenceLabel({ day_of_month: 15, next_due: '2026-11-15' }), 'Tiap tgl 15')
  assert.equal(cadenceLabel({ freq: 'mingguan', next_due: '2026-11-20' }), 'Tiap Jumat')
  assert.equal(cadenceLabel({ freq: 'dua_mingguan', next_due: '2026-11-20' }), 'Tiap 2 minggu · Jumat')
  assert.equal(cadenceLabel({ freq: 'kuartalan', day_of_month: 15 }), 'Tiap 3 bulan · tgl 15')
  assert.equal(cadenceLabel({ freq: 'tahunan', day_of_month: 15, next_due: '2027-03-15' }), 'Tiap tahun · 15 Mar')
  assert.equal(cadenceLabel({ freq: 'bulanan', interval: 2, day_of_month: 5 }), 'Tiap 2 bulan · tgl 5')
  assert.equal(cadenceLabel({ freq: 'mingguan' }), 'Tiap minggu')
  assert.equal(perLabel({}), 'Per bulan')
  assert.equal(perLabel({ freq: 'dua_mingguan' }), 'Per 2 minggu')
  assert.equal(perLabel({ freq: 'tahunan' }), 'Per tahun')
  assert.equal(perLabel({ freq: 'kuartalan' }), 'Per 3 bulan')
})

/* ---- Tawaran jadwal gaji ---- */
const gaji = (days, amount = 5000000, extra = {}) =>
  days.map((d) => ({ kind: 'pemasukan', occurred_on: d, amount, note: 'Gaji PT Maju', account_id: 'bca', category_id: 'gaji', ...extra }))
const NOW = at('2026-12-15')

check('gaji bulanan terbaca dari riwayat dan jatuh tempo berikutnya diproyeksikan', () => {
  const s = detectSalary({ txs: gaji(['2026-08-25', '2026-09-25', '2026-10-26', '2026-11-25']) }, NOW)
  assert.equal(s.freq, 'bulanan')
  assert.equal(s.amount, 5000000)
  assert.equal(s.day_of_month, 25)
  assert.equal(s.next_due, '2026-12-25')
  assert.equal(s.account_id, 'bca')
  assert.equal(s.category_id, 'gaji')
  assert.equal(s.note, 'Gaji PT Maju')
  assert.equal(s.kind, 'pemasukan')
})

check('gaji dua mingguan dan mingguan', () => {
  const two = detectSalary({ txs: gaji(['2026-10-16', '2026-10-30', '2026-11-13', '2026-11-27', '2026-12-11'], 2000000) }, NOW)
  assert.equal(two.freq, 'dua_mingguan')
  assert.equal(two.next_due, '2026-12-25')
  const one = detectSalary({ txs: gaji(['2026-11-20', '2026-11-27', '2026-12-04', '2026-12-11'], 700000) }, NOW)
  assert.equal(one.freq, 'mingguan')
  assert.equal(one.next_due, '2026-12-18')
  assert.equal(one.day_of_month, 18, 'mingguan memakai tanggal jatuh tempo, bukan tengah riwayat')
})

check('gaji kuartalan butuh tiga kejadian dalam jendela', () => {
  const s = detectSalary({ txs: gaji(['2026-01-10', '2026-04-10', '2026-07-10', '2026-10-10'], 9000000) }, NOW)
  assert.equal(s.freq, 'kuartalan')
  assert.equal(s.next_due, '2027-01-10')
})

check('tidak ditawarkan bila riwayat belum cukup atau tidak rapi', () => {
  assert.equal(detectSalary({ txs: gaji(['2026-10-25', '2026-11-25']) }, NOW), null, 'baru dua kali')
  assert.equal(detectSalary({ txs: gaji(['2026-08-03', '2026-09-27', '2026-10-30', '2026-11-12']) }, NOW), null, 'jarak acak')
  assert.equal(detectSalary({ txs: [] }, NOW), null)
  assert.equal(detectSalary({}, NOW), null)
})

check('nominal yang melompat bukan gaji', () => {
  const txs = [
    ...gaji(['2026-09-25'], 5000000), ...gaji(['2026-10-25'], 1000000), ...gaji(['2026-11-25'], 12000000),
  ]
  assert.equal(detectSalary({ txs }, NOW), null)
})

check('lembur masih wajar: nominal dalam 25% dari median', () => {
  const txs = [
    ...gaji(['2026-09-25'], 5000000), ...gaji(['2026-10-25'], 5600000), ...gaji(['2026-11-25'], 4800000),
  ]
  assert.equal(detectSalary({ txs }, NOW).amount, 5000000)
})

check('gaji yang sudah berhenti tidak ditawarkan', () => {
  assert.equal(detectSalary({ txs: gaji(['2026-03-25', '2026-04-25', '2026-05-25', '2026-06-25']) }, NOW), null)
})

check('sudah ada jadwal pemasukan sebanding: tidak ada tawaran; jadwal dijeda tidak dihitung', () => {
  const txs = gaji(['2026-08-25', '2026-09-25', '2026-10-26', '2026-11-25'])
  const have = [{ kind: 'pemasukan', amount: 5000000, day_of_month: 25, active: true }]
  assert.equal(detectSalary({ txs, recurring: have }, NOW), null)
  assert.ok(detectSalary({ txs, recurring: [{ ...have[0], active: false }] }, NOW))
  assert.ok(detectSalary({ txs, recurring: [{ kind: 'pengeluaran', amount: 5000000, day_of_month: 25 }] }, NOW))
  assert.ok(detectSalary({ txs, recurring: [{ kind: 'pemasukan', amount: 500000, day_of_month: 25 }] }, NOW), 'jadwal kecil tidak menutupi gaji')
})

check('yang dipilih pemasukan terbesar yang berulang; pengeluaran dan transfer diabaikan', () => {
  const sewa = [
    ...gaji(['2026-08-05', '2026-09-05', '2026-10-05', '2026-11-05'], 1500000, { note: 'Sewa kamar kos', category_id: 'sewa' }),
  ]
  const txs = [
    ...sewa,
    ...gaji(['2026-08-25', '2026-09-25', '2026-10-26', '2026-11-25']),
    ...gaji(['2026-08-25', '2026-09-25', '2026-10-26', '2026-11-25'], 99000000, { kind: 'pengeluaran' }),
    ...gaji(['2026-08-25', '2026-09-25', '2026-10-26', '2026-11-25'], 99000000, { kind: 'transfer' }),
  ]
  assert.equal(detectSalary({ txs }, NOW).amount, 5000000)
})

check('gaji tanpa keterangan dikelompokkan lewat kategori; gaji terbelah sehari dijumlahkan', () => {
  const dates = ['2026-08-25', '2026-09-25', '2026-10-26', '2026-11-25']
  const none = detectSalary({ txs: gaji(dates, 5000000, { note: null }) }, NOW)
  assert.equal(none.amount, 5000000)
  assert.equal(none.note, null)
  const split = detectSalary({ txs: [...gaji(dates, 3000000, { note: 'Gaji pokok' }), ...gaji(dates, 2000000, { note: 'Gaji pokok' })] }, NOW)
  assert.equal(split.amount, 5000000)
  assert.equal(detectSalary({ txs: gaji(dates, 5000000, { note: null, category_id: null }) }, NOW), null, 'tanpa kunci tak bisa dikelompokkan')
})

check('riwayat lebih tua dari 400 hari tidak dihitung', () => {
  assert.equal(detectSalary({ txs: gaji(['2025-01-25', '2025-02-25', '2025-03-25']) }, NOW), null)
})

/* ---- Tawaran jadwal tagihan (pengeluaran) ---- */
const tagihan = (days, amount = 54000, extra = {}) =>
  days.map((d) => ({ kind: 'pengeluaran', occurred_on: d, amount, note: 'Netflix', account_id: 'bca', category_id: 'hiburan', ...extra }))

check('tagihan bulanan berulang ditawarkan sebagai jadwal pengeluaran', () => {
  const s = detectJadwal({ txs: tagihan(['2026-08-20', '2026-09-20', '2026-10-20', '2026-11-20']), kind: 'pengeluaran' }, NOW)
  assert.equal(s.kind, 'pengeluaran')
  assert.equal(s.freq, 'bulanan')
  assert.equal(s.amount, 54000)
  assert.equal(s.next_due, '2026-12-20')
  assert.equal(s.note, 'Netflix')
  assert.equal(detectSalary({ txs: tagihan(['2026-08-20', '2026-09-20', '2026-10-20', '2026-11-20']) }, NOW), null, 'pengeluaran tidak dianggap gaji')
})

check('jadwal tagihan yang sudah ada tidak ditawarkan lagi', () => {
  const txs = tagihan(['2026-08-20', '2026-09-20', '2026-10-20', '2026-11-20'])
  const same = [{ id: 'r', kind: 'pengeluaran', note: 'Netflix', amount: 54000, day_of_month: 20, next_due: '2026-12-20', active: true }]
  assert.equal(detectJadwal({ txs, recurring: same, kind: 'pengeluaran' }, NOW), null)
  assert.ok(detectJadwal({ txs, recurring: [{ ...same[0], active: false }], kind: 'pengeluaran' }, NOW), 'jadwal dijeda tidak menutupi')
  assert.ok(detectJadwal({ txs, recurring: [{ ...same[0], note: 'Spotify' }], kind: 'pengeluaran' }, NOW), 'jadwal merchant lain tidak menutupi')
  assert.equal(detectJadwal({ txs: gaji(['2026-08-20', '2026-09-20', '2026-10-20', '2026-11-20']), kind: 'pengeluaran' }, NOW), null, 'pemasukan tidak dianggap tagihan')
})

/* ---- Langganan naik harga ---- */
const langganan = (days, amount) =>
  days.map((d) => ({ kind: 'pengeluaran', occurred_on: d, amount, note: 'Netflix', category_id: 'hiburan' }))

check('langganan yang tagihannya naik terdeteksi dari dua tagihan sebelumnya', () => {
  const rec = [{ id: 'r1', kind: 'pengeluaran', note: 'Netflix', amount: 54000, active: true }]
  const txs = [...langganan(['2026-09-20', '2026-10-20'], 54000), ...langganan(['2026-11-20'], 62000)]
  const list = hargaNaik({ txs, recurring: rec, categories: [{ id: 'hiburan', name: 'Hiburan' }] }, NOW)
  assert.equal(list.length, 1)
  assert.equal(list[0].label, 'Netflix')
  assert.equal(list[0].from, 54000)
  assert.equal(list[0].to, 62000)
  assert.equal(list[0].pct, 15)
  assert.equal(list[0].diff, 8000)
})

check('kenaikan kecil, penurunan, dan riwayat kurang dari tiga tagihan tidak dilaporkan', () => {
  const rec = [{ id: 'r1', kind: 'pengeluaran', note: 'Netflix', amount: 54000, active: true }]
  const three = (last) => [...langganan(['2026-09-20', '2026-10-20'], 54000), ...langganan(['2026-11-20'], last)]
  assert.equal(hargaNaik({ txs: three(55500), recurring: rec }, NOW).length, 0, 'naik di bawah 5% diabaikan')
  assert.equal(hargaNaik({ txs: three(45000), recurring: rec }, NOW).length, 0, 'turun bukan kenaikan')
  assert.equal(hargaNaik({ txs: langganan(['2026-10-20', '2026-11-20'], 54000), recurring: rec }, NOW).length, 0, 'butuh tiga tagihan')
  const parkir = [5000, 5000, 5300].map((amount, i) => ({
    kind: 'pengeluaran', occurred_on: ['2026-09-20', '2026-10-20', '2026-11-20'][i], amount, note: 'Parkir',
  }))
  assert.equal(hargaNaik({ txs: parkir, recurring: [{ ...rec[0], note: 'Parkir' }] }, NOW).length, 0, 'naik di bawah Rp1.000 diabaikan')
})

check('pencocokan lewat kategori bila jadwal tanpa keterangan; nonaktif dan pemasukan dilewati', () => {
  const rec = { id: 'r1', kind: 'pengeluaran', note: null, category_id: 'hiburan', amount: 54000, active: true }
  const txs = ['2026-09-20', '2026-10-20', '2026-11-20'].map((d, i) => ({
    kind: 'pengeluaran', occurred_on: d, amount: i === 2 ? 62000 : 54000, note: i === 2 ? 'Netflix' : 'Langganan film', category_id: 'hiburan',
  }))
  const cats = [{ id: 'hiburan', name: 'Hiburan' }]
  assert.equal(hargaNaik({ txs, recurring: [rec], categories: cats }, NOW)[0]?.label, 'Hiburan')
  assert.equal(hargaNaik({ txs, recurring: [{ ...rec, active: false }], categories: cats }, NOW).length, 0)
  assert.equal(hargaNaik({ txs, recurring: [{ ...rec, kind: 'pemasukan' }], categories: cats }, NOW).length, 0)
})

console.log(`\n${n} tes jadwal berulang lulus`)
