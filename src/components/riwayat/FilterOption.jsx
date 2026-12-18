import Icon from '../ui/Icon'

/* Satu baris pilihan di lembar filter: terpilih = latar chip + centang. */
export default function FilterOption({ label, sel, onClick, lead = null, count = null }) {
  return (
    <button type="button" aria-pressed={sel} onClick={onClick}
            className={'flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-2xl px-3 text-left text-[15px] font-semibold '
              + (sel ? 'bg-[var(--chip)] text-brand-600' : 'text-ink')}>
      {lead}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {sel ? <Icon name="check" size={18} /> : count != null && <span className="text-[12.5px] font-medium text-muted">{count}</span>}
    </button>
  )
}
