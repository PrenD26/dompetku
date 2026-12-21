/* Impor PDF: membaca tabel dari halaman PDF dan mengekstrak teksnya. */

import {
  composePdfNote, findStatementPeriod, FOOTER_RE, headerFields, isNoiseLine, linesFromItems,
  parseStatementDate, roleOfCell, SECTION_RE, SUMMARY_KEYS, valueNear,
} from './pdfTeks.js'
import { amountSign, letterKey, parseAmountCents, parseTime } from './nilai.js'
import {
  buildKantong, idrCents, MAX_DESC_GAP, pairSplitRows, readCells, refOf, settleUnsignedKinds,
} from './pdfBaris.js'
import { kindOfText } from './tabel.js'
import { saldoMeta, withSaldoChain } from './saldo.js'

/* Membaca tabel dari halaman PDF. `pages` = array berisi daftar potongan teks
   { str, x, y, w, h } dengan koordinat asli PDF (y membesar ke atas).

   Susunan tabel bank tidak seragam. Yang dipakai di sini bukan urutan baris,
   melainkan bentuk blok: judul tabel membuka blok (boleh berulang tiap
   kantong/halaman), baris yang memuat tanggal + nominal menjadi jangkar satu
   transaksi, dan baris teks di atas/bawahnya (nama penerima, nomor rekening,
   jenis transaksi) ditempelkan ke jangkar terdekat. Ringkasan rekening dipakai
   sebagai sumber saldo bila bank tidak menulis saldo per baris. */
