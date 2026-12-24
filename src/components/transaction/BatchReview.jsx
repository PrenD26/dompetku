/* Tinjauan sebelum menyimpan beberapa transaksi dari satu ucapan.
   Isinya sudah diparse (`parseVoiceBatch`). Pengenal suara sering salah dengar,
   jadi tiap baris bisa DIKETUK dan diperbaiki (`BatchEdit`) alih-alih hanya
   dibuang; baris yang dibuang bisa diurungkan, dan transaksi lain bisa ditambah.
   Baris yang mencurigakan (nominal besar yang belum diperiksa) diberi penanda.
   Bila saldo tidak cukup untuk seluruh baris, tidak ada yang dikirim, dan kartu
   galat menunjuk wallet serta baris penyebabnya.

   Penyimpanan tetap memakai `saveTransaction` per baris, jadi antrean offline
   bekerja seperti transaksi biasa. Bila satu baris gagal di tengah, pesan
   menyebut berapa yang sudah tersimpan — tidak mengklaim semua berhasil.
   Logika (saldo, penanda, hapus/urungkan) ada di `lib/chat/voiceBatchEdit.js`. */

import { useEffect, useMemo, useRef, useState } from 'react'
import { rupiah } from '../../lib/util/format'
import { saveTransaction } from '../../lib/data/offline'
import { pillBtn } from '../../lib/view/ui'
import {
  blankItem, firstProblem, flagAmount, flaggedRows, patchAt, removeAt, restoreAt, shortages, totals,
} from '../../lib/chat/voiceBatchEdit'
import Icon from '../ui/Icon'
import BatchEdit from './BatchEdit'
import { walletLabel } from '../../lib/finance/walletInduk'

const KIND = { pengeluaran: 'Pengeluaran', pemasukan: 'Pemasukan', transfer: 'Transfer' }
const UNDO_MS = 8000
const today = () => new Date().toLocaleDateString('en-CA')

