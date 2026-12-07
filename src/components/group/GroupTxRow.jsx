import IconTile from '../ui/IconTile'
import Avatar from '../ui/Avatar'
import { rupiah } from '../../lib/util/format'
import { timeLabel } from '../../lib/util/dates'

export default function GroupTxRow({ t, who, onOpen }) {
  const isIn = t.kind === 'pemasukan'
  const wd = t.kind === 'penarikan'
  const nm = who?.full_name ?? 'Anggota'
    const leave = t.category === 'Penarikan member keluar'
  const title = wd ? (leave ? `Penarikan dana: ${nm} keluar` : `${nm} menarik dana`) : t.note || t.category || (isIn ? 'Setoran' : 'Pengeluaran')
  const sub = [timeLabel(t.occurred_time), nm, !wd && t.note ? t.category : null].filter(Boolean).join(' · ')
  const inner = (
    <>
      <div className="flex min-w-0 items-center gap-3">
        <IconTile soft icon={isIn ? 'arrow-down' : 'arrow-up'} tint={isIn ? 'green' : 'red'} size={44} />
        <div className="min-w-0">
          <div className="truncate text-sm font-bold">{title}</div>
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <Avatar p={who} size={16} />
            <span className="truncate">{sub}</span>
          </div>
        </div>
      </div>
      <b className={'whitespace-nowrap text-sm ' + (isIn ? 'text-pos' : 'text-neg')}>{isIn ? '+ ' : '- '}{rupiah(t.amount)}</b>
    </>
  )
  const cls = 'flex w-full items-center justify-between gap-3 border-t border-line py-3 text-left'
  if (!onOpen) return <div className={cls}>{inner}</div>
  return <button type="button" onClick={() => onOpen(t)} className={cls + ' cursor-pointer hover:bg-brand-100/50'}>{inner}</button>
}