import { useState } from 'react'
import { addMonths, clock } from '../../lib/util/dates'
import { pillBtn } from '../../lib/view/ui'
import DateField from '../ui/DateField'
import TimeWheel from '../ui/TimeWheel'
import MoneyInput from '../ui/MoneyInput'
import Icon from '../ui/Icon'

/* Potongan bersama untuk lembar form tabungan bersama (buat, setor, tarik, pengaturan), supaya susunannya
   sama: judul + tombol bulat, angka besar di tengah, kartu `--inset`, tombol simpan di dasar lembar. */
export const BOX = 'rounded-[24px] bg-[var(--inset)]'
export const CIRCLE = 'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--inset)] disabled:cursor-not-allowed disabled:opacity-40'
export const QCHIP = 'min-h-11 cursor-pointer rounded-full bg-[var(--inset)] px-3.5 text-[13px] font-bold text-brand-600'

export function SheetHead({ title, sub, onClose, disabled = false, children }) {
  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1">
        <h2 className="m-0 truncate text-[22px] font-extrabold">{title}</h2>
        {sub && <p className="m-0 truncate text-[13px] text-muted">{sub}</p>}
      </div>
      {children}
      <button type="button" className={CIRCLE + ' text-ink'} onClick={onClose} disabled={disabled} aria-label="Tutup">
        <Icon name="x" size={16} />
      </button>
    </div>
  )
}

/* `children` = keterangan di bawah angka; `alert` mewarnainya merah. */
export function AmountHead({ id, label, value, onChange, alert = false, children }) {
  return (
    <div className="pt-5 text-center">
      <label htmlFor={id} className="sr-only">{label}</label>
      <MoneyInput bare xl big center id={id} value={value} onChange={onChange} />
      <p role={alert ? 'alert' : undefined} className={'mb-0 mt-1 text-[12.5px] tabular-nums ' + (alert ? 'text-neg' : 'text-muted')}>
        {children}
      </p>
    </div>
  )
}

const SHORTCUTS = [[3, '3 bulan'], [6, '6 bulan'], [12, '1 tahun']]

export function TargetDate({ value, onChange }) {
  const shortcuts = SHORTCUTS.map(([n, label]) => ({ label, date: addMonths(n) }))
  return (
    <div className={BOX + ' mt-3 pb-3'}>
      <div className="px-4">
        <DateField bare label="Tanggal target (opsional)" title="Tanggal target" placeholder="Belum diatur"
                   value={value} shortcuts={shortcuts} onChange={onChange} onClear={() => onChange('')} />
      </div>
      <div className="flex gap-2 px-3">
        {shortcuts.map((s) => {
          const on = value === s.date
          return (
            <button key={s.label} type="button" aria-pressed={on} onClick={() => onChange(on ? '' : s.date)}
                    className={'min-h-11 flex-1 cursor-pointer rounded-full px-2 text-[13px] font-bold '
                      + (on ? 'bg-brand-500 text-white' : 'bg-[var(--chip)] text-brand-600')}>
              {s.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* Tanggal, jam (roda disembunyikan di balik tombol), dan catatan dalam satu kartu. */
export function WhenNote({ date, onDate, time, onTime, note, onNote }) {
  const [showTime, setShowTime] = useState(false)
  return (
    <div className={BOX + ' mt-3 overflow-hidden'}>
      <div className="flex items-center gap-2 px-4">
        <div className="min-w-0 flex-1">
          <DateField bare label="Tanggal" short value={date} onChange={onDate} />
        </div>
        <button type="button" onClick={() => setShowTime((s) => !s)} aria-expanded={showTime}
                className="flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[var(--chip)] px-4 text-[13px] font-bold text-brand-600">
          <Icon name="clock" size={14} />{time || 'Jam'}
        </button>
      </div>
      {showTime && (
        <div className="px-2 pb-1.5">
          <div className="flex items-center justify-end px-3">
            <button type="button" onClick={() => onTime(clock())} className="min-h-9 cursor-pointer text-[13px] font-semibold text-brand-600">
              Sekarang
            </button>
          </div>
          <TimeWheel compact value={time} onChange={onTime} />
        </div>
      )}
      <div aria-hidden="true" className="mx-4 h-px bg-line" />
      <input aria-label="Catatan" value={note} onChange={(e) => onNote(e.target.value)} placeholder="Tambah catatan (opsional)"
             className="min-h-[52px] w-full bg-transparent px-4 text-[15px] font-semibold text-ink placeholder:font-medium placeholder:text-muted focus:outline-none" />
    </div>
  )
}

export function SubmitBar({ disabled, children }) {
  return (
    <div data-sheet-foot="" className="sticky bottom-0 -mx-5 mt-4 px-5 pb-1 pt-3"
         style={{ background: 'linear-gradient(to top, var(--surface) 70%, transparent)' }}>
      <button type="submit" className={pillBtn + ' !min-h-14 w-full !text-base'} disabled={disabled}>{children}</button>
    </div>
  )
}
