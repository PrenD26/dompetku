/* Pemeriksaan pembaca impor CSV/XLSX/PDF tanpa browser: `node tests/test-impor.mjs`.
   PDF uji dibuat sendiri dengan jsPDF lalu dibaca ulang lewat pdf.js; XLSX uji
   dibuat dengan fflate lalu dibaca lewat `read-excel-file` (jalur yang sama
   dengan aplikasi). */
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { zipSync, strToU8 } from 'fflate'
import {
  parseAmount, parseAmountCents, amountSign, parseDate, rowsFromCsv, rowsFromMatrix, linesFromItems, rowsFromPdfPages,
  finalizeRows, reparseDates, markDuplicates, dedupeKey, cleanNote, cleanPdfText, composePdfNote, cellText, dateText,
  withSaldoChain, saldoMeta, sumWalletEffects, rowEffect, planSaldo, findTransferPairs,
  roleOfLabel, parseStatementDate, findStatementPeriod,
} from '../src/lib/impor/impor.js'
import { readXlsxMatrix } from '../src/lib/impor/imporXlsx.js'

let fails = 0
const eq = (a, b, label) => {
  const ok = JSON.stringify(a) === JSON.stringify(b)
  if (!ok) { fails++; console.log(`FAIL ${label}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`) }
  else console.log(`ok   ${label}`)
}

console.log('--- parseAmount ---')
eq(parseAmount('Rp 1.234.567'), 1234567, 'rupiah titik ribuan')
eq(parseAmount('1,234,567.89'), 1234568, 'us format')
eq(parseAmount('1.234,56'), 1235, 'id desimal')
eq(parseAmount('(25.000)'), -25000, 'kurung negatif')
eq(parseAmount('-Rp 25.000'), -25000, 'minus rupiah')
eq(parseAmount('25.000'), 25000, 'tanpa prefix')
eq(parseAmount('-'), null, 'strip')
eq(parseAmount(''), null, 'kosong')
eq(parseAmount('0'), 0, 'nol')

console.log('--- nilai sen & tanda nominal ---')
eq(parseAmountCents('Rp3.876.302,88'), 387630288, 'sen: total masuk bank')
eq(parseAmountCents('-Rp1.236.754,98'), -123675498, 'sen: total keluar bank')
eq(parseAmountCents('+Rp0,02'), 2, 'sen: transaksi di bawah Rp1')
eq(parseAmount('+Rp0,02'), 0, 'rupiah: di bawah Rp1 dibulatkan nol')
eq(amountSign('+Rp50.000,00'), 1, 'tanda: plus = masuk')
eq(amountSign('-Rp25.920,00'), -1, 'tanda: minus = keluar')
eq(amountSign('(25.000)'), -1, 'tanda: kurung = keluar')
eq(amountSign('25.000'), 0, 'tanda: tanpa tanda')

console.log('--- parseDate ---')
eq(parseDate('2025-01-31'), '2025-01-31', 'iso')
eq(parseDate('31/01/2025'), '2025-01-31', 'dd/mm/yyyy')
eq(parseDate('5/2/25'), '2025-02-05', 'd/m/yy')
eq(parseDate('01 Jan 2025'), '2025-01-01', 'd mon yyyy')
eq(parseDate('1 Oktober 2025'), '2025-10-01', 'indonesian month')
eq(parseDate('Jan 1, 2025'), '2025-01-01', 'us month first')
eq(parseDate('Senin, 3 November 2025'), '2025-11-03', 'with day name')
eq(parseDate('31/02/2025'), null, 'invalid date')
eq(parseDate('bukan tanggal'), null, 'not a date')

console.log('--- nilai sel ---')
eq(cellText(new Date(Date.UTC(2025, 9, 1))), '2025-10-01', 'Date jadi iso')
eq(cellText(25000), '25000', 'angka jadi teks')
eq(cellText(null), '', 'null jadi kosong')
eq(dateText(45931), '2025-10-01', 'serial excel')
eq(dateText('01/10/2025'), '01/10/2025', 'teks tanggal apa adanya')
eq(cleanNote('TRSF E-BANKING DB 500.000'), 'TRSF E-BANKING', 'buang kode DB')
eq(cleanNote('BI-FAST CR 1.234.567'), 'BI-FAST', 'buang kode CR')
eq(cleanNote('makan siang'), 'makan siang', 'keterangan biasa utuh')
eq(cleanPdfText('Bca | 5214E91792809857 09.44 WIB'), 'Bca', 'pdf: jam & kode referensi dibuang')
eq(cleanPdfText('BCA 1234567890'), 'BCA 1234567890', 'pdf: nomor rekening dipertahankan')
eq(composePdfNote('Tumbas Rokok', 'Pt Tokopedia', 'Pembayaran QRIS'),
  'Tumbas Rokok · Pt Tokopedia · Pembayaran QRIS', 'pdf: keterangan kantong · merchant · jenis')
