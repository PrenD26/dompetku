import { useEffect, useRef, useState } from 'react'
import { when } from '../../lib/data/groups'
import { toast } from '../../lib/view/toast'
import { backupNow, lastBackupAt, parseBackup, restoreBackup, saveBackupFile } from '../../lib/data/backup'
import { supabase } from '../../lib/data/supabase'
import { peringatanCadangan, cadanganJauhLebihSedikit } from '../../lib/data/cadanganAman'
import { isGuest } from '../../lib/auth/guest'
import { getToken, ensureFolder, listBackups, downloadBackup } from '../../lib/data/drive'
import { btn, btn2, input, label, pillBtn } from '../../lib/view/ui'
import { rupiah, WALLET_KIND } from '../../lib/util/format'
import { clock as clockNow, timeLabel } from '../../lib/util/dates'
import { useHeldPanel } from '../../lib/view/panel'
import { afterBack, useViewLayer } from '../../lib/view/history'
import { BottomSheet } from '../wallet/WalletSheets'
import { PickerLayer } from '../wallet/WalletPick'
import WalletMark from '../wallet/WalletMark'
import { Section, Row, Switch } from '../ui/Controls'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import MoneyInput from '../ui/MoneyInput'
import DateField from '../ui/DateField'
import TimeWheel from '../ui/TimeWheel'
import { kategoriPilihan } from '../../lib/finance/kategoriSistem'

const kb = (n) => (n ? `${Math.max(1, Math.round(Number(n) / 1024))} KB` : '')
const dateLong = (iso) => new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
const clock = (iso) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
const dayShort = (iso) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '')
const note = 'px-2 text-[12px] leading-relaxed text-muted'
const mini = 'shrink-0 cursor-pointer rounded-full bg-brand-100 px-3.5 py-1.5 text-[13px] font-bold text-brand-600 disabled:opacity-50'
const chip = 'rounded-full bg-[var(--chip)] px-3 py-1.5 text-[13px] font-semibold'
const walletChip = (on) => 'inline-flex min-h-10 max-w-full cursor-pointer items-center gap-2 rounded-full border-[1.5px] py-0.5 pl-1 pr-3.5 text-[13.5px] font-bold '
  + (on ? 'border-brand-500 bg-[var(--chip)] text-brand-600' : 'border-line bg-white text-ink')

/* Satu pembungkus untuk semua aksi cadangan: menandai sibuk dan menampilkan galat. */
function useRun() {
  const [busy, setBusy] = useState('')
  const run = async (kind, fn) => {
    setBusy(kind)
    try { await fn() } catch (e) { toast.error(e.message || 'Terjadi kesalahan') }
    setBusy('')
  }
  return [busy, run]
}

/* Pemulihan bersama untuk Drive dan file. Salinan data saat ini diunduh dulu bila dipilih: gagal menyalin berarti
   pemulihan dibatalkan, supaya data lama tidak hilang tanpa jalan kembali. Bagian di luar transaksi database
   (aturan kategori, pantauan) yang gagal dilaporkan, bukan dianggap sukses. */
async function pulihkan(user, payload, opt) {
  if (opt?.snapshot) {
    try { await saveBackupFile(user) } catch {
      throw new Error('Salinan data saat ini gagal disimpan, jadi pemulihan dibatalkan. Matikan pilihan salinan bila tetap ingin memulihkan.')
    }
  }
  const r = await restoreBackup(payload, user.id)
  if (r?.gagal?.length) toast.error(`Data utama sudah pulih, tetapi ${r.gagal.join(' dan ')} belum berhasil dipulihkan.`)
  else toast.success('Data berhasil dipulihkan.')
  if (r?.minus) toast.error(`${r.minus} wallet bersaldo minus setelah dipulihkan. Cocokkan saldonya.`)
}

/* Konfirmasi pemulihan (lembar bawah): sengaja harus mengetik, karena menimpa seluruh
   data. Sebelum itu transaksi cadangan bisa diperiksa, diubah, atau dikeluarkan lewat
   lembar ubah yang sama polanya dengan menu impor. Dipakai bersama oleh pemulihan dari
   Drive dan dari file. */
