import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { firstDue } from '../../lib/finance/recurring'
import { rupiah } from '../../lib/util/format'

import { pillBtn } from '../../lib/view/ui'
import MoneyInput from '../ui/MoneyInput'
import Icon, { hasIcon } from '../ui/Icon'
import IconTile from '../ui/IconTile'
import KelolaHead, { CatTile, KCARD, KLABEL, KROW, KTile, useEmbedded } from '../layout/KelolaHead'
import { Sheet } from '../ui/PanelParts'
import WalletMark from '../wallet/WalletMark'
import OneHeader from '../layout/OneHeader'
import { orderByInduk, walletLabel } from '../../lib/finance/walletInduk'

/* Gaya One UI: tombol bulat di kepala, nominal besar di kartu sendiri, lalu
   baris pengaturan (wallet, kategori, tanggal, keterangan) dengan kotak ikon,
   pilihan cara mencatat sebagai radio, dan tombol simpan kapsul. Logika simpan
   tidak berubah. */
const circle = 'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-[var(--surface)] text-ink'
const SCROLL = 'max-h-[min(55vh,24rem)] overflow-y-auto overscroll-contain'
const val = 'flex min-w-0 max-w-[55%] items-center gap-1 text-[15px] text-muted'
/* Baris pengaturan dibuat ringkas: ubin ikon 32 px (bukan 42) dan tinggi baris 52 px, supaya kartu tidak terasa besar. */
const TILE = 32
const ROW = ' !min-h-[52px] !gap-3 !py-2'
/* Pilihan jenis ada di dalam kartu nominal (bukan segmen sendiri); yang aktif diberi warna jenisnya. */
const KINDS = [
  ['pengeluaran', 'Pengeluaran', 'bg-[var(--alert-bg)] text-neg'],
  ['pemasukan', 'Pemasukan', 'bg-[var(--ok-bg)] text-pos'],
]

const Search = ({ value, onChange }) => (
  <label className="mb-3 flex min-h-11 items-center gap-2 rounded-full bg-[var(--inset)] px-4">
    <Icon name="search" size={15} className="shrink-0 text-muted" />
    <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="Cari" aria-label="Cari"
           className="min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-muted focus:outline-none" />
  </label>
)
const Empty = () => <p className="px-4 py-6 text-center text-[13px] text-muted">Tidak ada yang cocok.</p>
const has = (name, q) => String(name ?? '').toLowerCase().includes(q.trim().toLowerCase())