eq(composePdfNote(null, 'Bunga', 'Bunga'), 'Bunga', 'pdf: jenis yang sama tidak diulang')

console.log('--- CSV (format Avara) ---')
const csvA = '\uFEFFtanggal;jenis;keterangan;kategori;wallet;jumlah\r\n' +
  '2025-10-01;pengeluaran;makan siang;Makan;BCA;25000\r\n' +
  '2025-10-02;pemasukan;gaji;Gaji;BCA;5000000\r\n' +
  '2025-10-03;pengeluaran;"makan, minum";Makan;Tunai;Rp 15.000\r\n'
const a = rowsFromCsv(csvA)
eq(a.rows.length, 3, 'csv: jumlah baris')
eq(a.rows[0].amount, 25000, 'csv: nominal')
eq(a.rows[1].kind, 'pemasukan', 'csv: jenis')
eq(a.rows[2].note, 'makan, minum', 'csv: kutip')
eq(a.rows[2].amount, 15000, 'csv: rp prefix')
eq(a.warnings.length, 0, 'csv: tanpa peringatan')
eq(a.meta.akhir, null, 'csv: tanpa kolom saldo')

console.log('--- CSV (mutasi bank: debit/kredit + saldo) ---')
const csvB = 'Tanggal,Keterangan,Debit,Kredit,Saldo\n' +
  '01/10/2025,TRANSFER MASUK,,1.000.000,1.000.000\n' +
  '02/10/2025,BAYAR LISTRIK,250.000,,750.000\n' +
  '03/10/2025,,\n' +
  'Saldo Akhir,,,750.000\n'
const b = rowsFromCsv(csvB)
eq(b.rows.length, 2, 'bank: baris valid')
eq(b.rows[0].kind, 'pemasukan', 'bank: kredit = masuk')
eq(b.rows[1].kind, 'pengeluaran', 'bank: debit = keluar')
eq(b.rows[1].amount, 250000, 'bank: nominal')
eq(b.warnings.length, 1, 'bank: satu baris kosong dilaporkan')
eq(b.rows.map((r) => r.saldo), [1000000, 750000], 'bank: kolom saldo dibaca')
eq(b.rows.map((r) => r.saldoOk), [null, true], 'bank: rantai saldo cocok')
eq(b.meta, {
  awal: 0, akhir: 750000, tanggal: '2025-10-02', masuk: 1000000, keluar: 250000,
  diperiksa: 2, tidakCocok: 0, valid: true, walletNames: [],
}, 'bank: ringkasan saldo')

console.log('--- Rantai saldo langsung ---')
{
  const res = withSaldoChain([
    { date: '2025-10-01', amount: 1000, kind: 'pemasukan', saldo: 1000 },
    { date: '2025-10-02', amount: 500, kind: 'pengeluaran', saldo: 500 },
    { date: '2025-10-03', amount: 500, kind: 'pengeluaran', saldo: 900 },
  ])
  eq(res.rows.map((r) => r.saldoOk), [null, true, false], 'rantai: cocok lalu tidak cocok')
  eq(res.tidakCocok, 1, 'rantai: hitungan selisih')
}

console.log('--- CSV (rantai saldo tidak nyambung) ---')
{
  const bad = 'Tanggal,Keterangan,Debit,Kredit,Saldo\n' +
    '01/10/2025,BAYAR LISTRIK,250.000,,750.000\n' +
    '02/10/2025,MAKAN,50.000,,900.000\n'
  const res = rowsFromCsv(bad)
  eq(res.rows.map((r) => r.saldoOk), [null, false], 'rusak: baris kedua ditandai')
  eq(res.meta.valid, false, 'rusak: valid=false')
  eq(res.meta.tidakCocok, 1, 'rusak: satu baris tidak cocok')
}

console.log('--- CSV (format US + preamble) ---')
const csvC = 'Account Statement\nPeriod: Oct 2025\n\nDate,Description,Amount\n' +
  '10/05/2025,Coffee,-45000\n10/06/2025,Salary,5000000\n'
