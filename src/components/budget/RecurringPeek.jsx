import { rupiah } from '../../lib/util/format'
import { cadenceLabel, daysLeft, dueBlock, whenLabel } from '../../lib/finance/recurring'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import { KCARD, KROW } from '../layout/KelolaHead'
import { LabelAction, SeeAll } from './PlanHome'

/* Blok "Berulang" di halaman Anggaran: tiga transaksi berulang aktif yang paling dekat jatuh tempo (blok
   tanggal, judul, kapan, nominal), plus "Lihat semua" yang membuka modal Transaksi berulang. Bila belum ada
   yang aktif, satu baris ajakan ke modal yang sama. Menggantikan baris di "Lainnya". */
const word = (kind) => (kind === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran')

export default function RecurringPeek({ items = [], categories = [], onOpen }) {
  const catName = Object.fromEntries(categories.map((c) => [c.id, c.name]))
  const title = (r) => r.note || catName[r.category_id] || word(r.kind)
  const active = items.filter((r) => r.active)
  const next = active.filter((r) => r.next_due)
    .sort((x, y) => String(x.next_due).localeCompare(String(y.next_due)))
    .slice(0, 3)

  if (next.length === 0) {
    return (
      <>
        <div className="mb-2 mt-5 px-2 text-[13px] font-semibold text-muted">Berulang</div>
        <div className={KCARD}>
          <button type="button" onClick={() => onOpen(items.length ? 'list' : 'add')} className={KROW + ' cursor-pointer'}>
            <IconTile soft tint="teal" icon="av-repeat" size={40} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[16px] font-semibold">Transaksi berulang</span>
              <span className="mt-0.5 block truncate text-[13px] text-muted">Langganan, tagihan, atau gaji</span>
            </span>
            <Icon name="chevron-right" size={16} className="shrink-0 text-muted" />
          </button>
        </div>
      </>
    )
  }

  return (
    <>
      <LabelAction actionLabel="Tambah jadwal" onAction={() => onOpen('add')}>Berulang</LabelAction>
      <div className={KCARD}>
        {next.map((r) => {
          const income = r.kind === 'pemasukan'
          const n = daysLeft(r.next_due)
          const soon = n != null && n <= 1
          const b = dueBlock(r.next_due)
          return (
            <button key={r.id} type="button" onClick={() => onOpen(r.id)} className={KROW + ' cursor-pointer !min-h-[68px] !py-3'}>
              <span className={'flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-[14px] leading-none '
                + (soon ? 'bg-[var(--chip)] text-brand-600' : 'bg-[var(--inset)] text-ink')}>
                <span className="text-[17px] font-bold tabular-nums">{b.day}</span>
                <span className="mt-0.5 text-[10.5px] font-semibold tracking-wide opacity-70">{b.mon}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15.5px] font-semibold">{title(r)}</span>
                <span className="mt-0.5 block truncate text-[12.5px] text-muted">
                  <span className={soon ? 'font-semibold text-brand-600' : ''}>{whenLabel(n)}</span>{' · '}{cadenceLabel(r)}
                </span>
              </span>
              <b className={'shrink-0 text-[15px] tabular-nums ' + (income ? 'text-pos' : 'text-neg')}>
                {(income ? '+' : '-') + rupiah(r.amount)}
              </b>
            </button>
          )
        })}
        <SeeAll onClick={() => onOpen('list')}>Lihat semua {items.length} jadwal</SeeAll>
      </div>
    </>
  )
}
