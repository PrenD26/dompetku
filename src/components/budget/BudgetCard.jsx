import { rupiah } from '../../lib/util/format'
import { card, pillBtn } from '../../lib/view/ui'
import ProgressBar from '../ui/ProgressBar'
import Icon from '../ui/Icon'
import Ring from './BudgetRing'
import { EYEBROW } from '../ui/PanelParts'
import { CatTile } from '../layout/KelolaHead'

/* Kartu "Anggaran" di Ringkasan, gaya One UI (selaras dengan halaman Anggaran):
   cincin persentase + terpakai/batas, kapsul "Aman sampai gajian" (merah bila
   total lewat), dua kategori teratas sebagai baris tanpa kotak, lalu baris
   "Lihat semua". Pengaturan per kategori ada di halaman Anggaran, jadi tombol
   teks "Atur" diganti chevron bulat; chevron dan "Lihat semua" sama-sama
   memanggil `onEdit` (membuka halaman Anggaran). Hanya keduanya yang bisa
   diketuk — bukan seluruh kartu — supaya tidak bentrok dengan geser tab.
   Bila belum ada anggaran, kartu ini menampilkan kondisi kosong sendiri
   (`BudgetEmpty`), jadi pemanggil tidak perlu memeriksanya. */

const tone = (pct) =>
  pct >= 100
    ? { bar: 'pfill-bad', text: 'text-neg' }
    : pct >= 80
      ? { bar: 'pfill-warn', text: 'text-[var(--amber)]' }
      : { bar: '', text: 'text-muted' }

const iconBtn = 'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-2xl border border-line bg-white text-muted'
const chevBtn = 'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--chip)] text-brand-600'

export function BudgetEmpty({ onEdit, embedded = false }) {
  return (
    <section className={embedded ? '' : card + ' mt-4'}>
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--chip)] text-brand-600">
          <Icon name="wallet" size={18} />
        </span>
        <div className="min-w-0">
          <h2 className="m-0 text-[15px] font-extrabold">Belum ada anggaran</h2>
          <p className="m-0 text-[12.5px] text-muted">Batasi pengeluaran per kategori</p>
        </div>
      </div>
      <button type="button" className={pillBtn + ' mt-4 w-full'} onClick={onEdit}>
        <Icon name="plus" size={13} />Tambah anggaran
      </button>
    </section>
  )
}

