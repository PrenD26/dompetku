import { useState } from 'react'
import { targetInfo } from '../../lib/data/groups'
import { addMonths } from '../../lib/util/dates'
import { rupiah } from '../../lib/util/format'
import { GOAL_COLORS, GOAL_ICONS } from '../../lib/finance/goalLook'
import { TINTS } from '../../lib/view/tints'
import { pillBtn, pillBtn2 } from '../../lib/view/ui'
import DateField from '../ui/DateField'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import Modal from '../ui/Modal'
import Collapse from '../ui/Collapse'
import MoneyInput from '../ui/MoneyInput'
import { KCARD } from '../layout/KelolaHead'

/* Form Buat/Ubah tujuan tabungan, tampil sebagai lembar (modal) dari bawah, bukan halaman baru.
   Karena bukan halaman, tab Anggaran | Tabungan di menu Rencana tidak ikut tampil di atas form.
   Isinya sengaja ringkas: ikon besar di tengah (ketuk untuk membuka pilihan ikon dan warna), lalu tiga kartu
   berbaris (nama + target, tanggal target, catatan). Tombol Simpan menempel di dasar lembar supaya selalu
   terlihat walau isinya digulir. `closing` = lembar sedang menutup (ditahan pemanggil lewat `useHeldPanel`). */

const ROW = 'flex min-h-16 items-center gap-3 border-b border-line px-5 last:border-b-0 focus-within:bg-[var(--chip2)]'
const BARE = 'w-full bg-transparent p-0 text-[17px] font-semibold text-ink placeholder:font-medium placeholder:text-muted focus:outline-none'
const BARE_AREA = 'w-full resize-none bg-transparent p-0 text-[15px] font-semibold leading-snug text-ink placeholder:font-medium placeholder:text-muted focus:outline-none'
const SHORTCUTS = [[3, '3 bulan'], [6, '6 bulan'], [12, '1 tahun']]
const CIRCLE = 'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-[var(--surface)] text-ink'

function FieldRow({ id, label, children }) {
  return (
    <div className={ROW}>
      <div className="flex min-w-0 flex-1 flex-col py-2.5">
        <label htmlFor={id} className="text-xs font-semibold text-muted">{label}</label>
        {children}
      </div>
    </div>
  )
}