const c = rowsFromCsv(csvC)
eq(c.rows.length, 2, 'us: baris')
eq(c.rows[0].kind, 'pengeluaran', 'us: negatif = keluar')
eq(c.rows[0].date, '2025-10-05', 'us: tanggal dd/mm default')

console.log('--- CSV (urutan menurun) ---')
{
  const desc = 'Tanggal,Keterangan,Debit,Kredit,Saldo\n' +
    '03/10/2025,BAYAR LISTRIK,250.000,,725.000\n' +
    '02/10/2025,GAJI,,5.000.000,975.000\n' +
    '01/10/2025,MAKAN,25.000,,-4.025.000\n'
  const res = rowsFromCsv(desc)
  eq(res.meta.valid, true, 'menurun: rantai tetap valid')
  eq(res.meta.akhir, 725000, 'menurun: saldo akhir dari tanggal terakhir')
  eq(res.meta.tanggal, '2025-10-03', 'menurun: cutoff tanggal terakhir')
}

console.log('--- PDF sintetis (tabel e-statement) ---')
{
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  doc.setFontSize(14); doc.text('Avara', 14, 15)
  autoTable(doc, {
    startY: 40, theme: 'plain',
    head: [['Tanggal', 'Keterangan', 'Wallet', 'Keluar', 'Masuk', 'Saldo']],
    body: [
      ['1 Okt 2025', 'makan siang', 'BCA', 'Rp 25.000', '-', 'Rp 975.000'],
      ['2 Okt 2025', 'gaji bulanan', 'BCA', '-', 'Rp 5.000.000', 'Rp 5.975.000'],
      ['3 Okt 2025', 'bayar listrik', 'Tunai', 'Rp 250.000', '-', 'Rp 5.725.000'],
    ],
    styles: { fontSize: 9 },
  })
  const buf = Buffer.from(doc.output('arraybuffer'))
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise
  const pages = []
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p)
    const content = await page.getTextContent()
    const items = content.items.map((it) => {
      const tr = it.transform
      const h = Math.hypot(tr[2], tr[3]) || it.height || 10
      return { str: it.str, x: tr[4], y: tr[5], w: it.width || 0, h }
    })
    pages.push(items)
  }
  const lines = linesFromItems(pages[0])
  console.log('  header terdeteksi:', JSON.stringify(lines.find((l) => l.cells.some((c) => /tanggal/i.test(c.text)))?.cells.map((c) => c.text)))
  const res = rowsFromPdfPages(pages)
  eq(res.rows.length, 3, 'pdf: jumlah baris')
  eq(res.rows[0].amount, 25000, 'pdf: nominal keluar')
  eq(res.rows[0].kind, 'pengeluaran', 'pdf: jenis keluar')
  eq(res.rows[1].amount, 5000000, 'pdf: nominal masuk')
  eq(res.rows[1].kind, 'pemasukan', 'pdf: jenis masuk')
  eq(res.rows[2].amount, 250000, 'pdf: nominal ketiga')
  eq(res.rows[0].date, '2025-10-01', 'pdf: tanggal')
  eq(res.meta.akhir, 5725000, 'pdf: saldo akhir')
  eq(res.meta.awal, 1000000, 'pdf: saldo awal dari baris pertama')
  eq(res.meta.valid, true, 'pdf: rantai saldo cocok')

  const fin = finalizeRows(res.rows, {
    accounts: [{ id: 'w1', name: 'BCA' }, { id: 'w2', name: 'Tunai' }],
    categories: [{ id: 'c1', name: 'Makan', kind: 'pengeluaran' }],
  })
  eq(fin[0].account_id, 'w1', 'pdf: wallet dari kolom')
  eq(fin[2].account_id, 'w2', 'pdf: wallet tunai')
}