export default function RecurringForm({ item, accounts, categories, onSaved, onBack, onClose, bare = false }) {
  const embedded = useEmbedded()
  const [kind, setKind] = useState(item?.kind ?? 'pengeluaran')
  const [accountId, setAccountId] = useState(
    item?.account_id ?? (accounts.find((a) => a.kind === 'tunai') ?? accounts[0])?.id ?? ''
  )
  const [categoryId, setCategoryId] = useState(item?.category_id ?? '')
  const [amount, setAmount] = useState(item ? String(item.amount) : '')
  const [note, setNote] = useState(item?.note ?? '')
  const [day, setDay] = useState(String(item?.day_of_month ?? new Date().getDate()))
  const [mode, setMode] = useState(item?.mode ?? 'ingatkan')
  const [sheet, setSheet] = useState(null)
  const [q, setQ] = useState('')
  const openSheet = (k) => { setQ(''); setSheet(k) }
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const cats = categories.filter((c) => c.kind === kind)
  const account = accounts.find((a) => a.id === accountId)
  const category = categories.find((c) => c.id === categoryId)
  const edit = !!item
  const pickKind = (k) => { if (k === kind) return; setKind(k); setCategoryId(''); setError('') }

  const submit = async (e) => {
    e.preventDefault()
    if (!Number(amount)) return setError('Nominal harus lebih dari 0')
    if (!accountId) return setError('Pilih wallet')
    const d = Number(day)
    if (!(d >= 1 && d <= 31)) return setError('Tanggal harus 1 sampai 31')
    const payload = {
      kind,
      account_id: accountId,
      category_id: categoryId || null,
      amount: Number(amount),
      note: note.trim() || null,
      day_of_month: d,
      mode,
      next_due: item && item.day_of_month === d ? item.next_due : firstDue(d),
    }
    setBusy(true)
    const { error } = item
      ? await supabase.from('recurring').update(payload).eq('id', item.id)
      : await supabase.from('recurring').insert(payload)
    setBusy(false)
    if (error) return setError(error.message)
    onSaved()
  }

  const catIcon = category?.icon && hasIcon(category.icon) ? category.icon : 'tag'

  return (
    <>
      <form onSubmit={submit}>
        {bare ? null : embedded ? (
          <KelolaHead title={edit ? 'Edit jadwal' : 'Tambah jadwal'} onBack={onBack} />
        ) : (
          <OneHeader title={edit ? 'Edit jadwal' : 'Tambah jadwal'} onBack={onBack} backLabel="Kembali ke daftar"
                     right={(
                       <button type="button" className={circle + ' !text-muted'} onClick={onClose} aria-label="Tutup">
                         <Icon name="x" size={15} />
                       </button>
                     )} />
        )}

        <div className={KCARD + ' mt-4 px-5 py-[18px]'}>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="rec-amount" className="min-w-0 truncate text-[13px] font-semibold text-muted">Nominal per bulan</label>
            <div role="group" aria-label="Jenis jadwal" className="inline-flex shrink-0 gap-0.5 rounded-full bg-[var(--inset)] p-[3px]">
              {KINDS.map(([k, label, on]) => (
                <button key={k} type="button" aria-pressed={kind === k} onClick={() => pickKind(k)}
                        className={'min-h-[34px] cursor-pointer rounded-full px-3 text-[13px] font-bold ' + (kind === k ? on : 'text-muted')}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-2"><MoneyInput id="rec-amount" bare large value={amount} tone={kind === 'pemasukan' ? 'text-pos' : 'text-neg'}
                                           onChange={(v) => { setAmount(v); setError('') }} /></div>
          <p className="mt-1 text-[12.5px] text-muted">Perkiraan saja, nominal bisa dikoreksi saat dicatat.</p>
        </div>

        <div className={KCARD + ' mt-3.5'}>
          <button type="button" className={KROW + ROW + ' cursor-pointer'} onClick={() => openSheet('wallet')}>
            {account ? <WalletMark name={account.name} kind={account.kind} size={TILE} /> : <KTile icon="wallet" tint="slate" size={TILE} />}
            <span className="min-w-0 flex-1 text-[16px] font-semibold">Wallet</span>
            <span className={val}>
              <span className={'truncate ' + (account ? '' : 'opacity-70')}>{account ? walletLabel(account, accounts) : 'Pilih'}</span>
              <Icon name="chevron-right" size={16} className="shrink-0 opacity-70" />
            </span>
          </button>
          <button type="button" className={KROW + ROW + ' cursor-pointer'} onClick={() => openSheet('category')}>
            <KTile icon={catIcon} tint="purple" size={TILE} />
            <span className="min-w-0 flex-1 text-[16px] font-semibold">Kategori</span>
            <span className={val}>
              <span className="truncate">{category?.name ?? 'Tanpa kategori'}</span>
              <Icon name="chevron-right" size={16} className="shrink-0 opacity-70" />
            </span>
          </button>
          <label className={KROW + ROW}>
            <KTile icon="calendar" tint="blue" size={TILE} />
            <span className="min-w-0 flex-1 text-[16px] font-semibold">Tiap tanggal</span>
            <input inputMode="numeric" value={day} aria-label="Tanggal tiap bulan"
                   onChange={(e) => { setDay(e.target.value.replace(/\D/g, '').slice(0, 2)); setError('') }}
                   className="w-14 rounded-xl bg-[var(--chip)] px-2 py-1.5 text-center text-[15px] font-bold text-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-400" />
          </label>
          <label htmlFor="rec-note" className={KROW + ROW + ' !items-start'}>
            <span className="shrink-0 pt-0.5"><KTile icon="file" tint="teal" size={TILE} /></span>
            <span className="min-w-0 flex-1 py-1">
              <span className="block text-[16px] font-semibold">Keterangan</span>
              <textarea id="rec-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)}
                        placeholder="Gaji, Internet rumah"
                        className="mt-1 min-h-[64px] w-full resize-none rounded-xl bg-[var(--inset)] px-3 py-2 text-[15px] leading-snug text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand-400" />
            </span>
          </label>
        </div>
        <p className="mx-2 mt-2 text-[12.5px] text-muted">
          {Number(day) > 28
            ? 'Di bulan yang lebih pendek, jadwal jatuh di tanggal terakhir bulan itu.'
            : 'Berlaku tiap bulan pada tanggal itu.'}
        </p>

        <h2 className={KLABEL}>Cara mencatat</h2>
        <div className="grid grid-cols-2 gap-2.5">
          {[
            ['ingatkan', 'bell', 'orange', 'Ingatkan saya', 'Nominal bisa dikoreksi saat dicatat'],
            ['otomatis', 'bolt', 'green', 'Catat otomatis', 'Gagal bila saldo wallet tidak cukup'],
          ].map(([k, icon, tint, t, d]) => (
            <button key={k} type="button" aria-pressed={mode === k} onClick={() => setMode(k)}
                    className={'cursor-pointer rounded-[24px] border-2 bg-white p-3.5 text-left '
                      + (mode === k ? 'border-brand-500' : 'border-transparent')}>
              <KTile icon={icon} tint={tint} size={36} />
              <span className="mt-2 block text-[15px] font-bold">{t}</span>
              <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{d}</span>
            </button>
          ))}
        </div>

        {error && <p role="alert" className="mt-3 text-sm text-neg">{error}</p>}

        <button className={pillBtn + ' mt-5 w-full !min-h-[54px] text-base'} disabled={busy}>
          {busy ? 'Menyimpan...' : edit ? 'Simpan perubahan' : 'Simpan jadwal'}
        </button>
      </form>

      {sheet === 'wallet' && (
        <Sheet title="Wallet" above={bare} onClose={() => setSheet(null)}>
          {accounts.length > 6 && <Search value={q} onChange={setQ} />}
          <div className={'rounded-card bg-[var(--inset)] ' + SCROLL}>
            {orderByInduk(accounts).filter((a) => has(walletLabel(a, accounts), q)).map((a) => (
              <button key={a.id} type="button" className={KROW + ' cursor-pointer'}
                      onClick={() => { setAccountId(a.id); setSheet(null); setError('') }}>
                <WalletMark name={a.name} kind={a.kind} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-semibold">{walletLabel(a, accounts)}</span>
                  {a.balance != null && <span className="block text-[13px] text-muted">{rupiah(a.balance)}</span>}
                </span>
                {accountId === a.id && <Icon name="check" size={18} className="shrink-0 text-brand-600" />}
              </button>
            ))}
            {!accounts.some((a) => has(walletLabel(a, accounts), q)) && <Empty />}
          </div>
        </Sheet>
      )}

      {sheet === 'category' && (
        <Sheet title={`Kategori ${kind}`} above={bare} onClose={() => setSheet(null)}>
          {cats.length > 8 && <Search value={q} onChange={setQ} />}
          <div className={'grid grid-cols-3 gap-2 rounded-card bg-[var(--inset)] p-2 ' + SCROLL}>
            {[{ id: '', name: 'Tanpa kategori', icon: 'ban' }, ...cats.filter((c) => has(c.name, q))]
              .filter((c) => c.id || !q.trim())
              .map((c) => {
                const on = categoryId === c.id
                return (
                  <button key={c.id || 'none'} type="button" aria-pressed={on}
                          className={'flex min-h-[88px] min-w-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl px-1.5 py-2.5 '
                            + (on ? 'bg-[var(--chip)] ring-2 ring-brand-500' : '')}
                          onClick={() => { setCategoryId(c.id); setSheet(null); setError('') }}>
                    {c.id
                      ? <CatTile name={c.name} icon={c.icon} size={44} />
                      : <IconTile icon="ban" tint="slate" size={44} />}
                    <span className={'w-full truncate text-center text-[12.5px] font-semibold ' + (c.id ? '' : 'text-muted')}>{c.name}</span>
                  </button>
                )
              })}
            {q.trim() && !cats.some((c) => has(c.name, q)) && <div className="col-span-3"><Empty /></div>}
          </div>
        </Sheet>
      )}
    </>
  )
}
