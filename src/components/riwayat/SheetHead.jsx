import Icon from '../ui/Icon'

export default function SheetHead({ title, sub, onClose, action = null }) {
  return (
    <div className="flex items-start justify-between gap-3 p-4 pb-2">
      <div className="min-w-0">
        <div className="truncate text-[20px] font-extrabold leading-tight">{title}</div>
        {sub && <div className="mt-0.5 text-[12.5px] text-muted">{sub}</div>}
      </div>
      {action && (
        <button type="button" onClick={action.onClick} className="ml-auto h-9 shrink-0 cursor-pointer rounded-full px-3 text-[13px] font-bold text-brand-600">
          {action.label}
        </button>
      )}
      <button aria-label="Tutup" onClick={onClose}
              className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--chip2)] text-muted">
        <Icon name="x" size={16} />
      </button>
    </div>
  )
}