export default function BudgetCard({ budgets, spent, categories, onEdit, visible = true, onToggle, cycle = null, safe = null, embedded = false }) {
  const catName = Object.fromEntries(categories.map((c) => [c.id, c.name]))
  const catIcon = Object.fromEntries(categories.map((c) => [c.id, c.icon]))
  const rows = budgets
    .map((b) => {
      const limit = Number(b.amount)
      const used = spent[b.category_id] ?? 0
      if (limit <= 0) return null
      return { id: b.category_id, name: catName[b.category_id] ?? 'Kategori', limit, used, pct: limit > 0 ? (used / limit) * 100 : 0 }
    })
    .filter(Boolean)
    .sort((a, b) => b.pct - a.pct)

  const active = rows.filter((r) => r.used > 0 || r.pct >= 70)
  const list = active.length > 0 ? active.slice(0, 2) : rows.slice(0, 2)

  if (rows.length === 0)
    return onEdit ? <BudgetEmpty onEdit={onEdit} embedded={embedded} /> : null

  const totalLimit = rows.reduce((s, r) => s + r.limit, 0)
  const totalUsed = rows.reduce((s, r) => s + r.used, 0)
  const totalPct = totalLimit ? (totalUsed / totalLimit) * 100 : 0

  /* Di dalam kartu bertab (`embedded`), sembunyikan/tampilkan ditangani tab —
     jadi jangan render tombol lipat, dan wadahnya bukan kartu lagi. */
  if (!visible && !embedded)
    return (
      <button type="button" onClick={onToggle}
              className="mt-4 flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-card border border-line bg-white px-5 py-3 text-left">
        <span className="min-w-0">
          <span className={EYEBROW}>{cycle?.day > 1 ? 'Siklus gajian' : 'Anggaran'}</span>
          <span className="block truncate text-sm font-bold">
            {rupiah(totalUsed)} dari {rupiah(totalLimit)}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1 text-[12.5px] font-bold text-brand-600">
          Tampilkan<Icon name="chevron-down" size={12} />
        </span>
      </button>
    )

  return (
    <section className={embedded ? '' : card + ' mt-4'}>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="m-0 truncate text-base font-extrabold">Anggaran</h2>
          <div className="truncate text-[12px] text-muted">
            {cycle?.day > 1 ? `Siklus gajian · ${cycle.label}` : 'Bulan ini'}
          </div>
        </div>
        {onEdit && (
          <button type="button" className={chevBtn} onClick={onEdit} aria-label="Buka halaman Anggaran">
            <Icon name="chevron-right" size={14} />
          </button>
        )}
        {!embedded && (
          <button type="button" className={iconBtn} onClick={onToggle} aria-label="Sembunyikan anggaran">
            <Icon name="chevron-up" size={14} />
          </button>
        )}
      </div>

      <div className="mt-3 flex items-center gap-4">
        <Ring pct={totalPct} size={80} />
        <div className="min-w-0">
          <div className="text-[12px] text-muted">Terpakai</div>
          <div className="truncate text-[20px] font-extrabold leading-tight tabular-nums">{rupiah(totalUsed)}</div>
          <div className="truncate text-[12px] text-muted tabular-nums">dari {rupiah(totalLimit)}</div>
        </div>
      </div>

      {safe && (safe.over
        ? (
          <div className="mt-3 rounded-2xl bg-[var(--alert-bg)] px-3 py-2.5 text-[13px] font-bold text-neg">
            Anggaran siklus ini lewat {rupiah(-safe.left)}
          </div>
        )
        : (
          <div className="mt-3 rounded-2xl bg-[var(--chip)] px-3 py-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="min-w-0 truncate text-[12.5px] font-bold text-brand-600">Aman sampai gajian</span>
              <span className="shrink-0 text-[15px] font-extrabold tabular-nums">
                {rupiah(safe.perDay)} <span className="text-[11px] font-bold text-brand-600">/hari</span>
              </span>
            </div>
            <div className="mt-0.5 truncate text-[12px] text-muted">
              Sisa {rupiah(safe.left)} · sampai {safe.until}
            </div>
          </div>
        )
      )}

      <div className="mt-2">
        {list.map((r, i) => {
          const lv = tone(r.pct)
          const left = r.limit - r.used
          return (
            <div key={r.id} className={'flex items-center gap-2.5 py-3 ' + (i === 0 ? 'mt-1 ' : '') + 'border-t border-line'}>
              <CatTile name={r.name} icon={catIcon[r.id]} size={38} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate text-[14px] font-semibold">{r.name}</span>
                  <span className={'shrink-0 text-[12px] font-bold tabular-nums ' + lv.text}>{Math.round(r.pct)}%</span>
                </div>
                <div className="mt-1.5"><ProgressBar value={Math.min(100, r.pct)} tone={lv.bar} thin /></div>
                <div className="mt-1 flex items-baseline justify-between gap-2 text-[12px] tabular-nums">
                  <span className="min-w-0 truncate text-muted">{rupiah(r.used)} / {rupiah(r.limit)}</span>
                  <span className={'shrink-0 whitespace-nowrap font-bold ' + (left >= 0 ? '' : 'text-neg')}>
                    {left >= 0 ? `Sisa ${rupiah(left)}` : `Lewat ${rupiah(-left)}`}
                  </span>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {onEdit && rows.length > list.length && (
        <button type="button" onClick={onEdit}
                className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-1 border-t border-line text-[13.5px] font-bold text-brand-600">
          Lihat semua {rows.length} kategori<Icon name="chevron-right" size={12} />
        </button>
      )}
    </section>
  )
}