console.log('--- PDF e-statement (tanggal tanpa tahun + keterangan multi-baris) ---')
{
  /* Meniru susunan rekening koran yang tanggalnya hanya "DD MON" (tahun ada di
     baris periode), judul kolom rata kiri sementara angkanya rata kanan, dan
     keterangan satu transaksi terpecah beberapa baris di atas & bawah nominal.
     Koordinat di sini dari atas halaman, sama seperti PDF aslinya. */
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  doc.setFontSize(8)
  const put = (s, x, y, opts) => doc.text(String(s), x, y, opts)

  const head = (withPeriod) => {
    put('REKENING KORAN', 460, 40.5)
    if (withPeriod) {
      put('RINGKASAN REKENING', 224, 251.5)
      put('01 OCT 2026 sampai 31 OCT 2026', 221, 267.5)
    }
    put('TANGGAL', 49, 115.5)
    put('TRANSAKSI', 148, 115.5)
    put('KELUAR', 296, 115.5); put('(IDR)', 327, 115.5)
    put('MASUK', 401, 115.5); put('(IDR)', 430, 115.5)
    put('SALDO AKHIR', 477, 115.5); put('(IDR)', 529, 115.5)
  }

  const row = (y, { date, above = [], below = [], out = null, inc = null, saldo }) => {
    above.forEach((d, i) => put(d, 148, y - 12 * (above.length - i)))
    below.forEach((d, i) => put(d, 148, y + 12 + i * 12))
    put(date, 49, y)
    if (out != null) put(out, 343, y, { align: 'right' })
    if (inc != null) put(inc, 445, y, { align: 'right' })
    put(saldo, 545, y, { align: 'right' })
  }

  head(true)
  row(149, {
    date: '01 OCT',
    above: ['BUDI SANTOSO', 'RAMADHANI'],
    below: ['BCA 1234567890', 'Transfer'],
    inc: '1.000.000', saldo: '1.500.000',
  })
  row(242, { date: '02 OCT', below: ['Toko Maju', 'Pembayaran'], out: '250.000', saldo: '1.250.000' })
  row(332, { date: '03 OCT', below: ['Bunga Tabungan', 'Bunga'], inc: '25', saldo: '1.250.025' })
  put('halaman 1 dr 2', 480, 800)

  doc.addPage()
  head(false)
  row(149, { date: '04 OCT', below: ['PT Contoh', 'Transfer'], out: '1.250.025', saldo: '0' })
  put('Ketentuan Umum', 49, 213.5)
  put('E-Statement ini dibuat oleh sistem dan tidak memerlukan tanda tangan resmi pejabat bank.', 49, 198.5)
  put('halaman 2 dr 2', 480, 800)

  const buf = Buffer.from(doc.output('arraybuffer'))
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise
  const pages = []
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p)
    const content = await page.getTextContent()
    pages.push(content.items.map((it) => {
      const tr = it.transform
      return { str: it.str, x: tr[4], y: tr[5], w: it.width || 0, h: Math.hypot(tr[2], tr[3]) || it.height || 10 }
    }))
  }

  const lines = pages.map(linesFromItems)
  const period = findStatementPeriod(lines)
  eq(period, { sy: 2026, sm: 10, ey: 2026, em: 10 }, 'bank: periode statement terbaca')
  eq(parseStatementDate('01 OCT', true, period), '2026-10-01', 'bank: tahun dari periode')
  eq(parseStatementDate('05 JAN', true, { sy: 2025, sm: 12, ey: 2026, em: 1 }), '2026-01-05', 'bank: periode lewat tahun')
  eq(parseStatementDate('28 DEC', true, { sy: 2025, sm: 12, ey: 2026, em: 1 }), '2025-12-28', 'bank: Desember tahun pertama')
  eq(parseStatementDate('01 OCT', true, null), null, 'bank: tanpa periode, tahun tak ditebak')

  eq(roleOfLabel('KELUAR (IDR)'), 'debit', 'judul: kolom keluar')
  eq(roleOfLabel('TRANSAKSI MASUK (IDR)'), 'credit', 'judul: transaksi masuk')
  eq(roleOfLabel('SALDO AKHIR (IDR)'), 'balance', 'judul: saldo akhir')
  eq(roleOfLabel('SALDO AWAL (IDR)'), 'opening', 'judul: saldo awal bukan saldo berjalan')
  eq(roleOfLabel('TRANSAKSI'), 'note', 'judul: transaksi = keterangan')
  eq(roleOfLabel('TGL.'), 'date', 'judul: singkatan tanggal')

  const res = rowsFromPdfPages(pages)
  eq(res.rows.length, 4, 'bank: empat transaksi')
  eq(res.rows.map((r) => r.date),
    ['2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04'], 'bank: tanggal per baris')
  eq(res.rows.map((r) => r.kind),
    ['pemasukan', 'pengeluaran', 'pemasukan', 'pengeluaran'], 'bank: arah dari kolom')
  eq(res.rows.map((r) => r.amount), [1000000, 250000, 25, 1250025], 'bank: nominal tiap baris')
  eq(res.rows[0].note, 'BUDI SANTOSO RAMADHANI BCA 1234567890 Transfer', 'bank: keterangan multi-baris utuh')
  eq(res.rows[3].note, 'PT Contoh Transfer', 'bank: catatan kaki tidak menempel')
  eq(res.rows.map((r) => r.saldo), [1500000, 1250000, 1250025, 0], 'bank: saldo tiap baris')
  eq(res.rows.map((r) => r.saldoOk), [null, true, true, true], 'bank: rantai antar halaman nyambung')
  eq(res.meta, {
    awal: 500000, akhir: 0, tanggal: '2026-10-04', masuk: 1000025, keluar: 1500025,
    diperiksa: 4, tidakCocok: 0, valid: true, walletNames: [],
  }, 'bank: ringkasan saldo')
}