export default function BatchReview({ userId, items: initial, heard, accounts, categories, rules = [], lastAccountId, onSaved, onClose }) {
  const [items, setItems] = useState(initial)
  const [editing, setEditing] = useState(null)
  const [undo, setUndo] = useState(null)
  const [busy, setBusy] = useState(false)
  const [tried, setTried] = useState(false)
  const [error, setError] = useState('')
  const undoTimer = useRef(0)

  const accName = (id) => { const a = accounts.find((x) => x.id === id); return a ? walletLabel(a, accounts) : '—' }
  const catName = (id) => categories.find((c) => c.id === id)?.name ?? ''
  const { out: totalOut, in: totalIn } = totals(items)
  const flagged = flaggedRows(items)
  const short = useMemo(() => shortages(items, accounts), [items, accounts])
  const shortRows = new Set(short.flatMap((s) => s.rows))

  useEffect(() => () => clearTimeout(undoTimer.current), [])

  const remove = (index) => {
    const res = removeAt(items, index)
    if (!res.removed) return
    setItems(res.items)
    setEditing(null)
    setError('')
    clearTimeout(undoTimer.current)
    setUndo(res.removed)
    undoTimer.current = window.setTimeout(() => setUndo(null), UNDO_MS)
  }
  const restore = () => {
    setItems((prev) => restoreAt(prev, undo))
    setUndo(null)
    clearTimeout(undoTimer.current)
  }
  const add = () => {
    setItems((prev) => [...prev, blankItem({ accounts, lastAccountId, today: today() })])
    setEditing(items.length)
    setError('')
  }
  const move = (dir) => setEditing((i) => Math.min(Math.max(i + dir, 0), items.length - 1))
  /* Kembali dari editor: baris baru yang belum diisi dibuang, bukan dibiarkan kosong. */
  const leaveEditor = () => {
    setItems((prev) => prev.filter((it, i) => !(i === editing && it.blank)))
    setEditing(null)
  }

  const save = async () => {
    if (busy || !items.length) return
    setTried(true)
    const problem = firstProblem(items)
    if (problem) return setError(problem)
    /* Saldo diperiksa untuk SELURUH baris sekaligus, supaya dua pengeluaran
       dari wallet yang sama tidak lolos satu per satu lalu jadi minus. */
    if (short.length) return setError(`Saldo ${walletLabel(short[0].account, accounts)} tidak cukup untuk semua transaksi ini.`)

    setError('')
    setBusy(true)
    let saved = 0
    let queued = 0
    for (const [i, it] of items.entries()) {
      const res = await saveTransaction(userId, {
        kind: it.kind,
        account_id: it.accountId,
        to_account_id: it.kind === 'transfer' ? it.toId : null,
        category_id: it.kind === 'transfer' ? null : (it.categoryId || null),
        amount: Number(it.amount),
        note: it.note?.trim() || null,
        occurred_on: it.date || today(),
        occurred_time: it.time || null,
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

  if (editing !== null && items[editing]) {
    return (
      <BatchEdit key={editing} item={items[editing]} index={editing} total={items.length}
                 accounts={accounts} categories={categories} rules={rules} today={today()}
                 onSave={(next) => setItems((prev) => patchAt(prev, editing, next))}
                 onRemove={remove} onMove={move} onBack={leaveEditor} />
    )
  }

  return (
    <div>
      <h3 className="m-0 text-[22px] font-extrabold tracking-tight">Tinjau transaksi</h3>
      <p className="mb-0 mt-2 text-[14px] leading-snug text-muted">
        {items.length} transaksi dari ucapan: “{heard}”. Ketuk baris untuk memperbaiki sebelum menyimpan.
      </p>

      {flagged.length > 0 && (
        <div role="status" className="mt-3 flex items-center gap-2.5 rounded-tile bg-[var(--warn-bg)] px-3 py-2.5 text-[13px] font-bold text-[var(--amber)]">
          <Icon name="alert" size={18} />
          {flagged.length} baris perlu dicek
        </div>
      )}

      {tried && short.length > 0 && (
        <div role="alert" className="mt-3 rounded-box bg-[var(--alert-bg)] p-3.5">
          {short.map((s) => (
            <div key={s.account.id}>
              <p className="m-0 flex items-center gap-2 text-[14px] font-extrabold text-neg">
                <Icon name="alert" size={18} /> Saldo {walletLabel(s.account, accounts)} tidak cukup
              </p>
              <div className="mt-2 flex gap-4 text-[12.5px]">
                <span><span className="block text-muted">Saldo</span><b>{rupiah(s.balance)}</b></span>
                <span><span className="block text-muted">Keluar (baris {s.rows.map((r) => r + 1).join(', ')})</span><b>{rupiah(s.spend)}</b></span>
                <span><span className="block text-muted">Kurang</span><b className="text-neg">{rupiah(s.short)}</b></span>
              </div>
              <button type="button" onClick={() => setEditing(s.rows[0])}
                      className="mt-2.5 min-h-11 cursor-pointer rounded-full bg-brand-500 px-4 text-[13px] font-extrabold text-white">
                Perbaiki baris {s.rows[0] + 1}
              </button>
            </div>
          ))}
        </div>
      )}

      <ul className="m-0 mt-2 list-none p-0">
        {items.map((it, i) => {
          const flag = flagAmount(it)
          const lowFunds = tried && shortRows.has(i)
          return (
            <li key={i} className="border-t border-line first:border-t-0">
              <button type="button" onClick={() => setEditing(i)} aria-label={`Edit baris ${i + 1}`}
                      className={'-mx-2 flex min-h-16 w-[calc(100%+16px)] cursor-pointer items-center gap-3 rounded-tile px-2 py-2 text-left '
                        + (flag ? 'bg-[var(--warn-bg)]' : lowFunds ? 'bg-[var(--alert-bg)]' : '')}>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--chip)] text-brand-600">
                  <Icon name={it.kind === 'transfer' ? 'av-transfer' : it.kind === 'pemasukan' ? 'flow-in' : 'flow-out'} size={15} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-bold leading-snug">
                    {it.note || catName(it.categoryId) || KIND[it.kind]}
                  </span>
                  <span className="mt-0.5 block truncate text-[12px] leading-snug text-muted">
                    {it.kind === 'transfer'
                      ? `${accName(it.accountId)} → ${accName(it.toId)}`
                      : `${catName(it.categoryId) || KIND[it.kind]} · ${accName(it.accountId)}`}
                    {it.time ? ` · ${it.time}` : ''}
                  </span>
                  {flag && (
                    <span className="mt-1 inline-block rounded-lg bg-[var(--warn-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--amber)]">
                      {flag.suggest ? `Cek nominal, mungkin ${rupiah(flag.suggest)}` : 'Cek nominal'}
                    </span>
                  )}
                  {lowFunds && (
                    <span className="mt-1 inline-block rounded-lg bg-[var(--alert-bg)] px-2 py-0.5 text-[11px] font-bold text-neg">
                      Memakai saldo {accName(it.accountId)}
                    </span>
                  )}
                </span>
                <span className={'shrink-0 text-[14px] font-bold tabular-nums ' + (flag ? 'text-[var(--amber)]' : '')}>{rupiah(it.amount)}</span>
                <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--inset)] text-brand-600">
                  <Icon name="av-pencil" size={13} />
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <button type="button" onClick={add} disabled={busy || items.length >= 10}
              className="mt-2 flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full border-[1.5px] border-dashed border-brand-300 text-[14px] font-bold text-brand-600 disabled:opacity-40">
        <Icon name="plus" size={16} /> Tambah transaksi
      </button>

      {(totalOut > 0 || totalIn > 0) && (
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 rounded-box bg-[var(--chip2)] px-4 py-3 text-[13px] font-semibold">
          {totalOut > 0 && <span>Keluar {rupiah(totalOut)}</span>}
          {totalIn > 0 && <span>Masuk {rupiah(totalIn)}</span>}
        </div>
      )}

      {undo && (
        <div role="status" className="mt-3 flex min-h-[52px] items-center gap-2 rounded-full bg-ink py-0 pl-4 pr-2 text-[13px] font-semibold text-[var(--base)]">
          <span className="min-w-0 flex-1 truncate">“{undo.item.note || catName(undo.item.categoryId) || KIND[undo.item.kind]}” dihapus</span>
          <button type="button" onClick={restore} className="min-h-11 cursor-pointer rounded-full px-4 text-[14px] font-extrabold text-brand-300">
            Urungkan
          </button>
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
