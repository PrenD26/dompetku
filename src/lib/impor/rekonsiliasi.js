/* Rekonsiliasi mutasi bank dengan catatan Avara.

   Modul ini murni (tanpa DOM/server) supaya bisa diuji di Node. Tugasnya:
   - memberi sidik (fingerprint) tiap baris mutasi supaya impor ulang tidak bertanya lagi;
   - mencari kandidat transaksi Avara yang sama secara deterministik (nominal, wallet,
     tanggal dekat, kemiripan keterangan) tanpa memakai AI;
   - mencocokkan pembelian/penjualan investasi sebagai "sudah tercatat sebagai investasi";
   - memasangkan debit bank + kredit e-wallet (top-up) sebagai transfer internal;
   - menandai baris yang belum tercatat, pernah diproses, dan transaksi Avara yang tidak
     muncul di mutasi (hanya informasi);
   - menghitung selisih saldo akhir periode.

   Keputusan pengguna disimpan di `row.recon.decision` ('match' | 'new' | 'ignore').
   AI tidak pernah menentukan cocok/tidak. */

import { dedupeKey, effectOn, sumWalletEffects } from './impor.js'

const DAY_MS = 86400000
const round = (n) => Math.round(Number(n) || 0)
const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

export function dayGap(a, b) {
  if (!a || !b) return Infinity
  const ta = Date.parse(`${a}T00:00:00Z`)
  const tb = Date.parse(`${b}T00:00:00Z`)
  if (!Number.isFinite(ta) || !Number.isFinite(tb)) return Infinity
  return Math.abs(ta - tb) / DAY_MS
}

const NOTE_STOP = new Set([
  'qris', 'transfer', 'trsf', 'trf', 'pembayaran', 'payment', 'pembelian', 'transaksi',
  'transaction', 'trx', 'debit', 'kredit', 'credit', 'ref', 'nomor', 'kode', 'dari', 'ke',
  'untuk', 'the', 'and', 'for', 'via', 'tbk', 'pt', 'online',
])

