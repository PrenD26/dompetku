import { useState } from 'react'
import { targetInfo } from '../../lib/data/groups'
import { addMonths } from '../../lib/util/dates'
import { rupiah } from '../../lib/util/format'
import { GOAL_COLORS, GOAL_EMOJIS, goalArt } from '../../lib/finance/goalLook'
import { TINTS } from '../../lib/view/tints'
import { pillBtn } from '../../lib/view/ui'
import DateField from '../ui/DateField'
import Icon from '../ui/Icon'
import GoalTile from './GoalTile'
import Modal from '../ui/Modal'
import Collapse from '../ui/Collapse'
import MoneyInput from '../ui/MoneyInput'
import ProgressBar from '../ui/ProgressBar'

/* Form Buat/Ubah tujuan tabungan, tampil sebagai lembar (modal) dari bawah, bukan halaman baru.
   Karena bukan halaman, tab Anggaran | Tabungan di menu Rencana tidak ikut tampil di atas form.
   Urutannya mengikuti form anggaran dan jadwal: angka target besar di atas, kartu ikon + nama, tanggal target, lalu
   catatan. Hapus (saat mengubah) ada di kepala. Tombol Simpan menempel di dasar lembar supaya selalu terlihat walau
   isinya digulir. `closing` = lembar sedang menutup (ditahan pemanggil lewat `useHeldPanel`). */

const BARE = 'w-full bg-transparent p-0 text-[16px] font-semibold text-ink placeholder:font-medium placeholder:text-muted focus:outline-none'
const BARE_AREA = 'w-full resize-none bg-transparent p-0 text-[15px] font-semibold leading-snug text-ink placeholder:font-medium placeholder:text-muted focus:outline-none'
const SHORTCUTS = [[3, '3 bulan'], [6, '6 bulan'], [12, '1 tahun']]
const CIRCLE = 'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--inset)]'
const BOX = 'rounded-[24px] bg-[var(--inset)]'