function RestoreSheet({ payload, busy, onConfirm, onCancel }) {
  const held = useHeldPanel(payload || null)
  const [text, setText] = useState('')
  const [txs, setTxs] = useState(() => (payload?.data?.transactions ?? []).map((t) => ({ ...t, _excluded: false })))
  const [edit, setEdit] = useState(-1)
  const [showCount, setShowCount] = useState(5)
  const [showTime, setShowTime] = useState(false)
  const [snap, setSnap] = useState(true)
  const [now, setNow] = useState(null)
  const heldEdit = useHeldPanel(edit >= 0 ? { i: edit } : null)
  useViewLayer(!!payload, onCancel, 'restore')
  useViewLayer(!!payload && edit >= 0, () => setEdit(-1), 'sheet')
  useEffect(() => {
    if (!payload) return
    setText('')
    setEdit(-1)
    setShowCount(5)
    setShowTime(false)
    setSnap(true)
    setNow(null)
    setTxs((payload.data?.transactions ?? []).map((t) => ({ ...t, _excluded: false })))
  }, [payload])
  /* Jumlah data sekarang, untuk dibandingkan dengan isi cadangan sebelum ditimpa. Gagal = perbandingan tidak tampil. */
  useEffect(() => {
    if (!payload) return undefined
    let alive = true
    const count = async (t) => {
      const r = await supabase.from(t).select('id', { count: 'exact', head: true })
      return r.error ? null : r.count
    }
    Promise.all([count('transactions'), count('accounts')])
      .then(([tx, ac]) => { if (alive && tx != null) setNow({ tx, ac: ac ?? 0 }) })
      .catch(() => {})
    return () => { alive = false }
  }, [payload])
  useEffect(() => { setShowTime(false) }, [edit])
  if (!held.mounted) return null

  const base = held.data
  const d = base?.data ?? {}
  const n = (v) => (v ?? 0).toLocaleString('id-ID')
  const wallets = Array.isArray(d.accounts) ? d.accounts : []
  const categories = Array.isArray(d.categories) ? d.categories : []
  const goals = Array.isArray(d.savings_goals) ? d.savings_goals : []
  const catName = new Map(categories.map((c) => [c.id, c.name]))
  const walletName = new Map(wallets.map((a) => [a.id, a.name]))
  const dates = txs.map((t) => t.occurred_on).filter(Boolean).sort()
  const kept = txs.filter((t) => !t._excluded).length
  const order = txs.map((t, i) => ({ t, i }))
    .sort((a, b) => String(b.t.occurred_on || '').localeCompare(String(a.t.occurred_on || ''))
      || String(b.t.created_at || '').localeCompare(String(a.t.created_at || '')))
  const visible = order.slice(0, showCount)

  const nameOf = (t) => String(t.note || '').trim() || catName.get(t.category_id)
    || (t.kind === 'transfer' ? 'Transfer' : 'Tanpa keterangan')
  const subOf = (t) => [
    [dayShort(t.occurred_on), timeLabel(t.occurred_time)].filter(Boolean).join(' · '),
    t.kind === 'transfer' ? `Transfer ke ${walletName.get(t.to_account_id) || 'wallet lain'}` : catName.get(t.category_id),
    walletName.get(t.account_id),
  ].filter(Boolean).join(' · ')
  const patchTx = (i, p) => setTxs((ts) => ts.map((x, j) => (j === i ? { ...x, ...p } : x)))
  const excludeTx = (i, v) => patchTx(i, { _excluded: v })
  const changeKind = (i, kind) => setTxs((ts) => ts.map((x, j) => {
    if (j !== i) return x
    const next = { ...x, kind }
    if (kind === 'transfer' || kind !== x.kind) next.category_id = null
    if (kind === 'transfer') next.to_account_id = x.to_account_id || wallets.find((a) => a.id !== x.account_id)?.id || ''
    else next.to_account_id = null
    return next
  }))
  const restorePayload = () => {
    if (!base) return base
    return {
      ...base,
      data: {
        ...base.data,
        transactions: txs.filter((t) => !t._excluded).map((t) => {
          const copy = { ...t }
          delete copy._excluded
          return copy
        }),
      },
    }
  }

  const editing = heldEdit.mounted ? heldEdit.data?.i ?? -1 : -1
  const t = editing >= 0 ? txs[editing] : null
  const kind = t ? (t.kind === 'pemasukan' ? 'pemasukan' : t.kind === 'transfer' ? 'transfer' : 'pengeluaran') : ''
  const kinds = [['pengeluaran', 'Pengeluaran'], ['pemasukan', 'Pemasukan'], ['transfer', 'Transfer']]
  const cats = t ? kategoriPilihan(categories, kind) : []

  return (
    <BottomSheet label="Pulihkan cadangan" onClose={onCancel} closing={held.closing}>
      <div className="text-[18px] font-bold">Pulihkan cadangan {when(base?.createdAt)}?</div>
      <div className="mt-3 flex flex-wrap gap-2">
        <span className={chip}>{n(kept)} transaksi</span>
        <span className={chip}>{n(wallets.length)} wallet</span>
        <span className={chip}>{n(Array.isArray(d.investments) ? d.investments.length : 0)} investasi</span>
        <span className={chip}>{n(Array.isArray(d.budgets) ? d.budgets.length : 0)} anggaran</span>
        <span className={chip}>{n(Array.isArray(d.recurring) ? d.recurring.length : 0)} jadwal berulang</span>
        <span className={chip}>{Array.isArray(d.debts) ? `${n(d.debts.length)} hutang piutang` : 'Hutang piutang tidak diubah'}</span>
      </div>
      {now && (
        <p className="mb-0 mt-2.5 text-[12.5px] leading-relaxed text-muted" data-restore-compare>
          Datamu sekarang: {n(now.tx)} transaksi, {n(now.ac)} wallet. Setelah dipulihkan: {n(kept)} transaksi, {n(wallets.length)} wallet.
        </p>
      )}
      <p className="mb-0 mt-1.5 text-[12.5px] leading-relaxed text-muted">
        Tabungan bersama tidak ikut dikembalikan. Catatan wallet yang terhubung mengikuti data sekarang.
      </p>
      {now && cadanganJauhLebihSedikit(now.tx, kept) && (
        <p className="mb-0 mt-1.5 text-[12.5px] font-semibold leading-relaxed text-neg">
          Cadangan ini jauh lebih sedikit daripada datamu sekarang. Pastikan ini cadangan yang benar.
        </p>
      )}
      {peringatanCadangan(d, txs.filter((x) => !x._excluded)).map((w) => (
        <p key={w} className="mb-0 mt-1.5 text-[12.5px] leading-relaxed text-neg">{w}</p>
      ))}

      {(wallets.length > 0 || txs.length > 0 || goals.length > 0) && (
        <div className="mt-3 overflow-hidden rounded-box border border-line" data-restore-preview>
          {wallets.length > 0 && (
            <div className="px-3.5 py-3">
              <div className="text-[11px] font-bold uppercase tracking-wide text-muted">Wallet</div>
              <ul className="m-0 mt-1.5 list-none space-y-1 p-0">
                {wallets.slice(0, 5).map((a, i) => (
                  <li key={a.id || i} className="flex items-center gap-2.5 text-[13px]">
                    <WalletMark name={a.name} kind={a.kind} size={28} />
                    <span className="min-w-0 flex-1 truncate font-semibold">{a.name || 'Tanpa nama'}</span>
                    <span className="shrink-0 text-[12px] text-muted">{WALLET_KIND[a.kind] || a.kind || ''}</span>
                  </li>
                ))}
              </ul>
              {wallets.length > 5 && <div className="mt-1 text-[12px] text-muted">+{(wallets.length - 5).toLocaleString('id-ID')} wallet lain</div>}
            </div>
          )}

          {txs.length > 0 && (
            <div className={wallets.length > 0 ? 'border-t border-line' : ''}>
              <div className="flex items-baseline justify-between gap-2 px-3.5 pt-3">
                <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Transaksi</span>
                {dates.length > 0 && (
                  <span className="truncate text-[11.5px] text-muted">{dayShort(dates[0])} – {dayShort(dates[dates.length - 1])}</span>
                )}
              </div>
              <div className="px-3.5 pb-1 pt-0.5 text-[11.5px] text-muted">
                {kept === txs.length
                  ? `${n(txs.length)} transaksi · ketuk baris untuk mengubah`
                  : `${n(kept)} dari ${n(txs.length)} transaksi akan dipulihkan`}
              </div>
              <div className="mt-1 border-t border-line">
                {visible.map(({ t: row, i }) => {
                  const off = row._excluded
                  const plus = row.kind === 'pemasukan'
                  const sign = plus ? '+' : row.kind === 'pengeluaran' ? '−' : ''
                  return (
                    <div key={row.id || i} className="flex items-start gap-2 border-t border-line px-3.5 py-2 first:border-t-0">
                      <label className="-my-1 -ml-3 -mr-1 grid h-10 w-10 shrink-0 cursor-pointer place-items-center">
                        <input type="checkbox" checked={!off} onChange={(e) => excludeTx(i, !e.target.checked)}
                               className="peer sr-only" aria-label={`Sertakan ${nameOf(row)}`} />
                        <span aria-hidden="true"
                              className="grid h-[20px] w-[20px] place-items-center rounded-md border-2 border-muted/50 text-white peer-checked:border-brand-500 peer-checked:bg-brand-500 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-400 [&_svg]:opacity-0 peer-checked:[&_svg]:opacity-100">
                          <Icon name="check" size={12} />
                        </span>
                      </label>
                      <button type="button" onClick={() => setEdit(i)} aria-haspopup="dialog"
                              className="min-w-0 flex-1 cursor-pointer py-1 text-left">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className={'truncate text-[13.5px] font-semibold ' + (off ? 'text-muted line-through' : '')}>
                            {nameOf(row)}
                          </span>
                          <b className={'shrink-0 text-[13px] tabular-nums '
                            + (off ? 'text-muted' : plus ? 'text-pos' : row.kind === 'pengeluaran' ? 'text-neg' : '')}>
                            {sign}{rupiah(Number(row.amount) || 0)}
                          </b>
                        </div>
                        <div className="truncate text-[11.5px] text-muted">
                          {subOf(row)}{off ? ' · tidak dipulihkan' : ''}
                        </div>
                      </button>
                    </div>
                  )
                })}
              </div>
              {order.length > showCount && (
                <button type="button" onClick={() => setShowCount((v) => Math.min(v + 50, txs.length))}
                        className="min-h-11 w-full cursor-pointer border-t border-line text-[13px] font-extrabold text-brand-600">
                  Tampilkan {Math.min(50, txs.length - showCount).toLocaleString('id-ID')} transaksi lainnya
                </button>
              )}
            </div>
          )}

          {goals.length > 0 && (
            <div className={'px-3.5 py-3' + (wallets.length > 0 || txs.length > 0 ? ' border-t border-line' : '')}>
              <div className="text-[11px] font-bold uppercase tracking-wide text-muted">Tujuan</div>
              <div className="mt-1 truncate text-[13px] font-semibold">
                {goals.slice(0, 3).map((g) => g.name).filter(Boolean).join(' · ')}
                {goals.length > 3 ? ` · +${goals.length - 3}` : ''}
              </div>
            </div>
          )}
        </div>
      )}
      <p className="mb-0 mt-3.5 rounded-box border border-[#E0A526] bg-[#FFFBEF] px-3.5 py-3 text-[13px] leading-relaxed text-neg">
        Semua data keuanganmu saat ini akan <b>diganti</b>. Tabungan bersama tidak berubah, dan catatan offline yang
        belum terkirim akan dibuang.
      </p>
      <label className="mt-3.5 flex cursor-pointer items-start gap-2.5 text-[13px] leading-snug">
        <input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0" />
        <span>Unduh salinan data saat ini ke file dulu, supaya bisa dikembalikan bila salah memilih cadangan.</span>
      </label>
      <label className="mt-3.5 block text-[12px] text-muted">Ketik PULIHKAN untuk melanjutkan</label>
      <input className={input + ' mt-1.5'} value={text} placeholder="PULIHKAN" onChange={(e) => setText(e.target.value)} />
      <div className="mt-4 flex gap-2">
        <button className={btn + ' flex-1'} disabled={text !== 'PULIHKAN' || !!busy} onClick={() => onConfirm(restorePayload(), { snapshot: snap })}>
          {busy === 'restore' ? 'Memulihkan...' : 'Pulihkan'}
        </button>
        <button className={btn2} onClick={onCancel}>Batal</button>
      </div>

      {heldEdit.mounted && t && (
        <PickerLayer>
          <BottomSheet label="Ubah transaksi" layer="z-[55]" onClose={() => setEdit(-1)} closing={heldEdit.closing}>
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="m-0 min-w-0 truncate text-[22px] font-extrabold tracking-tight">{nameOf(t)}</h3>
              <b className={'shrink-0 text-[22px] tracking-tight tabular-nums ' + (kind === 'pemasukan' ? 'text-pos' : 'text-ink')}>
                {kind === 'pemasukan' ? '+' : kind === 'pengeluaran' ? '−' : ''}{rupiah(Number(t.amount) || 0)}
              </b>
            </div>

            <label className={label}>Jenis</label>
            <div className="flex gap-1 rounded-2xl bg-[var(--chip2)] p-1" role="radiogroup" aria-label="Jenis transaksi">
              {kinds.map(([k, txt]) => (
                <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => changeKind(editing, k)}
                        className={'min-h-12 flex-1 cursor-pointer rounded-xl text-[15px] font-extrabold '
                          + (kind === k ? 'bg-brand-500 text-white' : 'text-ink')}>
                  {txt}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <label className={label}>Nominal</label>
                <MoneyInput value={String(t.amount ?? '')} onChange={(v) => patchTx(editing, { amount: Number(v) || 0 })} />
              </div>
              <div className="min-w-0">
                <label className={label}>Tanggal</label>
                <DateField short value={t.occurred_on || ''} onChange={(d) => patchTx(editing, { occurred_on: d })} />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <label className={label}>Jam</label>
              <button type="button" onClick={() => setShowTime((v) => !v)} aria-expanded={showTime}
                      className={mini}>
                {t.occurred_time ? timeLabel(t.occurred_time) : 'Tanpa jam'}
              </button>
            </div>
            {showTime && (
              <div className="rounded-card bg-white px-2 pb-1.5">
                <TimeWheel compact value={timeLabel(t.occurred_time) || clockNow()}
                           onChange={(v) => patchTx(editing, { occurred_time: v })} />
                <div className="flex justify-end gap-4 px-2 pb-1 pt-0.5">
                  <button type="button" className="min-h-11 cursor-pointer text-[13px] font-extrabold text-brand-600"
                          onClick={() => patchTx(editing, { occurred_time: clockNow() })}>
                    Sekarang
                  </button>
                  {t.occurred_time && (
                    <button type="button" className="min-h-11 cursor-pointer text-[13px] font-extrabold text-neg"
                            onClick={() => { patchTx(editing, { occurred_time: null }); setShowTime(false) }}>
                      Hapus jam
                    </button>
                  )}
                </div>
              </div>
            )}

            <label className={label}>{kind === 'transfer' ? 'Dari wallet' : 'Wallet'}</label>
            <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto" role="radiogroup" aria-label="Wallet">
              {t.account_id && !wallets.some((a) => a.id === t.account_id) && (
                <span className={walletChip(true)}>Wallet saat ini</span>
              )}
              {wallets.map((a) => {
                const on = a.id === t.account_id
                return (
                  <button key={a.id} type="button" role="radio" aria-checked={on}
                          onClick={() => patchTx(editing, { account_id: a.id })} className={walletChip(on)}>
                    <WalletMark name={a.name} kind={a.kind} size={22} />
                    <span className="min-w-0 truncate">{a.name || 'Tanpa nama'}</span>
                  </button>
                )
              })}
              {wallets.length === 0 && <p className="m-0 text-xs text-muted">Cadangan ini tidak punya wallet.</p>}
            </div>

            {kind === 'transfer' && (
              <>
                <label className={label}>Wallet tujuan</label>
                <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto" role="radiogroup" aria-label="Wallet tujuan">
                  {t.to_account_id && !wallets.some((a) => a.id === t.to_account_id) && (
                    <span className={walletChip(true)}>Wallet saat ini</span>
                  )}
                  {wallets.filter((a) => a.id !== t.account_id).map((a) => {
                    const on = a.id === t.to_account_id
                    return (
                      <button key={a.id} type="button" role="radio" aria-checked={on}
                              onClick={() => patchTx(editing, { to_account_id: a.id })} className={walletChip(on)}>
                        <WalletMark name={a.name} kind={a.kind} size={22} />
                        <span className="min-w-0 truncate">{a.name || 'Tanpa nama'}</span>
                      </button>
                    )
                  })}
                </div>
              </>
            )}

            {kind !== 'transfer' && (
              <>
                <label className={label}>Kategori</label>
                <select className={input + ' !min-h-12 font-bold'} value={t.category_id || ''}
                        onChange={(e) => patchTx(editing, { category_id: e.target.value || null })}>
                  <option value="">Tanpa kategori</option>
                  {t.category_id && !cats.some((c) => c.id === t.category_id) && (
                    <option value={t.category_id}>Kategori saat ini</option>
                  )}
                  {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </>
            )}

            <label className={label}>Keterangan</label>
            <textarea className={input + ' min-h-16 resize-none'} rows={2} value={t.note || ''}
                      onChange={(e) => patchTx(editing, { note: e.target.value })} />

            <div className="mt-6 flex flex-col gap-1">
              <button type="button" className={pillBtn + ' w-full !min-h-14 !text-[17px]'} onClick={() => setEdit(-1)}>Selesai</button>
              {t._excluded
                ? (
                  <button type="button" className="min-h-11 cursor-pointer text-[15px] font-extrabold text-brand-600"
                          onClick={() => { excludeTx(editing, false); setEdit(-1) }}>
                    Sertakan baris ini
                  </button>
                )
                : (
                  <button type="button" className="min-h-11 cursor-pointer text-[15px] font-extrabold text-neg"
                          onClick={() => { excludeTx(editing, true); setEdit(-1) }}>
                    Jangan sertakan baris ini
                  </button>
                )}
            </div>
          </BottomSheet>
        </PickerLayer>
      )}
    </BottomSheet>
  )
}

/* Baris pilihan di lembar tujuan/sumber. Pemisah digambar oleh barisnya, pola yang sama dengan
   ChoiceSheet. Ketukan langsung menjalankan pilihan (tanpa tombol konfirmasi). */
const SEP = '[&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-4 '
  + '[&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 '
  + '[&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line'

function PilihSheet({ title, options, note, onPick, onClose, closing }) {
  return (
    <BottomSheet label={title} onClose={onClose} closing={closing}>
      <h2 className="m-0 mb-3 text-center text-[18px] font-bold tracking-tight">{title}</h2>
      <div className="overflow-hidden rounded-card border border-line bg-[var(--inset)]">
        {options.map((o) => (
          <button key={o.key} type="button" disabled={o.disabled} onClick={() => onPick(o.key)}
                  className={'relative flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left ' + SEP + ' '
                    + (o.disabled ? 'opacity-50' : 'cursor-pointer')}>
            <IconTile icon={o.icon} tint={o.tint} size={34} />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold">{o.label}</span>
              <span className="mt-px block text-[12px] leading-snug text-muted">{o.desc}</span>
            </span>
            <Icon name="chevron-right" size={16} className="shrink-0 text-muted opacity-70" />
          </button>
        ))}
      </div>
      {note && <p className="mx-2 mb-0 mt-3 text-[12px] leading-snug text-muted">{note}</p>}
    </BottomSheet>
  )
}

/* Dua aksi, dua lembar: "Cadangkan data sekarang" dan "Pulihkan data dari cadangan" menanyakan
   tujuan/sumbernya (Google Drive atau file di perangkat). Isinya selalu SELURUH data; transaksi
   saja ada di Impor transaksi. Akun tamu tidak punya Google Drive, jadi pilihan Drive mati dan
   baris status/otomatis disembunyikan; file di perangkat tetap jalan.
   Membuka menu TIDAK memanggil Google; daftar cadangan Drive baru dimuat setelah halamannya
   dibuka (`DriveList`). */
export function CadanganSection({ user, online, auto = true, onAuto, onOpenDrive, onRestored }) {
  const guest = isGuest(user)
  const [last, setLast] = useState(() => lastBackupAt(user.id))
  const [busy, run] = useRun()
  const [sheet, setSheet] = useState(null)
  const [preview, setPreview] = useState(null)
  const fileRef = useRef(null)
  /* `|| null`: useHeldPanel menganggap nilai non-null sebagai "ada panel". */
  const held = useHeldPanel(sheet || null)
  useViewLayer(!!sheet, () => setSheet(null), 'choice')

  const backupDrive = () => run('backup', async () => {
    const r = await backupNow(user, { interactive: true })
    setLast(r.at)
    toast.success(`Cadangan tersimpan di Google Drive (${r.counts.transaksi} transaksi).`)
  })

  const backupFile = () => run('local', async () => {
    await saveBackupFile(user)
    toast.success('File cadangan diunduh.')
  })

  const pickFile = (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    run('import', async () => setPreview(await parseBackup(await f.text())))
  }

  const doRestore = (p, opt) => run('restore', async () => {
    await pulihkan(user, p ?? preview, opt)
    setPreview(null)
    onRestored()
  })

  /* Lembar ditutup dulu. Halaman Drive baru dibuka setelah back lembar itu selesai (`afterBack`),
     kalau tidak, back-nya membuang lapisan halaman yang baru didorong. Pemilih berkas dan
     popup Google harus dipanggil langsung dari ketukan, jadi tidak ditunda. */
  const pick = (key) => {
    const kind = sheet
    setSheet(null)
    if (kind === 'backup') { if (key === 'drive') backupDrive(); else backupFile() }
    else if (key === 'drive') afterBack(onOpenDrive)
    else fileRef.current?.click()
  }

  const SHEETS = {
    backup: {
      title: 'Cadangkan ke mana?',
      note: 'Semua datamu ikut disimpan, bukan cuma transaksi.',
      options: [
        { key: 'drive', icon: 'cloud', tint: 'blue', label: 'Google Drive', disabled: guest,
          desc: guest ? 'Tautkan akun Google di Profil dulu.' : 'Tersimpan di folder AvaraId dan bisa dipulihkan dari perangkat lain.' },
        { key: 'file', icon: 'av-phone', tint: 'teal', label: 'File di perangkat', desc: 'Diunduh sebagai file .json ke perangkat ini.' },
      ],
    },
    restore: {
      title: 'Pulihkan dari mana?',
      note: 'Pemulihan menimpa semua datamu saat ini. Kamu diminta konfirmasi dulu.',
      options: [
        { key: 'drive', icon: 'cloud', tint: 'blue', label: 'Google Drive', disabled: guest,
          desc: guest ? 'Tautkan akun Google di Profil dulu.' : 'Pilih cadangan dari folder AvaraId.' },
        { key: 'file', icon: 'av-phone', tint: 'teal', label: 'File di perangkat', desc: 'Pilih file .json hasil cadangan Avara.' },
      ],
    },
  }
  const cfg = SHEETS[held.data]

  const age = last ? Math.floor((Date.now() - new Date(last).getTime()) / 86400000) : null
  const lastTitle = last ? `${age === 0 ? 'Hari ini' : dateLong(last)}, ${clock(last)}` : 'Belum pernah'
  const off = !online || !!busy
  return (
    <>
      <Section label="Cadangan seluruh data">
        {!guest && <Row icon="cloud" tint="blue" title="Terakhir dicadangkan" desc="Ke Google Drive" value={lastTitle} />}
        {!guest && (
          <Row icon="rotate" tint="green" title="Cadangkan otomatis" desc="Ke Google Drive"
               trailing={<Switch checked={auto} label="Cadangkan otomatis ke Google Drive" onChange={onAuto} />} />
        )}
        <Row icon="upload" tint="blue" disabled={off} onClick={() => setSheet('backup')}
             title={busy === 'backup' || busy === 'local' ? 'Mencadangkan...' : 'Cadangkan data sekarang'}
             desc="Simpan semua datamu ke Google Drive atau file" />
        <Row icon="download" tint="purple" disabled={off} onClick={() => setSheet('restore')}
             title="Pulihkan data dari cadangan" desc="Kembalikan semua datamu dari Drive atau file" />
      </Section>
      {!online && <p className={'mb-0 mt-2 ' + note}>Cadangan dan pemulihan butuh internet.</p>}
      <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={pickFile} />
      {held.mounted && cfg && (
        <PilihSheet title={cfg.title} options={cfg.options} note={cfg.note} closing={held.closing}
                    onPick={pick} onClose={() => setSheet(null)} />
      )}
      <RestoreSheet payload={preview} busy={busy} onConfirm={doRestore} onCancel={() => setPreview(null)} />
    </>
  )
}

/* Halaman "Pulihkan dari Drive". Daftar dimuat saat halaman ini dibuka (ketukan
   pengguna), bukan saat menu Data dibuka. */
export function DriveList({ user, online, onRestored }) {
  const [busy, run] = useRun()
  const [files, setFiles] = useState(null)
  const [failed, setFailed] = useState(false)
  const [preview, setPreview] = useState(null)
  const started = useRef(false)

  const load = async () => {
    setFiles(null)
    setFailed(false)
    try {
      const tk = await getToken({ interactive: true, hint: user.email })
      const folder = await ensureFolder(tk)
      setFiles(await listBackups(tk, folder))
    } catch (e) {
      setFiles([])
      setFailed(true)
      toast.error(e.message || 'Gagal memuat daftar cadangan')
    }
  }

  useEffect(() => {
    if (started.current || !online) return
    started.current = true
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const pick = (f) => run('read', async () => {
    const tk = await getToken({ interactive: true, hint: user.email })
    setPreview(await parseBackup(await downloadBackup(tk, f.id)))
  })

  const doRestore = (p, opt) => run('restore', async () => {
    await pulihkan(user, p ?? preview, opt)
    setPreview(null)
    onRestored()
  })

  const loading = files === null && online
  return (
    <div>
      <Section>
        <Row icon="cloud" tint="blue" title="Folder “AvaraId”" />
      </Section>
      <Section label="Pilih cadangan untuk dipulihkan">
        {loading && (
          <div className="flex items-center gap-2 px-4 py-4 text-[12px] text-muted">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
            Memuat daftar...
          </div>
        )}
        {files !== null && failed && (
          <Row icon="rotate" tint="teal" title="Coba lagi" disabled={!online || !!busy} onClick={load} />
        )}
        {files !== null && !failed && files.length === 0 && (
          <div className="px-4 py-4 text-[12px] text-muted">Belum ada cadangan di Drive.</div>
        )}
        {files !== null && !failed && files.map((f, i) => (
          <Row key={f.id}
               title={i === 0 ? `Hari ini, ${clock(f.createdTime)}` : `${dateLong(f.createdTime)}, ${clock(f.createdTime)}`}
               desc={`${kb(f.size) || 'Cadangan Avara'}${i === 0 ? ' · terbaru' : ''}`}
               trailing={<button type="button" className={mini} disabled={!!busy} onClick={() => pick(f)}>Pilih</button>} />
        ))}
      </Section>
      {!online && <p className={'mb-0 mt-2 ' + note}>Cadangan dan pemulihan butuh internet.</p>}
      <RestoreSheet payload={preview} busy={busy} onConfirm={doRestore} onCancel={() => setPreview(null)} />
    </div>
  )
}

/* Kelompok impor: HANYA transaksi dari berkas bank/e-wallet/CSV (panel milik Dashboard).
   Pemulihan cadangan ada di `CadanganSection`. */
export function ImportSection({ disabled, onImportCsv }) {
  return (
    <Section label="Transaksi dari bank atau e-wallet">
      <Row icon="download" tint="amber" title="Impor transaksi" disabled={disabled} onClick={onImportCsv}
           desc="Untuk transaksi dari file mutasi bank, e-wallet, atau CSV. Bukan untuk memulihkan cadangan." />
    </Section>
  )
}

