const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const rp = (n) => 'Rp ' + new Intl.NumberFormat('id-ID').format(Math.round(Number(n)))
const fmt = (d) => { const [y, m, x] = d.split('-'); return `${Number(x)} ${MONTHS[Number(m) - 1].slice(0, 3)} ${y}` }

export async function buildStatement({
  all, month, from: fromIn, to: toIn, label: periodLabel, file: fileName,
  liveGroup, userName, userEmail, txs, trades, includeInvest, investments, wallets, openings, categories, liveSaldo, liveInvest,
}) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])

  const catName = Object.fromEntries(categories.map((c) => [c.id, c.name]))
  const invName = Object.fromEntries(investments.map((i) => [i.id, i.name]))
  const wName = Object.fromEntries(wallets.map((w) => [w.id, w.name]))
  const openMap = Object.fromEntries(openings.map((o) => [o.id, Number(o.opening_balance)]))

  // Semua kejadian yang mengubah saldo wallet
  const ev = []
  for (const t of txs) {
    const a = Number(t.amount)
    const cat = catName[t.category_id] || ''
          if (t.kind === 'transfer' && !t.to_account_id) {
      const back = t.group_dir === 'in'
      ev.push({ date: t.occurred_on, at: String(t.created_at), kind: 'tabungan', total: back ? a : -a,
        title: t.note || (back ? 'Penarikan tabungan bersama' : 'Setoran tabungan bersama'), sub: 'Tabungan bersama',
        wallet: wName[t.account_id], deltas: [[t.account_id, back ? a : -a]] })
      continue
    }
    if (t.kind === 'transfer') {
      ev.push({ date: t.occurred_on, at: String(t.created_at), kind: 'transfer', total: 0,
        title: t.note || 'Transfer antar wallet', sub: 'Transfer', wallet: `${wName[t.account_id]} ke ${wName[t.to_account_id]}`,
        deltas: [[t.account_id, -a], [t.to_account_id, a]] })
    } else {
      const d = t.kind === 'pemasukan' ? a : -a
      ev.push({ date: t.occurred_on, at: String(t.created_at), kind: t.kind, total: d,
        title: t.note || cat || 'Tanpa keterangan', sub: cat, wallet: wName[t.account_id], deltas: [[t.account_id, d]] })
    }
  }
  for (const t of trades) {
    if (!t.account_id) continue
    const d = t.kind === 'beli' ? -(Number(t.amount) + Number(t.fee || 0)) : Number(t.amount) - Number(t.fee || 0)
    ev.push({ date: t.occurred_on, at: String(t.created_at), kind: 'investasi', total: d,
      title: `${t.kind === 'beli' ? 'Beli' : t.kind === 'dividen' ? 'Dividen' : 'Jual'} ${invName[t.investment_id] || 'investasi'}`,
      sub: 'Investasi', wallet: wName[t.account_id], deltas: [[t.account_id, d]] })
  }
  ev.sort((x, y) => x.date.localeCompare(y.date) || x.at.localeCompare(y.at))

  const from = all ? '0000-00-00' : (fromIn ?? month)
  const to = all ? '9999-99-99' : (toIn ?? (() => { const [y, m] = month.split('-').map(Number); return new Date(y, m, 1).toLocaleDateString('en-CA') })())
  const before = ev.filter((e) => e.date < from)
  const inP = ev.filter((e) => e.date >= from && e.date < to)

  const wRows = wallets.map((w) => {
    let start = openMap[w.id] ?? 0, inn = 0, out = 0
    for (const e of before) for (const [id, d] of e.deltas) if (id === w.id) start += d
    for (const e of inP) for (const [id, d] of e.deltas) if (id === w.id) { if (d > 0) inn += d; else out -= d }
       return { name: w.name + (w.archived_at ? ' (diarsipkan)' : ''), start, inn, out, end: start + inn - out }
  }).filter((r) => r.start || r.inn || r.out || r.end)

  const startTotal = wRows.reduce((s, r) => s + r.start, 0)
  const sum = (k) => inP.filter((e) => e.kind === k).reduce((s, e) => s + e.total, 0)
   const invIn = inP.filter((e) => e.kind === 'investasi' && e.total > 0).reduce((s, e) => s + e.total, 0)
   const invOut = inP.filter((e) => e.kind === 'investasi' && e.total < 0).reduce((s, e) => s - e.total, 0)
   const pemasukan = sum('pemasukan') + (includeInvest ? invIn : 0)
   const pengeluaran = -sum('pengeluaran') + (includeInvest ? invOut : 0)
   const invest = sum('investasi')
  const endTotal = startTotal + sum('pemasukan') + sum('pengeluaran') + sum('tabungan') + invest

  const todayStr = new Date().toLocaleDateString('en-CA')
  const [py, pm] = (month ?? from).split('-').map(Number)
  const period = all ? `Semua periode (s.d. ${fmt(todayStr)})` : (periodLabel ?? `${MONTHS[pm - 1]} ${py}`)

  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const M = 13

  const BLUE = [47, 93, 176], INK = [27, 42, 74], MUTED = [77, 92, 124]
  const STRIPE = [243, 246, 252], HI = [232, 240, 253], POS = [31, 122, 90], NEG = [180, 68, 60], PALE = [218, 226, 241]

  const logo = (x, y, s) => {
    doc.setGState(new doc.GState({ opacity: 0.18 })); doc.setFillColor(255, 255, 255)
    doc.roundedRect(x, y, s, s, s * 0.3, s * 0.3, 'F')
    doc.setGState(new doc.GState({ opacity: 1 }))
    doc.setDrawColor(255, 255, 255); doc.setLineWidth(s * 0.07)
    doc.line(x + s * 0.27, y + s * 0.76, x + s * 0.5, y + s * 0.24); doc.line(x + s * 0.5, y + s * 0.24, x + s * 0.73, y + s * 0.76)
    doc.line(x + s * 0.36, y + s * 0.58, x + s * 0.64, y + s * 0.58)
  }

  // Pita judul halaman 1: biru, sudut bawah membulat
  doc.setFillColor(...BLUE)
  doc.roundedRect(0, -10, W, 40, 7, 7, 'F')
  logo(M, 8, 12)
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.text('Avara', M + 16, 15.5)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(...PALE); doc.text('Laporan Keuangan (e-Statement)', M + 16, 21.5)
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(255, 255, 255); doc.text(period, W - M, 15.5, { align: 'right' })
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(...PALE); doc.text(`Dicetak ${fmt(todayStr)}`, W - M, 21.5, { align: 'right' })

  // Pemilik
  doc.setFillColor(...HI); doc.circle(M + 5, 41, 5, 'F')
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...BLUE)
  doc.text(((userName || '?')[0] || '?').toUpperCase(), M + 5, 42.5, { align: 'center' })
  doc.setFontSize(10); doc.setTextColor(...INK); doc.text(userName || '-', M + 13, 40)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...MUTED); doc.text(userEmail || '', M + 13, 44.5)

  // Pita tipis di halaman lanjutan
  const thin = new Set()
  const drawThin = (page) => {
    if (page < 2 || thin.has(page)) return
    thin.add(page)
    doc.setFillColor(...BLUE); doc.roundedRect(0, -10, W, 25, 5, 5, 'F')
    logo(M, 3.5, 8)
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(255, 255, 255); doc.text('Avara', M + 11, 9.3)
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...PALE)
    doc.text(`${userName || '-'} · ${all ? 'Semua periode' : period}`, W - M, 9.3, { align: 'right' })
  }

  const common = {
    theme: 'striped',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: { top: 2.6, bottom: 2.6, left: 3, right: 3 }, textColor: INK, lineWidth: 0 },
    headStyles: { fillColor: BLUE, textColor: 255, fontStyle: 'bold' },
    bodyStyles: { fillColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: STRIPE },
    margin: { left: M, right: M, top: 22, bottom: 16 },
    didDrawPage: (d) => drawThin(d.pageNumber),
  }
  const gap = 7
  const after = () => doc.lastAutoTable.finalY + gap
  const color = (cell, c) => { cell.styles.textColor = c }

  // Ringkasan
  const sg = sum('tabungan')
  const ring = [
    { a: 'Saldo awal', b: rp(startTotal), c: INK, bold: true },
    { a: 'Total pemasukan', b: '+ ' + rp(pemasukan), c: POS },
    { a: 'Total pengeluaran', b: '- ' + rp(pengeluaran), c: NEG },
    ...(sg ? [{ a: 'Tabungan bersama (setoran dikurangi penarikan)', b: (sg < 0 ? '- ' : '+ ') + rp(Math.abs(sg)), c: INK }] : []),
    ...(includeInvest ? [] : [{ a: 'Investasi lewat wallet (beli dikurangi jual)', b: (invest < 0 ? '- ' : '+ ') + rp(Math.abs(invest)), c: INK }]),
    { a: 'Saldo akhir', b: rp(endTotal), c: BLUE, bold: true, hi: true },
  ]
  autoTable(doc, {
    ...common, startY: 52,
    head: [['Ringkasan', 'Jumlah']],
    body: ring.map((r) => [r.a, r.b]),
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
    didParseCell: (d) => {
      if (d.section === 'head' && d.column.index === 1) d.cell.styles.halign = 'right'
      if (d.section !== 'body') return
      const r = ring[d.row.index]
      if (d.column.index === 1) color(d.cell, r.c)
      if (r.bold) d.cell.styles.fontStyle = 'bold'
      if (r.hi) d.cell.styles.fillColor = HI
    },
  })

  // Wallet
  autoTable(doc, {
    ...common, startY: after(),
    head: [['Wallet', 'Saldo awal', 'Masuk', 'Keluar', 'Saldo akhir']],
    body: wRows.map((r) => [r.name, rp(r.start), rp(r.inn), rp(r.out), rp(r.end)]),
    columnStyles: { 0: { fontStyle: 'bold' }, 1: { halign: 'right' }, 2: { halign: 'right', textColor: POS }, 3: { halign: 'right', textColor: NEG }, 4: { halign: 'right', fontStyle: 'bold' } },
    didParseCell: (d) => { if (d.section === 'head' && d.column.index > 0) d.cell.styles.halign = 'right' },
  })

  // Posisi saat dicetak
  const posisi = [
    ['Total saldo', rp(liveSaldo)],
    ['Total investasi', rp(liveInvest)],
    ...(liveGroup ? [['Tabungan bersama', rp(liveGroup)]] : []),
    ['Total kekayaan', rp(liveSaldo + liveInvest + (liveGroup || 0))],
  ]
  autoTable(doc, {
    ...common, startY: after(),
    head: [['Posisi saat dicetak', 'Jumlah']],
    body: posisi,
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
    didParseCell: (d) => {
      if (d.section === 'head' && d.column.index === 1) d.cell.styles.halign = 'right'
      if (d.section === 'body' && d.row.index === posisi.length - 1) { d.cell.styles.fillColor = HI; d.cell.styles.fontStyle = 'bold' }
    },
  })

  // Rincian transaksi
  let run = startTotal
  const rows = inP.map((e) => {
    run += e.total
    return { date: fmt(e.date), title: e.title, sub: e.sub && e.sub !== e.title ? e.sub : '', wallet: e.wallet,
      out: e.total < 0 ? rp(-e.total) : '-', inn: e.total > 0 ? rp(e.total) : '-', saldo: rp(run) }
  })
  autoTable(doc, {
    ...common, startY: after(),
    head: [['Tanggal', 'Keterangan', 'Wallet', 'Keluar', 'Masuk', 'Saldo']],
    body: rows.length
      ? rows.map((r) => [r.date, r.title, r.wallet, r.out, r.inn, r.saldo])
      : [['', 'Tidak ada transaksi pada periode ini', '', '', '', '']],
    styles: { ...common.styles, fontSize: 8.5, valign: 'top' },
    columnStyles: {
      0: { cellWidth: 26 }, 2: { cellWidth: 37 },
      3: { cellWidth: 24, halign: 'right', textColor: NEG }, 4: { cellWidth: 24, halign: 'right', textColor: POS },
      5: { cellWidth: 27, halign: 'right', fontStyle: 'bold', textColor: INK },
    },
    didParseCell: (d) => {
      if (d.section === 'head' && d.column.index >= 3) d.cell.styles.halign = 'right'
      if (d.section === 'body' && d.column.index === 1 && rows[d.row.index]?.sub) { d.cell.styles.fontStyle = 'bold'; d.cell.styles.minCellHeight = 11 }
      if (d.section === 'body' && d.column.index >= 3 && d.cell.raw === '-') color(d.cell, MUTED)
    },
    didDrawCell: (d) => {
      const sub = d.section === 'body' && d.column.index === 1 ? rows[d.row.index]?.sub : ''
      if (!sub) return
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...MUTED)
      doc.text(sub, d.cell.x + 3, d.cell.y + 8.6)
    },
  })

  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...MUTED)
    doc.text('Dibuat otomatis oleh Avara. Angka berasal dari catatan pengguna.', M, H - 8)
    doc.text(`Halaman ${i} dari ${pages}`, W - M, H - 8, { align: 'right' })
  }
  doc.save(all ? 'avara-laporan-semua.pdf' : (fileName ?? `avara-laporan-${month.slice(0, 7)}.pdf`))
}
