/* Penyaring jenis tujuan di tab Tujuan (HP): Pribadi | Bersama | Tahunan. Satu jenis tampil sekali, jadi
   halaman tidak menumpuk tiga fungsi sekaligus. Bentuknya chip, bukan tab, karena ini saringan di dalam satu
   halaman. */
const ITEMS = [['pribadi', 'Pribadi'], ['bersama', 'Bersama'], ['tahunan', 'Tahunan']]

export default function TujuanChips({ value, onChange }) {
  return (
    <div role="tablist" aria-label="Jenis tujuan" className="mt-4 flex gap-2">
      {ITEMS.map(([key, label]) => {
        const on = key === value
        return (
          <button key={key} type="button" role="tab" aria-selected={on} onClick={() => onChange(key)}
                  className={'h-10 cursor-pointer rounded-full px-4 text-[14px] font-bold '
                    + (on ? 'bg-[var(--chip)] text-brand-600' : 'border border-line bg-[var(--surface)] text-muted')}>
            {label}
          </button>
        )
      })}
    </div>
  )
}