console.log('--- PDF gaya Krom (satu kolom bertanda + ringkasan rekening) ---')
{
  /* Krom menulis satu kolom "Jumlah" dengan tanda +/−, tidak menulis saldo
     per baris, dan meringkas rekening di atas halaman dengan label dan nilai
     di baris berbeda. Tabel diulang per kantong, dan baris di bawah nominal
     membawa jam serta kode referensi yang harus dibuang dari keterangan. */
  const doc = new jsPDF({ unit: 'pt', format: [842, 1191] })
  doc.setFontSize(8)
  const put = (s, x, y, opts) => doc.text(String(s), x, y, opts)
  const amount = (s, x, y) => put(s, x, y, { align: 'right' })

  put('E-Statement Oktober 2026', 716, 20)
  put('01 October 2026 sampai 31 October 2026', 25, 45)

  // Ringkasan rekening: label dan nilai tidak satu baris.
  put('Pemilik Rekening /Account Owner', 17, 100)
  put('Saldo Sebelumnya /Previous Balance', 324, 100)
  put('Total Pemasukan /Total Incoming', 584, 100)
  put('Mochammad Hanif', 17, 112)
  put('Rp1.000.000,00', 324, 112)
  put('+Rp290.000,02', 584, 112)
  put('No. Rek. Utama /Main Savings Acc. No', 17, 124)
  put('Saldo Akhir /Ending Balance', 324, 124)
  put('Total Pengeluaran /Total Outgoing', 584, 124)
  put('770007762211', 17, 136)
  put('Rp1.130.000,00', 324, 136)
  put('-Rp160.000,02', 584, 136)

  const header = (y) => {
    put('Tanggal & Waktu', 25, y)
    put('Detail Transaksi', 187, y)
    put('Tipe Transaksi', 510, y)
    put('Jumlah', 787, y)
    put('Date & Time', 25, y + 12)
    put('Transactions Detail', 187, y + 12)
    put('Transactions Type', 510, y + 12)
    put('Amount', 792, y + 12)
  }
  const pocket = (name, acc, y) => {
    put(name, 25, y)
    put(`No. Rek. /Acc. No. ${acc}`, 15, y + 10)
    header(y + 20)
  }

  pocket('Tabungan Utama', '770007762211', 180)
  put('01 October 2026', 25, 240)
  put('Toko Sumber Rejeki', 186, 240)
  put('Transfer Masuk', 510, 240)
  amount('+Rp250.000,00', 766, 240)
  put('03.10 WIB', 25, 252)
  put('Seabank | 8a14E91790799046036', 186, 252)

  put('02 October 2026', 25, 276)
  put('Pt Tokopedia', 186, 276)
  put('Pembayaran QRIS', 510, 276)
  amount('-Rp160.000,00', 766, 276)
  put('11.07 WIB', 25, 288)
  put('QRIS4E9317926420430218', 186, 288)

  // Di bawah Rp1: tidak diimpor, tetapi tetap menambah total ringkasan bank.
  put('02 October 2026', 25, 312)
  put('Bunga', 186, 312)
  put('Bunga', 510, 312)
  amount('+Rp0,02', 766, 312)

  pocket('Kantong Extra', '770007762212', 340)
  put('04 October 2026', 25, 400)
  put('Mochammad Hanif', 186, 400)
  put('Transfer Masuk', 510, 400)
  amount('+Rp40.000,00', 766, 400)

  put('04 October 2026', 25, 424)
  put('Pajak', 186, 424)
  put('Pajak', 510, 424)
  amount('-Rp0,02', 766, 424)

  const buf = Buffer.from(doc.output('arraybuffer'))
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise
  const pages = []
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p)
    const content = await page.getTextContent()
    pages.push(content.items.map((it) => {
      const tr = it.transform
      return { str: it.str, x: tr[4], y: tr[5], w: it.width || 0, h: Math.hypot(tr[2], tr[3]) || it.height || 10 }
    }))
  }

  const res = rowsFromPdfPages(pages)
  eq(res.rows.length, 3, 'krom: tiga baris diimpor')
  eq(res.rows.map((r) => r.kind), ['pemasukan', 'pengeluaran', 'pemasukan'], 'krom: arah dari tanda +/−')
  eq(res.rows.map((r) => r.amount), [250000, 160000, 40000], 'krom: nominal absolut')
  eq(res.rows.map((r) => r.date), ['2026-10-01', '2026-10-02', '2026-10-04'], 'krom: tanggal')
  eq(res.rows[0].note, 'Tabungan Utama · Toko Sumber Rejeki Seabank · Transfer Masuk',
    'krom: keterangan bersih (jam & referensi dibuang)')
  eq(res.rows[1].note, 'Tabungan Utama · Pt Tokopedia · Pembayaran QRIS', 'krom: merchant & jenis')
  eq(res.rows[2].note, 'Kantong Extra · Mochammad Hanif · Transfer Masuk', 'krom: kantong kedua')
  eq(res.rows.map((r) => r.wallet_name), [null, null, null], 'krom: kantong tidak jadi wallet sendiri')
  eq(res.warnings.length, 2, 'krom: dua baris di bawah Rp1 dicatat')
  eq(res.warnings[0], 'Dilewati 2026-10-02: Tabungan Utama · Bunga Rp0,02 (di bawah Rp1).',
    'krom: catatan baris dilewati')
  eq(res.meta, {
    awal: 1000000, akhir: 1130000, tanggal: '2026-10-04', masuk: 290000, keluar: 160000,
    diperiksa: 0, tidakCocok: 0, valid: true, walletNames: [], sumber: 'ringkasan',
  }, 'krom: saldo dari ringkasan rekening, total cocok')
}

