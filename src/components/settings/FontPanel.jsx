import { useEffect, useRef } from 'react'
import { Row, SliderRow } from '../ui/Controls'
import { FONTS, fontOf } from '../../lib/view/font'
import { FS_MIN, FS_MAX, FS_STEP, FW_MIN, FW_MAX, FW_STEP, fontSizeLabel, fontWeightLabel } from '../../lib/view/typo'

/* Isi pengaturan teks: pratinjau, font (deretan yang digeser ke samping), lalu
   penggeser ukuran dan ketebalan. Dipakai sebagai halaman Font di HP dan sebagai
   kartu langsung di Preferensi laptop; pemanggil membungkusnya dengan `Section`.

   Tiap pilihan font ditulis dengan fontnya sendiri supaya bisa dibandingkan tanpa
   mencoba satu per satu. Memilih langsung memasang font. Bilah gesernya tanpa
   scrollbar (`hide-scroll`); pilihan aktif digulirkan ke tengah saat dibuka. */
export default function FontPanel({ font, onPickFont, fontSize, fontWeight, onSize, onSizeCommit, onWeight, onWeightCommit }) {
  const strip = useRef(null)
  useEffect(() => {
    const box = strip.current
    const on = box?.querySelector('[aria-checked="true"]')
    if (box && on) box.scrollLeft = on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2
  }, [])
  return (
    <>
      <div className="mx-4 mt-4 rounded-2xl bg-[var(--base)] p-4">
        <div className="text-[22px] font-bold leading-tight">Belanja bulan ini</div>
        <div className="mt-1 text-[14px] leading-snug text-muted">Rp1.250.000 tersisa dari anggaran</div>
      </div>
      <Row icon="font" tint="slate" title="Font" value={fontOf(font).label} />
      <div ref={strip} role="radiogroup" aria-label="Font aplikasi" className="hide-scroll flex gap-2 overflow-x-auto px-4 pb-4 pt-1">
        {FONTS.map((f) => {
          const on = font === f.key
          return (
            <button key={f.key} type="button" role="radio" aria-checked={on} onClick={() => onPickFont(f.key)}
                    style={{ fontFamily: f.stack }}
                    className={'h-10 shrink-0 cursor-pointer whitespace-nowrap rounded-full px-4 text-[14px] font-semibold '
                      + (on ? 'bg-brand-500 text-white' : 'bg-[var(--base)]')}>
              {f.label}
            </button>
          )
        })}
      </div>
      <SliderRow icon="text-size" tint="slate" title="Ukuran font" value={fontSizeLabel(fontSize)}
                 current={fontSize} min={FS_MIN} max={FS_MAX} step={FS_STEP} minLabel="A" maxLabel="A"
                 onChange={onSize} onCommit={onSizeCommit} />
      <SliderRow icon="text-bold" tint="slate" title="Ketebalan font" value={fontWeightLabel(fontWeight)}
                 current={fontWeight} min={FW_MIN} max={FW_MAX} step={FW_STEP} minLabel="A" maxLabel="A"
                 onChange={onWeight} onCommit={onWeightCommit} />
    </>
  )
}
