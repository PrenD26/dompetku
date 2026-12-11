/* Impor statement berkantong (Krom) tanpa browser: `node tests/test-impor-kantong.mjs`.
   Halaman PDF dirakit dari potongan teks berkoordinat (data rekaan), jadi tidak butuh pdf.js. */
import {
  rowsFromPdfPages, splitPockets, finalizeRows, pairByRef, markDuplicates, markPairDuplicates,
  findTransferPairs, planKantong, pocketWalletName,
} from '../src/lib/impor/impor.js'
import { detectWalletFromLegal } from '../src/lib/impor/statementAi.js'

let fails = 0
const eq = (a, b, label) => {
  const ok = JSON.stringify(a) === JSON.stringify(b)
  if (!ok) { fails++; console.log(`FAIL ${label}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`) }
  else console.log(`ok   ${label}`)
}

/* ---- rakitan halaman ---- */
const items = []
let y = 1100
const put = (str, x) => items.push({ str, x, y, w: str.length * 4.2, h: 7.9 })
const line = (cells, gap = 13) => { for (const [s, x] of cells) put(s, x); y -= gap }
const head = (name, rek, awal, masuk, akhir, keluar) => {
  line([[name, 15]], 20)
  line([[`No. Rek. /Acc. No. ${rek}`, 15]], 20)
  line([['Saldo Sebelumnya / Previous Balance', 17], [awal, 313], ['Total Pemasukan / Total Incoming', 502], [masuk, 768]])
  line([['Saldo Akhir / Ending Balance', 17], [akhir, 292], ['Total Pengeluaran / Total Outgoing', 502], [keluar, 772]], 20)
  line([['Tanggal & Waktu', 25], ['Detail Transaksi', 187], ['Tipe Transaksi', 510], ['Jumlah', 787]])
  line([['Date & Time', 25], ['Transactions Detail', 186], ['Transactions Type', 510], ['Amount', 791]], 20)
}
const tx = (date, detail, ref, type, amount) => {
  line([[date, 25], [detail, 186], [type, 510], [amount, 764]])
  line([['11.04 WIB', 25], [ref, 186]], 20)
}
line([['E-Statement Oktober 2026', 716]])
line([['Rincian Transaksi /Transaction History', 15]], 20)
head('Tabungan Utama', '770000000001', 'Rp0,00', '+Rp60.000,00', 'Rp35.000,00', '-Rp25.000,00')
tx('22 October 2026', 'Tumbas Rokok', '4004E931792641885691', 'Pemindahan Saldo', '+Rp50.000,00')
tx('22 October 2026', 'Pt Tokopedia', 'QRIS4E9317926420430218', 'Pembayaran QRIS', '-Rp25.000,00')
tx('31 October 2026', 'Tumbas Rokok', '4004E931793436096842', 'Pemindahan Saldo', '+Rp10.000,00')
head('Tumbas Rokok', '770000000002', 'Rp500.000,00', '+Rp1.000.000,00', 'Rp1.440.000,40', '-Rp60.000,00')
tx('01 October 2026', 'Seabank', '9a14E91790799046036', 'Transfer Masuk', '+Rp1.000.000,00')
tx('22 October 2026', 'Pencairan Dana Ke Tabungan Utama', '4004E931792641885691', 'Pemindahan Saldo', '-Rp50.000,00')
tx('31 October 2026', 'Pencairan Dana Ke Tabungan Utama', '4004E931793436096842', 'Pemindahan Saldo', '-Rp10.000,00')
line([['PT Krom Bank Indonesia Tbk berizin dan diawasi oleh OJK', 110]])
const pages = [items]

const res = rowsFromPdfPages(pages, {})
console.log('--- baca ---')
eq(res.rows.length, 6, 'enam baris dari dua kantong')
eq(res.rows.map((r) => r.pocket), ['Tabungan Utama', 'Tabungan Utama', 'Tabungan Utama', 'Tumbas Rokok', 'Tumbas Rokok', 'Tumbas Rokok'], 'kantong tiap baris')
eq(res.rows[0].ref, '4004E931792641885691', 'kode referensi terbaca')
eq(res.rows[1].ref, 'QRIS4E9317926420430218', 'kode referensi QRIS terbaca')
eq(res.meta.kantong.map((k) => [k.name, k.awal, k.akhir]), [['Tabungan Utama', 0, 35000], ['Tumbas Rokok', 500000, 1440000]], 'ringkasan per kantong')
eq(res.meta.kantong.map((k) => k.valid), [true, true], 'total tiap kantong cocok dengan barisnya')
eq(res.meta.kantong[0].tanggal, '2026-10-31', 'tanggal saldo akhir = hari terakhir statement')