console.log('--- XLSX (read-excel-file) ---')
{
  // Pustaka memakai DOMParser browser; di Node sediakan polyfill dari
  // dependensi transitifnya supaya jalur kode yang sama bisa diuji.
  if (typeof globalThis.DOMParser === 'undefined') {
    try {
      const { DOMParser: XmlDOMParser } = await import('@xmldom/xmldom')
      globalThis.DOMParser = XmlDOMParser
    } catch { /* tanpa polyfill, bagian XLSX dilewati */ }
  }
  if (typeof globalThis.DOMParser === 'undefined') {
    console.log('skip: DOMParser tidak tersedia')
  } else {
  // Berkas XLSX minimal: header di baris kedua, tanggal sebagai serial Excel,
  // nominal sebagai angka tanpa pemisah ribuan.
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const col = (i) => String.fromCharCode(65 + i)
  const cell = (v, ref) => {
    if (v == null || v === '') return ''
    if (typeof v === 'number') return `<c r="${ref}"><v>${v}</v></c>`
    return `<c r="${ref}" t="inlineStr"><is><t>${esc(v)}</t></is></c>`
  }
  const sheet = [
    ['Rekening Koran BCA'],
    ['Tanggal', 'Keterangan', 'Tipe', 'Nominal', 'Saldo'],
    [45931, 'TRSF E-BANKING DB 25.000', 'DB', 25000, 975000],
    [45932, 'GAJI', 'CR', 5000000, 5975000],
    [45933, 'BAYAR LISTRIK', 'DB', 250000, 5725000],
  ]
  const sheetXml = sheet.map((row, ri) =>
    `<row r="${ri + 1}">` + row.map((v, ci) => cell(v, `${col(ci)}${ri + 1}`)).join('') + '</row>'
  ).join('')
  const files = {
    '[Content_Types].xml': strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'),
    '_rels/.rels': strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
    'xl/workbook.xml': strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>'),
    'xl/_rels/workbook.xml.rels': strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'),
    'xl/styles.xml': strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs></styleSheet>'),
    'xl/worksheets/sheet1.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetXml}</sheetData></worksheet>`),
  }
  const zipped = zipSync(files)
  const buffer = zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength)
  const matrix = await readXlsxMatrix(buffer)
  eq(matrix.length, 5, 'xlsx: jumlah baris matriks')
  eq(matrix[2][0], 45931, 'xlsx: serial tanggal angka')

  const res = rowsFromMatrix(matrix)
  eq(res.rows.length, 3, 'xlsx: baris transaksi')
  eq(res.rows[0].date, '2025-10-01', 'xlsx: serial jadi tanggal')
  eq(res.rows[0].note, 'TRSF E-BANKING', 'xlsx: keterangan dibersihkan')
  eq(res.rows.map((r) => r.amount), [25000, 5000000, 250000], 'xlsx: nominal angka')
  eq(res.meta.akhir, 5725000, 'xlsx: saldo akhir')
  eq(res.meta.valid, true, 'xlsx: rantai saldo cocok')
  }
}

