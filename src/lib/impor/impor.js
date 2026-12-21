/* Impor transaksi dari berkas e-statement bank: CSV, XLSX, dan PDF.
   Fungsi di berkas ini sengaja murni (tanpa DOM) supaya mudah diuji:
   hanya `extractPdfPages` dan `parseImportFile` yang menyentuh berkas.
   Pembacaan XLSX dibungkus `imporXlsx.js` (dimuat saat dibutuhkan).

   Berkas ini hanya pintu masuk: isinya dipecah per tugas supaya mudah dirawat.
   - nilai.js     tanggal, jam, nominal, teks sel
   - saldo.js     efek baris ke saldo, rantai saldo, rencana penyesuaian
   - tabel.js     tabel CSV/XLSX (pemisah, judul kolom, baris transaksi)
   - pdfTeks.js   PDF: baris teks, peran kolom, periode, ringkasan, pembersih keterangan
   - pdfBaris.js  PDF: membentuk baris transaksi dari sel
   - pdf.js       PDF: `rowsFromPdfPages` dan `extractPdfPages`
   - duplikat.js  pencocokan nama, finalisasi baris, penanda duplikat
   - transfer.js  pasangan transfer antar-wallet
   - kantong.js   pemisahan kantong dan rencana saldonya
   - berkas.js    membaca berkas menjadi baris siap pratinjau */

export { isoDate, parseDate, parseTime, parseAmountValue, parseAmount, parseAmountCents, amountSign, cellText, dateText, cleanNote, letterKey } from './nilai.js'
export { detectDelimiter, splitDelimited, findHeader, kindFromColumn, rowsFromMatrix, rowsFromCsv } from './tabel.js'
export { rowEffect, withSaldoChain, saldoMeta, sumWalletEffects, planSaldo, effectOn } from './saldo.js'
export { linesFromItems, roleOfLabel, isNoiseLine, findStatementPeriod, parseStatementDate, isMoneyCell, cleanPdfText, composePdfNote, findSummary } from './pdfTeks.js'
export { rowsFromPdfPages, extractPdfPages, MAX_HALAMAN } from './pdf.js'
export { matchName, finalizeRows, markAiDuplicates, dedupeKey, markDuplicates, markPairDuplicates } from './duplikat.js'
export { findTransferPairs, pairByRef } from './transfer.js'
export { pocketWalletName, splitPockets, planKantong } from './kantong.js'
export { HEAD_LINES, MAX_BERKAS, headFromPages, headFromMatrix, readImportFile, parseDoc, parseImportFile } from './berkas.js'
