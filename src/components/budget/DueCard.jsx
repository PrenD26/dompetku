import { rupiah } from '../../lib/util/format'
import { card } from '../../lib/view/ui'
import Icon from '../ui/Icon'
import { EYEBROW, Monogram } from '../ui/PanelParts'

/* Kartu "Jatuh tempo" di Ringkasan. Latar tinted tetap `bg-white` dengan garis
   aksen tipis: `bg-[#F4F8FE]` yang lama hanya benar di mode terang (di gelap
   jadi kotak biru pucat). */

/* "2026-11-05" → "5 Nov". String ISO dari database dipecah manual — `new
   Date('2026-11-05')` dibaca sebagai UTC dan bisa mundur sehari di Indonesia. */
const dueLabel = (iso) => {
  const [y, m, d] = String(iso ?? '').split('-').map(Number)
  if (!y || !m || !d) return iso || ''
  return new Date(y, m - 1, d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
}

const isOverdue = (iso) => {
  if (!iso) return false
  const [y, m, d] = String(iso).split('-').map(Number)
  const due = new Date(y, m - 1, d)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return due < today
}

const daysDiff = (iso) => {
  if (!iso) return null
  const [y, m, d] = String(iso).split('-').map(Number)
  const due = new Date(y, m - 1, d)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  due.setHours(0, 0, 0, 0)
  const diff = Math.floor((today - due) / (1000 * 60 * 60 * 24))
  return diff
}

const action = 'flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-3 text-[12.5px] font-bold text-brand-600'
const quiet = 'flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-xl px-3 text-[12.5px] font-bold text-muted'

export default function DueCard({ items = [], debts = [], catName = {}, catIcon = {}, onConfirm, onSkip, onPayDebt }) {
  const all = [
    ...items.map(r => ({ type: 'recurring', data: r })),
    ...debts.map(d => ({ type: 'debt', data: d }))
  ]
  if (all.length === 0) return null
  return (
    <section className={card + ' mt-4 border-brand-300'}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className={EYEBROW}>Jatuh tempo</div>
          <h2 className="m-0 text-base font-extrabold">Perlu dicatat</h2>
        </div>
        <span className="shrink-0 rounded-full bg-brand-100 px-2.5 py-1 text-[11px] font-extrabold text-brand-600">
          {all.length} item
        </span>
      </div>

      {all.map((entry) => {
        if (entry.type === 'recurring') {
          const r = entry.data
          const name = catName[r.category_id]
          const income = r.kind === 'pemasukan'
          return (
            <div key={'r-' + r.id} className="mt-3 border-t border-line pt-3">
              <div className="flex items-start gap-3">
                <Monogram name={name || (income ? 'Pemasukan' : 'Pengeluaran')}
                          icon={catIcon[r.category_id]} iconSize={14} size="h-9 w-9" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold">
                    {r.note || name || (income ? 'Pemasukan' : 'Pengeluaran')}
                  </div>
                  <div className="mt-0.5 truncate text-[11.5px] text-muted">
                    {dueLabel(r.next_due)} · {r.mode === 'otomatis' ? 'Otomatis' : 'Ingatkan'}
                  </div>
                </div>
                <b className={'shrink-0 whitespace-nowrap text-sm ' + (income ? 'text-pos' : 'text-neg')}>
                  {income ? '+ ' : '- '}{rupiah(r.amount)}
                </b>
              </div>

              {r.last_error && (
                <p className="mt-2 flex items-start gap-1.5 text-[11.5px] text-neg">
                  <Icon name="alert" size={12} className="mt-0.5 shrink-0" />
                  <span>Pencatatan otomatis gagal: {r.last_error}. Dicoba lagi besok malam.</span>
                </p>
              )}

              <div className="mt-2 flex items-center gap-2">
                <button type="button" className={action} onClick={() => onConfirm?.(r)}>
                  <Icon name="check" size={12} />Catat sekarang
                </button>
                <button type="button" className={quiet} onClick={() => onSkip?.(r)}>Lewati</button>
              </div>
            </div>
          )
        } else {
          const d = entry.data
          const isPiutang = d.type === 'piutang'
          const overdue = isOverdue(d.due_date)
          const diff = daysDiff(d.due_date)
          return (
            <div key={'d-' + d.id} className="mt-3 border-t border-line pt-3">
              <div className="flex items-start gap-3">
                <Monogram name={d.contact_name || (isPiutang ? 'Piutang' : 'Hutang')} size="h-9 w-9" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold">
                    {isPiutang ? 'Tagih' : 'Bayar ke'} {d.contact_name || '-'}
                  </div>
                  <div className="mt-0.5 truncate text-[11.5px] text-muted">
                    {d.due_date ? dueLabel(d.due_date) : 'Tanpa jatuh tempo'}
                    {overdue && diff !== null && <span className="text-neg"> • Terlambat {Math.abs(diff)} hari</span>}
                    {!overdue && diff === 0 && <span className="text-neg"> • Hari ini</span>}
                  </div>
                </div>
                <b className={'shrink-0 whitespace-nowrap text-sm ' + (isPiutang ? 'text-pos' : 'text-neg')}>
                  {isPiutang ? '+ ' : '- '}{rupiah(d.remaining)}
                </b>
              </div>

              <div className="mt-2 flex items-center gap-2">
                <button type="button" className={action} onClick={() => onPayDebt?.(d)}>
                  <Icon name="check" size={12} />Catat pelunasan
                </button>
              </div>
            </div>
          )
        }
      })}
    </section>
  )
}