console.log('--- Urutan tanggal ambigu ---')
{
  const res = rowsFromCsv('tanggal;keterangan;jumlah\n05/03/2025;uji;10000\n')
  eq(res.rows[0].date, '2025-03-05', 'ambigu: dd/mm default')
  eq(reparseDates(res.rows, false)[0].date, '2025-05-03', 'ambigu: dibalik jadi mm/dd')
  const en = rowsFromCsv('Date,Description,Amount\n05/03/2025,test,10000\n')
  eq(en.rows[0].date, '2025-05-03', 'ambigu: berkas Inggris mm/dd')
}

console.log('--- Dedupe per wallet ---')
{
  const rows = [
    { date: '2025-10-01', amount: 25000, note: 'makan', account_id: 'w1' },
    { date: '2025-10-01', amount: 25000, note: 'makan', account_id: 'w2' },
  ]
  const existing = [{ occurred_on: '2025-10-01', amount: 25000, note: 'makan', account_id: 'w1' }]
  const marked = markDuplicates(rows, existing)
  eq(marked.map((r) => !!r.duplicate), [true, false], 'dedupe: wallet ikut jadi kunci')
  eq(dedupeKey(rows[0]) === dedupeKey(existing[0]), true, 'dedupe: kunci sama')
}

console.log('--- Efek wallet ---')
{
  const txs = [
    { kind: 'pemasukan', account_id: 'w1', amount: 1000000, occurred_on: '2025-10-01' },
    { kind: 'pengeluaran', account_id: 'w1', amount: 250000, occurred_on: '2025-10-02' },
    { kind: 'transfer', account_id: 'w1', to_account_id: 'w2', amount: 300000, occurred_on: '2025-10-03' },
    { kind: 'transfer', account_id: 'w1', to_account_id: null, amount: 100000, group_dir: 'out', occurred_on: '2025-10-04' },
    { kind: 'transfer', account_id: 'w1', to_account_id: null, amount: 50000, group_dir: 'in', occurred_on: '2025-10-05' },
  ]
  const trades = [
    { kind: 'beli', account_id: 'w1', amount: 200000, fee: 2000, occurred_on: '2025-10-06' },
    { kind: 'jual', account_id: 'w1', amount: 150000, fee: 1500, occurred_on: '2025-10-07' },
  ]
  eq(sumWalletEffects({ accountId: 'w1', txs, trades }), 1000000 - 250000 - 300000 - 100000 + 50000 - 202000 + 148500, 'efek: semua transaksi + trade')
  eq(sumWalletEffects({ accountId: 'w2', txs, trades }), 300000, 'efek: sisi penerima transfer')
  eq(sumWalletEffects({ accountId: 'w1', txs, trades, upto: '2025-10-02' }), 750000, 'efek: batas tanggal')
  eq(sumWalletEffects({ accountId: 'w1' }), 0, 'efek: wallet tanpa data')
  eq(rowEffect({ kind: 'pemasukan', amount: 5000 }), 5000, 'efek baris: masuk')
  eq(rowEffect({ kind: 'pengeluaran', amount: 5000 }), -5000, 'efek baris: keluar')
}

