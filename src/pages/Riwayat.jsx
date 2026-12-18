import { pillBtn } from '../lib/view/ui'
import EmptyState from '../components/ui/EmptyState'
import { useEffect, useMemo, useRef, useState } from 'react'
import { rupiah } from '../lib/util/format'
import { btn, card } from '../lib/view/ui'
import { toast } from '../lib/view/toast'
import {
  activeFilterCount, applyFilters, categoryLines, categoryTrend, detailItems,
  groupWithTotals, totalsOf,
} from '../lib/finance/riwayat'
import MoneyInput from '../components/ui/MoneyInput'
import { monthlySummary, categorySummary } from '../lib/data/local'
import Icon, { hasIcon } from '../components/ui/Icon'
import IconTile from '../components/ui/IconTile'
import { emojiOf } from '../lib/finance/kategoriEmoji'
import WalletMark from '../components/wallet/WalletMark'
import TxRow from '../components/transaction/TxRow'
import { BulkBar, BulkNote, BulkTop, useBulkSelect } from '../components/transaction/BulkSelect'
import Modal from '../components/ui/Modal'
import CalendarPicker from '../components/ui/CalendarPicker'
import DateField from '../components/ui/DateField'
import SegTabs from '../components/ui/SegTabs'
import { Switch } from '../components/ui/Controls'
import Reveal from '../components/ui/Reveal'
import { useViewLayer } from '../lib/view/history'
import { topMover, withChange } from '../lib/finance/kategori'
import { LINE_REST, LINE_STYLES } from '../components/budget/CategoryLines'
import { useHeldPanel } from '../lib/view/panel'
import { newestFirst } from '../lib/util/dates'
import { kelompokMap, walletLabels } from '../lib/finance/walletInduk'
import { DESK_COL, DESK_SPLIT } from '../components/layout/Desktop'
const ymd = (d) => d.toLocaleDateString('en-CA')
const monthOf = (d) => ymd(d).slice(0, 7) + '-01'
const shift = (m, n) => {
  const [y, mo] = m.split('-').map(Number)
  return ymd(new Date(y, mo - 1 + n, 1))
}
const monthsBetween = (a, b) => {
  const [y1, m1] = a.split('-').map(Number)
  const [y2, m2] = b.split('-').map(Number)
  return (y2 - y1) * 12 + (m2 - m1)
}
const label = (m, opts = { month: 'long', year: 'numeric' }) => {
  const [y, mo] = m.split('-').map(Number)
  return new Date(y, mo - 1, 1).toLocaleDateString('id-ID', opts)
}
const signed = (n) => (n > 0 ? '+ ' : n < 0 ? '- ' : '') + rupiah(Math.abs(n))
const tone = (n) => (n > 0 ? 'text-pos' : n < 0 ? 'text-neg' : 'text-muted')
const short = (n) => {
  const a = Math.abs(n)
  const s = a >= 1e9 ? (a / 1e9).toFixed(1).replace('.', ',') + ' M'
    : a >= 1e6 ? (a / 1e6).toFixed(1).replace('.', ',') + ' jt'
    : a >= 1e3 ? Math.round(a / 1e3) + ' rb' : String(a)
  return (n < 0 ? '-' : '') + s
}
/* Angka ringkas: 4,26 jt / 1,2 M / 850 rb. */
const compact = (n) => {
  const a = Math.abs(n)
  const f = (v) => v.toFixed(2).replace('.', ',').replace(/,?0+$/, '')
  return a >= 1e9 ? f(a / 1e9) + ' M' : a >= 1e6 ? f(a / 1e6) + ' jt' : a >= 1e3 ? Math.round(a / 1e3) + ' rb' : String(a)
}
const RANGES = [['6', '6 bln'], ['12', '12 bln'], ['all', 'Semua']]
const KINDS = [['semua', 'Semua jenis'], ['pemasukan', 'Pemasukan'], ['pengeluaran', 'Pengeluaran'], ['transfer', 'Transfer'], ['investasi', 'Investasi']]
const KIND_LABEL = Object.fromEntries(KINDS)
const FILTER_TITLE = { jenis: 'Jenis transaksi', kat: 'Kategori', wallet: 'Wallet', tgl: 'Tanggal', nom: 'Nominal' }
/* Pilihan cepat Nominal: [teks, minimal, maksimal]. */
const NOM_PRESETS = [['Di bawah Rp50 rb', '', '50000'], ['Rp50 rb – Rp500 rb', '50000', '500000'], ['Di atas Rp500 rb', '500000', '']]
/* Segmen kontrol: permukaan `.dock-seg` (token --dock-*, lihat index.css) +
   pil aktif aksen tipis seperti `.dock-indicator`. Bukan aksen solid. */
const segBtn = 'grid h-10 w-10 cursor-pointer place-items-center rounded-full bg-[var(--chip2)] text-brand-600 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40'
/* Gaya One UI 9: kontrol berbentuk kapsul, kartu bulat, lembar bawah dengan
   judul besar. Warna hanya dari token aksen (`--chip`, `brand-*`); font tetap. */
