import Icon from '../ui/Icon'

/* Potongan tampilan lembar investasi (tambah, beli/jual, ubah). Gayanya sama dengan lembar Anggaran dan Tujuan:
   judul di kiri, angka besar di tengah, isian dalam kotak membulat, tombol menempel di dasar. Tanpa state. */

export const BOX = 'mt-3 rounded-[24px] bg-[var(--inset)] '
const CIRCLE = 'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--inset)] text-ink'

export function SheetHead({ title, subtitle, onClose, children }) {
  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1">
        <h2 className="m-0 truncate text-[22px] font-extrabold">{title}</h2>
        {subtitle && <p className="m-0 truncate text-[13px] text-muted">{subtitle}</p>}
      </div>
      {children}
      <button type="button" className={CIRCLE} onClick={onClose} aria-label="Tutup">
        <Icon name="x" size={16} />
      </button>
    </div>
  )
}

/* Angka besar di tengah. Tanpa `onChange` = hasil hitung (tidak bisa diketik). */
export function Hero({ id, label, value, onChange, children }) {
  const size = value.length > 11 ? 34 : 46
  const style = { fontSize: size, lineHeight: 1.1 }
  return (
    <div className="pb-1 pt-4 text-center">
      <label htmlFor={id} className="block text-[13px] text-muted">{label}</label>
      <div className="flex items-baseline justify-center gap-1.5 tabular-nums">
        <span className="text-[20px] text-muted">Rp</span>
        {onChange ? (
          <span className="inline-grid font-extrabold tracking-tight" style={style}>
            <span aria-hidden="true" className="invisible whitespace-pre [grid-area:1/1]">{value || '0'}</span>
            <input id={id} inputMode="numeric" autoComplete="off" placeholder="0" size={1} value={value} style={{ fontSize: 'inherit' }}
                   onChange={(e) => onChange(e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 13))}
                   className="w-0 min-w-full bg-transparent p-0 text-center text-ink outline-none [grid-area:1/1] placeholder:text-muted" />
          </span>
        ) : (
          <output id={id} className={'font-extrabold tracking-tight ' + (value ? 'text-ink' : 'text-muted')} style={style}>{value || '0'}</output>
        )}
      </div>
      {children}
    </div>
  )
}

/* Pilihan sejajar. `items`: [{ key, label, on, onClick }]. `inBox` = duduk di dalam kotak abu. */
export function Chips({ items, inBox = true, label }) {
  return (
    <div role="group" aria-label={label} className="flex gap-1.5">
      {items.map((c) => (
        <button key={c.key} type="button" aria-pressed={c.on} onClick={c.onClick}
                className={'h-11 min-w-0 flex-1 cursor-pointer truncate rounded-full px-0.5 text-[12.5px] font-bold '
                  + (c.on ? 'bg-brand-500 text-white' : inBox ? 'bg-[var(--surface)] text-ink' : 'bg-[var(--chip)] text-brand-600')}>
          {c.label}
        </button>
      ))}
    </div>
  )
}

/* Jumlah dengan tombol − / +. Nilainya (isian atau tombol) datang dari pemanggil; tanpa `onStep` tombolnya hilang. */
export function Stepper({ label, onStep, children }) {
  const btn = 'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-[22px] leading-none '
  return (
    <div className="flex items-center gap-2.5">
      <div className="min-w-0 flex-1">
        <span className="block text-[12.5px] text-muted">{label}</span>
        {children}
      </div>
      {onStep && (
        <>
          <button type="button" aria-label={`Kurangi ${label.toLowerCase()}`} onClick={() => onStep(-1)}
                  className={btn + 'bg-[var(--surface)] text-brand-600'}>−</button>
          <button type="button" aria-label={`Tambah ${label.toLowerCase()}`} onClick={() => onStep(1)}
                  className={btn + 'bg-brand-500 text-white'}>+</button>
        </>
      )}
    </div>
  )
}

/* Langkah tombol − / + menurut jenis aset. Kripto pecahan bebas, jadi tanpa tombol. */
export const QTY_STEP = { saham: 1, emas: 0.5, reksadana: 100 }

/* Jumlah berikutnya sebagai teks isian ("2,5"). Kosong bila habis; `max` membatasi saat menjual. */
export function stepQty(text, delta, max = Infinity) {
  const now = Number(String(text).trim().replace(',', '.')) || 0
  const next = Math.min(max, Math.max(0, Math.round((now + delta) * 1e4) / 1e4))
  return next > 0 ? String(next).replace('.', ',') : ''
}

/* Kaki lembar yang menempel di dasar, menutup jarak dalam lembar (p-5) supaya isi tidak mengintip di bawahnya. */
export function SheetFoot({ children }) {
  return (
    <div data-sheet-foot="" className="sticky -bottom-5 z-10 -mx-5 -mb-5 mt-3 px-5 pb-5 pt-3"
         style={{ background: 'linear-gradient(to top, var(--surface) 82%, transparent)' }}>
      {children}
    </div>
  )
}
