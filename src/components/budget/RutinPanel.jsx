import Icon from '../ui/Icon'
import { KCARD, KROW } from '../layout/KelolaHead'
import { rupiah } from '../../lib/util/format'
import { cadenceLabel, daysLeft, dueBlock, whenLabel } from '../../lib/finance/recurring'
import NaikHarga from './NaikHarga'

const MAX = 5
const MAX_COMPACT = 3

/* Segmen Rutin di Rencana: daftar hidup yang dilihat rutin. Tagihan berulang (lima jadwal terdekat; daftar
   lengkap, tambah, dan ubah ada di lembar Transaksi berulang) dan pintu ke Arus ke depan. Langganan yang
   tagihannya naik tampil di atas. Semua aksi dijalankan Rencana lewat properti `on…`.
   `compact` (HP, di bawah Anggaran): kartu "Akan datang" berisi tiga jadwal terdekat, tanpa pintu Arus ke
   depan karena Anggaran sudah punya kartu Perkiraan akhir siklus yang membukanya. */
export default function RutinPanel({ recurring = [], categories = [], naik = [], compact = false, onOpenList, onOpenItem, onAdd, onArus }) {
  const max = compact ? MAX_COMPACT : MAX
  const catName = Object.fromEntries(categories.map((c) => [c.id, c.name]))
  const title = (r) => r.note || catName[r.category_id] || (r.kind === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran')
  const active = recurring.filter((r) => r.active)
    .sort((x, y) => String(x.next_due ?? '9999').localeCompare(String(y.next_due ?? '9999')))
  return (
    <div className="mt-4 flex flex-col gap-3">
      <NaikHarga items={naik} onOpen={onOpenItem} />

      <section aria-label={compact ? 'Akan datang' : 'Tagihan berulang'} className={KCARD + ' overflow-hidden'}>
        <div className="flex items-center justify-between gap-3 px-4 pt-3">
          <h2 className="m-0 text-[16px] font-extrabold">{compact ? 'Akan datang' : 'Tagihan berulang'}</h2>
          <button type="button" onClick={onOpenList} className="min-h-11 cursor-pointer px-1 text-[14px] font-bold text-brand-600">Kelola</button>
        </div>
        {active.length === 0 ? (
          <div className="px-4 pb-4 pt-1">
            <p className="m-0 text-[13.5px] text-muted">Belum ada jadwal. Tagihan, langganan, atau gaji yang datang rutin bisa dicatat otomatis.</p>
            <button type="button" onClick={onAdd}
                    className="mt-3 h-11 cursor-pointer rounded-full border border-line bg-[var(--surface)] px-5 text-[14px] font-bold text-ink">
              + Tambah jadwal
            </button>
          </div>
        ) : (
          <div className="pb-1">
            {active.slice(0, max).map((r) => {
              const income = r.kind === 'pemasukan'
              const n = r.next_due ? daysLeft(r.next_due) : null
              const soon = n != null && n <= 1
              const b = n != null ? dueBlock(r.next_due) : { day: String(r.day_of_month), mon: 'TGL' }
              return (
                <button key={r.id} type="button" onClick={() => onOpenItem(r.id)}
                        className={KROW + ' !min-h-[68px] cursor-pointer !py-3'}>
                  <span className={'flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-[14px] leading-none '
                    + (soon ? 'bg-[var(--chip)] text-brand-600' : 'bg-[var(--inset)] text-ink')}>
                    <span className="text-[17px] font-bold tabular-nums">{b.day}</span>
                    <span className="mt-0.5 text-[10.5px] font-semibold tracking-wide opacity-70">{b.mon}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15.5px] font-semibold">{title(r)}</span>
                    <span className={'mt-0.5 block truncate text-[12.5px] ' + (soon ? 'font-semibold text-brand-600' : 'text-muted')}>
                      {n != null ? whenLabel(n) : cadenceLabel(r)}
                    </span>
                  </span>
                  <span className={'shrink-0 text-[15px] font-bold tabular-nums ' + (income ? 'text-brand-600' : '')}>
                    {(income ? '+' : '-') + rupiah(r.amount)}
                  </span>
                </button>
              )
            })}
            {active.length > max && (
              <button type="button" onClick={onOpenList}
                      className="flex min-h-12 w-full cursor-pointer items-center justify-center text-[14px] font-bold text-brand-600">
                Lihat semua ({active.length})
              </button>
            )}
          </div>
        )}
      </section>

      {!compact && (
      <button type="button" onClick={onArus}
              className={KCARD + ' flex min-h-[68px] w-full cursor-pointer items-center gap-3 px-4 py-3 text-left'}>
        <span className="min-w-0 flex-1">
          <span className="block text-[15.5px] font-semibold">Arus ke depan</span>
          <span className="mt-0.5 block text-[12.5px] text-muted">Perkiraan uangmu sampai akhir siklus</span>
        </span>
        <Icon name="chevron-right" size={14} className="shrink-0 text-muted" />
      </button>
      )}
    </div>
  )
}