console.log('--- pisah kantong ---')
eq(pocketWalletName('Krom', 'Tumbas Rokok'), 'Krom · Tumbas Rokok', 'nama wallet kantong')
eq(pocketWalletName('', 'Tumbas Rokok'), 'Tumbas Rokok', 'tanpa nama bank')
eq(pocketWalletName('Krom', 'Krom'), 'Krom', 'tidak digandakan')
eq(splitPockets(res.rows, { ...res.meta, kantong: [res.meta.kantong[0]] }, { bank: 'Krom' }).split, false, 'satu kantong tidak dipisah')
const sp = splitPockets(res.rows, res.meta, { bank: 'Krom' })
eq(sp.split, true, 'dua kantong dipisah')
eq(sp.rows[0].wallet_name, 'Krom · Tabungan Utama', 'baris diarahkan ke wallet kantongnya')
eq(sp.rows[0].note, 'Tumbas Rokok · Pemindahan Saldo', 'awalan kantong dibuang dari keterangan')

const pipeline = (known, txs) => {
  const accounts = [...known]
  const pockets = sp.pockets.map((p) => {
    let w = accounts.find((a) => a.name === p.walletName)
    if (!w) { w = { id: `baru:${p.walletName}`, name: p.walletName, kind: 'bank', balance: 0, opening_balance: 0, pending: true }; accounts.push(w) }
    return { ...p, accountId: w.id }
  })
  let rows = finalizeRows(sp.rows, { accounts, categories: [], fallbackAccount: pockets[0].accountId })
  rows = pairByRef(rows, accounts)
  rows = markPairDuplicates(markDuplicates(rows, txs), txs)
  rows = findTransferPairs(rows, txs, accounts)
  return { accounts, pockets, rows }
}
const isPicked = (r) => Boolean(r.include && !r.pairedInto && r.pair?.source !== 'existing' && r.account_id && Number(r.amount) > 0 && r.date)

console.log('--- wallet "Krom" lama tidak menelan kantong ---')
const old = { id: 'lama', name: 'Krom', kind: 'bank', balance: 0, opening_balance: 0 }
const withOld = pipeline([old], [])
eq(withOld.rows.some((r) => r.account_id === 'lama'), false, 'tidak ada baris masuk wallet Krom lama')

console.log('--- transfer antar kantong ---')
const first = pipeline([], [])
const picked = first.rows.filter(isPicked)
eq(first.rows.filter((r) => r.pair).length, 4, 'dua pasang = empat baris berpasangan')
eq(picked.length, 4, 'enam baris menjadi empat transaksi')
eq(picked.filter((r) => r.pair).map((r) => [r.amount, r.pair.fromAccountId, r.pair.toAccountId]),
  [[50000, 'baru:Krom · Tumbas Rokok', 'baru:Krom · Tabungan Utama'], [10000, 'baru:Krom · Tumbas Rokok', 'baru:Krom · Tabungan Utama']], 'arah transfer asal → tujuan')
eq(picked.find((r) => r.pair).note, 'Pindah saldo Tumbas Rokok → Tabungan Utama', 'keterangan transfer tetap')
eq(first.rows.filter((r) => r.kind === 'pemasukan' && /Pemindahan/.test(r.note || '')).length, 0, 'tidak ada pemasukan palsu')

console.log('--- saldo per kantong ---')
const plans = planKantong({ mode: 'samakan', pockets: first.pockets, rows: picked, accounts: first.accounts, txs: [], trades: [] })
eq(plans.map((p) => [p.pocket, p.opening, p.after, p.selisih]), [['Tabungan Utama', 0, 35000, 0], ['Tumbas Rokok', 500000, 1440000, 0]], 'saldo awal dan akhir cocok statement')
eq(plans.reduce((s, p) => s + p.after, 0), 1475000, 'jumlah semua kantong')
const awal = planKantong({ mode: 'awal', pockets: first.pockets, rows: picked, accounts: first.accounts })
eq(awal.map((p) => p.opening), [0, 500000], 'cara "awal" memakai saldo awal statement')
const tetap = planKantong({ mode: 'tetap', pockets: first.pockets, rows: picked, accounts: first.accounts })
eq(tetap.map((p) => p.opening), [0, 0], 'cara "tetap" tidak mengubah saldo awal')

console.log('--- impor ulang ---')
let n = 0
const saved = picked.map((r) => ({
  id: `t${n++}`, kind: r.pair ? 'transfer' : r.kind, account_id: r.pair ? r.pair.fromAccountId : r.account_id,
  to_account_id: r.pair ? r.pair.toAccountId : null, amount: r.amount, note: r.note, occurred_on: r.date,
}))
const again = pipeline(first.accounts.map((a) => ({ ...a, pending: false })), saved)
eq(again.rows.filter(isPicked).length, 0, 'impor ulang tidak menambah transaksi')

console.log('--- bank dari kaki halaman ---')
eq(detectWalletFromLegal(pages)?.name, 'Krom', 'nama bank dari baris PT … Bank')
eq(detectWalletFromLegal([[{ str: 'Pt Tokopedia', x: 0, y: 0, w: 1, h: 1 }]]), null, 'merchant bukan bank')

console.log(fails ? `\n${fails} GAGAL` : '\nsemua lolos')
process.exit(fails ? 1 : 0)
