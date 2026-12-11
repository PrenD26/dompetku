import { AnimatePresence, motion } from 'motion/react'
import Icon from '../ui/Icon'
import { maskedRupiah } from '../../lib/util/format'
import { COLLAPSE } from '../../lib/view/motion'
import { useGerak } from '../../lib/view/smooth'

/* Kelompok yang bisa dibuka-tutup di rincian Total Kekayaan.

   Tertutup: satu baris berisi logo-logo kecil yang bertumpuk, nama kelompok,
   jumlah isi, dan subtotalnya — dari situ pengguna sudah tahu isinya tanpa
   menggulir. Terbuka: baris-barisnya (`WealthRow`) muncul di bawahnya.
   Nominal lewat `maskedRupiah()`, jadi ikut tersamar oleh tombol mata di hero. */
const MAX_PREVIEW = 3

export default function WealthGroup({ id, label, count, total, previews = [], open, onToggle, children }) {
  const extra = previews.length - MAX_PREVIEW
  /* `Mati`: tinggi tidak boleh dianimasikan sama sekali (MotionConfig hanya
     mematikan transform/layout, bukan tinggi). */
  const settle = useGerak() === 'mati'
  return (
    <div>
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={id}
              className="flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-[var(--chip2)]">
        {!open && (
          <span aria-hidden="true" className="flex shrink-0 items-center">
            {previews.slice(0, MAX_PREVIEW).map((node, k) => (
              <span key={k} className="-ml-2 rounded-[32%] ring-2 ring-[var(--surface)] first:ml-0">{node}</span>
            ))}
            {extra > 0 && (
              <span className="-ml-2 grid h-6 min-w-6 place-items-center rounded-full bg-[var(--chip)] px-1 text-[10px] font-extrabold text-brand-600 ring-2 ring-[var(--surface)]">+{extra}</span>
            )}
          </span>
        )}
        <span className="min-w-0 flex-1 truncate">
          <b className="text-[14px] font-bold">{label}</b>
          <span className="text-[12px] text-muted"> {'\u00B7'} {count}</span>
        </span>
        <b className="shrink-0 text-right text-[13.5px] tabular-nums">{maskedRupiah(total)}</b>
        <Icon name="chevron-down" size={18} className={'shrink-0 text-muted transition-transform ' + (open ? 'rotate-180' : '')} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div id={id} key="body"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={settle ? { duration: 0 } : COLLAPSE}
                      className="overflow-hidden [&>*+*]:border-t [&>*+*]:border-line">
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function WealthRow({ mark, name, sub, amount }) {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <span className="shrink-0">{mark}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold">{name}</span>
        {sub && <span className="block truncate text-[11.5px] text-muted">{sub}</span>}
      </span>
      <b className="shrink-0 text-right text-[13.5px] tabular-nums">{maskedRupiah(amount)}</b>
    </div>
  )
}

/* Satu wallet berkantong (induk + kantongnya) di rincian Total Kekayaan: satu baris yang bisa dibuka untuk
   melihat Utama dan tiap kantong. Nominal tetap lewat `maskedRupiah()`. */
export function WealthPocket({ id, mark, name, sub, amount, open, onToggle, children }) {
  const settle = useGerak() === 'mati'
  return (
    <div>
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={id}
              className="flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[var(--chip2)]">
        <span className="shrink-0">{mark}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-semibold">{name}</span>
          {sub && <span className="block truncate text-[11.5px] text-muted">{sub}</span>}
        </span>
        <b className="shrink-0 text-right text-[13.5px] tabular-nums">{maskedRupiah(amount)}</b>
        <Icon name="chevron-down" size={16} className={'shrink-0 text-muted transition-transform ' + (open ? 'rotate-180' : '')} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div id={id} key="body"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={settle ? { duration: 0 } : COLLAPSE}
                      className="overflow-hidden bg-[var(--inset)] pl-5 [&>*+*]:border-t [&>*+*]:border-line">
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
