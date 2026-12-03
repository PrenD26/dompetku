import { useEffect, useRef, useState } from 'react'
import Icon from '../ui/Icon'
import { NAV_ITEMS } from './items'

/* Bilah navigasi HP bergaya Material 3: bilah penuh di dasar layar, lima tujuan
   (empat tab dari `items.js` + Kelola), label selalu tampil, penanda aktif berupa
   pil 64 x 32 di belakang ikon. Kelola bukan tab: ia membuka panel, jadi tidak
   pernah berstatus aktif di sini.

   Tombol Catat (FAB persegi membulat) melayang di kanan atas bilah. Ketuk =
   form Catat seperti biasa. Tahan ±0,4 detik = menu cepat (Scan struk, Transfer,
   Pemasukan, Pengeluaran). Menu yang terbuka ditutup dengan ketuk bagian gelap,
   tombol silang, atau Esc. Warna dari `--dock-pill` dan token tema lain; kelasnya
   `.nav-bar` / `.nav-pill` / `.fab-item` ada di index.css (blok "Bilah navigasi HP").
   Kelas `.dock*` lama hanya dipakai Rail (laptop) dan SegTabs.

   Props: { tab, onTab, onAdd, onQuick, onKelola }. `onQuick` menerima
   'scan' | 'transfer' | 'pemasukan' | 'pengeluaran'. */
const QUICK = [
  ['scan', 'Scan struk', 'camera'],
  ['transfer', 'Transfer', 'swap'],
  ['pemasukan', 'Pemasukan', 'arrow-down'],
  ['pengeluaran', 'Pengeluaran', 'arrow-up'],
]
const HOLD_MS = 400

function NavButton({ icon, label, active = false, onClick, itemKey }) {
  return (
    <button type="button" onClick={onClick} data-nav-item={itemKey}
            aria-current={active ? 'page' : undefined}
            className="flex min-w-0 flex-1 cursor-pointer flex-col items-center gap-1 text-[11px] leading-none min-[360px]:text-xs">
      <span className={'nav-pill' + (active ? ' is-on' : '')}><Icon name={icon} size={24} /></span>
      <span className={'max-w-full truncate ' + (active ? 'font-bold text-ink' : 'font-medium text-muted')}>{label}</span>
    </button>
  )
}

export default function Dock({ tab, onTab, onAdd, onQuick, onKelola }) {
  const [open, setOpen] = useState(false)
  const timer = useRef(0)
  const held = useRef(false)
  const stop = () => { clearTimeout(timer.current); timer.current = 0 }
  useEffect(() => stop, [])
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  /* Tahan: pewaktu dimulai saat jari turun dan dibatalkan saat jari naik/keluar.
     Setelah menu terbuka, ketukan yang menyusul saat jari diangkat (`click`)
     diabaikan lewat `held`, supaya tidak langsung membuka form Catat. */
  const down = (e) => {
    if (e.button != null && e.button !== 0) return
    held.current = false
    stop()
    timer.current = window.setTimeout(() => {
      timer.current = 0
      held.current = true
      navigator.vibrate?.(10)
      setOpen(true)
    }, HOLD_MS)
  }
  const click = () => {
    if (held.current) { held.current = false; return }
    if (open) { setOpen(false); return }
    onAdd()
  }
  const pick = (key) => { setOpen(false); onQuick?.(key) }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex flex-col items-end lg:hidden">
      {open && (
        <button type="button" aria-label="Tutup menu catat" tabIndex={-1} onClick={() => setOpen(false)}
                className="pointer-events-auto fixed inset-0 z-10 cursor-default bg-black/35" />
      )}
      <div className="relative z-20 mb-4 mr-4 flex flex-col items-end gap-2.5">
        {open && (
          <div role="menu" aria-label="Catat cepat" className="flex flex-col items-end gap-2.5">
            {QUICK.map(([key, label, icon], i) => (
              <button key={key} type="button" role="menuitem" onClick={() => pick(key)}
                      className="fab-item pointer-events-auto flex h-12 cursor-pointer items-center gap-2.5 rounded-full bg-white py-0 pl-2 pr-[18px] text-[15px] font-semibold text-ink pop-shadow"
                      style={{ animationDelay: `${(QUICK.length - 1 - i) * 28}ms` }}>
                <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-100 text-brand-600"><Icon name={icon} size={18} /></span>
                {label}
              </button>
            ))}
          </div>
        )}
        <button type="button" onPointerDown={down} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
                onClick={click} onContextMenu={(e) => e.preventDefault()}
                onKeyDown={(e) => { if (e.key === 'ArrowUp') { e.preventDefault(); setOpen(true) } }}
                aria-label={open ? 'Tutup menu catat' : 'Catat transaksi'} aria-haspopup="menu" aria-expanded={open}
                className="pointer-events-auto grid h-14 w-14 shrink-0 cursor-pointer select-none place-items-center rounded-2xl bg-brand-500 text-white pop-shadow"
                style={{ touchAction: 'none', WebkitTouchCallout: 'none' }}>
          <span className="grid place-items-center transition-transform duration-200" style={{ transform: open ? 'rotate(45deg)' : 'none' }}>
            <Icon name="plus" size={26} />
          </span>
        </button>
      </div>
      <nav aria-label="Menu utama"
           className="nav-bar pointer-events-auto relative z-0 flex w-full px-2 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        {NAV_ITEMS.map(([key, label, icon]) => (
          <NavButton key={key} itemKey={key} icon={icon} label={label} active={tab === key} onClick={() => onTab(key)} />
        ))}
        <NavButton icon="grid" label="Kelola" onClick={onKelola} />
      </nav>
    </div>
  )
}
