/* Rekonsiliasi mutasi bank tanpa browser: `node tests/test-rekonsiliasi.mjs`. */
import {
  assignFingerprints, noteSimilarity, prepareReconciliation, decideReconciliation, withReconInclude,
  confirmHighConfidence, pendingCandidates, highConfidencePending, rowStatementStatus,
  summaryReconciliation, findMissingFromStatement, statementBalanceCheck, setReconUseBankNote,
  remapFingerprint, remapReconRow,
} from '../src/lib/impor/rekonsiliasi.js'

let fails = 0
const eq = (a, b, label) => {
  const ok = JSON.stringify(a) === JSON.stringify(b)
  if (!ok) { fails++; console.log(`FAIL ${label}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`) }
  else console.log(`ok   ${label}`)
}

const accounts = [
  { id: 'w1', name: 'BCA', kind: 'bank' },
  { id: 'w2', name: 'GoPay', kind: 'ewallet' },
  { id: 'cash', name: 'Tunai', kind: 'tunai' },
]
const row = (o) => ({ date: '2026-10-02', amount: 25000, kind: 'pengeluaran', account_id: 'w1', note: 'Kopi Kenangan', include: true, ...o })
const tx = (o) => ({ id: 't1', occurred_on: '2026-10-02', amount: 25000, kind: 'pengeluaran', account_id: 'w1', note: 'Kopi Kenangan', created_at: '2026-10-02', ...o })

console.log('--- sidik & kemiripan ---')
{
  const fps = assignFingerprints([
    row({ date: '2026-10-01', note: 'Biaya admin' }),
    row({ date: '2026-10-01', note: 'Biaya admin' }),
    row({ date: '2026-10-02', note: 'Kopi' }),
  ])
  eq(fps[0] !== fps[1], true, 'dua baris kembar dapat sidik berbeda')
  eq(assignFingerprints([row({ date: '2026-10-01', note: 'Biaya admin' })])[0], fps[0], 'sidik stabil saat diulang')
  eq(noteSimilarity('Kopi Kenangan', 'QRIS 0812 KOPI KENANGAN'), 1, 'keterangan manual ada di keterangan bank')
  eq(noteSimilarity('Kopi Kenangan', 'Warung Makan'), 0, 'keterangan beda tidak mirip')
  eq(noteSimilarity('', 'Kopi'), 0, 'kosong tidak mirip')
}

console.log('--- kandidat keyakinan tinggi + tombol massal ---')
{
  const txs = [tx({ note: 'Kopi Kenangan' })]
  const res = prepareReconciliation({
    rows: [row({ date: '2026-10-01', note: 'QRIS 0812 KOPI KENANGAN' })],
    txs, accounts,
  })
  const r = res.rows[0]
  eq([r.recon.status, r.recon.confidence, r.recon.txId, r.include], ['candidate', 'tinggi', 't1', false], 'kandidat yakin belum diimpor')
  eq(pendingCandidates(res.rows).length, 1, 'kandidat menunggu keputusan')
  eq(highConfidencePending(res.rows).length, 1, 'hitung kandidat yakin tinggi')
  const ok = confirmHighConfidence(res.rows)
  eq([ok[0].recon.decision, ok[0].include], ['match', false], 'tombol massal menandai sama')
  eq(rowStatementStatus(ok[0]), 'matched', 'status baris tersimpan: cocok')
  eq(pendingCandidates(ok).length, 0, 'tidak ada lagi yang menunggu')
  const noteOn = setReconUseBankNote(ok, 0, true)
  eq(noteOn[0].recon.useBankNote, true, 'opsi pakai keterangan bank tersimpan')
  eq(ok[0].recon.useBankNote, false, 'tidak mengubah objek lama')
}

