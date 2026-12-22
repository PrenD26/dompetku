import { Fragment, useEffect, useId, useRef, useState } from 'react'
import { SliderRow } from '../ui/Controls'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import Collapse from '../ui/Collapse'
import { FONTS, fontOf } from '../../lib/view/font'
import { FS_MIN, FS_MAX, FS_STEP, FW_MIN, FW_MAX, FW_STEP, fontSizeLabel, fontWeightLabel } from '../../lib/view/typo'

/* Isi pengaturan teks: pratinjau, font (dropdown), lalu penggeser ukuran dan ketebalan.
   Dipakai sebagai halaman Font di HP dan sebagai kartu langsung di Preferensi laptop;
   pemanggil membungkusnya dengan `Section`.

   Dropdown: baris "Font" yang membuka daftar turun di bawahnya (dilipat dengan `Collapse`,
   bukan pop-up melayang, karena `Section` memotong isi yang keluar dari kartunya). Tiap pilihan
   ditulis dengan fontnya sendiri supaya bisa dibandingkan tanpa mencoba satu per satu; font tulisan
   tangan dikelompokkan terpisah. Memilih langsung memasang font dan menutup daftar. Pilihan aktif
   digulirkan ke tengah daftar saat dibuka. Esc menutup. */
const SEP = '[&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-4 '
  + '[&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 '
  + '[&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line'

function FontSelect({ font, onPickFont }) {
  const [open, setOpen] = useState(false)
  const list = useRef(null)
  const id = useId()
  const cur = fontOf(font)
  const firstScript = FONTS.findIndex((f) => f.script)

  useEffect(() => {
    if (!open) return
    const box = list.current
    const on = box?.querySelector('[aria-selected="true"]')
    if (box && on) box.scrollTop = on.offsetTop - (box.clientHeight - on.offsetHeight) / 2
  }, [open])

  return (
    <div onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false) } }}>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-controls={id}
              onClick={() => setOpen((o) => !o)}
              className={'relative flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left ' + SEP}>
        <IconTile icon="font" tint="slate" size={34} />
        <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">Font</span>
        <span className="min-w-0 max-w-[55%] shrink truncate text-[14px] text-muted" style={{ fontFamily: cur.stack }}>{cur.label}</span>
        <Icon name="chevron-down" size={16} className={'shrink-0 text-muted opacity-70 transition-transform duration-200 ' + (open ? 'rotate-180' : '')} />
      </button>
      <Collapse open={open} id={id}>
        <div ref={list} role="listbox" aria-label="Font aplikasi"
             className="relative max-h-[304px] overflow-y-auto overscroll-contain border-t border-line bg-[var(--base)] p-2">
          {FONTS.map((f, i) => {
            const on = cur.key === f.key
            return (
              <div key={f.key}>
                {i === firstScript && (
                  <div className="mx-3 mb-1 mt-3 text-[12px] font-semibold text-muted">Tulisan tangan</div>
                )}
                <button type="button" role="option" aria-selected={on}
                        onClick={() => { onPickFont(f.key); setOpen(false) }}
                        style={{ fontFamily: f.stack }}
                        className={'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-[16px] '
                          + (on ? 'bg-[var(--chip)] font-bold text-brand-600' : 'font-semibold hover:bg-[var(--chip2)]')}>
                  <span className="min-w-0 flex-1 truncate">{f.label}</span>
                  <span aria-hidden="true" className="grid h-5 w-5 shrink-0 place-items-center text-brand-600">
                    {on && <Icon name="check" size={18} />}
                  </span>
                </button>
              </div>
            )
          })}
        </div>
      </Collapse>
    </div>
  )
}

/* Lembar Font di HP: semua pilihan terlihat sekaligus dalam dua kolom. */
function FontGrid({ font, onPickFont }) {
  const cur = fontOf(font).key
  const firstScript = FONTS.findIndex((f) => f.script)
  return (
    <div role="radiogroup" aria-label="Font aplikasi" className="grid grid-cols-2 gap-2 px-4 py-3">
      {FONTS.map((f, i) => (
        <Fragment key={f.key}>
          {i === firstScript && <div className="col-span-2 mx-1 mt-2 text-[12px] font-semibold text-muted">Tulisan tangan</div>}
          <button type="button" role="radio" aria-checked={cur === f.key} onClick={() => onPickFont(f.key)}
                  style={{ fontFamily: f.stack }}
                  className={'min-h-12 min-w-0 cursor-pointer truncate rounded-2xl px-2 text-[15px] '
                    + (cur === f.key ? 'bg-[var(--chip)] font-bold text-brand-600' : 'bg-[var(--base)] font-semibold')}>
            {f.label}
          </button>
        </Fragment>
      ))}
    </div>
  )
}

export default function FontPanel({ grid = false, font, onPickFont, fontSize, fontWeight, onSize, onSizeCommit, onWeight, onWeightCommit }) {
  return (
    <>
      <div className="mx-4 mt-4 mb-1 rounded-2xl bg-[var(--base)] p-4">
        <div className="text-[22px] font-bold leading-tight">Belanja bulan ini</div>
        <div className="mt-1 text-[14px] leading-snug text-muted">Rp1.250.000 tersisa dari anggaran</div>
      </div>
      {grid ? <FontGrid font={font} onPickFont={onPickFont} /> : <FontSelect font={font} onPickFont={onPickFont} />}
      <SliderRow icon="text-size" tint="slate" title="Ukuran font" value={fontSizeLabel(fontSize)}
                 current={fontSize} min={FS_MIN} max={FS_MAX} step={FS_STEP} dots={5} minLabel="A" maxLabel="A"
                 onChange={onSize} onCommit={onSizeCommit} />
      <SliderRow icon="text-bold" tint="slate" title="Ketebalan font" value={fontWeightLabel(fontWeight)}
                 current={fontWeight} min={FW_MIN} max={FW_MAX} step={FW_STEP} dots={5} minLabel="A" maxLabel="A"
                 onChange={onWeight} onCommit={onWeightCommit} />
    </>
  )
}
