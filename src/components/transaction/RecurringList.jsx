import { useEffect, useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import Icon from '../ui/Icon'
import { KCARD, KLABEL, KROW, KTile } from '../layout/KelolaHead'
import Collapse from '../ui/Collapse'
import RecurringForm from './RecurringForm'
import { ask } from '../../lib/view/confirm'
import { pillBtn } from '../../lib/view/ui'
import { useViewLayer } from '../../lib/view/history'
import { walletLabels } from '../../lib/finance/walletInduk'
import { cadenceLabel, daysLeft, dueBlock, perMonth, whenLabel } from '../../lib/finance/recurring'
import { done } from '../../lib/view/toast'

/* Gaya One UI: kepala dengan tombol bulat, kartu "Berikutnya" berisi blok
   tanggal + total per bulan, lalu daftar dalam kartu radius 28 dengan kotak
   ikon 42 px dan sakelar di kanan. Perilaku (ubah, jeda, hapus) tidak berubah. */

const word = (kind) => (kind === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran')

/* Kepala di dalam modal: judul di kiri, tombol tutup di kanan (tombol kembali di kiri pada form). */
const circle = 'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-[var(--surface)] text-ink'
function ModalHead({ title, onBack, onClose, onDelete = null }) {
  return (
    <div className="flex h-12 items-center gap-2.5">
      {onBack && (
        <button type="button" className={circle} onClick={onBack} aria-label="Kembali ke daftar">
          <Icon name="chevron-left" size={18} />
        </button>
      )}
      <h2 className={'m-0 min-w-0 flex-1 truncate text-[20px] font-bold ' + (onBack ? '' : 'pl-2')}>{title}</h2>
      {onDelete && (
        <button type="button" className={circle + ' !text-neg'} onClick={onDelete} aria-label="Hapus jadwal">
          <Icon name="trash" size={16} />
        </button>
      )}
      <button type="button" className={circle} onClick={onClose} aria-label="Tutup">
        <Icon name="x" size={16} />
      </button>
    </div>
  )
}

/* Dipasang di dalam `Modal` (halaman Rencana): kepala dengan tombol tutup, tombol "+ Tambah" di
   label Aktif, daftar Dijeda dilipat, urut dari yang terdekat jatuh tempo, dan form tambah/ubah tampil di
   modal yang sama (tanpa pindah halaman). */
export default function RecurringList({ items, accounts, allWallets, categories, reload, onClose, draft = null, onDraftUsed, start = 'list' }) {
  /* `direct` = dibuka langsung ke form dari halaman Rencana: kembali, simpan, dan hapus menutup modalnya. */
  const direct = start !== 'list'
  const [view, setView] = useState(() => {
    if (draft) return { item: null, draft }
    if (start === 'add') return { item: null }
    const item = direct ? items.find((r) => r.id === start) : null
    return item ? { item } : null
  })
  /* Animasi isi hanya setelah berpindah, supaya tidak bertabrakan dengan modal yang sedang naik. */
  const [dir, setDir] = useState(null)
  const [showPaused, setShowPaused] = useState(false)
  const [error, setError] = useState('')
  const walletName = walletLabels(allWallets)
  const catName = Object.fromEntries(categories.map((c) => [c.id, c.name]))

  /* Tawaran jadwal (mis. gaji dari riwayat) membuka form baru yang sudah terisi, juga bila daftar sudah terbuka. */
  useEffect(() => {
    if (!draft) return
    setView({ item: null, draft })
    onDraftUsed?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft])

  const swap = (next) => {
    if (direct && !next) return onClose()
    setDir(next ? 'next' : 'prev')
    setView(next)
  }
  const formSaved = async () => {
    const edited = !!view?.item
    await reload(); swap(null)
    done(edited ? 'Jadwal diperbarui' : 'Jadwal ditambahkan')
  }

  /* Form tambah/edit jadwal punya entri riwayat sendiri: back kembali ke daftar. */
  useViewLayer(!!view && !direct, () => swap(null))

  const remove = async (r) => {
    if (!await ask('Hapus jadwal ini? Transaksi yang sudah tercatat tetap aman.')) return false
    const { error } = await supabase.from('recurring').delete().eq('id', r.id)
    if (error) { setError(error.message); return false }
    setError(''); reload()
    done('Jadwal dihapus')
    return true
  }

  const onDelete = view?.item ? async () => { if (await remove(view.item)) swap(null) } : null

  if (view)
    return (
      <div key="form" className={dir ? 'wf-swap' : undefined} data-dir={dir}>
      <div className="mx-auto w-full max-w-md lg:max-w-2xl">
        <ModalHead title={view.item ? 'Edit jadwal' : 'Tambah jadwal'} onBack={direct ? null : () => swap(null)} onClose={onClose} onDelete={onDelete} />
        <RecurringForm item={view.item} draft={view.draft ?? null} accounts={accounts} categories={categories} bare onDelete={null}
                       onSaved={formSaved} onBack={() => swap(null)} onClose={onClose} />
      </div>
      </div>
    )

  const money = (r) => (r.kind === 'pemasukan' ? '+' : '-') + rupiah(r.amount)
  const title = (r) => r.note || catName[r.category_id] || word(r.kind)
  const byDue = (x, y) => String(x.next_due ?? '9999').localeCompare(String(y.next_due ?? '9999'))
  const active = items.filter((r) => r.active).sort(byDue)
  const paused = items.filter((r) => !r.active)
  const total = (kind) => active.filter((r) => r.kind === kind).reduce((s, r) => s + perMonth(r), 0)

  /* Baris di modal: blok tanggal (bukan ikon), judul, satu baris keterangan, nominal di kanan. Tanpa sakelar:
     jeda/aktif ada di form Edit. Yang jatuh hari ini atau besok diberi warna aksen. */
  const renderModalRow = (r) => {
    const income = r.kind === 'pemasukan'
    const n = r.active && r.next_due ? daysLeft(r.next_due) : null
    const soon = n != null && n <= 1
    const b = n != null ? dueBlock(r.next_due) : { day: String(r.day_of_month), mon: 'TGL' }
    return (
      <button key={r.id} type="button" onClick={() => swap({ item: r })}
              className={KROW + ' !min-h-[68px] cursor-pointer !py-3 ' + (r.active ? '' : 'opacity-60')}>
        <span className={'flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-[14px] leading-none '
          + (soon ? 'bg-[var(--chip)] text-brand-600' : 'bg-[var(--inset)] text-ink')}>
          <span className="text-[17px] font-bold tabular-nums">{b.day}</span>
          <span className="mt-0.5 text-[10.5px] font-semibold tracking-wide opacity-70">{b.mon}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15.5px] font-semibold">{title(r)}</span>
          <span className="mt-0.5 block truncate text-[12.5px] text-muted">
            {n != null
              ? <><span className={soon ? 'font-semibold text-brand-600' : ''}>{whenLabel(n)}</span>{' · '}</>
              : <>{cadenceLabel(r)}{' · '}</>}
            {walletName[r.account_id] ?? 'Wallet'}{' · '}{r.mode === 'otomatis' ? 'Otomatis' : 'Ingatkan'}
          </span>
        </span>
        <b className={'shrink-0 text-[15px] tabular-nums ' + (income ? 'text-pos' : 'text-neg')}>{money(r)}</b>
      </button>
    )
  }

  return (
    <div key="list" className={dir ? 'wf-swap' : undefined} data-dir={dir}>
    <div className="mx-auto w-full max-w-md lg:max-w-3xl">
      <ModalHead title="Transaksi berulang" onClose={onClose} />

      {error && <p role="alert" className="mt-3 text-sm text-neg">{error}</p>}

      {active.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-x-7 gap-y-2 px-2">
          <div>
            <div className="text-[12.5px] text-muted">Masuk per bulan</div>
            <b className="text-[17px] tabular-nums text-pos">+{rupiah(total('pemasukan'))}</b>
          </div>
          <div>
            <div className="text-[12.5px] text-muted">Keluar per bulan</div>
            <b className="text-[17px] tabular-nums text-neg">-{rupiah(total('pengeluaran'))}</b>
          </div>
        </div>
      )}

      {items.length === 0 && (
        <div className={KCARD + ' mt-4 px-5 py-9 text-center'}>
          <span className="mx-auto flex justify-center"><KTile icon="av-repeat" tint="teal" soft size={44} /></span>
          <p className="mt-3 text-base font-bold">Belum ada jadwal berulang</p>
          <p className="mx-auto mt-1 max-w-[16rem] text-[13px] text-muted">
            Cocok untuk gaji, tagihan, atau cicilan yang datang berkala: mingguan sampai tahunan.
          </p>
          <button type="button" className={pillBtn + ' mt-5'} onClick={() => { setError(''); swap({ item: null }) }}>
            <Icon name="plus" size={14} />Tambah jadwal
          </button>
        </div>
      )}

      {items.length > 0 && (
        <section>
          {active.length > 0 && <h2 className={KLABEL}>Aktif · {active.length}</h2>}
          {active.length > 0 && <div className={KCARD}>{active.map(renderModalRow)}</div>}
        </section>
      )}
      {paused.length > 0 && (
        <section className="mt-3">
          <div className={KCARD}>
            <button type="button" aria-expanded={showPaused} onClick={() => setShowPaused((v) => !v)}
                    className={KROW + ' !min-h-[56px] cursor-pointer'}>
              <span className="min-w-0 flex-1 text-[16px] font-semibold">Dijeda · {paused.length}</span>
              <Icon name={showPaused ? 'chevron-up' : 'chevron-down'} size={18} className="shrink-0 text-muted" />
            </button>
            <Collapse open={showPaused}>{paused.map(renderModalRow)}</Collapse>
          </div>
        </section>
      )}

      {items.length > 0 && (
        <button type="button" className={pillBtn + ' mt-4 w-full !min-h-[54px] text-base'}
                onClick={() => { setError(''); swap({ item: null }) }}>
          <Icon name="plus" size={14} />Tambah jadwal
        </button>
      )}
    </div>
    </div>
  )
}
