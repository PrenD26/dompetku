/* Tinjauan sebelum menyimpan beberapa transaksi dari satu ucapan.
   Bukan form kedua: isinya sudah diparse (`parseVoiceBatch`) dan hanya
   menampilkan daftar + total. Pengguna bisa membuang baris yang salah dengar,
   lalu menyimpan semuanya. Bila saldo tidak cukup untuk seluruh baris, tidak
   ada yang dikirim.

   Penyimpanan tetap memakai `saveTransaction` per baris, jadi antrean offline
   bekerja seperti transaksi biasa. Bila satu baris gagal di tengah, pesan
   menyebut berapa yang sudah tersimpan — tidak mengklaim semua berhasil. */

import { useState } from 'react'
import { rupiah } from '../../lib/util/format'
import { saveTransaction } from '../../lib/data/offline'
import { pillBtn } from '../../lib/view/ui'
import Icon from '../ui/Icon'

const KIND = { pengeluaran: 'Pengeluaran', pemasukan: 'Pemasukan', transfer: 'Transfer' }

export default function BatchReview({ userId, items: initial, heard, accounts, categories, onSaved, onClose }) {
  const [items, setItems] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const accName = (id) => accounts.find((a) => a.id === id)?.name ?? '—'
  const catName = (id) => categories.find((c) => c.id === id)?.name ?? ''
  const remove = (index) => { setItems((prev) => prev.filter((_, i) => i !== index)); setError('') }

  const totalOut = items.reduce((s, it) => s + (it.kind === 'pengeluaran' ? Number(it.amount) : 0), 0)
  const totalIn = items.reduce((s, it) => s + (it.kind === 'pemasukan' ? Number(it.amount) : 0), 0)

  const save = async () => {
    if (busy || !items.length) return
    /* Saldo diperiksa untuk SELURUH baris sekaligus, supaya dua pengeluaran
       dari wallet yang sama tidak lolos satu per satu lalu jadi minus. */
    const delta = {}
    const add = (id, n) => { delta[id] = (delta[id] ?? 0) + n }
    for (const it of items) {
      const amount = Number(it.amount) || 0
      if (it.kind === 'pemasukan') add(it.accountId, amount)
      else if (it.kind === 'pengeluaran') add(it.accountId, -amount)
      else { add(it.accountId, -amount); add(it.toId, amount) }
    }
    const short = accounts.find((a) => (Number(a.balance) || 0) + (delta[a.id] ?? 0) < 0)
    if (short) return setError(`Saldo ${short.name} tidak cukup untuk semua transaksi ini.`)

    setBusy(true)
    let saved = 0
    let queued = 0
    for (const [i, it] of items.entries()) {
      if (it.kind === 'transfer' && (!it.toId || it.toId === it.accountId)) {
        setBusy(false)
        return setError(`Baris ${i + 1}: wallet tujuan belum dipilih.`)
      }
      const res = await saveTransaction(userId, {
        kind: it.kind,
        account_id: it.accountId,
        to_account_id: it.kind === 'transfer' ? it.toId : null,
        category_id: it.kind === 'transfer' ? null : (it.categoryId || null),
        amount: Number(it.amount),
        note: it.note?.trim() || null,
        occurred_on: it.date || new Date().toLocaleDateString('en-CA'),
      })
      if (res.error) {
        setBusy(false)
        return setError(saved
          ? `${saved} dari ${items.length} transaksi tersimpan. Baris ${i + 1} gagal: ${res.error.message}`
          : `Baris ${i + 1} gagal: ${res.error.message}`)
      }
      saved += 1
      if (res.queued) queued += 1
    }
    setBusy(false)
    onSaved?.(queued ? 'queued' : undefined)
  }

  return (
    <div>
      <h3 className="m-0 text-[22px] font-extrabold tracking-tight">Tinjau transaksi</h3>
      <p className="mb-0 mt-2 text-[14px] leading-snug text-muted">
        {items.length} transaksi dari ucapan: “{heard}”. Periksa dulu sebelum menyimpan.
      </p>

      <ul className="m-0 mt-4 list-none divide-y divide-line p-0">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-3 py-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--chip)] text-brand-600">
              <Icon name={it.kind === 'transfer' ? 'swap' : it.kind === 'pemasukan' ? 'arrow-down' : 'arrow-up'} size={15} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-bold leading-snug">
                {it.note || catName(it.categoryId) || KIND[it.kind]}
              </span>
              <span className="mt-0.5 block truncate text-[12px] leading-snug text-muted">
                {it.kind === 'transfer'
                  ? `${accName(it.accountId)} → ${accName(it.toId)}`
                  : `${catName(it.categoryId) || KIND[it.kind]} · ${accName(it.accountId)}`}
              </span>
            </span>
            <span className="shrink-0 text-[14px] font-bold tabular-nums">{rupiah(it.amount)}</span>
            <button type="button" onClick={() => remove(i)} disabled={busy}
                    aria-label={`Buang baris ${i + 1}`}
                    className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full text-muted disabled:opacity-40">
              <Icon name="x" size={13} />
            </button>
          </li>
        ))}
      </ul>

      {(totalOut > 0 || totalIn > 0) && (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 rounded-2xl bg-[var(--chip2)] px-4 py-3 text-[13px] font-semibold">
          {totalOut > 0 && <span>Keluar {rupiah(totalOut)}</span>}
          {totalIn > 0 && <span>Masuk {rupiah(totalIn)}</span>}
        </div>
      )}

      {error && <p role="alert" className="mb-0 mt-3 text-[13px] font-semibold text-neg">{error}</p>}

      <button type="button" onClick={save} disabled={busy || !items.length}
              className={pillBtn + ' mt-5 w-full !min-h-[52px] !text-[17px]'}>
        {busy ? 'Menyimpan…' : `Simpan ${items.length} transaksi`}
      </button>
      <button type="button" onClick={onClose} disabled={busy}
              className="mt-2 min-h-11 w-full cursor-pointer rounded-full text-[14px] font-semibold text-muted disabled:opacity-40">
        Batal
      </button>
    </div>
  )
}
