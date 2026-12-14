import IconTile from '../ui/IconTile'
import { rupiah } from '../../lib/util/format'
import { timeLabel } from '../../lib/util/dates'

/* Baris riwayat tabungan bersama: rata tanpa garis pemisah (redesain "clean"). */
export default function GroupTxRow({ t, who, onOpen }) {
  const isIn = t.kind === 'pemasukan'
  const wd = t.kind === 'penarikan'
  const nm = who?.full_name ?? 'Anggota'
  const leave = t.category === 'Penarikan member keluar'
  const title = wd ? (leave ? `Penarikan dana: ${nm} keluar` : `${nm} menarik dana`) : t.note || t.category || (isIn ? 'Setoran' : 'Pengeluaran')
  const sub = [nm, timeLabel(t.occurred_time), !wd && t.note ? t.category : null].filter(Boolean).join(' · ')
  const inner = (
    <>
      <div className="flex min-w-0 items-center gap-3">
        <IconTile soft icon={isIn ? 'arrow-down' : 'arrow-up'} tint={isIn ? 'green' : 'red'} size={40} />
        <div className="min-w-0">
          <div className="truncate text-sm font-bold">{title}</div>
          <div className="truncate text-xs text-muted">{sub}</div>
        </div>
      </div>
      <b className={'whitespace-nowrap text-sm ' + (isIn ? 'text-pos' : 'text-neg')}>{isIn ? '+ ' : '- '}{rupiah(t.amount)}</b>
    </>
  )
  const cls = 'flex w-full items-center justify-between gap-3 py-2 text-left'
  if (!onOpen) return <div className={cls}>{inner}</div>
  return <button type="button" onClick={() => onOpen(t)} className={cls + ' cursor-pointer'}>{inner}</button>
}
