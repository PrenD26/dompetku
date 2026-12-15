import { rupiah } from '../../lib/util/format'
import ProgressBar from '../ui/ProgressBar'
import Icon from '../ui/Icon'
import { CatTile, KROW } from '../layout/KelolaHead'

/* Satu baris anggaran terpakai: nama + persen di kanan, bilah progres, lalu
   terpakai / batas dan sisa di kanan bawahnya. Dipakai menu Rencana (tiga baris
   teratas) dan daftar lengkap "Semua kategori" supaya keduanya selalu sama.

   `large` mengikuti ukuran huruf halaman Rencana; daftar lengkap memakai ukuran
   biasa. Barisnya selalu tombol: keduanya membuka lembar ubah batas. */

const toneOf = (pct) =>
  pct >= 100
    ? { bar: 'pfill-bad', text: 'text-neg' }
    : pct >= 80
      ? { bar: 'pfill-warn', text: 'text-[var(--amber)]' }
      : { bar: '', text: 'text-muted' }

export default function BudgetRow({ row, onClick, chevron = false, large = false }) {
  const { name, icon, limit, used, pct } = row
  const lv = toneOf(pct)
  const left = limit - used
  const nameCls = large ? 'text-[17px] font-bold' : 'text-[15.5px] font-semibold'

  return (
    <button type="button" onClick={onClick} className={KROW + ' cursor-pointer !items-center'}
            aria-label={`${name}, terpakai ${rupiah(used)} dari batas ${rupiah(limit)}. Ketuk untuk ubah batas`}>
      <CatTile name={name} icon={icon} size={large ? 40 : 42} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className={'min-w-0 truncate ' + nameCls}>{name}</span>
          <span className={'shrink-0 text-[12.5px] font-bold tabular-nums ' + lv.text}>{Math.round(pct)}%</span>
        </span>
        <span className="mt-1.5 block"><ProgressBar thin value={Math.min(100, pct)} tone={lv.bar} /></span>
        <span className="mt-1 flex items-baseline justify-between gap-2 text-[12.5px] tabular-nums">
          <span className="min-w-0 truncate text-muted">
            {rupiah(used)} / {rupiah(limit)}
            {row.carry ? ` · ${row.carry > 0 ? '+' : '−'}${rupiah(Math.abs(row.carry))} bawaan` : ''}
          </span>
          <span className={'shrink-0 whitespace-nowrap font-bold ' + (left >= 0 ? '' : 'text-neg')}>
            {left >= 0 ? `Sisa ${rupiah(left)}` : `Lewat ${rupiah(-left)}`}
          </span>
        </span>
      </span>
      {chevron && <Icon name="chevron-right" size={12} className="shrink-0 text-muted" />}
    </button>
  )
}
