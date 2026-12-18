/* Impor: mencari pasangan transfer antar-wallet. */

/* ---------------- Transfer antar wallet sendiri ---------------- */

const TRANSFER_WORDS = /(transfer|trsf|trf|bi[-\s]?fast|pemindahan|remittance|rtgs|skn)/i
const DAY = 86400000
function dayGap(a, b) {
  if (!a || !b) return Infinity
  const ta = Date.parse(`${a}T00:00:00Z`)
  const tb = Date.parse(`${b}T00:00:00Z`)
  if (!Number.isFinite(ta) || !Number.isFinite(tb)) return Infinity
  return Math.abs(ta - tb) / DAY
}
const opposite = (a, b) =>
  (a === 'pemasukan' && b === 'pengeluaran') || (a === 'pengeluaran' && b === 'pemasukan')
/* Mencari pasangan debit/kredit untuk transfer ke rekening sendiri.
   Pasangan bisa berada di berkas yang sama (`source:'file'`) atau sudah
   tercatat sebagai transaksi lama (`source:'existing'`). Baris yang menjadi
   pasangan disembunyikan (`include:false`) supaya tidak dihitung dua kali. */
export function findTransferPairs(rows, existing = [], accounts = []) {
  const out = rows.map((r) => ({ ...r }))
  const nameOf = (id) => accounts.find((a) => a.id === id)?.name || ''
  const usedRow = new Set()
  const usedTx = new Set()

  for (let i = 0; i < out.length; i++) {
    const r = out[i]
    if (!r.include || !r.date || !r.amount) continue
    if (r.kind === 'transfer' || r.pair || usedRow.has(i)) continue
    if (!TRANSFER_WORDS.test(r.note || '')) continue

    // 1) Pasangan di berkas yang sama
    let partner = -1
    for (let j = 0; j < out.length; j++) {
      if (j === i || usedRow.has(j)) continue
      const p = out[j]
      if (!p.include || !p.date || p.amount !== r.amount) continue
      if (p.kind === 'transfer' || p.pair) continue
      if (r.pocket && p.pocket) continue
      if (!opposite(r.kind, p.kind)) continue
      if (p.account_id === r.account_id) continue
      if (dayGap(r.date, p.date) > 1) continue
      if (!TRANSFER_WORDS.test(p.note || '')) continue
      partner = j
      break
    }

    if (partner >= 0) {
      const p = out[partner]
      const outRow = r.kind === 'pengeluaran' ? r : p
      const inRow = r.kind === 'pengeluaran' ? p : r
      r.pair = {
        source: 'file',
        partnerIndex: partner,
        fromAccountId: outRow.account_id,
        toAccountId: inRow.account_id,
      }
      r.kind = 'transfer'
      r.pairedWith = nameOf(inRow.account_id)
      p.include = false
      p.pairedInto = i
      p.pair = r.pair
      usedRow.add(i)
      usedRow.add(partner)
      continue
    }

    // 2) Sudah tercatat di wallet lain (mis. pengeluaran manual di BCA)
    const tx = existing.find((t) => {
      if (!t || !t.id || usedTx.has(t.id) || t.duplicate) return false
      if (t.kind === 'transfer' || t.pending) return false
      if (Math.round(Number(t.amount)) !== r.amount) return false
      if (dayGap(t.occurred_on, r.date) > 1) return false
      if (t.account_id === r.account_id) return false
      if (!opposite(r.kind, t.kind)) return false
      return TRANSFER_WORDS.test(t.note || '')
    })

    if (tx) {
      const from = r.kind === 'pengeluaran' ? r.account_id : tx.account_id
      const to = r.kind === 'pengeluaran' ? tx.account_id : r.account_id
      r.pair = { source: 'existing', txId: tx.id, fromAccountId: from, toAccountId: to }
      r.pairedWith = nameOf(to)
      r.include = false
      usedRow.add(i)
      usedTx.add(tx.id)
    }
  }
  return out
}
/* Pemindahan saldo antar kantong tertulis dua kali (kantong asal dan tujuan) dengan kode referensi yang sama.
   Dua baris itu dijadikan SATU transfer antar wallet, jadi bukan pemasukan dan pengeluaran palsu. Dipanggil
   sebelum `markDuplicates`. Keterangannya dibuat tetap ("Pindah saldo A → B") supaya impor ulang dikenali. */
export function pairByRef(rows, accounts = []) {
  const out = rows.map((r) => ({ ...r }))
  const nameOf = (id) => accounts.find((a) => a.id === id)?.name || ''
  const byRef = new Map()
  out.forEach((r, i) => {
    if (!r.ref) return
    if (!byRef.has(r.ref)) byRef.set(r.ref, [])
    byRef.get(r.ref).push(i)
  })
  for (const idx of byRef.values()) {
    if (idx.length < 2) continue
    for (const i of idx) {
      const r = out[i]
      if (r.pair || r.kind === 'transfer' || !r.include || !r.account_id || !r.amount) continue
      const j = idx.find((k) => {
        if (k === i) return false
        const p = out[k]
        return !p.pair && p.kind !== 'transfer' && p.include && p.account_id && p.account_id !== r.account_id
          && p.amount === r.amount && opposite(r.kind, p.kind)
      })
      if (j == null) continue
      const p = out[j]
      const outRow = r.kind === 'pengeluaran' ? r : p
      const inRow = r.kind === 'pengeluaran' ? p : r
      r.pair = {
        source: 'file',
        by: 'ref',
        partnerIndex: j,
        fromAccountId: outRow.account_id,
        toAccountId: inRow.account_id,
      }
      r.kind = 'transfer'
      r.pairedWith = nameOf(inRow.account_id)
      if (outRow.pocket && inRow.pocket) r.note = `Pindah saldo ${outRow.pocket} → ${inRow.pocket}`
      p.include = false
      p.pairedInto = i
      p.pair = r.pair
    }
  }
  return out
}
