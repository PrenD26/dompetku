import { rupiah } from '../../lib/util/format'
import { dueAmount, dueOf, installmentOn } from '../../lib/finance/debts'
import Icon from '../ui/Icon'

/* Bagian "Hari ini" di Ringkasan: tiap tagihan jatuh tempo (transaksi berulang atau hutang/piutang)
   jadi satu pita kuning lembut (gaya One UI, docs/redesign-ringkasan.md): ikon bulat, judul, keterangan,
   dan tombol kapsul gelap di kanan. Perilakunya tidak berubah: tidak bisa disembunyikan, selalu paling atas.
   Pembungkusnya (jarak antar pita) ada di Dashboard. */

/* "2026-11-05" -> "5 Nov". String ISO dipecah manual: `new Date('2026-11-05')` dibaca UTC dan
   bisa mundur sehari di Indonesia. */
const parts = (iso) => {
  const [y, m, d] = String(iso ?? '').split('-').map(Number)
  return y && m && d ? new Date(y, m - 1, d) : null
}
const dueLabel = (iso) => parts(iso)?.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) ?? (iso || '')

/* Selisih hari (hari ini - jatuh tempo): > 0 terlambat, 0 hari ini. */
const daysLate = (iso) => {
  const due = parts(iso)
  if (!due) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.round((today - due) / 86400000)
}

const ribbon = 'wgt wgt-warn flex items-center gap-3 !rounded-[24px] !px-3.5 !py-3'
const capsule = 'min-h-11 shrink-0 cursor-pointer rounded-full bg-[var(--ink)] px-4 text-[13px] font-bold text-[var(--surface)]'
const quiet = 'min-h-11 shrink-0 cursor-pointer rounded-full px-2 text-[12.5px] font-bold text-muted'

function Ribbon({ title, sub, note, children }) {
  return (
    <div className={ribbon}>
      <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--surface)] text-[var(--amber)]">
        <Icon name="alert" size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="line-clamp-2 text-[14px] font-bold leading-snug">{title}</div>
        <div className="truncate text-[12.5px] font-medium text-muted">{sub}</div>
        {note}
      </div>
      {children}
    </div>
  )
}

export default function DueCard({ items = [], debts = [], catName = {}, onConfirm, onSkip, onPayDebt }) {
  if (items.length + debts.length === 0) return null
  return (
    <>
      {items.map((r) => {
        const name = catName[r.category_id]
        const income = r.kind === 'pemasukan'
        const title = r.note || name || (income ? 'Pemasukan' : 'Pengeluaran')
        return (
          <Ribbon key={'r-' + r.id} title={title}
                  sub={`${dueLabel(r.next_due)} · ${income ? '+ ' : ''}${rupiah(r.amount)} · ${r.mode === 'otomatis' ? 'Otomatis' : 'Ingatkan'}`}
                  note={r.last_error && (
                    <div className="mt-0.5 text-[11.5px] font-semibold text-neg">Gagal otomatis: {r.last_error}. Dicoba lagi besok malam.</div>
                  )}>
            <button type="button" className={quiet} onClick={() => onSkip?.(r)}>Lewati</button>
            <button type="button" className={capsule} onClick={() => onConfirm?.(r)}>Catat</button>
          </Ribbon>
        )
      })}
      {debts.map((d) => {
        const piutang = d.type === 'piutang'
        const dueDay = dueOf(d)
        const late = daysLate(dueDay)
        const cicil = installmentOn(d)
        const when = !dueDay ? 'Tanpa jatuh tempo' : late > 0 ? `Terlambat ${late} hari` : late === 0 ? (cicil ? 'Cicilan hari ini' : 'Jatuh tempo hari ini') : dueLabel(dueDay)
        return (
          <Ribbon key={'d-' + d.id} title={`${piutang ? 'Tagih' : 'Bayar ke'} ${d.contact_name || '-'}`}
                  sub={`${when} · ${rupiah(dueAmount(d))}`}>
            <button type="button" className={capsule} onClick={() => onPayDebt?.(d)}>{cicil ? 'Bayar cicilan' : 'Lunasi'}</button>
          </Ribbon>
        )
      })}
    </>
  )
}