console.log('--- kandidat ambigu / rendah ---')
{
  const txs = [
    tx({ id: 'a', note: 'Kopi Kenangan' }),
    tx({ id: 'b', note: 'Kopi Kenangan' }),
  ]
  const amb = prepareReconciliation({ rows: [row({ date: '2026-10-02', note: 'QRIS KOPI KENANGAN' })], txs, accounts })
  eq([amb.rows[0].recon.status, amb.rows[0].recon.ambiguous], ['candidate', true], 'dua catatan mirip: ambigu')
  eq(amb.rows[0].recon.confidence !== 'tinggi', true, 'ambigu bukan keyakinan tinggi')
  eq(highConfidencePending(amb.rows).length, 0, 'ambigu tidak ikut tombol massal')

  const low = prepareReconciliation({
    rows: [row({ date: '2026-10-02', note: 'Belanja bulanan', amount: 50000 })],
    txs: [tx({ amount: 50000, note: 'Sesuatu lain', occurred_on: '2026-10-02' })], accounts,
  })
  eq([low.rows[0].recon.status, low.rows[0].recon.confidence], ['candidate', 'sedang'], 'nominal+tanggal sama, keterangan beda: perlu dicek')
  eq(decideReconciliation(low.rows, 0, 'new')[0].include, true, 'pilih catat baru: ikut diimpor')
  eq(rowStatementStatus(decideReconciliation(low.rows, 0, 'new')[0]), 'imported', 'status baris baru')
  eq(decideReconciliation(low.rows, 0, 'ignore')[0].include, false, 'pilih abaikan: tidak diimpor')
  eq(rowStatementStatus(decideReconciliation(low.rows, 0, 'ignore')[0]), 'ignored', 'status baris diabaikan')
  eq(decideReconciliation(low.rows, 0, 'reset')[0].recon.decision, null, 'bisa dikembalikan ke belum diputuskan')
}

console.log('--- duplikat persis & baris pernah diproses ---')
{
  const duplicate = row({ duplicate: true, include: false, note: 'Kopi Kenangan' })
  const res = prepareReconciliation({ rows: [duplicate], txs: [tx({})], accounts })
  eq([res.rows[0].recon.status, res.rows[0].recon.auto, res.rows[0].recon.txId], ['matched', true, 't1'], 'duplikat persis otomatis cocok')
  eq([res.rows[0].include, rowStatementStatus(res.rows[0])], [false, 'matched'], 'duplikat tidak diimpor ulang')

  const fp = assignFingerprints([row({ note: 'Biaya admin', date: '2026-10-03' })])[0]
  const prev = [{ fingerprint: fp, status: 'ignored', tx_id: null, trade_id: null }]
  const ignored = prepareReconciliation({ rows: [row({ note: 'Biaya admin', date: '2026-10-03' })], previousLines: prev, accounts })
  eq([ignored.rows[0].recon.status, ignored.rows[0].recon.prevStatus, ignored.rows[0].include], ['previous', 'ignored', false], 'baris diabaikan sebelumnya tidak ditanya lagi')
  eq(pendingCandidates(ignored.rows).length, 0, 'tidak muncul sebagai kandidat')
  eq(rowStatementStatus(ignored.rows[0]), 'ignored', 'status tetap diabaikan')

  const fp2 = assignFingerprints([row({ date: '2026-10-02', note: 'Kopi Kenangan' })])[0]
  const prevMatched = [{ fingerprint: fp2, status: 'matched', tx_id: 't1' }]
  const already = prepareReconciliation({ rows: [row({ date: '2026-10-02', note: 'Kopi Kenangan' })], txs: [tx({})], previousLines: prevMatched, accounts })
  eq([already.rows[0].recon.status, already.rows[0].recon.txId, already.rows[0].include], ['previous', 't1', false], 'baris cocok sebelumnya dilewati')
  const gone = prepareReconciliation({ rows: [row({ date: '2026-10-02', note: 'Kopi Kenangan' })], previousLines: prevMatched, accounts })
  eq(gone.rows[0].recon.status, 'new', 'bila transaksi tertaut sudah dihapus, baris diproses ulang')
}

console.log('--- investasi ---')
{
  const inv = [{ id: 'i1', name: 'Reksa Dana Andalan' }]
  const trades = [{ id: 'tr1', kind: 'beli', account_id: 'w1', amount: 100000, fee: 1000, occurred_on: '2026-10-03', investment_id: 'i1' }]
  const res = prepareReconciliation({
    rows: [row({ date: '2026-10-04', amount: 101000, note: 'Pembelian Reksa Dana', kind: 'pengeluaran' })],
    trades, investments: inv, accounts,
  })
  const r = res.rows[0]
  eq([r.recon.status, r.recon.decision, r.recon.tradeId, r.include], ['trade', 'match', 'tr1', false], 'debit cocok trade unik: sudah tercatat investasi')
  eq(rowStatementStatus(r), 'trade', 'status baris: investasi')
  eq(summaryReconciliation(res.rows).trades, 1, 'ringkasan menghitung investasi')

  const two = [
    ...trades,
    { id: 'tr2', kind: 'beli', account_id: 'w1', amount: 100000, fee: 1000, occurred_on: '2026-10-03', investment_id: 'i1' },
  ]
  const amb = prepareReconciliation({
    rows: [row({ date: '2026-10-03', amount: 101000, note: 'Pembelian Reksa Dana' })],
    trades: two, investments: inv, accounts,
  })
  eq([amb.rows[0].recon.status, amb.rows[0].recon.kind, amb.rows[0].recon.ambiguous], ['candidate', 'trade', true], 'trade kembar harus dikonfirmasi')
}

