import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Icon from './Icon'
import CalendarView from './CalendarView'
import { input } from '../../lib/view/ui'
import { useEscape } from '../../lib/util/escape'
import { useFocusTrap } from '../../lib/view/focus'
import { useExitAnim, useExitRef } from '../../lib/view/panel'
import { useViewLayer } from '../../lib/view/history'
import { lockScroll, unlockScroll } from '../../lib/view/scrolllock'

const ymd = (d) => d.toLocaleDateString('en-CA')
const pretty = (v) =>
  new Date(v + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
const compactDate = (v) =>
  new Date(v + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
const chip = 'min-h-11 cursor-pointer rounded-full bg-[var(--chip)] px-4 text-[13px] font-bold text-brand-600 hover:brightness-95'
const chipOn = 'min-h-11 cursor-pointer rounded-full bg-brand-500 px-4 text-[13px] font-bold text-white'

const foot = 'h-12 flex-1 cursor-pointer rounded-full text-[15px] font-bold'

const defaultShortcuts = () => [
  { label: 'Hari ini', date: ymd(new Date()) },
  { label: 'Kemarin', date: ymd(new Date(Date.now() - 86400000)) },
]

/* Kalender berupa lembar bawah (portal ke <body>), bukan membuka di bawah
   kolom sehingga halaman tidak ikut turun. Ketuk tanggal atau chip hanya
   menyorot; baru tersimpan setelah "Selesai". "Batal", ketuk latar, Escape,
   atau tombol back perangkat = batal.
   `shortcuts` = [{ label, date }]; bawaannya Hari ini / Kemarin.
   `bare` + `label` memakai tampilan baris ala One UI (tanpa kotak border). */
export default function DateField({ value, onChange, onClear, placeholder = 'Pilih tanggal', title = 'Pilih tanggal', shortcuts, bare = false, label, short = false }) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  const exitRef = useRef(null)

  /* Entri riwayat sendiri: back menutup kalender saja lewat animasi keluar
     dialognya (bukan melepas dialog seketika). */
  useViewLayer(open, () => (exitRef.current ? exitRef.current() : close()), 'cal')

  const pick = (d) => { onChange(d); setOpen(false) }

  const trigger = (
    <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open}
            className={'flex min-h-11 flex-1 cursor-pointer items-center justify-between gap-2 text-left '
              + (bare ? 'min-w-0 py-2.5' : 'px-3.5')}>
      <span className="flex min-w-0 flex-col">
        {bare && label && <span className="text-xs font-semibold text-muted">{label}</span>}
        <span className={'truncate ' + (bare ? 'text-[17px] font-semibold ' : '') + (value ? '' : 'text-muted')}>
          {value ? (short ? compactDate(value) : pretty(value)) : placeholder}
        </span>
      </span>
      {/* Kotak grid setinggi baris, sama seperti tombol hapus: ikon sebaris di
          dalam <span> biasa duduk di garis dasar teks (lihat Icon.jsx) sehingga
          terangkat beberapa piksel dari ikon X. */}
      <span className="grid h-11 shrink-0 place-items-center text-brand-600"><Icon name="av-calendar" size={18} /></span>
    </button>
  )

  const clear = onClear && value && (
    <button type="button" aria-label="Hapus tanggal" onClick={() => { onClear(); setOpen(false) }}
            className={'grid h-11 w-11 shrink-0 cursor-pointer place-items-center text-muted hover:text-neg '
              + (bare ? 'rounded-full' : 'border-l border-line')}>
      <Icon name="x" size={18} />
    </button>
  )

  return (
    <div className="relative">
      {bare
        ? <div className="flex items-center gap-1">{trigger}{clear}</div>
        : <div className={input + ' flex items-stretch overflow-hidden !p-0'}>{trigger}{clear}</div>}
      {open && (
        <DateDialog title={title} value={value} shortcuts={shortcuts ?? defaultShortcuts()}
                    onPick={pick} onClose={close} exitRef={exitRef} />
      )}
    </div>
  )
}

function DateDialog({ title, value, shortcuts, onPick, onClose, exitRef = null }) {
  const box = useRef(null)
  const [draft, setDraft] = useState(value)
  const [cur, setCur] = useState((value || ymd(new Date())).slice(0, 7) + '-01')
  /* Selesai = tutup setelah animasi keluar, supaya kartunya tidak hilang seketika. */
  const [closing, exit] = useExitAnim(onClose, 160)
  useExitRef(exitRef, exit)

  /* Prioritas 15: di atas panel biasa (10), di bawah konfirmasi (30). */
  useEscape(exit, { priority: 15 })
  useFocusTrap(box)
  useLayoutEffect(() => {
    lockScroll()
    return unlockScroll
  }, [])

  return createPortal(
    <div data-no-swipe="" onClick={(e) => { if (e.target === e.currentTarget) exit() }}
         className={'fixed inset-0 z-[55] flex items-end justify-center overscroll-contain scrim-dialog p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] '
           + (closing ? 'anim-fade-out pointer-events-none' : 'anim-fade')}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
           className={'surface max-h-full w-full max-w-sm overflow-y-auto rounded-[32px] border border-line bg-white p-4 overlay-flat focus:outline-none '
             + (closing ? 'anim-sheet-out' : 'anim-sheet')}>
        <CalendarView cur={cur} setCur={setCur} selected={draft} onPick={setDraft} />
        {shortcuts.length > 0 && (
          <div className="mt-3 flex flex-wrap justify-center gap-2 px-1">
            {shortcuts.map((s) => (
              <button key={s.label} type="button" className={(s.date === draft ? chipOn : chip) + ' flex-auto'}
                      onClick={() => { setDraft(s.date); setCur(s.date.slice(0, 7) + '-01') }}>
                {s.label}
              </button>
            ))}
          </div>
        )}
        <div className="mt-3 flex gap-2">
          <button type="button" className={foot + ' bg-[var(--chip)] text-brand-600'} onClick={() => exit()}>Batal</button>
          <button type="button" className={foot + ' bg-brand-500 text-white'}
                  onClick={() => exit(draft ? () => onPick(draft) : undefined)}>Selesai</button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