const roundBtn = 'grid h-[50px] w-[50px] shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-white text-brand-600'
const sheetRow = 'flex w-full cursor-pointer items-center gap-3.5 border-t border-line py-3.5 text-left first:border-t-0 disabled:cursor-not-allowed disabled:opacity-50'
const sheetIcon = 'grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--chip)] text-brand-600'
function SheetHead({ title, sub, onClose, action = null }) {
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
/* Satu baris pilihan di lembar filter: terpilih = latar chip + centang. */
function FilterOption({ label, sel, onClick, lead = null, count = null }) {
  return (
    <button type="button" aria-pressed={sel} onClick={onClick}
            className={'flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-2xl px-3 text-left text-[15px] font-semibold '
              + (sel ? 'bg-[var(--chip)] text-brand-600' : 'text-ink')}>
      {lead}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {sel ? <Icon name="check" size={18} /> : count != null && <span className="text-[12.5px] font-medium text-muted">{count}</span>}
    </button>
  )
}
const dayLabel = (d) => {
  if (d === ymd(new Date())) return 'Hari ini'
  if (d === ymd(new Date(Date.now() - 86400000))) return 'Kemarin'
  const [y, m, x] = d.split('-').map(Number)
  const opt = y === new Date().getFullYear() ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long', year: 'numeric' }
  return new Date(y, m - 1, x).toLocaleDateString('id-ID', opt)
}
/* Penanda perubahan satu kategori terhadap bulan lalu. Warna mengikuti makna
   (pengeluaran naik = merah, pemasukan naik = hijau) dan selalu disertai teks
   + panah, jadi tidak bergantung pada warna saja. 'same'/null tidak digambar. */
function ChangeChip({ change, k }) {
  if (!change || change.type === 'same' || change.type === null) return null
  if (change.type === 'new') {
    return <span className="shrink-0 rounded-full bg-[var(--chip)] px-2 py-[1px] text-[11.5px] font-bold text-brand-600">Baru</span>
  }
  const up = change.type === 'up'
  const good = k === 'pengeluaran' ? !up : up
  return (
    <span className={'inline-flex shrink-0 items-center gap-0.5 text-[12px] font-bold tabular-nums ' + (good ? 'text-pos' : 'text-neg')}>
      <Icon name={up ? 'trend-up' : 'trend-down'} size={11} />
      {change.pct}%
      <span className="sr-only">{up ? ' naik' : ' turun'} dari bulan lalu</span>
    </span>
  )
}

/* Kartu "Per kategori" di tab Analisis: grafik multi-garis (lima kategori
   terbesar + "Lainnya") dan daftar bulan terpilih yang sekaligus jadi legenda
   garisnya. Ketuk baris = sorot garisnya; ketuk lagi = buka rincian kategori.
   Di scope modul, BUKAN di dalam `Riwayat`: komponen yang dideklarasikan di
   dalam render punya identitas baru setiap render, jadi React me-remount
   seluruh kartu tiap ganti bulan/filter. */
/* Daftar item SegTabs dibuat sekali di scope modul: kalau dibuat di dalam render, identitas
   array-nya berubah tiap render dan efek pengukuran pil (ResizeObserver) ikut dibongkar-pasang. */
const CAT_KIND_ITEMS = [{ key: 'pengeluaran', label: 'Keluar' }, { key: 'pemasukan', label: 'Masuk' }]
/* Donat total per kategori. Irisnya memakai warna garis kategori (LINE_STYLES) supaya
   sama dengan legenda lama; nama, persen, dan nominal tetap ada di daftar di bawahnya,
   jadi warna bukan satu-satunya petunjuk. */
const DONUT_R = 78
const DONUT_C = 2 * Math.PI * DONUT_R
function Donut({ slices, total, label, ariaLabel }) {
  const sum = slices.reduce((t, x) => t + x.value, 0)
  let at = 0
  return (
    <div className="relative mx-auto h-[200px] w-[200px]">
      <svg viewBox="0 0 200 200" width="200" height="200" role="img" aria-label={ariaLabel} className="block">
        <g fill="none" strokeWidth="20" transform="rotate(-90 100 100)">
          <circle cx="100" cy="100" r={DONUT_R} style={{ stroke: 'var(--chip)' }} />
          {sum > 0 && slices.map((x) => {
            const len = (x.value / sum) * DONUT_C
            const el = (
              <circle key={x.key} cx="100" cy="100" r={DONUT_R} stroke={x.color}
                      strokeDasharray={`${Math.max(len - (slices.length > 1 ? 3 : 0), 0.01)} ${DONUT_C}`}
                      strokeDashoffset={-at} />
            )
            at += len
            return el
          })}
        </g>
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <div className="text-[12px] font-semibold text-muted">{label}</div>
        <div className="text-[20px] font-extrabold tabular-nums">Rp {compact(total)}</div>
      </div>
    </div>
  )
}
/* Langkah sumbu nilai grafik garis: 1/2/3/5 × 10^n terkecil yang membuat nilai tertinggi
   muat dalam paling banyak empat selang, jadi label kanan selalu angka bulat (500 rb, 1 jt, 3 jt). */
function niceStep(max) {
  const base = 10 ** Math.floor(Math.log10(Math.max(max, 1) / 4))
  for (const m of [1, 2, 3, 5, 10]) if (Math.ceil(max / (m * base)) <= 4) return m * base
  return 10 * base
}
/* Grafik garis Masuk dan keluar: dua garis per bulan, sumbu nilai di kanan, bulan terpilih
   disorot kapsul tipis + dua titik. Garis digambar dalam viewBox 0-100 yang direntangkan
   (`non-scaling-stroke` menjaga tebal garis); titik dan label berupa elemen HTML supaya
   tidak ikut melar. Tiap bulan = satu tombol transparan selebar kolomnya. */
function FlowChart({ rows, month, colFmt, onPick }) {
  const n = rows.length
  const max = Math.max(0, ...rows.flatMap((r) => [Number(r.income), Number(r.expense)]))
  const step = niceStep(max)
  const parts = Math.max(2, Math.ceil(max / step))
  const top = parts * step
  const y = (v) => 100 - (Number(v) / top) * 100
  const x = (i) => ((i + 0.5) / n) * 100
  const line = (key) => rows.map((r, i) => `${x(i)},${y(r[key])}`).join(' ')
  const sel = rows.findIndex((r) => r.month === month)
  const dense = n > 18
  const every = n <= 8 ? 1 : Math.ceil(n / 6)
  const cols = { gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }
  const ticks = Array.from({ length: parts + 1 }, (_, i) => i * step)
  return (
    <div className="mt-3 flex items-start gap-2">
      <div className="min-w-0 flex-1" role="group" aria-label={`Grafik masuk dan keluar per bulan, skala 0 sampai ${compact(top)} rupiah`}>
        <div className="relative h-[150px]">
          {ticks.map((t, i) => (
            <div key={t} aria-hidden="true" className="absolute inset-x-0 border-t border-line" style={{ top: `${100 - (i / parts) * 100}%` }} />
          ))}
          {sel >= 0 && (
            <div aria-hidden="true" className={'absolute inset-y-0 bg-[var(--chip)] ' + (dense ? 'rounded-sm' : 'rounded-2xl')}
                 style={{ left: `${(sel / n) * 100}%`, width: `${100 / n}%` }} />
          )}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible">
            <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth={dense ? 2 : 3} vectorEffect="non-scaling-stroke">
              <polyline points={line('income')} stroke="var(--color-brand-500)" vectorEffect="non-scaling-stroke" />
              <polyline points={line('expense')} stroke="var(--neg)" vectorEffect="non-scaling-stroke" />
            </g>
          </svg>
          {sel >= 0 && ['income', 'expense'].map((k) => (
            <span key={k} aria-hidden="true"
                  className={'absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white ' + (k === 'income' ? 'bg-brand-500' : 'bg-neg')}
                  style={{ left: `${x(sel)}%`, top: `${y(rows[sel][k])}%` }} />
          ))}
          <div className="absolute inset-0 grid" style={cols}>
            {rows.map((r) => (
              <button key={r.month} type="button" aria-haspopup="dialog" aria-current={r.month === month ? 'true' : undefined}
                      aria-label={`Lihat transaksi ${label(r.month)} · masuk ${rupiah(Number(r.income))}, keluar ${rupiah(Number(r.expense))}`}
                      onClick={() => onPick(r.month)}
                      className="cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400" />
            ))}
          </div>
        </div>
        <div className="mt-1.5 grid" style={cols} aria-hidden="true">
          {rows.map((r, i) => (
            <span key={r.month} className={'flex min-w-0 justify-center text-[10.5px] ' + (i === sel ? 'font-bold text-ink' : 'text-muted')}>
              {(n - 1 - i) % every === 0 && <span className="whitespace-nowrap">{label(r.month, colFmt)}</span>}
            </span>
          ))}
        </div>
      </div>
      <div className="relative h-[150px] w-11 shrink-0" aria-hidden="true">
        {ticks.map((t, i) => (
          <span key={t} className="absolute right-0 -translate-y-1/2 text-[11px] tabular-nums text-muted" style={{ top: `${100 - (i / parts) * 100}%` }}>
            {t === 0 ? '0' : compact(t)}
          </span>
        ))}
      </div>
    </div>
  )
}
function CategoryCard({ kind, lines, month, total, prev, prevMap = {}, catName = {}, onKind, onPick, onAll }) {
  const { months, series } = lines
  const sel = months.indexOf(month)
  const at = sel >= 0 ? sel : months.length - 1
  const styled = series.map((sr, i) => ({
    ...sr,
    name: sr.rest ? 'Lainnya' : (catName[sr.key] ?? 'Tanpa kategori'),
    style: sr.rest ? LINE_REST : LINE_STYLES[i % LINE_STYLES.length],
  }))
  const cur = styled.map((sr) => ({ ...sr, total: sr.values[at] ?? 0 }))
  /* Penanda naik/turun hanya untuk kategori sungguhan; "Lainnya" gabungan
     beberapa kategori, jadi tidak punya pembanding sendiri. */
  const main = withChange(cur.filter((r) => !r.rest).sort((a, b) => b.total - a.total), prevMap, prev ?? 0)
  const rows = [...main, ...cur.filter((r) => r.rest)]
  const mover = topMover(main)
  const delta = total - (prev ?? 0)
  const up = delta > 0
  /* Warna mengikuti makna, bukan arah panah: pengeluaran naik = merah. */
  const good = kind === 'pengeluaran' ? delta < 0 : delta > 0
  const noun = kind === 'pengeluaran' ? 'keluar' : 'masuk'
  const sumRows = rows.reduce((t, r) => t + r.total, 0)
  const slices = rows.filter((r) => r.total > 0).map((r) => ({ key: r.key, color: r.style.color, value: r.total }))
  return (
    <section className={card}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 text-[22px] font-extrabold leading-tight">Per kategori</h2>
        <SegTabs fill={false} className="shrink-0" role="group" label="Jenis statistik" value={kind} onChange={onKind}
                 itemClass="h-8 text-[13px]" items={CAT_KIND_ITEMS} />
      </div>
      {series.length === 0 || sumRows === 0 ? (
        <p className="m-0 mt-4 text-sm text-muted">Belum ada data untuk ditampilkan.</p>
      ) : (
        <>
          <Donut slices={slices} total={total} label={'Total ' + noun}
                 ariaLabel={`${label(month)}, total ${noun} per kategori: `
                   + rows.map((r) => `${r.name} ${total > 0 ? Math.round((r.total / total) * 100) : 0} persen`).join(', ')} />
          <div className="mt-4 flex justify-center" data-cat-total>
            {prev > 0 && (delta === 0 ? (
              <span className="rounded-full bg-[var(--chip2)] px-3.5 py-2 text-[13px] font-semibold text-muted">Sama dengan bulan lalu</span>
            ) : (
              <span className={'inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-bold ' + (good ? 'bg-[var(--ok-bg)] text-pos' : 'bg-[var(--alert-bg)] text-neg')}>
                <Icon name={up ? 'trend-up' : 'trend-down'} size={12} />
                {Math.abs((delta / prev) * 100).toFixed(1).replace('.', ',')}% {up ? 'naik' : 'turun'} dari bulan lalu
              </span>
            ))}
          </div>
          <div className="mt-4 border-t border-line">
            {rows.map((r, i) => {
              const pct = total > 0 ? Math.round((r.total / total) * 100) : 0
              const body = (
                <>
                  <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full" style={{ background: r.style.color }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-bold leading-tight">{r.name}</span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted">
                      <span className="tabular-nums">{pct}%</span>
                      {r.rest ? <span>· {r.count} kategori</span> : <ChangeChip change={r.change} k={kind} />}
                    </span>
                  </span>
                  <b className="shrink-0 text-[15px] tabular-nums">{rupiah(r.total)}</b>
                </>
              )
              const cls = 'flex w-full items-center gap-3.5 py-3.5 text-left ' + (i > 0 ? 'border-t border-line' : '')
              /* Baris kategori sungguhan membuka rincian transaksinya; "Lainnya" gabungan, jadi tidak. */
              return r.rest
                ? <div key={r.key} className={cls}>{body}</div>
                : (
                  <button key={r.key} type="button" className={cls + ' cursor-pointer'}
                          onClick={() => onPick({ kind, category_id: r.category_id, name: r.name })}>
                    {body}
                  </button>
                )
            })}
          </div>
          {mover && (
            <p className="m-0 mt-1.5 border-t border-line pt-3 text-[12px] leading-snug text-muted">
              {mover.change.type === 'new'
                ? <>Baru bulan ini: <b className="text-ink">{mover.name}</b> {rupiah(mover.total)}</>
                : <><b className="text-ink">{mover.name}</b> paling berubah: {mover.change.type === 'up' ? 'naik' : 'turun'} {rupiah(Math.abs(mover.change.diff))} dari bulan lalu</>}
            </p>
          )}
          <button type="button" onClick={onAll}
                  className="mt-1 flex min-h-12 w-full cursor-pointer items-center justify-between border-t border-line text-[14px] font-bold text-brand-600 lg:hidden">
            Lihat semua transaksi bulan ini
            <Icon name="chevron-right" size={18} />
          </button>
        </>
      )}
    </section>
  )
}

export default function Riwayat({
 onEdit, onBulkDelete, onBulkCategory, onDuplicate, onSelecting, liveGroup = 0,categories, wallets, investments, trades, txs, openings, liveSaldo, liveInvest, userName, userEmail, focusTxs = null,
}) {
  const current = monthOf(new Date())
  const [range, setRange] = useState('6')
  const [month, setMonth] = useState(current)
  const [kind, setKind] = useState('semua')
  const [catFilter, setCatFilter] = useState('')
  const [sec, setSec] = useState('transaksi')
  const [pdfOpen, setPdfOpen] = useState(false)
  const [filterOpen, setFilterOpen] = useState('') // '' | 'jenis' | 'kat' | 'wallet' | 'tgl' | 'nom'
   const [dayFilter, setDayFilter] = useState(null)
   const [catQuery, setCatQuery] = useState('')
   const [customOpen, setCustomOpen] = useState(false)
   const [calOpen, setCalOpen] = useState(false)

const [pdfBusy, setPdfBusy] = useState(false)
   const [countInv, setCountInv] = useState(() => localStorage.getItem('avara:inv:count') !== 'off')
   const [catDetail, setCatDetail] = useState(null) // { kind, category_id, name }
   const [akind, setAkind] = useState('pengeluaran') // jenis di kartu "Per kategori" (tab Analisis)
   const [monthDetail, setMonthDetail] = useState(null) // 'YYYY-MM-01' saat rincian bulan dari grafik Tren terbuka
   /* Filter lanjutan (lembar filter) + rentang tanggal
      melebarkan daftar ke semua bulan. */
   const [walletFilter, setWalletFilter] = useState('')
   const [dateFrom, setDateFrom] = useState('')
   const [dateTo, setDateTo] = useState('')
   const [minAmt, setMinAmt] = useState('')
   const [maxAmt, setMaxAmt] = useState('')

  /* Kalender, rincian kategori, lembar filter, unduhan PDF, dan pemilih
     unduhan adalah modal di halaman ini: back menutupnya, bukan keluar
     dari tab Riwayat. */
  const closeOverlay = () => {
    setCalOpen(false); setCatDetail(null); setMonthDetail(null); setFilterOpen(''); setPdfOpen(false)
  }
  useViewLayer(calOpen || !!catDetail || !!monthDetail || filterOpen || pdfOpen, closeOverlay)

  /* Modal di halaman ini ditahan sebentar saat ditutup supaya
     `anim-swipe-out` sempat tergambar (lihat lib/panel.js). Nilainya digabung
     jadi satu karena hanya satu yang boleh terbuka; `detail` ikut dibawa agar
     rincian kategori tetap bisa dirender selama animasi tutup. */
  const overlay = catDetail ? { type: 'cat', detail: catDetail }
    : monthDetail ? { type: 'month', month: monthDetail }
    : pdfOpen ? { type: 'pdf' }
      : filterOpen ? { type: 'filter', which: filterOpen }
        : calOpen ? { type: 'cal' } : null
  const sheet = useHeldPanel(overlay)

  const earliest = useMemo(() => {
    let min = null
    for (const t of txs) if (!min || t.occurred_on < min) min = t.occurred_on
    for (const t of trades) if (!min || t.occurred_on < min) min = t.occurred_on
    return min
  }, [txs, trades])
  const allMonths = earliest ? Math.min(60, monthsBetween(earliest.slice(0, 7) + '-01', current) + 1) : 1
  const n = range === 'all' ? allMonths : Number(range)

    const summary = useMemo(() => monthlySummary(txs, n, trades, countInv), [txs, n, trades, countInv])
   const cats = useMemo(() => categorySummary(txs, month, trades, countInv), [txs, month, trades, countInv])
  /* Garis per kategori memakai rentang yang sama dengan grafik lain, tapi
     diperlebar bila bulan terpilih lebih lama darinya, supaya penandanya
     selalu ada dan angka di daftar sama dengan yang digambar. */
  const lineN = Math.min(60, Math.max(n, monthsBetween(month, current) + 1))
  const lines = useMemo(
    () => categoryLines({ txs, trades, kind: akind, endMonth: current, n: lineN, includeInv: countInv }),
    [txs, trades, akind, current, lineN, countInv]
  )
  const monthEnd = shift(month, 1)
  const monthTxs = useMemo(
    () => txs.filter((t) => t.occurred_on >= month && t.occurred_on < monthEnd),
    [txs, month, monthEnd]
  )
   const dayCount = useMemo(() => {
     const m = {}
     for (const t of txs) m[t.occurred_on] = (m[t.occurred_on] ?? 0) + 1
     for (const t of trades) m[t.occurred_on] = (m[t.occurred_on] ?? 0) + 1
     return m
   }, [txs, trades])

     const catName = { ...Object.fromEntries(categories.map((c) => [c.id, c.name])), __inv_beli: 'Investasi (beli)', __inv_jual: 'Investasi (jual)' }
  const catIcon = Object.fromEntries(categories.map((c) => [c.id, c.icon]))
  const walletName = walletLabels(wallets)
  const kelompok = kelompokMap(wallets)
  const invName = Object.fromEntries(investments.map((i) => [i.id, i.name]))
  const sum = (k) => cats.filter((c) => c.kind === k).reduce((s, c) => s + Number(c.total), 0)
  const income = sum('pemasukan')
  const expense = sum('pengeluaran')
  const net = income - expense
  /* Bulan lalu untuk baris pembanding di kartu kategori. Dihitung dari data
     transaksi yang sama (`categorySummary`), bukan dari ringkasan grafik —
     ringkasan grafik selalu berakhir di bulan berjalan. */
  const prevCats = useMemo(
    () => categorySummary(txs, shift(month, -1), trades, countInv),
    [txs, month, trades, countInv]
  )
  const prevSum = (k) => prevCats.filter((c) => c.kind === k).reduce((s, c) => s + Number(c.total), 0)
  /* Bulan lalu per kategori ({ id: total }) untuk penanda naik/turun di tiap baris. */
  const prevMap = (k) =>
    Object.fromEntries(prevCats.filter((c) => c.kind === k).map((c) => [String(c.category_id ?? ''), Number(c.total)]))

  // Grafik pemasukan/pengeluaran
  const colFmt = range === '6' ? { month: 'short' } : { month: 'short', year: '2-digit' }

  // Riwayat transaksi + investasi
  const monthTrades = trades.filter((t) => t.occurred_on >= month && t.occurred_on < monthEnd)
  const bought = monthTrades.filter((t) => t.kind === 'beli').reduce((s, t) => s + Number(t.amount), 0)
  const sold = monthTrades.filter((t) => t.kind === 'jual').reduce((s, t) => s + Number(t.amount), 0)
  const items = [
    ...monthTxs.map((t) => ({ ...t, type: t.kind })),
    ...monthTrades.map((t) => ({ ...t, type: 'investasi' })),
  ].sort(newestFirst)
  const allItems = useMemo(
    () => [...txs.map((t) => ({ ...t, type: t.kind })), ...trades.map((t) => ({ ...t, type: 'investasi' }))].sort(newestFirst),
    [txs, trades]
  )
  /* Daftar memakai bulan terpilih, kecuali rentang tanggal kustom sedang aktif
     (melintasi bulan). Filter, total,
     dan aksi massal semuanya bekerja pada `visible` yang sama. */
  const wide = Boolean(dateFrom || dateTo)
  const pool = wide ? allItems : items
  const filters = { kind, catFilter, walletFilter, dayFilter, minAmt, maxAmt, dateFrom, dateTo, countInv }
  const visible = applyFilters(pool, filters)
  const shown = totalsOf(visible, countInv)
  const advCount = activeFilterCount(filters)
  const hasFilter = kind !== 'semua' || advCount > 0 || Boolean(dayFilter)
  const resetFilters = () => {
    setKind('semua'); setCatFilter(''); setDayFilter(null); setWalletFilter('')
    setDateFrom(''); setDateTo(''); setMinAmt(''); setMaxAmt('')
  }
  /* Teks nominal untuk chip Nominal. */
  const has = (v) => v !== '' && v != null
  const nominalText = has(minAmt) && has(maxAmt) ? `${compact(Number(minAmt))} – ${compact(Number(maxAmt))}`
    : has(minAmt) ? `Min ${compact(Number(minAmt))}` : `Maks ${compact(Number(maxAmt))}`
  /* Rentang tanggal memakai kalender aplikasi (DateField), bukan input date
     bawaan perangkat. Kalender tidak punya batas min/max, jadi ujung lain
     ikut digeser bila rentangnya terbalik (Dari > Sampai atau sebaliknya). */
  const pickFrom = (d) => { setDateFrom(d); if (dateTo && dateTo < d) setDateTo(d); setDayFilter(null) }
  const pickTo = (d) => { setDateTo(d); if (dateFrom && dateFrom > d) setDateFrom(d); setDayFilter(null) }

  const bulk = useBulkSelect(visible, { onBulkDelete, onBulkCategory, onDuplicate })
  /* Mode pilih di HP: Dashboard menyembunyikan dock (termasuk tombol AI dan +) dan memakai One Header
     untuk judul "N dipilih", total, tombol keluar, dan Pilih semua, jadi tinggal satu bilah aksi di bawah.
     Riwayat hanya melaporkan keadaannya (`null` di luar mode pilih); aksinya lewat ref supaya
     objek yang dilaporkan tidak berganti tiap render. Laptop tetap memakai `BulkTop`. */
  const bulkRef = useRef(bulk)
  useEffect(() => { bulkRef.current = bulk })
  const selCount = bulk.rows.length
  const selSelectable = bulk.selectable.length
  const selNet = totalsOf(bulk.rows, countInv).net
  useEffect(() => {
    onSelecting?.(bulk.selecting ? {
      n: selCount,
      selectable: selSelectable,
      all: selCount > 0 && selCount === selSelectable,
      total: selCount > 0 ? signed(selNet) : null,
      tone: tone(selNet),
      exit: () => bulkRef.current.toggleMode(),
      toggleAll: () => bulkRef.current.toggleAll(),
    } : null)
  }, [bulk.selecting, selCount, selSelectable, selNet, onSelecting])
  useEffect(() => () => onSelecting?.(null), [onSelecting])
  /* Kategori arsip tetap bisa disaring (riwayatnya masih ada), diurutkan setelah yang aktif dan diberi label. */
  const catOptions = categories.filter((c) => kind === 'semua' || c.kind === kind)
    .sort((a, b) => Boolean(a.archived_at) - Boolean(b.archived_at))
  const catEnabled = kind === 'semua' || kind === 'pemasukan' || kind === 'pengeluaran'

  /* Fokus dari luar (mis. "Lihat transaksi" di lembar opsi kategori): pindahkan
     ke kategori itu, lebar daftar ke seluruh riwayat yang ada, dan bersihkan
     filter lain yang menyertai. `focusTxs` berganti tiap permintaan baru. */
  useEffect(() => {
    if (!focusTxs) return
    const cat = categories.find((c) => c.id === focusTxs.categoryId)
    if (!cat) return
    setSec('transaksi')
    setKind(cat.kind)
    setCatFilter(cat.id)
    setDayFilter(null); setWalletFilter(''); setMinAmt(''); setMaxAmt('')
    setDateFrom(earliest ?? '1970-01-01'); setDateTo(new Date().toLocaleDateString('en-CA'))
    // eslint-disable-next-line react-hooks/exhaustive-deps — hanya reaksi pada permintaan baru
  }, [focusTxs])

  /* Tiap filter punya tombol sendiri di atas daftar dan membuka lembarnya sendiri.
     Tombol yang aktif menampilkan nilainya, jadi tidak perlu baris chip terpisah. */
  const [todayYmd] = useState(() => ymd(new Date()))
  const daysAgo = (n) => {
    const [y, m, d] = todayYmd.split('-').map(Number)
    return ymd(new Date(y, m - 1, d - n + 1))
  }
  const datePreset = dateTo === todayYmd && dateFrom === daysAgo(7) ? '7' : dateTo === todayYmd && dateFrom === daysAgo(30) ? '30' : ''
  const hasDate = Boolean(dateFrom || dateTo || dayFilter)
  const hasAmt = has(minAmt) || has(maxAmt)
  const dateText = dayFilter ? dayLabel(dayFilter) : `${dateFrom ? dayLabel(dateFrom) : '…'} – ${dateTo ? dayLabel(dateTo) : '…'}`
  const filterChips = [
    { key: 'jenis', text: kind === 'semua' ? 'Jenis' : KIND_LABEL[kind], on: kind !== 'semua' },
    catEnabled && { key: 'kat', text: catFilter ? (catName[catFilter] ?? 'Kategori') : 'Kategori', on: Boolean(catFilter) },
    wallets.length > 1 && { key: 'wallet', text: walletFilter ? (walletName[walletFilter] ?? 'Wallet') : 'Wallet', on: Boolean(walletFilter) },
    { key: 'tgl', text: hasDate ? dateText : 'Tanggal', on: hasDate },
    { key: 'nom', text: hasAmt ? nominalText : 'Nominal', on: hasAmt },
  ].filter(Boolean)
  const openFilter = (key) => {
    setCatQuery('')
    if (key === 'tgl') setCustomOpen(Boolean(dateFrom || dateTo) && !datePreset)
    setFilterOpen(key)
  }
  const whichFilter = sheet.data?.type === 'filter' ? sheet.data.which : ''
  const clearFilter = {
    jenis: kind !== 'semua' && (() => { setKind('semua'); setCatFilter('') }),
    kat: catFilter && (() => setCatFilter('')),
    wallet: walletFilter && (() => setWalletFilter('')),
    tgl: hasDate && (() => { setDateFrom(''); setDateTo(''); setDayFilter(null); setCustomOpen(false) }),
    nom: hasAmt && (() => { setMinAmt(''); setMaxAmt('') }),
  }[whichFilter] || null
  /* Jumlah transaksi per kategori untuk daftar di lembar Kategori: ikut filter lain, kecuali kategori. */
  const catCount = {}
  if (whichFilter === 'kat') for (const x of applyFilters(pool, { ...filters, catFilter: '' })) catCount[x.category_id] = (catCount[x.category_id] ?? 0) + 1

   const exportPdf = async (all) => {
     setPdfBusy(true)
     try {
       const { buildStatement } = await import('../lib/impor/statement')
       await buildStatement({
         includeInvest: countInv, liveGroup, all, month, userName, userEmail, txs, trades, investments, wallets, openings, categories, liveSaldo, liveInvest,
       })
       toast.success('Laporan PDF diunduh', { id: 'pdf', duration: 2500 })
     } catch (e) {
       toast.error(e.message || 'Gagal membuat PDF')
     }
     setPdfBusy(false)
   }

  const groups = groupWithTotals(visible, countInv)
  const sparse = summary.every((r) => !r.income && !r.expense)
  const vis = (k) => (sec === k ? '' : 'hidden lg:block')
  /* Chip lembar filter: di sana butuh kotak statis,
     sebab tanpa latar ia terbaca sebagai teks biasa dan tidak terlihat bisa
     ditekan. Latar aktif `--chip` sama dengan pil indikator segmen. */
  /* Tombol baris kontrol di atas daftar (filter dan Pilih). */
  const chipTop = (on) => 'inline-flex h-10 min-w-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-3.5 text-[13px] font-bold '
    + (on ? 'bg-[var(--chip)] text-brand-600' : 'bg-[var(--chip2)] text-muted')
  const chipSheet = (on) => 'shrink-0 cursor-pointer rounded-full px-3 py-1.5 text-xs font-bold '
    + (on ? 'bg-[var(--chip)] text-brand-600' : 'bg-[var(--chip2)] text-muted')

  /* Navigator bulan di bilah konteks. Tombolnya h-10 + p-1 = 48 px, sama
     dengan tinggi slot h-12 supaya bilah tidak melompat. */
  const monthBar = (
    <div className="relative flex min-w-0 flex-1 items-center justify-between rounded-full border border-line bg-white p-1">
      <button className={segBtn} aria-label="Bulan sebelumnya" onClick={() => { setMonth(shift(month, -1)); setDayFilter(null) }}>
        <Icon name="chevron-left" size={20} />
      </button>
      <button type="button" onClick={() => setCalOpen(true)} aria-haspopup="dialog"
              className="flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full py-2 text-[15px] font-bold">
        {label(month)}<Icon name="calendar" size={16} />
      </button>
      <button className={segBtn} aria-label="Bulan berikutnya" disabled={month >= current}
              onClick={() => { setMonth(shift(month, 1)); setDayFilter(null) }}>
        <Icon name="chevron-right" size={20} />
      </button>
    </div>
  )

  return (
    <div className="rise-stagger mt-4">
      {/* Bilah konteks: navigator bulan + unduh. Navigator tetap tampil di Tren
          karena batang grafik sekarang ikut memindah bulan terpilih (rincian
          muncul di bawah grafik, tanpa pindah tab). Pilihan rentang grafik
          ada di dalam kartu grafik. */}
      <div className={(bulk.selecting ? 'hidden lg:flex' : 'flex') + ' items-center gap-2 ' + DESK_SPLIT}>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {monthBar}
          <button className={roundBtn} aria-label="Unduh laporan" aria-haspopup="dialog" aria-expanded={pdfOpen}
                  onClick={() => setPdfOpen(true)}>
            <Icon name="download" size={18} />
          </button>
        </div>
      </div>

      <SegTabs className={'mt-3 lg:hidden' + (bulk.selecting ? ' hidden' : '')} role="tablist" label="Bagian riwayat"
               value={sec} onChange={setSec}
               items={[['transaksi', 'Daftar'], ['analisis', 'Statistik']].map(([key, label]) => ({ key, label }))} />

      {/* Mobile: satu bagian per tab. Desktop: daftar transaksi di kolom kiri,
          Analisis (masuk-keluar, kategori, kekayaan) di kolom kanan. `grid-cols-1` wajib: tanpa `minmax(0,1fr)` track
          auto melebar mengikuti min-content kartu (grafik & baris chip), jadi
          kartu bisa lebih lebar dari layar 390 px. */}
      <div className={'mt-3 grid grid-cols-1 ' + DESK_SPLIT}>
        {/* ===== Analisis ===== */}
        <section className={vis('analisis') + ' lg:col-start-2 lg:row-span-2 lg:row-start-1 ' + DESK_COL}>
          <div className="flex flex-col gap-4">
            <CategoryCard kind={akind} lines={lines} month={month}
                          total={akind === 'pengeluaran' ? expense : income}
                          prev={prevSum(akind)} prevMap={prevMap(akind)} catName={catName}
                          onKind={setAkind} onPick={setCatDetail} onAll={() => setSec('transaksi')} />
            <section className={card}>
              <div className="flex items-center justify-between gap-3">
                <h2 className="m-0 text-[22px] font-extrabold leading-tight">Masuk dan keluar</h2>
                <label className="relative shrink-0">
                  <span className="sr-only">Rentang grafik</span>
                  <select value={range} onChange={(e) => setRange(e.target.value)}
                          className="h-[34px] cursor-pointer appearance-none rounded-full border-0 bg-[var(--chip)] pl-3.5 pr-8 text-[13px] font-bold text-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-400">
                    {RANGES.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
                  </select>
                  <span aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-brand-600">
                    <Icon name="chevron-down" size={14} />
                  </span>
                </label>
              </div>
              {sparse ? (
                <p className="mt-3 text-sm text-muted">Belum ada transaksi untuk ditampilkan.</p>
              ) : (
                <>
                  {/* Angka bulan terpilih dari kartu kategori (income/expense), jadi sama persis dengan
                      yang di atas dan tetap benar untuk bulan di luar rentang grafik. */}
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="min-w-0 rounded-2xl bg-[var(--ok-bg)] p-3">
                      <div className="inline-flex items-center gap-1 text-[12.5px] font-bold text-pos"><Icon name="flow-in" size={13} />Masuk</div>
                      <b className="mt-0.5 block truncate text-[19px] tabular-nums" title={rupiah(income)}>Rp {compact(income)}</b>
                    </div>
                    <div className="min-w-0 rounded-2xl bg-[var(--alert-bg)] p-3">
                      <div className="inline-flex items-center gap-1 text-[12.5px] font-bold text-neg"><Icon name="flow-out" size={13} />Keluar</div>
                      <b className="mt-0.5 block truncate text-[19px] tabular-nums" title={rupiah(expense)}>Rp {compact(expense)}</b>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-baseline justify-between gap-3 px-1" data-tren-month>
                    <span className="text-[13px] text-muted">Selisih {label(month)}</span>
                    <b className={'text-[15px] tabular-nums ' + tone(net)} title={signed(net)}>
                      {(net > 0 ? '+ ' : net < 0 ? '- ' : '') + 'Rp ' + compact(net)}
                    </b>
                  </div>
                  {/* Mengetuk bulan memilihnya dan membuka lembar rincian transaksinya. */}
                  <FlowChart rows={summary} month={month} colFmt={colFmt}
                             onPick={(m) => { setMonth(m); setDayFilter(null); setMonthDetail(m) }} />
                </>
              )}
            </section>

          </div>
        </section>

        {/* ===== Transaksi ===== */}
        <section className={vis('transaksi') + ' lg:col-start-1 lg:row-span-2 lg:row-start-1 ' + DESK_COL}>
          <div>
            {/* Satu baris kontrol. Tiap tombol filter membuka lembarnya sendiri; cari teks ada di Cari global
                (ikon di header), bukan di sini. */}
            <BulkTop bulk={bulk} total={signed(totalsOf(bulk.rows, countInv).net)} totalTone={tone(totalsOf(bulk.rows, countInv).net)} />
            <div className="flex items-center gap-2 lg:items-start">
              <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:flex-wrap lg:overflow-visible" data-filter-chips data-no-swipe="">
                {bulk.selecting && (
                  <button type="button" aria-haspopup="dialog" onClick={() => setCalOpen(true)} className={chipTop(false) + ' shrink-0'}>
                    <Icon name="calendar" size={14} />{label(month)}
                  </button>
                )}
                {filterChips.map((c) => (
                  <button key={c.key} type="button" aria-haspopup="dialog" aria-expanded={filterOpen === c.key}
                          data-filter-chip={c.key} onClick={() => openFilter(c.key)} className={chipTop(c.on) + ' shrink-0'}>
                    <span className="max-w-[10rem] truncate">{c.text}</span><Icon name="chevron-down" size={14} />
                  </button>
                ))}
              </div>
              {!bulk.selecting && (
                <button type="button" aria-pressed={false} data-select-toggle onClick={bulk.toggleMode}
                        className={chipTop(false) + ' shrink-0'}>
                  Pilih
                </button>
              )}
            </div>
            <BulkNote bulk={bulk} />
            {/* Ringkasan daftar yang tampil: jumlah + total masuk/keluar; saat disaring menambah "dari N" dan Atur ulang. */}
            {!bulk.selecting && (
            <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-1 text-[13px]" data-filter-summary>
              <span className="text-muted">
                <b className="text-ink">{shown.count}</b>{hasFilter ? ` dari ${pool.length}` : ''} transaksi{wide ? ' · lintas bulan' : ''}
              </span>
              {shown.masuk > 0 && <b className="tabular-nums text-pos">Masuk + Rp {compact(shown.masuk)}</b>}
              {shown.keluar > 0 && <b className="tabular-nums text-neg">Keluar - Rp {compact(shown.keluar)}</b>}
              {hasFilter && (
                <button type="button" onClick={resetFilters} className="cursor-pointer font-bold text-brand-600">Atur ulang</button>
              )}
            </div>
            )}
            {groups.length === 0 && (
              <EmptyState art={hasFilter ? 'cari' : 'transaksi'}
                          title={hasFilter ? 'Tidak ditemukan' : 'Belum ada transaksi'}
                          hint={hasFilter ? 'Tidak ada transaksi untuk filter ini.' : 'Catatan di bulan ini akan muncul di sini.'}>
                {hasFilter && <button type="button" onClick={resetFilters} className={pillBtn + ' mt-4'}>Hapus filter</button>}
              </EmptyState>
            )}
            {groups.map((g) => (
              <Reveal key={g.date} className="mt-4">
                <div className="mb-1.5 flex items-baseline justify-between gap-2 px-2">
                  <div className="text-[12px] font-bold text-muted">{dayLabel(g.date)}</div>
                  {(g.totals.masuk > 0 || g.totals.keluar > 0) && (
                    <div className={'shrink-0 text-[11.5px] font-bold tabular-nums ' + tone(g.totals.net)} data-day-total>
                      {signed(g.totals.net)}
                    </div>
                  )}
                </div>
                <div className="overflow-hidden rounded-card border border-line bg-white">
                  {g.rows.map((x) => (
                    <TxRow card key={x.type + x.id} x={x} accName={walletName} kelompok={kelompok} catName={catName} catIcon={catIcon} invName={invName} onOpen={onEdit}
                           select={bulk.rowSelect(x)} />
                  ))}
                </div>
              </Reveal>
            ))}
            <BulkBar bulk={bulk} categories={categories} className="bottom-[calc(1rem+env(safe-area-inset-bottom))] lg:bottom-4" />
          </div>
        </section>
      </div>
            {sheet.data?.type === 'cal' && (
        <Modal closing={sheet.closing} onClose={closeOverlay}>
          <CalendarPicker month={month} counts={dayCount} selected={dayFilter}
                          onPick={(d) => { setMonth(d.slice(0, 7) + '-01'); setDayFilter(d); setSec('transaksi'); setCalOpen(false) }}
                          onMonth={(m) => { setMonth(m); setDayFilter(null); setCalOpen(false) }}
                          onClose={() => setCalOpen(false)} />
        </Modal>
      )}
      {sheet.data?.type === 'filter' && (
        <Modal closing={sheet.closing} onClose={closeOverlay}>
          <div className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-card bg-white">
            <SheetHead title={FILTER_TITLE[whichFilter]} sub={whichFilter === 'tgl' ? null : (wide ? 'Rentang tanggal aktif' : label(month))}
                       onClose={() => setFilterOpen('')}
                       action={clearFilter ? { label: 'Hapus', onClick: () => { clearFilter(); setFilterOpen('') } } : null} />
            {whichFilter === 'kat' && (
              <div className="px-4 pb-2">
                <input type="search" aria-label="Cari kategori" placeholder="Cari kategori" value={catQuery}
                       onChange={(e) => setCatQuery(e.target.value)}
                       className="h-11 w-full rounded-full bg-[var(--chip2)] px-4 text-[14px] outline-none" />
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-auto px-2 pb-3">
              {whichFilter === 'jenis' && (
                <>
                  {KINDS.map(([key, text]) => (
                    <FilterOption key={key} label={text} sel={kind === key}
                                  onClick={() => { setKind(key); setCatFilter(''); setFilterOpen('') }} />
                  ))}
                  {/* Preferensi perangkat (kunci `avara:inv:count`), bukan filter tampilan:
                      ikut mengubah ringkasan dan PDF, jadi tinggal di lembar Jenis. */}
                  <div className="mx-3 mt-2 flex items-start justify-between gap-3 border-t border-line pt-4">
                    <div className="min-w-0 text-[13.5px] font-bold">Hitung investasi sebagai arus kas</div>
                    <Switch checked={countInv} label="Hitung investasi sebagai arus kas"
                            onChange={(v) => { setCountInv(v); localStorage.setItem('avara:inv:count', v ? 'on' : 'off') }} />
                  </div>
                  {monthTrades.length > 0 && (
                    <p className="mx-3 mt-2 text-[11.5px] text-muted">Bulan ini: dibeli {rupiah(bought)}, dijual {rupiah(sold)}.</p>
                  )}
                </>
              )}
              {whichFilter === 'kat' && (() => {
                const q = catQuery.trim().toLowerCase()
                const list = catOptions.filter((c) => !q || c.name.toLowerCase().includes(q))
                return (
                  <>
                    {!q && <FilterOption label="Semua kategori" sel={!catFilter} onClick={() => { setCatFilter(''); setFilterOpen('') }} />}
                    {list.map((c) => (
                      <FilterOption key={c.id} label={c.archived_at ? `${c.name} (arsip)` : c.name} sel={catFilter === c.id} count={catCount[c.id] ?? 0}
                                    lead={<span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--chip)] text-brand-600">
                                      {emojiOf(c.icon)
                                        ? <span className="oui-emoji text-[18px]">{emojiOf(c.icon)}</span>
                                        : <Icon name={c.icon && hasIcon(c.icon) ? c.icon : (c.kind === 'pemasukan' ? 'flow-in' : 'flow-out')} size={16} />}
                                    </span>}
                                    onClick={() => { setCatFilter(c.id); setFilterOpen('') }} />
                    ))}
                    {list.length === 0 && <p className="px-3 py-4 text-[13px] text-muted">Tidak ada kategori dengan nama itu.</p>}
                  </>
                )
              })()}
              {whichFilter === 'wallet' && (
                <>
                  <FilterOption label="Semua wallet" sel={!walletFilter} lead={<IconTile icon="wallet" tint="slate" size={36} />}
                                onClick={() => { setWalletFilter(''); setFilterOpen('') }} />
                  {wallets.map((w) => (
                    <FilterOption key={w.id} label={w.name} sel={walletFilter === w.id}
                                  lead={<WalletMark name={w.name} kind={w.kind} size={36} />}
                                  onClick={() => { setWalletFilter(w.id); setFilterOpen('') }} />
                  ))}
                </>
              )}
              {whichFilter === 'tgl' && (
                <>
                  <FilterOption label="Bulan ini" sel={!hasDate && !customOpen && month === current}
                                onClick={() => { setDateFrom(''); setDateTo(''); setDayFilter(null); setMonth(current); setFilterOpen('') }} />
                  <FilterOption label="7 hari terakhir" sel={datePreset === '7' && !customOpen}
                                onClick={() => { setDayFilter(null); setDateFrom(daysAgo(7)); setDateTo(todayYmd); setFilterOpen('') }} />
                  <FilterOption label="30 hari terakhir" sel={datePreset === '30' && !customOpen}
                                onClick={() => { setDayFilter(null); setDateFrom(daysAgo(30)); setDateTo(todayYmd); setFilterOpen('') }} />
                  <FilterOption label="Rentang kustom" sel={customOpen || Boolean((dateFrom || dateTo) && !datePreset)} onClick={() => setCustomOpen(true)} />
                  {(customOpen || Boolean((dateFrom || dateTo) && !datePreset)) && (
                    <div className="mx-3 mt-2 grid gap-2" data-date-range>
                      <div className="min-w-0 text-[12px] text-muted">Dari
                        <div className="mt-1">
                          <DateField value={dateFrom} onChange={pickFrom} placeholder="Tanpa batas"
                                     onClear={() => { setDateFrom(''); setDayFilter(null) }} />
                        </div>
                      </div>
                      <div className="min-w-0 text-[12px] text-muted">Sampai
                        <div className="mt-1">
                          <DateField value={dateTo} onChange={pickTo} placeholder="Tanpa batas"
                                     onClear={() => { setDateTo(''); setDayFilter(null) }} />
                        </div>
                      </div>
                      <p className="text-[11.5px] text-muted">Rentang ini mengabaikan bulan yang dipilih di atas.</p>
                    </div>
                  )}
                </>
              )}
              {whichFilter === 'nom' && (
                <>
                  <div className="flex flex-wrap gap-2 px-3">
                    {NOM_PRESETS.map(([text, lo, hi]) => (
                      <button key={text} type="button" aria-pressed={String(minAmt) === lo && String(maxAmt) === hi}
                              className={chipSheet(String(minAmt) === lo && String(maxAmt) === hi) + ' !py-2 !text-[13px]'}
                              onClick={() => { setMinAmt(lo); setMaxAmt(hi); setFilterOpen('') }}>{text}</button>
                    ))}
                  </div>
                  {/* Rentang nominal: memakai nominal transaksi, bukan nominal + biaya. */}
                  <div className="mx-3 mt-4 text-[12px] text-muted">Atau tentukan sendiri</div>
                  <div className="mx-3 mt-2 grid grid-cols-2 gap-2">
                    <label className="min-w-0 text-[12px] text-muted">Minimal
                      <div className="mt-1"><MoneyInput value={minAmt} onChange={setMinAmt} placeholder="Tanpa batas" /></div>
                    </label>
                    <label className="min-w-0 text-[12px] text-muted">Maksimal
                      <div className="mt-1"><MoneyInput value={maxAmt} onChange={setMaxAmt} placeholder="Tanpa batas" /></div>
                    </label>
                  </div>
                </>
              )}
            </div>
            {(whichFilter === 'tgl' || whichFilter === 'nom') && (
              <div className="border-t border-line p-4">
                <button className={btn + ' w-full !min-h-12 !rounded-full'} onClick={() => setFilterOpen('')}>Tampilkan {visible.length} transaksi</button>
              </div>
            )}
          </div>
        </Modal>
      )}
      {sheet.data?.type === 'pdf' && (
        <Modal closing={sheet.closing} onClose={closeOverlay}>
          <div className="w-full max-w-sm overflow-hidden rounded-card bg-white">
            <SheetHead title="Unduh laporan" onClose={() => setPdfOpen(false)} />
            <div className="px-4 pb-4">
              <button className={sheetRow} disabled={pdfBusy}
                      onClick={() => { setPdfOpen(false); exportPdf(false) }}>
                <span className={sheetIcon}><Icon name="download" size={18} /></span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-bold">Laporan {label(month)}</span>
              
                </span>
              </button>
              <button className={sheetRow} disabled={pdfBusy}
                      onClick={() => { setPdfOpen(false); exportPdf(true) }}>
                <span className={sheetIcon}><Icon name="download" size={18} /></span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-bold">Laporan semua transaksi</span>

                </span>
              </button>
            </div>
          </div>
        </Modal>
      )}
      {sheet.data?.type === 'cat' && (
        <Modal closing={sheet.closing} wide onClose={closeOverlay}>
          <div className="max-h-[80vh] w-full max-w-md overflow-auto rounded-2xl bg-white lg:max-w-none">
            <SheetHead title={sheet.data.detail.name} sub={(sheet.data.detail.kind === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran') + ' · ' + label(month)}
                       onClose={() => setCatDetail(null)} />
            <div className="p-4">
              {(() => {
                const cd = sheet.data.detail
                /* Baris investasi ('__inv_beli'/'__inv_jual') berasal dari trades,
                   bukan txs — `detailItems` menangani keduanya. Tren 6 bulan
                   memakai seluruh data, bukan hanya bulan terpilih. */
                const list = detailItems({ txs: monthTxs, trades: monthTrades, cd })
                const trend = categoryTrend({ txs, trades, cd, endMonth: month, n: 6 })
                const top = Math.max(1, ...trend.map((t) => t.total))
                const g = groupWithTotals(list, countInv)
                return (
                  <>
                    {trend.some((t) => t.total > 0) && (
                      <div className="mb-3 border-b border-line pb-3" data-cat-trend>
                        <div className="text-[11px] font-extrabold uppercase tracking-[0.09em] text-muted">6 bulan terakhir</div>
                        <div role="img" className="mt-2 grid items-end gap-1.5"
                             aria-label={'Total per bulan: ' + trend.map((t) => `${label(t.month)} ${rupiah(t.total)}`).join(', ')}
                             style={{ gridTemplateColumns: `repeat(${trend.length}, minmax(0, 1fr))` }}>
                          {trend.map((t) => (
                            <div key={t.month} className="flex min-w-0 flex-col items-center gap-1">
                              <span className="h-3 max-w-full truncate text-[10px] tabular-nums text-muted">{t.total > 0 ? short(t.total) : ''}</span>
                              <span className="flex h-14 w-full items-end justify-center">
                                <span className={'w-full max-w-[18px] rounded-t-[3px] ' + (cd.kind === 'pemasukan' ? 'bg-brand-500' : 'bg-neg')
                                  + (t.month === month ? '' : ' opacity-50')}
                                      style={{ height: t.total > 0 ? `${Math.max(4, Math.round((t.total / top) * 100))}%` : '0%' }} />
                              </span>
                              <span className={'text-[10px] ' + (t.month === month ? 'font-bold text-ink' : 'text-muted')}>
                                {label(t.month, { month: 'short' })}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {list.length === 0 && <p className="py-6 text-center text-sm text-muted">Tidak ada transaksi di bulan ini.</p>}
                    {g.map((gr) => (
                      <div key={gr.date} className="mt-3 first:mt-0">
                        <div className="text-[12px] font-bold text-muted">{dayLabel(gr.date)}</div>
                        <div className="[&>*:first-child]:border-t-0">
                          {gr.rows.map((x) => <TxRow key={x.type + x.id} x={x} accName={walletName} kelompok={kelompok} catName={catName} catIcon={catIcon} invName={invName} onOpen={onEdit} />)}
                        </div>
                      </div>
                    ))}
                  </>
                )
              })()}
            </div>
          </div>
        </Modal>
      )}
      {sheet.data?.type === 'month' && (
        <Modal closing={sheet.closing} wide onClose={closeOverlay}>
          <div className="max-h-[80vh] w-full max-w-md overflow-auto rounded-card bg-white lg:max-w-none">
            {(() => {
              const m = sheet.data.month
              const end = shift(m, 1)
              /* Seluruh transaksi + investasi bulan itu (tanpa filter tab
                 Transaksi), dari `allItems` yang sudah urut terbaru. */
              const list = allItems.filter((x) => x.occurred_on >= m && x.occurred_on < end)
              const t = totalsOf(list, countInv)
              const g = groupWithTotals(list, countInv)
              return (
                <>
                  <SheetHead title={label(m)} sub={list.length + ' transaksi'} onClose={() => setMonthDetail(null)} />
                  <div className="p-4 pt-2" data-tren-detail>
                    {list.length > 0 && (
                      <div className="mb-4 grid grid-cols-3 gap-3 rounded-2xl bg-[var(--chip2)] p-3.5">
                        <div className="min-w-0">
                          <div className="text-[12.5px] text-muted">Masuk</div>
                          <b className="block truncate text-[15px] tabular-nums text-brand-600" title={rupiah(t.masuk)}>{compact(t.masuk)}</b>
                        </div>
                        <div className="min-w-0">
                          <div className="text-[12.5px] text-muted">Keluar</div>
                          <b className="block truncate text-[15px] tabular-nums text-neg" title={rupiah(t.keluar)}>{compact(t.keluar)}</b>
                        </div>
                        <div className="min-w-0">
                          <div className="text-[12.5px] text-muted">Selisih</div>
                          <b className="block truncate text-[15px] tabular-nums" title={signed(t.masuk - t.keluar)}>
                            {(t.masuk - t.keluar > 0 ? '+ ' : t.masuk - t.keluar < 0 ? '- ' : '') + compact(t.masuk - t.keluar)}
                          </b>
                        </div>
                      </div>
                    )}
                    {list.length === 0 && <p className="py-6 text-center text-sm text-muted">Tidak ada transaksi di bulan ini.</p>}
                    {g.map((gr) => (
                      <div key={gr.date} className="mt-4 first:mt-0">
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="text-[12px] font-bold text-muted">{dayLabel(gr.date)}</div>
                          {(gr.totals.masuk > 0 || gr.totals.keluar > 0) && (
                            <div className={'shrink-0 text-[11.5px] font-bold tabular-nums ' + tone(gr.totals.net)}>{signed(gr.totals.net)}</div>
                          )}
                        </div>
                        <div className="[&>*:first-child]:border-t-0">
                          {gr.rows.map((x) => (
                            <TxRow key={x.type + x.id} x={x} accName={walletName} kelompok={kelompok} catName={catName} catIcon={catIcon} invName={invName} onOpen={onEdit} />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )
            })()}
          </div>
        </Modal>
      )}
    </div>
  )
}