console.log('--- top-up bank + e-wallet jadi transfer ---')
{
  const txs = [{ id: 'bank1', occurred_on: '2026-10-04', amount: 200000, kind: 'pengeluaran', account_id: 'w1', note: 'Top up GoPay' }]
  const res = prepareReconciliation({
    rows: [row({ date: '2026-10-05', amount: 200000, kind: 'pemasukan', account_id: 'w2', note: 'Top up dari BCA' })],
    txs, accounts,
  })
  const r = res.rows[0]
  eq([r.recon.status, r.recon.kind, r.recon.confidence, r.recon.transfer?.fromAccountId, r.recon.transfer?.toAccountId],
    ['candidate', 'transfer', 'tinggi', 'w1', 'w2'], 'debit bank + kredit e-wallet jadi kandidat transfer')
  const applied = confirmHighConfidence(res.rows)[0]
  eq(applied.recon.decision, 'match', 'dikonfirmasi sebagai transfer')
  eq(applied.pair, { source: 'existing', txId: 'bank1', fromAccountId: 'w1', toAccountId: 'w2' }, 'pasangan transfer ke transaksi lama')
  eq([applied.include, rowStatementStatus(applied)], [false, 'transfer'], 'baris e-wallet tidak diimpor dobel')
  const reset = decideReconciliation(res.rows, 0, 'match').filter(Boolean)[0]
  eq(reset.pair.fromAccountId, 'w1', 'arah transfer benar')

  const asNew = decideReconciliation(res.rows, 0, 'new')[0]
  eq([asNew.pair, asNew.include, rowStatementStatus(asNew)], [null, true, 'imported'],
    'pilih bukan transfer: pasangan lama dilepas dan baris diimpor')
}

console.log('--- ringkasan pasangan berkas ---')
{
  const rows = [
    { include: true, recon: { status: 'new' } },
    { include: false, pairedInto: 0, recon: { status: 'transfer' } },
  ]
  const s = summaryReconciliation(rows)
  eq([s.matched, s.newCount, s.ignored], [0, 1, 0], 'baris pasangan berkas tidak dihitung dua kali')
}

console.log('--- cek saldo transfer terkonfirmasi & remap sidik ---')
{
  const txs = [{ id: 'ew', occurred_on: '2026-10-04', amount: 200000, kind: 'pemasukan', account_id: 'w2', note: 'Top up GoPay' }]
  const res = prepareReconciliation({
    rows: [row({ date: '2026-10-05', amount: 200000, kind: 'pengeluaran', account_id: 'w1', note: 'Transfer ke GoPay' })],
    txs, accounts,
  })
  const matched = confirmHighConfidence(res.rows)
  const chk = statementBalanceCheck({
    accountId: 'w1', account: { id: 'w1', opening_balance: 500000 }, txs,
    rows: matched, meta: { saldo: { akhir: 300000, tanggal: '2026-10-05' } },
  })
  eq([chk.avaraAtCutoff, chk.diff], [300000, 0], 'debit bank transfer dihitung di cek saldo')
  eq(remapFingerprint('baru:gopay|2026-10-05|100|in|x|0', new Map([['baru:gopay', 'w2']])),
    'w2|2026-10-05|100|in|x|0', 'id wallet sementara diganti di sidik')
  const remapped = remapReconRow(
    { account_id: 'baru:gopay', recon: { fingerprint: 'baru:gopay|2026-10-05|1|out|x|0', transfer: { txId: 't', fromAccountId: 'w1', toAccountId: 'baru:gopay' } } },
    new Map([['baru:gopay', 'w2']])
  )
  eq([remapped.account_id, remapped.recon.transfer.toAccountId, remapped.recon.fingerprint],
    ['w2', 'w2', 'w2|2026-10-05|1|out|x|0'], 'sidik dan arah transfer ikut di-remap')
}

