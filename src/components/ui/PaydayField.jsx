import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Icon from './Icon'
import { useEscape } from '../../lib/util/escape'
import { useFocusTrap } from '../../lib/view/focus'
import { useExitAnim, useExitRef } from '../../lib/view/panel'
import { useViewLayer } from '../../lib/view/history'
import { lockScroll, unlockScroll } from '../../lib/view/scrolllock'

/* Pemilih tanggal gajian: kalender mengambang bergaya sama dengan `DateField`
   (portal ke <body>, kartu 32 px, sel tanggal `rounded-xl`), tetapi yang dipilih
   hanya TANGGAL dalam bulan (1–31), bukan hari tertentu — jadi tidak ada panah
   bulan/tahun dan tidak ada nama hari.

   Mengetuk tanggal langsung memilih dan menutup; ketuk latar, Escape, atau tombol
   back perangkat = batal. Tampilan barisnya mengikuti `DateField bare`. */
const DAYS = Array.from({ length: 31 }, (_, i) => i + 1)
const cell = 'relative mx-auto grid h-10 w-10 cursor-pointer place-items-center !rounded-full text-sm font-bold '

/* Penjelasan singkat di bawah kalender: tanggal 1 = bulan kalender (perilaku
   bawaan), 29–31 menyesuaikan bulan yang lebih pendek (lihat `cycleFor`). */
const paydayHint = (day) => {
  if (day <= 1) return 'Tanggal 1 berarti siklus mengikuti bulan kalender: 1 sampai akhir bulan.'
  if (day >= 29) return `Siklus berjalan dari tanggal ${day} sampai sehari sebelum gajian berikutnya. Di bulan yang lebih pendek, gajian jatuh di hari terakhir bulan.`
  return `Siklus berjalan dari tanggal ${day} sampai tanggal ${day - 1} bulan berikutnya.`
}

export default function PaydayField({ value, onChange, label = 'Tanggal gajian', title = 'Tanggal gajian' }) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  const exitRef = useRef(null)
  const day = Math.min(31, Math.max(1, Math.round(Number(value) || 1)))

  /* Entri riwayat sendiri: back menutup kalender saja (pola `DateField`). */
  useViewLayer(open, () => (exitRef.current ? exitRef.current() : close()), 'payday')

  const pick = (d) => { onChange(d); setOpen(false) }

  return (
    <div className="relative px-4 [&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-4 [&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 [&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line">
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open}
              className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-2 py-2.5 text-left">
        <span className="flex min-w-0 flex-col">
          <span className="text-xs font-semibold text-muted">{label}</span>
          <span className="truncate text-[17px] font-semibold">Tanggal {day} tiap bulan</span>
        </span>
        <span className="grid h-11 shrink-0 place-items-center text-brand-600"><Icon name="av-calendar" size={18} /></span>
      </button>
      {open && <PaydayDialog title={title} day={day} onPick={pick} onClose={close} exitRef={exitRef} />}
    </div>
  )
}

function PaydayDialog({ title, day, onPick, onClose, exitRef = null }) {
  const box = useRef(null)
  /* Pilih = tutup setelah animasi keluar, sama dengan `DateDialog`. */
  const [closing, exit] = useExitAnim(onClose, 160)
  useExitRef(exitRef, exit)

  /* Prioritas 15: di atas panel biasa (10), di bawah konfirmasi (30), sama dengan DateField. */
  useEscape(exit, { priority: 15 })
  useFocusTrap(box)
  useLayoutEffect(() => {
    lockScroll()
    return unlockScroll
  }, [])

  return createPortal(
    <div data-no-swipe="" onClick={(e) => { if (e.target === e.currentTarget) exit() }}
         className={'fixed inset-0 z-[55] grid place-items-center overscroll-contain scrim-dialog p-4 '
           + (closing ? 'anim-fade-out pointer-events-none' : 'anim-fade')}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
           className={'surface w-full max-w-sm rounded-[32px] border border-line bg-white p-4 overlay-flat focus:outline-none '
             + (closing ? 'anim-sheet-out' : 'anim-sheet')}>
        <div className="px-2 pt-1">
          <p className="m-0 text-[13px] font-semibold text-muted">{title}</p>
          <p className="m-0 mt-1 text-[26px] font-extrabold leading-tight tracking-tight">Tanggal {day}</p>
          <p className="m-0 text-[13px] font-semibold text-muted">Tiap bulan</p>
        </div>
        <div role="group" aria-label="Pilih tanggal" className="mt-3 grid grid-cols-7 gap-1">
          {DAYS.map((d) => {
            const sel = d === day
            return (
              <button type="button" key={d} onClick={() => exit(() => onPick(d))} aria-pressed={sel} aria-label={`Tanggal ${d}`}
                      className={cell + (sel ? 'bg-brand-500 text-white' : 'hover:bg-brand-100')}>
                {d}
              </button>
            )
          })}
        </div>
        <p className="m-0 mt-3 px-2 text-[12px] leading-snug text-muted">{paydayHint(day)}</p>
      </div>
    </div>,
    document.body,
  )
}