export default function GoalSheet({ editing, patch, error, busy, canSave, closing, onSubmit, onClose, onDelete }) {
  const [look, setLook] = useState(false)
  const target = Number(editing.target) || 0
  const saved = Number(editing.saved) || 0
  const ti = editing.date && target > 0 ? targetInfo({ target_date: editing.date, target_amount: target }, saved) : null
  const shortcuts = SHORTCUTS.map(([n, label]) => ({ label, date: addMonths(n) }))
  const title = editing.id ? 'Ubah tujuan' : 'Buat tujuan'

  return (
    <Modal closing={closing} label={title} onClose={onClose}>
      <form onSubmit={onSubmit} className="mx-auto w-full max-w-md">
        <div className="flex h-12 items-center gap-2.5">
          <h2 className="m-0 min-w-0 flex-1 truncate pl-2 text-[20px] font-bold">{title}</h2>
          <button type="button" className={CIRCLE} onClick={onClose} aria-label="Tutup" disabled={busy}>
            <Icon name="x" size={16} />
          </button>
        </div>

        {look ? (
          <div className="mt-2 flex items-center gap-3.5 px-2">
            <IconTile icon={editing.icon} tint={editing.color} size={56} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[18px] font-bold">{editing.name.trim() || 'Nama tujuan'}</div>
              <div className="truncate text-[13px] tabular-nums text-muted">{rupiah(saved)} dari {rupiah(target)}</div>
            </div>
            <button type="button" onClick={() => setLook(false)}
                    className="min-h-11 cursor-pointer rounded-full bg-[var(--chip)] px-4 text-[13px] font-bold text-brand-600">
              Selesai
            </button>
          </div>
        ) : (
          <button type="button" data-guide="tujuan-ikon" onClick={() => setLook(true)} aria-expanded={false}
                  className="mx-auto mt-3 flex cursor-pointer flex-col items-center gap-3 bg-transparent p-0">
            <span className="relative">
              <IconTile icon={editing.icon} tint={editing.color} size={64} />
              <span aria-hidden="true" className="absolute -bottom-1.5 -right-1.5 grid h-[26px] w-[26px] place-items-center rounded-full border border-line bg-[var(--surface)] text-brand-600">
                <Icon name="pencil" size={12} />
              </span>
            </span>
            <span className="text-[13px] font-bold text-brand-600">Ubah ikon dan warna</span>
          </button>
        )}

        <Collapse open={look}>
          <div className={KCARD + ' mt-3.5 p-4'}>
            <div className="grid grid-cols-5 justify-items-center gap-y-2.5" role="group" aria-label="Ikon tujuan">
              {GOAL_ICONS.map((i) => {
                const on = editing.icon === i.key
                return (
                  <button key={i.key} type="button" aria-label={i.label} aria-pressed={on} onClick={() => patch({ icon: i.key })}
                          data-on={on ? '' : undefined}
                          className="oui-slot -m-[5px] h-[58px] w-[58px] cursor-pointer">
                    <IconTile icon={i.key} tint={on ? editing.color : null} size={46}
                              className={on ? '' : 'bg-[var(--chip)] text-brand-600'} />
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

        <div data-guide="tujuan-isi" className={KCARD + ' mt-4'}>
          <FieldRow id="goal-name" label="Nama tujuan">
            <input id="goal-name" className={BARE} value={editing.name} maxLength={60} placeholder="misal: Dana liburan"
                   onChange={(e) => patch({ name: e.target.value })} />
          </FieldRow>
          <FieldRow id="goal-target" label="Target">
            <MoneyInput bare large id="goal-target" value={editing.target} onChange={(v) => patch({ target: v })} />
          </FieldRow>
        </div>

        <div className={KCARD + ' mt-3'}>
          <div className="px-5">
            <DateField bare label="Tanggal target (opsional)" title="Tanggal target" placeholder="Belum diatur"
                       value={editing.date} shortcuts={shortcuts}
                       onChange={(d) => patch({ date: d })} onClear={() => patch({ date: '' })} />
          </div>
          <div className="flex flex-wrap gap-2 border-t border-line px-5 py-3">
            {shortcuts.map((s) => {
              const on = editing.date === s.date
              return (
                <button key={s.label} type="button" aria-pressed={on} onClick={() => patch({ date: s.date })}
                        className={'min-h-11 cursor-pointer rounded-full px-4 text-[13px] font-bold '
                          + (on ? 'bg-brand-500 text-white' : 'bg-[var(--chip)] text-brand-600')}>
                  {s.label}
                </button>
              )
            })}
          </div>
          {ti && (
            <p className="mx-4 mb-4 mt-0 rounded-box bg-brand-100 px-4 py-3 text-[13px] font-semibold leading-relaxed text-brand-600">
              {ti.left === 0
                ? 'Dana tujuan ini sudah mencukupi target.'
                : ti.perMonth > 0
                  ? <>{ti.label} · sisihkan sekitar <b>{rupiah(ti.perMonth)}</b> per bulan untuk mencapai target.</>
                  : `${ti.label}.`}
            </p>
          )}
        </div>

        <div className={KCARD + ' mt-3'}>
          <FieldRow id="goal-note" label="Catatan (opsional)">
            <textarea id="goal-note" className={BARE_AREA} rows={2} value={editing.note} maxLength={200} placeholder="misal: tiket + hotel 5 malam"
                      onChange={(e) => patch({ note: e.target.value })} />
          </FieldRow>
        </div>

        {error && <p role="alert" className="mb-0 mt-4 px-2 text-sm text-neg">{error}</p>}

        {editing.id && (
          <button type="button" className={pillBtn2 + ' mt-3 w-full !text-neg'} disabled={busy} onClick={onDelete}>
            Hapus tujuan
          </button>
        )}

        <div className="sticky bottom-0 -mx-5 mt-4 px-5 pb-1 pt-3"
             style={{ background: 'linear-gradient(to top, var(--surface) 70%, transparent)' }}>
          <button type="submit" data-guide="tujuan-simpan" className={pillBtn + ' !min-h-14 w-full !text-base'} disabled={!canSave}>
            {busy ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
