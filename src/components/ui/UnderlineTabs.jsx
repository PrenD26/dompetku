/* Tab teks dengan garis di bawah tab aktif (gaya tab One UI). Tidak ada pil yang bergeser,
   jadi aman ditempel (`sticky`) lewat `className`.
   Prop: items [{ key, label, count? }], value, onChange(key), label (nama grup untuk pembaca layar). */
export default function UnderlineTabs({ items, value, onChange, label, className = '' }) {
  return (
    <div role="tablist" aria-label={label} className={'flex gap-7 border-b border-line bg-[var(--base)] px-2 ' + className}>
      {items.map((it) => {
        const on = it.key === value
        return (
          <button key={it.key} type="button" role="tab" aria-selected={on} onClick={() => onChange(it.key)}
                  className={'relative cursor-pointer py-3 text-[14.5px] font-bold ' + (on ? 'text-ink' : 'text-muted')}>
            {it.label}
            {it.count > 0 && (
              <span className="ml-1.5 rounded-full bg-[var(--chip)] px-[7px] py-px text-[11px] font-extrabold text-brand-600">{it.count}</span>
            )}
            {on && <span aria-hidden="true" className="absolute inset-x-0 -bottom-px h-[3px] rounded-t-full bg-brand-500" />}
          </button>
        )
      })}
    </div>
  )
}
