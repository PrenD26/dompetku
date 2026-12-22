import { useEffect, useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import Icon, { hasIcon } from '../ui/Icon'
import KelolaHead, { CatTile, KCARD, KLABEL, KROW, KTile } from '../layout/KelolaHead'
import { Switch } from '../ui/Controls'
import Collapse from '../ui/Collapse'
import RecurringForm from './RecurringForm'
import { ask } from '../../lib/view/confirm'
import { pillBtn } from '../../lib/view/ui'
import { useViewLayer } from '../../lib/view/history'
import { navTransition } from '../../lib/view/vt'
import { walletLabels } from '../../lib/finance/walletInduk'
import { cadenceLabel, perMonth } from '../../lib/finance/recurring'
import { done } from '../../lib/view/toast'

/* Gaya One UI: kepala dengan tombol bulat, kartu "Berikutnya" berisi blok
   tanggal + total per bulan, lalu daftar dalam kartu radius 28 dengan kotak
   ikon 42 px dan sakelar di kanan. Perilaku (ubah, jeda, hapus) tidak berubah. */

const word = (kind) => (kind === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran')

/* "2026-11-05" → ["5", "NOV"]. String ISO dari database dipecah manual —
   `new Date('2026-11-05')` dibaca UTC dan bisa mundur sehari di Indonesia. */
const parts = (iso) => {
  const [y, m, d] = String(iso ?? '').split('-').map(Number)
  if (!y || !m || !d) return null
  return { y, m, d, date: new Date(y, m - 1, d) }
}
const dueBlock = (iso) => {
  const p = parts(iso)
  if (!p) return { day: '', mon: '' }
  return { day: String(p.d), mon: p.date.toLocaleDateString('id-ID', { month: 'short' }).toUpperCase() }
}
const daysLeft = (iso) => {
  const p = parts(iso)
  if (!p) return null
  const t = new Date(); t.setHours(0, 0, 0, 0)
  return Math.round((p.date - t) / 86400000)
}
const whenLabel = (n) => (n == null ? '' : n < 0 ? 'Terlewat' : n === 0 ? 'Hari ini' : n === 1 ? 'Besok' : `${n} hari lagi`)

/* Kepala di dalam modal: judul di kiri, tombol tutup di kanan (tombol kembali di kiri pada form). */
const circle = 'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-[var(--surface)] text-ink'
function ModalHead({ title, onBack, onClose }) {
  return (
    <div className="flex h-12 items-center gap-2.5">
      {onBack && (
        <button type="button" className={circle} onClick={onBack} aria-label="Kembali ke daftar">
          <Icon name="chevron-left" size={18} />
        </button>
      )}
      <h2 className={'m-0 min-w-0 flex-1 truncate text-[20px] font-bold ' + (onBack ? '' : 'pl-2')}>{title}</h2>
      <button type="button" className={circle} onClick={onClose} aria-label="Tutup">
        <Icon name="x" size={16} />
      </button>
    </div>
  )
}

/* `modal` = dipasang di dalam `Modal` (menu Rencana, HP): kepala dengan tombol tutup, tombol \"+ Tambah\" di
   label Aktif, daftar Dijeda dilipat, urut dari yang terdekat jatuh tempo, dan form tambah/ubah tampil di
   modal yang sama (tanpa pindah halaman). Tanpa `modal` = halaman Kelola seperti semula (panel laptop). */
export default function RecurringList({ items, accounts, allWallets, categories, reload, tabs = null, modal = false, onClose, draft = null, onDraftUsed }) {
  const [view, setView] = useState(draft ? { item: null, draft } : null)
  const [showPaused, setShowPaused] = useState(false)
  const [error, setError] = useState('')
  const walletName = walletLabels(allWallets)
  const catName = Object.fromEntries(categories.map((c) => [c.id, c.name]))
  const catIcon = Object.fromEntries(categories.map((c) => [c.id, c.icon]))

  /* Tawaran jadwal (mis. gaji dari riwayat) membuka form baru yang sudah terisi, juga bila daftar sudah terbuka. */
  useEffect(() => {
    if (!draft) return
    setView({ item: null, draft })
    onDraftUsed?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft])

  const swap = (next) => (modal ? setView(next) : navTransition(next ? 'push' : 'back', () => setView(next)))
  const formSaved = async () => {
    const edited = !!view?.item
    await reload(); swap(null)
    done(edited ? 'Jadwal diperbarui' : 'Jadwal ditambahkan')
  }

  /* Form tambah/edit jadwal punya entri riwayat sendiri: back kembali ke daftar. */
  useViewLayer(!!view, () => swap(null))

  const toggle = async (r) => {
    const { error } = await supabase.from('recurring').update({ active: !r.active }).eq('id', r.id)
    if (error) setError(error.message)
    else { setError(''); reload(); done(r.active ? 'Jadwal dijeda' : 'Jadwal diaktifkan', { icon: r.active ? 'pause' : 'play', act: 'edit' }) }
  }

  const remove = async (r) => {
    if (!await ask('Hapus jadwal ini? Transaksi yang sudah tercatat tetap aman.')) return false
    const { error } = await supabase.from('recurring').delete().eq('id', r.id)
    if (error) { setError(error.message); return false }
    setError(''); reload()
    done('Jadwal dihapus')
    return true
  }

  if (view)
    return (
      <div className="mx-auto w-full max-w-md lg:max-w-2xl">
        {modal && <ModalHead title={view.item ? 'Edit jadwal' : 'Tambah jadwal'} onBack={() => swap(null)} onClose={onClose} />}
        <RecurringForm item={view.item} draft={view.draft ?? null} accounts={accounts} categories={categories} bare={modal}
                       onSaved={formSaved} onBack={() => swap(null)} onClose={onClose} />
        {view.item && (
          <button type="button" onClick={async () => { if (await remove(view.item)) swap(null) }}
                  className="mt-2 flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-sm font-bold text-neg">
            <Icon name="trash" size={14} />Hapus jadwal
          </button>
        )}
      </div>
    )

  const money = (r) => (r.kind === 'pemasukan' ? '+' : '-') + rupiah(r.amount)
  const title = (r) => r.note || catName[r.category_id] || word(r.kind)
  const byDue = (x, y) => String(x.next_due ?? '9999').localeCompare(String(y.next_due ?? '9999'))
  const active = items.filter((r) => r.active).sort(modal ? byDue : () => 0)
  const paused = items.filter((r) => !r.active)
  const nextUp = active.filter((r) => r.next_due)
    .sort((x, y) => String(x.next_due).localeCompare(String(y.next_due)))[0]
  const total = (kind) => active.filter((r) => r.kind === kind).reduce((s, r) => s + perMonth(r), 0)

  const renderRow = (r) => {
    const income = r.kind === 'pemasukan'
    const ci = catIcon[r.category_id]
    const icon = ci && hasIcon(ci) ? ci : (income ? 'flow-in' : 'flow-out')
    const tint = !r.active ? 'slate' : income ? 'green' : 'red'
    return (
      <div key={r.id} className={KROW + ' !min-h-[68px]'}>
        <button type="button" onClick={() => swap({ item: r })}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-3.5 text-left">
          <CatTile name={title(r)} icon={icon} tint={tint} />
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 flex-1 truncate text-[16px] font-semibold">{title(r)}</span>
              <b className={'shrink-0 text-[15px] tabular-nums ' + (income ? 'text-pos' : 'text-neg')}>{money(r)}</b>
            </span>
            <span className="mt-0.5 block truncate text-[13px] leading-snug text-muted">
              {modal ? (
                <>
                  {r.active && r.next_due
                    ? <b className="text-brand-600">{whenLabel(daysLeft(r.next_due))}</b>
                    : <>{cadenceLabel(r)}</>}
                  {' · '}{walletName[r.account_id] ?? 'Wallet'}{' · '}{r.mode === 'otomatis' ? 'Otomatis' : 'Ingatkan'}
                </>
              ) : (
                <>{cadenceLabel(r)} · {walletName[r.account_id] ?? 'Wallet'}</>
              )}
            </span>
          </span>
        </button>
        <Switch checked={!!r.active} onChange={() => toggle(r)}
                label={(r.active ? 'Jedakan ' : 'Aktifkan ') + title(r)} />
      </div>
    )
  }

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

  const blk = nextUp ? dueBlock(nextUp.next_due) : null

  return (
    <div className="mx-auto w-full max-w-md lg:max-w-3xl">
      {modal
        ? <ModalHead title="Transaksi berulang" onClose={onClose} />
        : (
          <KelolaHead title="Transaksi berulang" onBack={onClose}
                      onAdd={() => { setError(''); swap({ item: null }) }} addLabel="Tambah jadwal" />
        )}
      {tabs}

      {error && <p role="alert" className="mt-3 text-sm text-neg">{error}</p>}

      {modal && active.length > 0 && (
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

      {!modal && nextUp && (
        <div className={KCARD + ' mt-4 p-[18px]'}>
          <div className="flex items-center gap-3.5">
            <div className="flex h-[62px] w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-[18px] bg-[var(--chip)] text-center text-[12px] font-extrabold leading-none text-brand-600">
              <span className="text-[24px] tabular-nums">{blk.day}</span>
              <span>{blk.mon}</span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted">
                Berikutnya · {whenLabel(daysLeft(nextUp.next_due))}
              </div>
              <div className="mt-0.5 truncate text-[20px] font-bold leading-tight">{title(nextUp)}</div>
              <b className={'block break-words text-[15px] leading-snug ' + (nextUp.kind === 'pemasukan' ? 'text-pos' : 'text-neg')}>{money(nextUp)}</b>
              <div className="text-[13px] text-muted">{nextUp.mode === 'otomatis' ? 'Dicatat otomatis' : 'Ingatkan saya'}</div>
            </div>
          </div>
          <div className="mt-4 flex gap-3 border-t border-line pt-3.5">
            <div className="min-w-0 flex-1">
              <div className="text-[13px] text-muted">Pemasukan/bulan</div>
              <b className="block break-words text-[15px] text-pos">+{rupiah(total('pemasukan'))}</b>
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] text-muted">Pengeluaran/bulan</div>
              <b className="block break-words text-[15px] text-neg">-{rupiah(total('pengeluaran'))}</b>
            </div>
          </div>
        </div>
      )}

      {items.length === 0 && (
        <div className={KCARD + ' mt-4 px-5 py-9 text-center'}>
          <span className="mx-auto flex justify-center"><KTile icon="repeat" tint="teal" soft size={44} /></span>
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
          {active.length > 0 && <div className={KCARD}>{active.map(modal ? renderModalRow : renderRow)}</div>}
        </section>
      )}
      {paused.length > 0 && (
        modal ? (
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
        ) : (
          <section>
            <h2 className={KLABEL}>Dijeda · {paused.length}</h2>
            <div className={KCARD}>{paused.map(renderRow)}</div>
          </section>
        )
      )}

      {modal && items.length > 0 && (
        <button type="button" className={pillBtn + ' mt-4 w-full !min-h-[54px] text-base'}
                onClick={() => { setError(''); swap({ item: null }) }}>
          <Icon name="plus" size={14} />Tambah jadwal
        </button>
      )}
    </div>
  )
}