console.log('--- transaksi hilang dari mutasi (informasi) ---')
{
  const txs = [
    tx({ id: 'a', occurred_on: '2026-10-02', note: 'Kopi', account_id: 'w1', kind: 'pengeluaran' }),
    tx({ id: 'b', occurred_on: '2026-10-03', note: 'Cash', account_id: 'cash', kind: 'pengeluaran' }),
    tx({ id: 'c', occurred_on: '2026-10-03', note: 'Lain wallet', account_id: 'w2', kind: 'pengeluaran' }),
    tx({ id: 'd', occurred_on: '2026-10-03', note: 'Transfer', account_id: 'w1', kind: 'transfer', to_account_id: 'w2' }),
    tx({ id: 'e', occurred_on: '2026-10-05', note: 'Di luar periode', account_id: 'w1', kind: 'pengeluaran' }),
  ]
  const rows = [row({ date: '2026-10-02', note: 'QRIS KOPI KENANGAN', amount: 25000 })]
  const prep = prepareReconciliation({ rows, txs, accounts, meta: { saldo: { tanggal: '2026-10-04' } } })
  const missing = findMissingFromStatement({ txs, rows: prep.rows, accounts, meta: { saldo: { tanggal: '2026-10-04' } } })
  eq(missing.map((x) => x.id), [], 'yang cocok/transfer/tunai/wallet lain/di luar periode tidak dianggap hilang')

  const txs2 = [tx({ id: 'x', occurred_on: '2026-10-03', note: 'Sewa', amount: 500000, kind: 'pengeluaran', account_id: 'w1' })]
  const rows2 = [row({ date: '2026-10-02', amount: 25000 })]
  const prep2 = prepareReconciliation({ rows: rows2, txs: txs2, accounts, meta: { saldo: { tanggal: '2026-10-04' } } })
  const missing2 = findMissingFromStatement({ txs: txs2, rows: prep2.rows, accounts, meta: { saldo: { tanggal: '2026-10-04' } } })
  eq(missing2.map((x) => x.id), ['x'], 'transaksi Avara tanpa pasangan muncul sebagai info')
}

console.log('--- selisih saldo akhir ---')
{
  const txs = [
    tx({ id: 'a', occurred_on: '2026-10-01', amount: 20000, kind: 'pengeluaran', account_id: 'w1' }),
    tx({ id: 'b', occurred_on: '2026-10-02', amount: 25000, kind: 'pengeluaran', account_id: 'w1', note: 'Kopi Kenangan' }),
  ]
  const trades = [{ id: 'tr', kind: 'beli', account_id: 'w1', amount: 50000, fee: 0, occurred_on: '2026-10-02' }]
  const rows = [
    row({ date: '2026-10-02', amount: 25000, note: 'QRIS KOPI KENANGAN' }),
    row({ date: '2026-10-03', amount: 5000, kind: 'pemasukan', note: 'Bunga' }),
  ]
  const prep = prepareReconciliation({
    rows, txs, trades, accounts, meta: { saldo: { akhir: 150000, tanggal: '2026-10-04' } },
  })
  // baris pertama kandidat yakin tinggi (belum diputuskan) -> tidak dihitung; baris kedua baru -> +5000
  const chk = statementBalanceCheck({
    accountId: 'w1', account: { id: 'w1', opening_balance: 100000 }, txs, trades,
    rows: prep.rows, meta: { saldo: { akhir: 150000, tanggal: '2026-10-04' } },
  })
  eq([chk.statementClosing, chk.avaraAtCutoff, chk.diff], [150000, 10000, -140000], 'selisih memakai saldo awal sekarang + baris baru')
  eq(statementBalanceCheck({
    accountId: 'w1', account: { id: 'w1', opening_balance: 100000 }, txs, trades,
    rows: prep.rows, meta: { saldo: { akhir: 10000, tanggal: '2026-10-04' } },
  }).diff, 0, 'saldo cocok -> selisih nol')
  eq(rowStatementStatus(prep.rows[1]), 'imported', 'baris baru berstatus diimpor')
}

console.log('--- ubah pilihan baris ---')
{
  const res = prepareReconciliation({ rows: [row({ note: 'Belum ada padanan', amount: 12345 })], txs: [], accounts })
  const off = withReconInclude(res.rows, 0, false)
  eq([off[0].include, off[0].recon.decision, rowStatementStatus(off[0])], [false, 'ignore', 'ignored'], 'centang dilepas = diabaikan')
  const on = withReconInclude(off, 0, true)
  eq([on[0].include, rowStatementStatus(on[0])], [true, 'imported'], 'dicentang lagi = diimpor')
}

console.log(fails ? `\n${fails} GAGAL` : '\nsemua lolos')
process.exit(fails ? 1 : 0)
