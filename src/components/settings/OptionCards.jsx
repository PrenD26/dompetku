/* Kartu pilihan bersisian dengan pratinjau gambar, dipakai lembar Navigasi dan Animasi di Preferensi
   (pola yang sama dengan WidgetStyleCards dan ThemeCards): tiap kartu berisi pratinjau, label,
   dan penanda garis tepi. `previews` = { [key]: Komponen } yang menggambar pratinjaunya.

   `descIn`:
   - 'card'  : keterangan tiap pilihan tampil di bawah labelnya (cocok untuk 2 kartu).
   - 'below' : kartu hanya berisi label; keterangan pilihan yang terpilih tampil satu baris di
               bawah deretan kartu (cocok untuk 3 kartu yang sempit). */
export default function OptionCards({ label, options, value, onPick, previews, cols = 2, descIn = 'card' }) {
  const chosen = options.find((o) => o.key === value)
  return (
    <>
      <div role="radiogroup" aria-label={label}
           className={'grid gap-2.5 ' + (cols === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
        {options.map((o) => {
          const on = value === o.key
          const Preview = previews[o.key]
          return (
            <button key={o.key} type="button" role="radio" aria-checked={on} onClick={() => onPick(o.key)}
                    className="flex min-w-0 cursor-pointer flex-col items-stretch gap-2 rounded-xl text-center">
              <span aria-hidden="true" className="relative isolate block h-[104px] overflow-hidden rounded-[20px]">
                <Preview />
                {/* Garis tepi digambar DI DALAM kartu dan di atas pratinjau, bukan cincin di luarnya, supaya
                    tidak terpotong di kiri/kanan oleh induk atau isi pratinjau. */}
                <span className={'pointer-events-none absolute inset-0 z-10 rounded-[20px] ring-inset transition-shadow '
                  + (on ? 'ring-[3px] ring-brand-500' : 'ring-1 ring-line')} />
              </span>
              <span className={'text-[15px] ' + (on ? 'font-semibold text-brand-600' : 'text-muted')}>{o.label}</span>
              {descIn === 'card' && o.desc && (
                <span className="-mt-1 text-[12px] leading-snug text-muted">{o.desc}</span>
              )}
            </button>
          )
        })}
      </div>
      {descIn === 'below' && chosen?.desc && (
        <p aria-live="polite" className="mx-2 mb-0 mt-3 text-center text-[12.5px] leading-snug text-muted">{chosen.desc}</p>
      )}
    </>
  )
}