export function noteTokens(s) {
  const words = String(s ?? '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
  return [...new Set(words.filter((w) => w.length >= 3 && !NOTE_STOP.has(w)))]
}

/* Kemiripan keterangan 0..1. Cukup sederhana dan dapat diulang: irisan kata penting
   dibagi kata penting sisi yang lebih pendek, atau salah satu keterangan memuat yang lain. */
export function noteSimilarity(a, b) {
  const na = norm(a)
  const nb = norm(b)
  if (!na || !nb) return 0
  if (na === nb) return 1
  if (na.length >= 4 && nb.length >= 4 && (na.includes(nb) || nb.includes(na))) return 1
  const ta = new Set(noteTokens(a))
  const tb = new Set(noteTokens(b))
  if (!ta.size || !tb.size) return 0
  let shared = 0
  for (const t of ta) if (tb.has(t)) shared++
  if (!shared) return 0
  return shared / Math.min(ta.size, tb.size)
}

const TRANSFER_HINT = /(transfer|trsf|trf|bi[-\s]?fast|pemindahan|remittance|rtgs|skn|top\s?up|topup|isi saldo|setor|penarikan|withdraw)/i
export const isTransferLike = (note) => TRANSFER_HINT.test(String(note ?? ''))

const baseFingerprint = (row) => {
  const acc = row?.account_id || row?.accountId || ''
  const date = row?.date || row?.occurred_on || ''
  const amount = round(row?.amount)
  const kind = row?.kind === 'pemasukan' ? 'in' : 'out'
  return `${acc}|${date}|${amount}|${kind}|${norm(row?.rawNote ?? row?.note ?? '')}`
}

export function fingerprintRow(row, seq = 0) {
  return `${baseFingerprint(row)}|${seq}`
}

/* Sidik tiap baris dalam satu statement. Nomor urut membedakan dua baris yang benar-benar
   kembar (mis. dua biaya admin di hari yang sama) tanpa membuat sidiknya berubah saat impor ulang. */
export function assignFingerprints(rows = []) {
  const count = new Map()
  return rows.map((r) => {
    const base = baseFingerprint(r)
    const seq = count.get(base) || 0
    count.set(base, seq + 1)
    return fingerprintRow(r, seq)
  })
}

/* Ganti wallet sementara (`baru:…`) dengan id asli di sidik dan pasangan rekonsiliasi
   sesudah wallet baru dibuat. Bagian lain sidik tidak berubah. */
export function remapFingerprint(fingerprint, map) {
  if (!fingerprint || !map?.size) return fingerprint || ''
  const cut = String(fingerprint).indexOf('|')
  if (cut <= 0) return fingerprint
  const acc = String(fingerprint).slice(0, cut)
  return (map.get(acc) || acc) + String(fingerprint).slice(cut)
}

export function remapReconRow(row, map) {
  if (!row || !map?.size) return row
  const m = (id) => (id && map.get(id)) || id
  const next = { ...row, account_id: m(row.account_id) }
  if (row.pair) {
    next.pair = {
      ...row.pair,
      fromAccountId: m(row.pair.fromAccountId),
      toAccountId: m(row.pair.toAccountId),
    }
  }
  if (row.recon) {
    const rec = { ...row.recon, fingerprint: remapFingerprint(row.recon.fingerprint, map) }
    if (rec.transfer) {
      rec.transfer = {
        ...rec.transfer,
        fromAccountId: m(rec.transfer.fromAccountId),
        toAccountId: m(rec.transfer.toAccountId),
      }
    }
    if (rec.candidate?.account_id) {
      rec.candidate = { ...rec.candidate, account_id: m(rec.candidate.account_id) }
    }
    next.recon = rec
  }
  return next
}

function txEffect(t, accountId) {
  const n = round(t?.amount)
  if (!t || !accountId) return 0
  if (t.kind === 'transfer') {
    if (!t.to_account_id) return t.account_id === accountId ? (t.group_dir === 'in' ? n : -n) : 0
    if (t.account_id === accountId && t.to_account_id === accountId) return 0
    if (t.account_id === accountId) return -n
    if (t.to_account_id === accountId) return n
    return 0
  }
  if (t.kind === 'pemasukan') return t.account_id === accountId ? n : 0
  if (t.kind === 'pengeluaran') return t.account_id === accountId ? -n : 0
  return 0
}

const walletMentioned = (note, accounts, excludeId) => {
  const n = norm(note)
  if (!n) return false
  return accounts.some((a) => a && a.id !== excludeId
    && norm(a.name).length >= 3 && n.includes(norm(a.name)))
}

const txSnapshot = (t, accounts) => ({
  kind: t.kind,
  date: t.occurred_on,
  amount: round(t.amount),
  note: t.note || '',
  account_id: t.account_id,
  to_account_id: t.to_account_id || null,
  from_account: accounts.find((a) => a.id === t.account_id)?.name || '',
  to_account: t.to_account_id ? (accounts.find((a) => a.id === t.to_account_id)?.name || '') : '',
})

const tradeSnapshot = (t, investments) => {
  const inv = (investments || []).find((i) => i.id === t.investment_id)
  return {
    kind: t.kind,
    date: t.occurred_on,
    amount: round(t.amount),
    fee: round(t.fee),
    note: inv?.name || t.note || 'Investasi',
    account_id: t.account_id,
  }
}

const lowConfidence = (gap, sim, ambiguous) => {
  if (ambiguous) return sim >= 0.5 ? 'sedang' : 'rendah'
  if (gap <= 1 && sim >= 0.5) return 'tinggi'
  if (gap <= 1 || sim >= 0.5) return 'sedang'
  return 'rendah'
}

/* Menyiapkan status rekonsiliasi tiap baris. Tidak mengubah array masukan.
   Hasil: { rows, period } — tiap baris punya `recon`:
   { status, decision, confidence, auto, ambiguous, fingerprint, txId, tradeId, transfer, candidate } */
export function prepareReconciliation({
  rows = [], txs = [], trades = [], accounts = [], previousLines = [], investments = [], meta = null,
} = {}) {
  const accById = new Map((accounts || []).map((a) => [a.id, a]))
  const existingTxs = (txs || []).filter((t) => t && t.id && !t.pending)
  const existingTrades = (trades || []).filter((t) => t && t.id)
  const prevByFp = new Map()
  for (const p of previousLines || []) {
    if (p?.fingerprint) prevByFp.set(p.fingerprint, p)
  }
  const fps = assignFingerprints(rows)
  const out = rows.map((r, i) => ({ ...r, recon: { fingerprint: fps[i] } }))
  const setRecon = (i, patch, rowPatch = {}) => {
    out[i] = { ...out[i], ...rowPatch, recon: { ...out[i].recon, ...patch } }
  }
  const usedTx = new Set()
  const usedTrade = new Set()

  /* 1. Baris yang sudah pernah diproses pada impor sebelumnya: jangan ditanya lagi.
   Jika transaksi/trade tertaut sudah dihapus, baris boleh diproses ulang. */
  for (let i = 0; i < out.length; i++) {
    if (out[i].recon.status) continue
    const prev = prevByFp.get(out[i].recon.fingerprint)
    if (!prev) continue
    const st = prev.status || ''
    let suppress = false
    if (st === 'ignored') suppress = true
    else if (prev.tx_id && existingTxs.some((t) => t.id === prev.tx_id)) { suppress = true; usedTx.add(prev.tx_id) }
    else if (prev.trade_id && existingTrades.some((t) => t.id === prev.trade_id)) { suppress = true; usedTrade.add(prev.trade_id) }
    else if (st === 'matched' && !prev.tx_id) suppress = true
    if (!suppress) continue
    setRecon(i, {
      status: 'previous', auto: true, decision: 'ignore', confidence: 'tinggi',
      prevStatus: st, txId: prev.tx_id || null, tradeId: prev.trade_id || null,
    }, { include: false })
  }

  /* 2. Duplikat persis dari alur lama (wallet+tanggal+nominal+keterangan sama). */
  for (let i = 0; i < out.length; i++) {
    const r = out[i]
    if (r.recon.status || !r.duplicate) continue
    let match = null
    if (r.pair?.source === 'file') {
      match = existingTxs.find((t) => !usedTx.has(t.id) && t.kind === 'transfer' && t.to_account_id
        && t.account_id === r.pair.fromAccountId && t.to_account_id === r.pair.toAccountId
        && round(t.amount) === round(r.amount) && t.occurred_on === r.date)
    } else {
      const k = dedupeKey(r)
      match = existingTxs.find((t) => !usedTx.has(t.id) && dedupeKey(t) === k)
    }
    if (match) usedTx.add(match.id)
    setRecon(i, {
      status: 'matched', auto: true, decision: 'match', confidence: 'tinggi', txId: match?.id || null,
    }, { include: false })
  }

  /* 3. Pasangan transfer yang sudah ditemukan alur lama. */
  for (let i = 0; i < out.length; i++) {
    const r = out[i]
    if (r.recon.status) continue
    if (r.pair?.source === 'existing') {
      if (r.pair.txId) usedTx.add(r.pair.txId)
      setRecon(i, {
        status: 'transfer', auto: true, decision: 'match', confidence: 'tinggi', txId: r.pair.txId || null,
      }, { include: false })
    } else if (r.pairedInto != null) {
      setRecon(i, { status: 'transfer', auto: true, decision: 'match', confidence: 'tinggi' }, { include: false })
    } else if (r.pair?.source === 'file') {
      setRecon(i, {
        status: 'new', auto: true, decision: 'new', confidence: 'tinggi',
      }, { include: r.include !== false })
    }
  }

  /* 4. Pencocokan kandidat deterministik untuk baris yang akan diimpor. */
  const pending = []
  for (let i = 0; i < out.length; i++) {
    const r = out[i]
    if (r.recon.status || r.include === false || r.pair || r.duplicate) continue
    const acc = accById.get(r.account_id)
    if (acc?.kind === 'tunai') continue
    if (!round(r.amount) || !r.date) continue
    pending.push(i)
  }

  const pairs = []
  for (const i of pending) {
    const r = out[i]
    const sign = r.kind === 'pemasukan' ? 1 : -1
    const amt = round(r.amount)
    for (const t of existingTxs) {
      if (usedTx.has(t.id) || t.duplicate) continue
      const eff = txEffect(t, r.account_id)
      if (!eff || Math.sign(eff) !== sign || Math.abs(eff) !== amt) continue
      const gap = dayGap(t.occurred_on, r.date)
      if (gap > 3) continue
      const sim = noteSimilarity(r.note || r.rawNote || '', t.note || '')
      const datePts = gap === 0 ? 35 : gap === 1 ? 25 : gap === 2 ? 14 : 6
      const sameRef = t.reconciled_ref && t.reconciled_ref === r.recon.fingerprint
      const score = datePts + Math.round(sim * 45) - (t.reconciled_ref && !sameRef ? 8 : 0)
      pairs.push({ i, kind: 'tx', tx: t, score, gap, sim })
    }
    for (const tr of existingTrades) {
      if (usedTrade.has(tr.id) || !tr.account_id || tr.account_id !== r.account_id) continue
      const buy = tr.kind === 'beli'
      const sell = tr.kind === 'jual'
      if (sign < 0 && !buy) continue
      if (sign > 0 && !sell) continue
      const base = round(tr.amount)
      const fee = round(tr.fee)
      const total = buy ? base + fee : base - fee
      if (amt !== total && amt !== base) continue
      const gap = dayGap(tr.occurred_on, r.date)
      if (gap > 3) continue
      const inv = (investments || []).find((x) => x.id === tr.investment_id)
      const sim = noteSimilarity(r.note || r.rawNote || '', inv?.name || '')
      const datePts = gap === 0 ? 40 : gap === 1 ? 28 : gap === 2 ? 15 : 6
      const score = datePts + Math.round(sim * 30)
      pairs.push({ i, kind: 'trade', trade: tr, score, gap, sim })
    }
  }

  pairs.sort((a, b) => b.score - a.score || a.gap - b.gap || a.i - b.i
    || String(a.tx?.id || a.trade?.id || '').localeCompare(String(b.tx?.id || b.trade?.id || '')))

  /* Berapa kandidat yang skornya hampir sama untuk satu baris: kalau lebih dari satu, jangan yakin. */
  const topScore = new Map()
  for (const p of pairs) {
    if (!topScore.has(p.i)) topScore.set(p.i, p.score)
  }
  const nearCount = new Map()
  for (const p of pairs) {
    if (p.score >= topScore.get(p.i) - 8) nearCount.set(p.i, (nearCount.get(p.i) || 0) + 1)
  }

  const assigned = new Map()
  for (const p of pairs) {
    if (assigned.has(p.i)) continue
    if (p.kind === 'tx') {
      if (usedTx.has(p.tx.id)) continue
      usedTx.add(p.tx.id)
    } else {
      if (usedTrade.has(p.trade.id)) continue
      usedTrade.add(p.trade.id)
    }
    assigned.set(p.i, p)
  }

  for (const i of pending) {
    const p = assigned.get(i)
    if (!p) continue
    const amb = (nearCount.get(i) || 1) > 1
    if (p.kind === 'trade') {
      const strong = !amb && p.gap <= 1
      const snap = tradeSnapshot(p.trade, investments)
      if (strong) {
        setRecon(i, {
          status: 'trade', auto: true, decision: 'match', confidence: 'tinggi', ambiguous: false,
          tradeId: p.trade.id, candidate: snap,
        }, { include: false })
      } else {
        setRecon(i, {
          status: 'candidate', decision: null, confidence: lowConfidence(p.gap, p.sim, amb), auto: false,
          ambiguous: amb, kind: 'trade', tradeId: p.trade.id, candidate: snap,
        }, { include: false })
      }
    } else {
      const conf = lowConfidence(p.gap, p.sim, amb)
      setRecon(i, {
        status: 'candidate', decision: null, confidence: conf, auto: false, ambiguous: amb,
        kind: 'tx', txId: p.tx.id, candidate: txSnapshot(p.tx, accounts),
      }, { include: false })
    }
  }

  /* 5. Transfer antar dua statement (debit bank + kredit e-wallet/top-up).
   Hanya baris yang belum dapat kandidat, nominal sama, wallet berbeda, arah berlawanan,
   dan keterangan mirip transfer/top-up atau menyebut nama wallet lainnya. */
  const transferPairs = []
  for (const i of pending) {
    if (assigned.has(i) || out[i].recon.status) continue
    const r = out[i]
    const acc = accById.get(r.account_id)
    if (acc?.kind === 'tunai') continue
    const transferLike = isTransferLike(r.note) || walletMentioned(r.note, accounts, r.account_id)
    if (!transferLike) continue
    const amt = round(r.amount)
    const outRow = r.kind !== 'pemasukan'
    for (const t of existingTxs) {
      if (usedTx.has(t.id) || t.duplicate || t.kind === 'transfer') continue
      if (!t.account_id || t.account_id === r.account_id) continue
      if (round(t.amount) !== amt) continue
      if (t.kind !== (outRow ? 'pemasukan' : 'pengeluaran')) continue
      const tAcc = accById.get(t.account_id)
      if (acc?.kind === 'tunai' || tAcc?.kind === 'tunai') continue
      const gap = dayGap(t.occurred_on, r.date)
      if (gap > 2) continue
      const sim = noteSimilarity(r.note || r.rawNote || '', t.note || '')
      const datePts = gap === 0 ? 30 : gap === 1 ? 22 : 12
      const score = datePts + 20 + Math.round(sim * 20)
      transferPairs.push({ i, tx: t, score, gap, sim })
    }
  }
  transferPairs.sort((a, b) => b.score - a.score || a.gap - b.gap || a.i - b.i
    || String(a.tx.id).localeCompare(String(b.tx.id)))
  const tNear = new Map()
  const tTop = new Map()
  for (const p of transferPairs) if (!tTop.has(p.i)) tTop.set(p.i, p.score)
  for (const p of transferPairs) if (p.score >= tTop.get(p.i) - 8) tNear.set(p.i, (tNear.get(p.i) || 0) + 1)
  for (const p of transferPairs) {
    if (out[p.i].recon.status || usedTx.has(p.tx.id)) continue
    const r = out[p.i]
    const amb = (tNear.get(p.i) || 1) > 1
    const gap = p.gap
    const from = r.kind === 'pemasukan' ? p.tx.account_id : r.account_id
    const to = r.kind === 'pemasukan' ? r.account_id : p.tx.account_id
    const accFrom = accounts.find((a) => a.id === from)
    const accTo = accounts.find((a) => a.id === to)
    usedTx.add(p.tx.id)
    assigned.set(p.i, p)
    setRecon(p.i, {
      status: 'candidate', decision: null, auto: false, kind: 'transfer',
      confidence: amb ? 'sedang' : gap <= 1 ? 'tinggi' : 'sedang',
      ambiguous: amb, txId: p.tx.id,
      transfer: { txId: p.tx.id, fromAccountId: from, toAccountId: to },
      candidate: {
        kind: 'transfer',
        date: p.tx.occurred_on,
        amount: round(p.tx.amount),
        note: p.tx.note || '',
        from_account: accFrom?.name || '',
        to_account: accTo?.name || '',
        tx_id: p.tx.id,
      },
    }, { include: false })
  }

  /* 6. Sisanya: belum tercatat. */
  for (let i = 0; i < out.length; i++) {
    const r = out[i]
    if (r.recon.status) continue
    const inc = r.include !== false
    setRecon(i, {
      status: inc ? 'new' : 'ignored', decision: inc ? 'new' : 'ignore', auto: true, confidence: 'tinggi',
    })
  }

  const dates = out.map((r) => r.date).filter(Boolean).sort()
  const saldo = meta?.saldo ?? meta ?? {}
  const cutoff = saldo.tanggal || (dates.length ? dates[dates.length - 1] : null)
  const period = {
    from: dates[0] || null,
    to: dates[dates.length - 1] || cutoff || null,
    cutoff,
  }
  return { rows: out, period }
}

/* Terapkan keputusan pengguna pada satu baris. `useBankNote` hanya berlaku untuk
   "Ini sama" pada transaksi biasa (bukan investasi): keterangan catatan Avara tidak
   pernah diubah otomatis. */
export function decideReconciliation(rows, index, decision, { useBankNote = false } = {}) {
  return rows.map((r, j) => {
    if (j !== index) return r
    const rec = r.recon || {}
    if (decision === 'match') {
      const next = {
        ...r,
        include: false,
        recon: {
          ...rec,
          decision: 'match',
          useBankNote: rec.kind === 'trade' || rec.status === 'trade' ? false : !!useBankNote,
        },
      }
      if (rec.transfer) {
        next.pair = {
          source: 'existing',
          txId: rec.transfer.txId,
          fromAccountId: rec.transfer.fromAccountId,
          toAccountId: rec.transfer.toAccountId,
        }
      }
      return next
    }
    if (decision === 'new') {
      const keepCandidate = rec.status === 'candidate'
      const next = {
        ...r,
        include: true,
        recon: {
          ...rec,
          status: keepCandidate ? 'candidate' : 'new',
          decision: 'new',
          useBankNote: false,
        },
      }
      if (r.pair?.source === 'existing' && (rec.status === 'transfer' || rec.kind === 'transfer')) {
        next.pair = null
        next.pairedWith = undefined
      }
      return next
    }
    if (decision === 'ignore') {
      const next = {
        ...r,
        include: false,
        recon: { ...rec, decision: 'ignore', useBankNote: false },
      }
      if (r.pair?.source === 'existing' && (rec.status === 'transfer' || rec.kind === 'transfer')) {
        next.pair = null
        next.pairedWith = undefined
      }
      return next
    }
    if (decision === 'reset') {
      const next = {
        ...r,
        include: false,
        recon: { ...rec, decision: null, useBankNote: false },
      }
      if (rec.transfer && r.pair?.source === 'existing' && !r.pairedInto) {
        next.pair = null
        next.pairedWith = undefined
      }
      return next
    }
    return r
  })
}

export function withReconInclude(rows, index, checked) {
  const r = rows[index]
  if (!r) return rows
  const rec = r.recon
  if (!rec) return rows.map((x, j) => (j === index ? { ...x, include: checked } : x))
  if (rec.status === 'previous') return rows
  if (rec.status === 'candidate') {
    return decideReconciliation(rows, index, checked ? 'new' : 'ignore')
  }
  if (checked) return decideReconciliation(rows, index, 'new')
  return rows.map((x, j) => (j === index
    ? { ...x, include: false, recon: { ...x.recon, decision: 'ignore' } }
    : x))
}

export const pendingCandidates = (rows = []) =>
  rows.filter((r) => r?.recon?.status === 'candidate' && !r.recon.decision && !r.duplicate)

export const highConfidencePending = (rows = []) =>
  pendingCandidates(rows).filter((r) => r.recon.confidence === 'tinggi' && !r.recon.ambiguous)

export function confirmHighConfidence(rows = []) {
  let out = rows
  for (let i = 0; i < out.length; i++) {
    const r = out[i]
    if (r?.recon?.status === 'candidate' && !r.recon.decision && r.recon.confidence === 'tinggi' && !r.recon.ambiguous) {
      out = decideReconciliation(out, i, 'match')
    }
  }
  return out
}

export function setReconUseBankNote(rows, index, on) {
  return rows.map((r, j) => (j === index && r.recon ? { ...r, recon: { ...r.recon, useBankNote: !!on } } : r))
}

export function rowStatementStatus(row) {
  const rec = row?.recon || {}
  if (rec.status === 'previous') return rec.prevStatus || 'ignored'
  if (rec.status === 'candidate') {
    if (rec.decision === 'match') {
      if (rec.kind === 'trade') return 'trade'
      return rec.transfer ? 'transfer' : 'matched'
    }
    if (rec.decision === 'new') return row.include && row.pairedInto == null ? 'imported' : 'ignored'
    return 'ignored'
  }
  if (rec.status === 'trade' || rec.status === 'matched' || rec.status === 'transfer') {
    if (rec.decision === 'new' && row.include) return 'imported'
    return rec.status
  }
  if (rec.status === 'new') return row.include !== false ? 'imported' : 'ignored'
  if (row?.pairedInto != null) return 'imported'
  if (row?.pair?.source === 'existing') return 'transfer'
  if (row?.duplicate) return 'matched'
  return row?.include ? 'imported' : 'ignored'
}

export function summaryReconciliation(rows = []) {
  const s = {
    matched: 0, trades: 0, candidatePending: 0, highPending: 0,
    newCount: 0, ignored: 0, previous: 0, candidates: 0,
  }
  for (const r of rows) {
    /* Baris pasangan berkas digabung ke baris induknya; jangan dihitung dua kali. */
    if (r?.pairedInto != null) continue
    const rec = r?.recon
    if (!rec) {
      if (r?.include) s.newCount++
      else s.ignored++
      continue
    }
    if (rec.status === 'previous') s.previous++
    else if (rec.status === 'candidate') {
      s.candidates++
      if (!rec.decision) {
        s.candidatePending++
        if (rec.confidence === 'tinggi' && !rec.ambiguous) s.highPending++
      } else if (rec.decision === 'new') s.newCount++
      else if (rec.decision === 'ignore') s.ignored++
      else if (rec.decision === 'match') {
        s.matched++
        if (rec.kind === 'trade') s.trades++
      }
    } else if (rec.status === 'trade') { s.matched++; s.trades++ }
    else if (rec.status === 'matched' || rec.status === 'transfer') s.matched++
    else if (rec.status === 'ignored') s.ignored++
    else if (rec.status === 'new') {
      if (r.include !== false) s.newCount++
      else s.ignored++
    }
  }
  return s
}

/* Transaksi Avara di wallet yang sama pada periode statement yang tidak tertaut ke baris
   mana pun. Hanya informasi: bisa tunai, di wallet lain, atau di luar periode. */
export function findMissingFromStatement({ txs = [], rows = [], accounts = [], meta = null } = {}) {
  const dates = rows.map((r) => r.date).filter(Boolean).sort()
  const saldo = meta?.saldo ?? meta ?? {}
  const cutoff = saldo.tanggal || (dates.length ? dates[dates.length - 1] : null)
  const start = dates[0] || null
  if (!cutoff || !start) return []
  const walletIds = new Set(rows.map((r) => r.account_id).filter(Boolean))
  if (!walletIds.size) return []
  const accById = new Map((accounts || []).map((a) => [a.id, a]))
  const linked = new Set()
  for (const r of rows) {
    const rec = r.recon || {}
    if (rec.txId) linked.add(rec.txId)
    if (r.pair?.txId) linked.add(r.pair.txId)
  }
  return (txs || [])
    .filter((t) => {
      if (!t || !t.id || t.pending || t.duplicate) return false
      if (!walletIds.has(t.account_id)) return false
      if (accById.get(t.account_id)?.kind === 'tunai') return false
      if (t.kind === 'transfer') return false
      if (linked.has(t.id)) return false
      const d = t.occurred_on
      return d && d >= start && d <= cutoff
    })
    .sort((a, b) => String(b.occurred_on).localeCompare(String(a.occurred_on))
      || String(b.created_at || '').localeCompare(String(a.created_at || '')))
    .slice(0, 50)
}

/* Cek saldo akhir statement dengan saldo awal wallet yang sekarang + transaksi/trade lama
   sampai tanggal cutoff + baris statement yang akan disimpan (yang dipilih/dipasangkan).
   Sengaja memakai saldo awal saat ini, bukan hasil geser mode "samakan", supaya selisih
   yang sebenarnya terlihat. */
export function statementBalanceCheck({
  accountId, account, txs = [], trades = [], rows = [], meta = null, cutoff = null,
} = {}) {
  const saldo = meta?.saldo ?? meta ?? {}
  const akhir = saldo.akhir ?? null
  const tgl = cutoff || saldo.tanggal || null
  if (akhir == null || !tgl || !accountId) return null
  const opening = round(account?.opening_balance)
  const existing = sumWalletEffects({ accountId, txs, trades, upto: tgl })
  let added = 0
  for (const r of rows) {
    if (!r || String(r.date || '') > tgl) continue
    const rec = r.recon || {}
    if (rec.status === 'previous') continue
    if (rec.status === 'candidate') {
      if (rec.decision === 'new') added += effectOn(r, accountId)
      /* Transfer yang dikonfirmasi mengubah catatan lama di wallet lain menjadi transfer;
         efek di wallet ini baru muncul setelah diubah, jadi dihitung dari baris statement. */
      else if (rec.decision === 'match' && r.pair?.source === 'existing') added += effectOn(r, accountId)
      continue
    }
    if (r.pair?.source === 'existing' || (r.include && !r.pairedInto && r.pair?.source !== 'existing')) {
      added += effectOn(r, accountId)
    }
  }
  const avara = opening + existing + added
  return {
    cutoff: tgl,
    statementClosing: round(akhir),
    avaraAtCutoff: avara,
    diff: avara - round(akhir),
  }
}