console.log('--- Rencana saldo (rekonsiliasi) ---')
{
  // Statement Oktober; transaksi November sudah tercatat.
  const rows = [
    { date: '2025-10-01', amount: 25000, kind: 'pengeluaran', account_id: 'w1', saldo: 975000 },
    { date: '2025-10-02', amount: 5000000, kind: 'pemasukan', account_id: 'w1', saldo: 5975000 },
    { date: '2025-10-03', amount: 250000, kind: 'pengeluaran', account_id: 'w1', saldo: 5725000 },
  ]
  const meta = { saldo: saldoMeta(rows) }
  eq(meta.saldo.akhir, 5725000, 'rencana: saldo akhir statement')
  eq(meta.saldo.awal, 1000000, 'rencana: saldo awal statement')

  const txs = [{ kind: 'pemasukan', account_id: 'w1', amount: 1000000, occurred_on: '2025-11-05' }]
  const plan = planSaldo({
    mode: 'samakan', meta, accountId: 'w1',
    account: { id: 'w1', opening_balance: 0, balance: 1000000 },
    txs, rows,
  })
  eq(plan.before, 1000000, 'rencana: saldo sekarang')
  eq(plan.opening, 1000000, 'rencana: saldo awal digeser ke 1.000.000')
  eq(plan.after, 6725000, 'rencana: saldo setelah impor')
  eq(plan.delta, 5725000, 'rencana: delta = saldo akhir statement')
  eq(plan.cutoff, '2025-10-03', 'rencana: cutoff statement')
  eq(plan.warnings.length, 0, 'rencana: tanpa peringatan')

  const tetap = planSaldo({
    mode: 'tetap', meta, accountId: 'w1',
    account: { id: 'w1', opening_balance: 0, balance: 1000000 }, txs, rows,
  })
  eq([tetap.opening, tetap.after, tetap.delta], [0, 5725000, 4725000], 'rencana tetap: saldo tidak digeser')

  const awal = planSaldo({
    mode: 'awal', meta: { saldo: { awal: 500000, akhir: 900000, tanggal: '2025-10-03' } },
    accountId: 'w1', account: { opening_balance: 0 },
    rows: [{ date: '2025-10-03', amount: 400000, kind: 'pemasukan', account_id: 'w1' }],
  })
  eq([awal.opening, awal.after], [500000, 900000], 'rencana awal: pakai saldo awal berkas')

  const lain = planSaldo({
    mode: 'samakan', meta, accountId: 'w1', account: { opening_balance: 0 },
    rows: [{ date: '2025-10-02', amount: 10000, kind: 'pemasukan', account_id: 'w2' }],
  })
  eq(lain.warnings.some((w) => /wallet lain/.test(w)), true, 'rencana: baris wallet lain diberi catatan')
}

console.log('--- Pasangan transfer ---')
{
  const base = [
    { date: '2025-10-05', amount: 300000, kind: 'pengeluaran', note: 'TRANSFER KE SEABANK', account_id: 'w1', include: true },
    { date: '2025-10-06', amount: 300000, kind: 'pemasukan', note: 'TRANSFER DARI BCA', account_id: 'w2', include: true },
    { date: '2025-10-07', amount: 45000, kind: 'pengeluaran', note: 'makan siang', account_id: 'w1', include: true },
  ]
  const accounts = [{ id: 'w1', name: 'BCA' }, { id: 'w2', name: 'SeaBank' }]
  const paired = findTransferPairs(base, [], accounts)
  eq(paired[0].kind, 'transfer', 'pasangan: baris keluar jadi transfer')
  eq(paired[0].pair, { source: 'file', partnerIndex: 1, fromAccountId: 'w1', toAccountId: 'w2' }, 'pasangan: arah transfer')
  eq(paired[0].pairedWith, 'SeaBank', 'pasangan: nama wallet tujuan')
  eq([paired[1].include, paired[1].pairedInto], [false, 0], 'pasangan: baris lawan disembunyikan')
  eq(paired[2].pair, undefined, 'pasangan: baris lain tidak tersentuh')

  const existing = [{ id: 't1', amount: 300000, kind: 'pengeluaran', occurred_on: '2025-10-05', account_id: 'w2', note: 'Transfer ke BCA' }]
  const rows = [{ date: '2025-10-06', amount: 300000, kind: 'pemasukan', note: 'TRANSFER MASUK', account_id: 'w1', include: true }]
  const fromExisting = findTransferPairs(rows, existing, accounts)
  eq(fromExisting[0].pair, { source: 'existing', txId: 't1', fromAccountId: 'w2', toAccountId: 'w1' }, 'pasangan: transaksi lama')
  eq(fromExisting[0].include, false, 'pasangan: baris berkas dilewati')

  const noPair = findTransferPairs(
    [{ date: '2025-10-05', amount: 300000, kind: 'pengeluaran', note: 'bayar sewa', account_id: 'w1', include: true }],
    existing, accounts,
  )
  eq(noPair[0].pair, undefined, 'pasangan: keterangan bukan transfer tidak dipasangkan')
}

console.log('--- Perilaku teks jenis ---')
{
  const res = rowsFromCsv('tanggal;keterangan;jumlah\n01/10/2025;TRSF E-BANKING DB 500.000;500000\n')
  eq(res.rows[0].kind, 'pengeluaran', 'jenis: "banking" tidak dianggap "in"')
  eq(res.rows[0].note, 'TRSF E-BANKING', 'jenis: keterangan dibersihkan')
}

console.log(fails ? `\n${fails} GAGAL` : '\nSEMUA LULUS')
process.exit(fails ? 1 : 0)