export default function GoalSheet({ editing, patch, error, busy, canSave, closing, onSubmit, onClose, onDelete }) {
  const [look, setLook] = useState(false)
  const target = Number(editing.target) || 0
  const saved = Number(editing.saved) || 0
  const ti = editing.date && target > 0 ? targetInfo({ target_date: editing.date, target_amount: target }, saved) : null
  const shortcuts = SHORTCUTS.map(([n, label]) => ({ label, date: addMonths(n) }))
  const title = editing.id ? 'Ubah tujuan' : 'Buat tujuan'
  const pct = target > 0 ? Math.min(100, (saved / target) * 100) : 0

  return (
    <Modal closing={closing} label={title} onClose={onClose}>
      <form onSubmit={onSubmit} className="mx-auto w-full max-w-md">
        <div className="flex items-center gap-2">
          <h2 className="m-0 min-w-0 flex-1 truncate text-[22px] font-extrabold">{title}</h2>
          {editing.id && (
            <button type="button" className={CIRCLE + ' text-neg'} onClick={onDelete} aria-label="Hapus tujuan" disabled={busy}>
              <Icon name="trash" size={18} />
            </button>
          )}
          <button type="button" className={CIRCLE + ' text-ink'} onClick={onClose} aria-label="Tutup" disabled={busy}>
            <Icon name="x" size={16} />
          </button>
        </div>

        <div data-guide="tujuan-isi">
          <div className="pt-5 text-center">
            <label htmlFor="goal-target" className="sr-only">Target</label>
            <MoneyInput bare xl big center id="goal-target" value={editing.target} onChange={(v) => patch({ target: v })} />
            <p className="mb-0 mt-1 text-[12.5px] text-muted">Target tabungan</p>
          </div>
          {editing.id && (
            <div className="mt-2 px-5 text-center">
              <ProgressBar thin value={pct} />
              <p className="mb-0 mt-1.5 text-[12.5px] tabular-nums text-muted">Terkumpul {rupiah(saved)} ({Math.round(pct)}%)</p>
            </div>
          )}

          <div className={BOX + ' mt-4 flex items-center gap-3 px-3.5 py-3'}>
            <button type="button" data-guide="tujuan-ikon" onClick={() => setLook((v) => !v)} aria-expanded={look}
                    aria-label="Ubah ikon dan warna" className="relative shrink-0 cursor-pointer bg-transparent p-0">
              <GoalTile icon={editing.icon} tint={editing.color} size={52} />
              <span aria-hidden="true" className="absolute -bottom-1 -right-1 grid h-[22px] w-[22px] place-items-center rounded-full bg-[var(--surface)] text-brand-600">
                <Icon name="av-pencil" size={11} />
              </span>
            </button>
            <label className="min-w-0 flex-1">
              <span className="block text-[12.5px] text-muted">Nama tujuan</span>
              <input className={BARE} value={editing.name} maxLength={60} placeholder="Dana liburan"
                     onChange={(e) => patch({ name: e.target.value })} />
            </label>
          </div>
        </div>

        <Collapse open={look}>
          <div className={BOX + ' mt-3 p-4'}>
            <div className="grid grid-cols-6 justify-items-center gap-y-1.5" role="group" aria-label="Ikon tujuan">
              {GOAL_EMOJIS.map((e) => {
                const on = goalArt(editing.icon) === goalArt(e)
                return (
                  <button key={e} type="button" aria-label={e} aria-pressed={on} onClick={() => patch({ icon: e })}
                          data-on={on ? '' : undefined}
                          className="oui-slot -m-[3px] h-[52px] w-[52px] cursor-pointer">
                    <GoalTile icon={e} tint={on ? editing.color : null} size={42}
                              className={on ? '' : 'bg-[var(--chip)]'} />
                  </button>
                )
              })}
            </div>
            <div className="mt-2 flex justify-between" role="group" aria-label="Warna tujuan">
              {GOAL_COLORS.map((c) => {
                const on = editing.color === c.key
                return (
                  <button key={c.key} type="button" aria-label={c.label} aria-pressed={on} onClick={() => patch({ color: c.key })}
                          className="grid h-11 w-11 cursor-pointer place-items-center">
                    <span className={'h-8 w-8 rounded-full ' + TINTS[c.key] + (on ? ' ring-2 ring-ink ring-offset-2 ring-offset-[var(--surface)]' : '')} />
                  </button>
                )
              })}
            </div>
          </div>
        </Collapse>

        <div className={BOX + ' mt-3 pb-3'}>
          <div className="px-4">
            <DateField bare label="Tanggal target (opsional)" title="Tanggal target" placeholder="Belum diatur"
                       value={editing.date} shortcuts={shortcuts}
                       onChange={(d) => patch({ date: d })} onClear={() => patch({ date: '' })} />
          </div>
          <div className="flex gap-2 px-3">
            {shortcuts.map((s) => {
              const on = editing.date === s.date
              return (
                <button key={s.label} type="button" aria-pressed={on} onClick={() => patch({ date: s.date })}
                        className={'min-h-11 flex-1 cursor-pointer rounded-full px-2 text-[13px] font-bold '
                          + (on ? 'bg-brand-500 text-white' : 'bg-[var(--chip)] text-brand-600')}>
                  {s.label}
                </button>
              )
            })}
          </div>
          {ti && (
            <p className="mb-0 mt-2.5 px-4 text-center text-[12.5px] leading-relaxed text-muted">
              {ti.left === 0
                ? 'Dana tujuan ini sudah mencukupi target.'
                : ti.perMonth > 0
                  ? <>{ti.label}. Sisihkan sekitar <b className="text-ink">{rupiah(ti.perMonth)}</b> per bulan.</>
                  : `${ti.label}.`}
            </p>
          )}
        </div>

        <label className={BOX + ' mt-3 block px-4 py-3'}>
          <span className="block text-[12.5px] text-muted">Catatan (opsional)</span>
          <textarea className={BARE_AREA} rows={2} value={editing.note} maxLength={200} placeholder="Tiket dan hotel 5 malam"
                    onChange={(e) => patch({ note: e.target.value })} />
        </label>

        {error && <p role="alert" className="mb-0 mt-4 px-2 text-sm text-neg">{error}</p>}

        <div data-sheet-foot="" className="sticky bottom-0 -mx-5 mt-4 px-5 pb-1 pt-3"
             style={{ background: 'linear-gradient(to top, var(--surface) 70%, transparent)' }}>
          <button type="submit" data-guide="tujuan-simpan" className={pillBtn + ' !min-h-14 w-full !text-base'} disabled={!canSave}>
            {busy ? 'Menyimpan...' : editing.id ? 'Simpan perubahan' : 'Simpan tujuan'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