export function rowsFromPdfPages(pages, opts = {}) {
  const layout = opts.layout?.src === 'pdf' ? opts.layout : null
  const dayFirst = opts.dayFirst ?? layout?.dayFirst ?? true
  const linesByPage = pages.map((p) => linesFromItems(p))
  const period = opts.period || findStatementPeriod(linesByPage)
  const out = []
  const warnings = []
  const summary = {}      // awal/akhir/masuk/keluar dalam sen
  const totals = { masukCents: 0, keluarCents: 0 }
  const signs = { minus: 0, plus: 0 } // tanda eksplisit di kolom nominal tunggal
  const skipped = []      // transaksi < Rp1: tidak diimpor, tetap dipakai validasi total
  const pocketSums = new Map() // nama kantong → { awal, akhir, masuk, keluar } dalam sen
  const pocketSum = (name, key, cents) => {
    const s = pocketSums.get(name) || {}
    if (s[key] == null) s[key] = cents
    pocketSums.set(name, s)
  }
  let pocket = null       // nama kantong berjalan; bertahan lintas halaman
  let pocketCandidate = null
  let bounds = null
  let tableOpen = false
  let found = 0

  for (let p = 0; p < linesByPage.length; p++) {
    const lines = linesByPage[p]
    const anchors = []
    const loose = []
    const dateOnly = []   // baris bertanggal tanpa nominal
    const numOnly = []    // baris bernominal tanpa tanggal
    let waiting = []      // label ringkasan yang nilainya ada di baris berikutnya

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      const cells = line.cells
      const text = cells.map((c) => c.text).join(' ').trim()
      if (!text) continue
      if (FOOTER_RE.test(text)) break

      /* Ringkasan di bawah judul kantong ("Saldo Sebelumnya … Total Pemasukan …") dibaca sebelum disaring sebagai
         baris noise (kata "saldo" dan "total"), dan dicatat untuk kantong itu saja. Hanya saat tabel belum
         terbuka, supaya keterangan transaksi yang kebetulan memuat kata itu tidak ikut terbaca. */
      if (pocket && !tableOpen) {
        let hit = false
        for (const c of cells) {
          const key = SUMMARY_KEYS.find(([, re]) => re.test(c.text))
          const cents = key ? valueNear(cells, c) : null
          if (cents == null) continue
          pocketSum(pocket, key[0], cents)
          hit = true
        }
        if (hit) continue
      }
      if (isNoiseLine(text)) continue

      /* Susunan tersimpan (dipelajari dari bacaan Avara AI yang lolos pemeriksaan): baris judul dikenali dari
         sidiknya, batas kolom dari susunan itu. */
      if (layout && letterKey(text) === layout.fp) {
        bounds = layout.bounds
        tableOpen = true
        waiting = []
        continue
      }

      /* Setiap baris judul tabel membuka blok baru dengan batas kolomnya sendiri. */
      const header = headerFields(cells)
      if (header.map.date && (header.map.balance || header.map.debit || header.map.credit || header.map.amount) && header.score >= 2) {
        if (!layout) {
          bounds = header.bounds
          tableOpen = true
        }
        waiting = []
        continue
      }

      const labels = []
      for (const c of cells) {
        const key = SUMMARY_KEYS.find(([, re]) => re.test(c.text))
        if (key) labels.push({ key: key[0], cell: c })
      }
      if (labels.length) {
        tableOpen = false
        for (const { key, cell } of labels) {
          if (summary[key] != null) continue
          const cents = valueNear(cells, cell)
          if (cents != null) summary[key] = cents
          else waiting.push({ key, x: cell.x })
        }
        waiting = waiting.filter((w) => summary[w.key] == null)
        continue
      }
      if (waiting.length) {
        waiting = waiting.filter((w) => {
          const cents = valueNear(cells, { x: w.x })
          if (cents == null) return true
          summary[w.key] = cents
          return false
        })
        continue
      }

      /* Nama kantong: baris sendiri di kiri halaman, diikuti "No. Rek.".
         Syarat kedua membuat daftar kantong di halaman ringkasan tidak
         dianggap sebagai blok transaksi. Judul bagian ("Ringkasan Aset
         /Asset Summary") bergaris miring dan punya kata kunci sendiri. */
      if (pocketCandidate) {
        const candidate = pocketCandidate
        pocketCandidate = null
        if (/^no\.?\s*rek\b/i.test(text)) {
          pocket = candidate
          tableOpen = false
          continue
        }
      }
      if (cells.length === 1 && cells[0].x < 40 && cells[0].text.length <= 40 &&
          !cells[0].text.includes('/') && !SECTION_RE.test(cells[0].text)) {
        pocketCandidate = cells[0].text
        tableOpen = false
        continue
      }

      if (!tableOpen) continue

      const dateCell = cells.find((c) => parseStatementDate(c.text, dayFirst, period))
      const date = dateCell ? parseStatementDate(dateCell.text, dayFirst, period) : null
      const read = readCells(cells, dateCell, bounds)

      if (date && read.nums.length) {
        anchors.push({ date, dateCell, cells, pocket, bounds, nums: read.nums, notes: read.notes, kinds: read.kinds, text, y: line.y, at: i })
      } else if (date) {
        dateOnly.push({ date, dateCell, cells, pocket, bounds, notes: read.notes, kinds: read.kinds, text, y: line.y, at: i })
      } else if (read.nums.length) {
        numOnly.push({ cells, nums: read.nums, notes: read.notes, kinds: read.kinds, text, y: line.y, at: i })
      } else if (read.notes.length) {
        loose.push({ notes: read.notes, y: line.y })
      }
    }

    pairSplitRows(dateOnly, numOnly, anchors, loose)

    if (!anchors.length) continue

    // Baris teks (di atas maupun di bawah) ditempelkan ke jangkar terdekat.
    for (const item of loose) {
      let best = null
      for (const a of anchors) {
        const d = Math.abs(a.y - item.y)
        if (!best || d < best.d) best = { d, a }
      }
      if (!best || best.d > MAX_DESC_GAP) continue
      best.a.notes.push(...item.notes)
    }

    for (const a of anchors) {
      found++
      let balN = a.nums.find((n) => n.role === 'balance')
      let debitN = a.nums.find((n) => n.role === 'debit')
      let creditN = a.nums.find((n) => n.role === 'credit')
      let singleN = a.nums.find((n) => n.role === 'amount')

      /* Nominal yang tidak masuk kolom mana pun: yang paling kanan saldo,
         sisanya debit/kredit (atau satu nominal bertanda). */
      const spare = a.nums.filter((n) => !n.role).sort((x, y) => x.cell.x - y.cell.x)
      if (spare.length) {
        if (!balN) balN = spare.pop()
        if (!debitN && !creditN && !singleN && spare.length) {
          if (spare.length >= 2) {
            debitN = spare[0]
            creditN = spare[spare.length - 1]
          } else {
            singleN = spare[0]
          }
        }
      }

      const kindText = a.kinds.join(' ').trim()
      const detail = a.notes
        .slice()
        .sort((x, y) => y.y - x.y || x.x - y.x)
        .map((t) => t.text)
        .join(' ')
      const note = composePdfNote(a.pocket, detail, kindText)

      let amount = 0
      let kind = null
      let chosen = null
      let explicitSign = 0
      if (debitN && Math.abs(debitN.value) > 0) { amount = Math.abs(debitN.value); kind = 'pengeluaran'; chosen = debitN }
      else if (creditN && Math.abs(creditN.value) > 0) { amount = Math.abs(creditN.value); kind = 'pemasukan'; chosen = creditN }
      else if (singleN) {
        chosen = singleN
        amount = Math.abs(singleN.value)
        /* Satu kolom "Jumlah" dengan tanda +/−: tandanya arah transaksi. */
        explicitSign = amountSign(singleN.cell.text)
        if (explicitSign < 0) kind = 'pengeluaran'
        else if (explicitSign > 0) kind = 'pemasukan'
        else if (singleN.value < 0) kind = 'pengeluaran'
      }

      const cents = chosen ? Math.abs(parseAmountCents(chosen.cell.text) ?? 0) : 0
      if (singleN && explicitSign < 0) signs.minus++
      if (singleN && explicitSign > 0) signs.plus++
      const unsigned = !!singleN && explicitSign === 0 && singleN.value >= 0
      const textKind = kind ? null : kindOfText(kindText) || kindOfText(note) || null
      if (!kind) kind = textKind
      if (kind === 'pemasukan') totals.masukCents += cents
      else if (kind === 'pengeluaran') totals.keluarCents += cents

      if (!amount) {
        /* Nilai sen tetap dipakai memeriksa total ringkasan bank. */
        if (cents > 0) skipped.push({ date: a.date, note, cents, pocket: a.pocket || null, kind })
        else warnings.push(`Halaman ${p + 1}: nominal tidak terbaca pada "${a.text.slice(0, 60)}"`)
        continue
      }

      out.push({
        date: a.date,
        rawDate: a.dateCell.text,
        time: parseTime(a.dateCell.text) || parseTime(a.text, { dot: false }),
        amount,
        kind: kind || opts.fallbackKind || 'pengeluaran',
        note,
        pocket: a.pocket || null,
        ref: refOf(detail),
        kindGuessed: !debitN && !creditN && explicitSign === 0 && !(singleN && singleN.value < 0),
        category_name: a.cells
          .filter((c) => (a.bounds ? roleOfCell(a.bounds, c) === 'category' : false))
          .map((c) => c.text)
          .join(' ') || null,
        wallet_name: a.cells
          .filter((c) => (a.bounds ? roleOfCell(a.bounds, c) === 'wallet' : false))
          .map((c) => c.text)
          .join(' ') || null,
        saldo: balN ? Math.round(balN.value) : null,
        saldoOk: null,
        raw: a.cells.map((c) => c.text),
        _unsigned: unsigned,
        _textKind: !!textKind,
        _cents: cents,
        _counted: kind,
      })
    }
  }

  for (const s of skipped) {
    warnings.push(`Dilewati ${s.date || 'tanpa tanggal'}: ${s.note || 'tanpa keterangan'} ${idrCents(s.cents)} (di bawah Rp1).`)
  }

  if (!found) {
    throw new Error('Tabel transaksi tidak ditemukan di PDF. Pastikan PDF berisi teks (bukan hasil scan), atau impor lewat CSV.')
  }
  if (!out.length && !skipped.length) throw new Error('Tabel ditemukan, tetapi tidak ada nominal yang bisa dibaca.')

  const directed = settleUnsignedKinds(out, signs, layout?.unsigned || null)
  /* Total pembanding ringkasan bank ikut arah baris yang baru dipastikan. */
  const bucket = (k) => (k === 'pemasukan' ? 'masukCents' : k === 'pengeluaran' ? 'keluarCents' : null)
  for (const r of directed) {
    if (r._counted === r.kind) continue
    const from = bucket(r._counted)
    const to = bucket(r.kind)
    if (from) totals[from] -= r._cents
    if (to) totals[to] += r._cents
  }
  const kantong = buildKantong(pocketSums, directed, skipped)
  const clean = directed.map(({ _unsigned, _textKind, _cents, _counted, ...r }) => r)
  const chained = withSaldoChain(clean)
  let meta = saldoMeta(chained.rows)

  /* Tidak ada saldo per baris: pakai ringkasan rekening (saldo sebelumnya,
     saldo akhir, total masuk/keluar) dan cocokkan totalnya dengan jumlah baris. */
  if (meta.diperiksa === 0 && summary.akhir != null) {
    const dates = out.map((r) => r.date).filter(Boolean).sort()
    const cocok = (key, cents) => summary[key] == null || Math.abs(cents - Math.abs(summary[key])) <= 1
    const totalCocok = cocok('masuk', totals.masukCents) && cocok('keluar', totals.keluarCents)
    if (!totalCocok) {
      warnings.push(
        'Total di ringkasan bank tidak sama dengan jumlah baris: ' +
        `masuk ${idrCents(summary.masuk ?? totals.masukCents)} vs ${idrCents(totals.masukCents)}, ` +
        `keluar ${idrCents(summary.keluar ?? totals.keluarCents)} vs ${idrCents(totals.keluarCents)}.`
      )
    }
    meta = {
      awal: summary.awal == null ? null : Math.round(summary.awal / 100),
      akhir: Math.round(summary.akhir / 100),
      tanggal: dates.length ? dates[dates.length - 1] : null,
      masuk: Math.round(totals.masukCents / 100),
      keluar: Math.round(totals.keluarCents / 100),
      diperiksa: 0,
      tidakCocok: 0,
      valid: totalCocok,
      walletNames: [],
      sumber: 'ringkasan',
    }
  }

  /* Statement dengan kantong (Krom): ringkasan tiap kantong ikut di meta, dipakai memisahkan kantong menjadi
     wallet sendiri (`splitPockets`). Tanggal saldo akhir = hari terakhir statement, sama untuk semua kantong. */
  if (kantong.length) {
    const days = out.map((r) => r.date).filter(Boolean).sort()
    const cutoff = days[days.length - 1] || null
    for (const k of kantong) {
      k.tanggal = cutoff
      if (!k.valid) warnings.push(`Total kantong ${k.name} di ringkasan bank tidak sama dengan jumlah barisnya.`)
    }
    meta = { ...meta, kantong, valid: meta.valid !== false && kantong.every((k) => k.valid) }
  }

  return {
    rows: chained.rows,
    warnings,
    dayFirst,
    period,
    meta,
  }
}
/* Batas halaman: statement yang lebih tebal dari ini hampir pasti gabungan banyak periode, dan membacanya
   sekaligus membuat layar macet. */
