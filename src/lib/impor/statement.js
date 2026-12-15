const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const rp = (n) => 'Rp ' + new Intl.NumberFormat('id-ID').format(Math.round(Number(n)))
const fmt = (d) => { const [y, m, x] = d.split('-'); return `${Number(x)} ${MONTHS[Number(m) - 1].slice(0, 3)} ${y}` }

export async function buildStatement({
  all, month,liveGroup, userName, userEmail, txs, trades, includeInvest, investments, wallets, openings, categories, liveSaldo, liveInvest,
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

  const from = all ? '0000-00-00' : month
  const to = all ? '9999-99-99' : (() => { const [y, m] = month.split('-').map(Number); return new Date(y, m, 1).toLocaleDateString('en-CA') })()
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
  const [py, pm] = month.split('-').map(Number)
  const period = all ? `Semua periode (s.d. ${fmt(todayStr)})` : `${MONTHS[pm - 1]} ${py}`

  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const M = 14

  doc.setFillColor(47, 93, 176)
  doc.rect(0, 0, W, 32, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold'); doc.setFontSize(19); doc.text('Avara', M, 15)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.text('Laporan Keuangan (e-Statement)', M, 22)
  doc.setFont('helvetica', 'bold'); doc.text(period, W - M, 15, { align: 'right' })
  doc.setFont('helvetica', 'normal'); doc.text(`Dicetak ${fmt(todayStr)}`, W - M, 22, { align: 'right' })

  doc.setTextColor(27, 42, 74); doc.setFontSize(10)
  doc.setFont('helvetica', 'bold'); doc.text(userName || '-', M, 41)
  doc.setFont('helvetica', 'normal'); doc.setTextColor(90, 100, 125); doc.text(userEmail || '', M, 46)

  const blue = [47, 93, 176]
  const common = { styles: { fontSize: 9, cellPadding: 2.2, textColor: [27, 42, 74] }, headStyles: { fillColor: blue, textColor: 255 }, margin: { left: M, right: M } }

  autoTable(doc, {
    ...common, startY: 52, theme: 'plain',
    head: [['Ringkasan', 'Jumlah']],
    body: [
      ['Saldo awal', rp(startTotal)],
      ['Total pemasukan', '+ ' + rp(pemasukan)],
      ['Total pengeluaran', '- ' + rp(pengeluaran)],
                ...(sum('tabungan') ? [['Tabungan bersama (setoran dikurangi penarikan)', (sum('tabungan') < 0 ? '- ' : '+ ') + rp(Math.abs(sum('tabungan')))]] : []),
      (includeInvest ? [] : [['Investasi lewat wallet (beli dikurangi jual)', (invest < 0 ? '- ' : '+ ') + rp(Math.abs(invest))]]),
      ['Saldo akhir', rp(endTotal)],
    ],
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
    didParseCell: (d) => { if (d.section === 'body' && (d.row.index === 0 || d.row.index === d.table.body.length - 1)) d.cell.styles.fontStyle = 'bold' },
  })

  autoTable(doc, {
    ...common, startY: doc.lastAutoTable.finalY + 7, theme: 'striped',
    head: [['Wallet', 'Saldo awal', 'Masuk', 'Keluar', 'Saldo akhir']],
    body: wRows.map((r) => [r.name, rp(r.start), rp(r.inn), rp(r.out), rp(r.end)]),
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right', fontStyle: 'bold' } },
  })

  let run = startTotal
  const body = inP.map((e) => {
    run += e.total
        return [fmt(e.date), e.sub && e.sub !== e.title ? `${e.title}\n${e.sub}` : e.title, e.wallet, e.total < 0 ? rp(-e.total) : '-', e.total > 0 ? rp(e.total) : '-', rp(run)]
  })
  autoTable(doc, {
    ...common, startY: doc.lastAutoTable.finalY + 7, theme: 'striped',
    head: [['Tanggal', 'Keterangan', 'Wallet', 'Keluar', 'Masuk', 'Saldo']],
    body: body.length ? body : [['', 'Tidak ada transaksi pada periode ini', '', '', '', '']],
    styles: { ...common.styles, fontSize: 8.5 },
    columnStyles: { 0: { cellWidth: 22 }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right', fontStyle: 'bold' } },
  })

  let y = doc.lastAutoTable.finalY + 8
  if (y > H - 30) { doc.addPage(); y = 20 }
  doc.setFontSize(9); doc.setTextColor(90, 100, 125)
  doc.text(`Posisi saat dicetak: Total Saldo ${rp(liveSaldo)} + Total Investasi ${rp(liveInvest)}${liveGroup ? ` + Tabungan bersama ${rp(liveGroup)}` : ''} = Total Kekayaan ${rp(liveSaldo + liveInvest + (liveGroup || 0))}`, M, y)
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i); doc.setFontSize(8); doc.setTextColor(130, 140, 160)
    doc.text('Dibuat otomatis oleh Avara. Angka berasal dari catatan pengguna.', M, H - 8)
    doc.text(`Halaman ${i} dari ${pages}`, W - M, H - 8, { align: 'right' })
  }
  doc.save(all ? 'avara-laporan-semua.pdf' : `avara-laporan-${month.slice(0, 7)}.pdf`)
}