export const MAX_HALAMAN = 250

/* Mengambil potongan teks tiap halaman PDF memakai pdf.js (dimuat saat dibutuhkan).
   PDF berpassword (umum di e-statement bank): tanpa `opts.password` galatnya berkode `PDF_PASSWORD`, dengan
   password yang salah `PDF_PASSWORD_SALAH`. Password hanya dipakai membuka berkas, tidak disimpan. */
export async function extractPdfPages(file, opts = {}) {
  const pdfjs = await import('pdfjs-dist')
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

  const data = new Uint8Array(await file.arrayBuffer())
  let doc
  try {
    doc = await pdfjs.getDocument({
      data, isEvalSupported: false, useSystemFonts: true, password: opts.password || undefined,
    }).promise
  } catch (e) {
    if (e?.name !== 'PasswordException') throw e
    const salah = e.code === (pdfjs.PasswordResponses?.INCORRECT_PASSWORD ?? 2)
    const err = new Error(salah ? 'Password PDF salah.' : 'PDF ini dikunci dengan password.')
    err.code = salah ? 'PDF_PASSWORD_SALAH' : 'PDF_PASSWORD'
    throw err
  }
  if (doc.numPages > MAX_HALAMAN) {
    doc.destroy()
    throw new Error(`PDF ini ${doc.numPages} halaman (maks. ${MAX_HALAMAN}). Pecah per periode lalu impor satu per satu.`)
  }
  const pages = []
  try {
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p)
      const content = await page.getTextContent()
      const items = []
      for (const it of content.items) {
        if (!it.str || !it.str.trim()) continue
        const tr = it.transform || [1, 0, 0, 1, 0, 0]
        const h = Math.hypot(tr[2], tr[3]) || it.height || 10
        items.push({ str: it.str, x: tr[4], y: tr[5], w: it.width || 0, h })
      }
      pages.push(items)
      page.cleanup()
    }
  } finally {
    doc.destroy()
  }
  if (!pages.some((p) => p.length)) {
    throw new Error('PDF ini tidak berisi teks (kemungkinan hasil scan). Coba fitur Scan struk, atau impor CSV dari bank.')
  }
  return pages
}
