import { useMemo, useState } from 'react'
import { rupiah } from '../lib/util/format'
import { btn, btn2, card } from '../lib/view/ui'
import { toast } from '../lib/view/toast'
import { downloadCsv } from '../lib/impor/csv'
import {
  CSV_HEADER, activeFilterCount, applyFilters, categoryLines, categoryTrend, csvRows, detailItems,
  groupWithTotals, totalsOf,
} from '../lib/finance/riwayat'
import MoneyInput from '../components/ui/MoneyInput'
import { monthlySummary, categorySummary } from '../lib/data/local'
import Icon from '../components/ui/Icon'
import TxRow from '../components/transaction/TxRow'
import { BulkBar, BulkInfo, useBulkSelect } from '../components/transaction/BulkSelect'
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
import { searchTxs } from '../lib/finance/cariHasil'
import { kelompokMap, walletLabels } from '../lib/finance/walletInduk'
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
const KINDS = [['semua', 'Semua'], ['pemasukan', 'Masuk'], ['pengeluaran', 'Keluar'], ['transfer', 'Transfer'], ['investasi', 'Investasi']]
/* Daftar item SegTabs dibuat sekali di scope modul: kalau dibuat di dalam
   render, identitas array-nya berubah tiap render dan efek pengukuran pil
   (ResizeObserver) ikut dibongkar-pasang terus. */
const KIND_ITEMS = KINDS.map(([key, label]) => ({ key, label }))
const RANGE_ITEMS = RANGES.map(([key, label]) => ({ key, label }))
/* Segmen kontrol: permukaan `.dock-seg` (token --dock-*, lihat index.css) +
   pil aktif aksen tipis seperti `.dock-indicator`. Bukan aksen solid. */
const segBtn = 'grid h-10 w-10 cursor-pointer place-items-center rounded-full bg-[var(--chip2)] text-brand-600 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40'
/* Gaya One UI 9: kontrol berbentuk kapsul, kartu bulat, lembar bawah dengan
   judul besar. Warna hanya dari token aksen (`--chip`, `brand-*`); font tetap. */
const roundBtn = 'grid h-[50px] w-[50px] shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-white text-brand-600'
const sheetRow = 'flex w-full cursor-pointer items-center gap-3.5 border-t border-line py-3.5 text-left first:border-t-0 disabled:cursor-not-allowed disabled:opacity-50'
const sheetIcon = 'grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--chip)] text-brand-600'
function SheetHead({ title, sub, onClose }) {
  return (
    <div className="flex items-start justify-between gap-3 p-4 pb-2">
      <div className="min-w-0">
        <div className="truncate text-[20px] font-extrabold leading-tight">{title}</div>
        {sub && <div className="mt-0.5 text-[12.5px] text-muted">{sub}</div>}
      </div>
      <button aria-label="Tutup" onClick={onClose}
              className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--chip2)] text-muted">
        <Icon name="x" size={16} />
      </button>
    </div>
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
      <Icon name={up ? 'arrow-up' : 'arrow-down'} size={10} />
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
   seluruh kartu tiap ganti bulan/filter. Pemanggil memberi `key={kind}` agar
   sorotan ikut reset saat ganti jenis. */
const CAT_KIND_ITEMS = [{ key: 'pengeluaran', label: 'Pengeluaran' }, { key: 'pemasukan', label: 'Pemasukan' }]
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
function CategoryCard({ kind, lines, month, total, prev, prevMap = {}, catName = {}, onPick, onAll }) {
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
      {series.length === 0 || sumRows === 0 ? (
        <p className="m-0 text-sm text-muted">Belum ada data untuk ditampilkan.</p>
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
                <Icon name={up ? 'arrow-up' : 'arrow-down'} size={11} />
                {Math.abs((delta / prev) * 100).toFixed(1).replace('.', ',')}% {up ? 'naik' : 'turun'} dari bulan lalu
              </span>
            ))}
          </div>
          <div className="mt-4 border-t border-line">
            <h2 className="m-0 pt-4 text-[18px] font-extrabold leading-tight">Per kategori</h2>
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
 onEdit, onScan, onBulkDelete, onBulkCategory, onDuplicate, liveGroup = 0,categories, wallets, investments, trades, txs, openings, liveSaldo, liveInvest, userName, userEmail,
}) {
  const current = monthOf(new Date())
  const [range, setRange] = useState('6')
  const [month, setMonth] = useState(current)
  const [kind, setKind] = useState('semua')
  const [catFilter, setCatFilter] = useState('')
  const [sec, setSec] = useState('transaksi')
  const [q, setQ] = useState('') // pencarian teks di tab Daftar (semua bulan)
  const [pdfOpen, setPdfOpen] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
   const [dayFilter, setDayFilter] = useState(null)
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
    setCalOpen(false); setCatDetail(null); setMonthDetail(null); setFilterOpen(false); setPdfOpen(false)
  }
  useViewLayer(calOpen || !!catDetail || !!monthDetail || filterOpen || pdfOpen, closeOverlay)

  /* Modal di halaman ini ditahan sebentar saat ditutup supaya
     `anim-swipe-out` sempat tergambar (lihat lib/panel.js). Nilainya digabung
     jadi satu karena hanya satu yang boleh terbuka; `detail` ikut dibawa agar
     rincian kategori tetap bisa dirender selama animasi tutup. */
  const overlay = catDetail ? { type: 'cat', detail: catDetail }
    : monthDetail ? { type: 'month', month: monthDetail }
    : pdfOpen ? { type: 'pdf' }
      : filterOpen ? { type: 'filter' }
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
  /* Pencarian di Daftar memakai pencocokan yang sama dengan panel Cari (nama, kategori, wallet,
     nominal, tanggal) dan mencari di SEMUA bulan, bukan hanya bulan terpilih. */
  const searchRes = useMemo(() => {
    if (!q.trim()) return null
    return searchTxs(q, {
      txs, trades,
      inv: Object.fromEntries(investments.map((i) => [i.id, i])),
      accName: walletLabels(wallets),
      catName: Object.fromEntries(categories.map((c) => [c.id, c.name])),
    })
  }, [q, txs, trades, investments, wallets, categories])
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

  const breakdown = (k) =>
    cats.filter((c) => c.kind === k)
      .map((c) => ({ category_id: c.category_id, name: catName[c.category_id] ?? 'Tanpa kategori', total: Number(c.total) }))
      .sort((a, b) => b.total - a.total)

  // Grafik pemasukan/pengeluaran
  const maxBar = Math.max(1, ...summary.flatMap((r) => [Number(r.income), Number(r.expense)]))
  const h = (v, max) => (v > 0 ? Math.max(3, Math.round((v / max) * 100)) : 0)
  const colFmt = range === '6' ? { month: 'short' } : { month: 'short', year: '2-digit' }
  /* Rentang "Semua" bisa mencapai 60 bulan; di kartu 256 px satu slot tinggal
     ±4 px, jadi celah dipersempit supaya batangnya tidak habis jadi celah. */
  const dense = summary.length > 18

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
     CSV, dan aksi massal semuanya bekerja pada `visible` yang sama. */
  const searching = Boolean(searchRes)
  const wide = Boolean(dateFrom || dateTo) || searching
  const pool = searching ? [...searchRes.all].sort(newestFirst) : wide ? allItems : items
  const names = { cat: catName, wallet: walletName, inv: invName }
  const filters = { kind, catFilter, walletFilter, dayFilter, minAmt, maxAmt, dateFrom, dateTo, countInv }
  const visible = applyFilters(pool, filters)
  const shown = totalsOf(visible, countInv)
  const advCount = activeFilterCount(filters)
  const hasFilter = kind !== 'semua' || advCount > 0 || Boolean(dayFilter) || searching
  const resetFilters = () => {
    setKind('semua'); setCatFilter(''); setDayFilter(null); setWalletFilter(''); setQ('')
    setDateFrom(''); setDateTo(''); setMinAmt(''); setMaxAmt('')
  }
  /* Filter lanjutan yang sedang aktif, ditampilkan sebagai chip di atas daftar supaya
     pengguna selalu tahu daftar sedang disaring dan bisa melepasnya satu per satu. */
  const has = (v) => v !== '' && v != null
  const nominalText = has(minAmt) && has(maxAmt) ? `${compact(Number(minAmt))} – ${compact(Number(maxAmt))}`
    : has(minAmt) ? `Min ${compact(Number(minAmt))}` : `Maks ${compact(Number(maxAmt))}`
  const activeChips = [
    dayFilter && { key: 'day', text: dayLabel(dayFilter), clear: () => setDayFilter(null) },
    catFilter && { key: 'cat', text: catName[catFilter] ?? 'Kategori', clear: () => setCatFilter('') },
    walletFilter && { key: 'wallet', text: walletName[walletFilter] ?? 'Wallet', clear: () => setWalletFilter('') },
    (dateFrom || dateTo) && {
      key: 'date', text: `${dateFrom ? dayLabel(dateFrom) : '…'} – ${dateTo ? dayLabel(dateTo) : '…'}`,
      clear: () => { setDateFrom(''); setDateTo('') },
    },
    (has(minAmt) || has(maxAmt)) && { key: 'amt', text: nominalText, clear: () => { setMinAmt(''); setMaxAmt('') } },
  ].filter(Boolean)

  /* Rentang tanggal memakai kalender aplikasi (DateField), bukan input date
     bawaan perangkat. Kalender tidak punya batas min/max, jadi ujung lain
     ikut digeser bila rentangnya terbalik (Dari > Sampai atau sebaliknya). */
  const pickFrom = (d) => { setDateFrom(d); if (dateTo && dateTo < d) setDateTo(d); setDayFilter(null) }
  const pickTo = (d) => { setDateTo(d); if (dateFrom && dateFrom > d) setDateFrom(d); setDayFilter(null) }

  const bulk = useBulkSelect(visible, { onBulkDelete, onBulkCategory, onDuplicate })
  const exportCsv = () => {
    setPdfOpen(false)
    if (visible.length === 0) return toast.error('Tidak ada transaksi di daftar untuk diekspor')
    downloadCsv(wide ? 'riwayat-lintas-bulan.csv' : `riwayat-${month.slice(0, 7)}.csv`, CSV_HEADER, csvRows(visible, names))
    toast.success(`${visible.length} transaksi diekspor`, { id: 'csv', duration: 2500 })
  }
  const catOptions = categories.filter((c) => kind === 'semua' || c.kind === kind)
  const catEnabled = kind === 'semua' || kind === 'pemasukan' || kind === 'pengeluaran'

   const exportPdf = async (all) => {
     setPdfBusy(true)
     try {
       const { buildStatement } = await import('../lib/impor/statement')
       await buildStatement({
         includeInvest: countInv, liveGroup, all, month, userName, userEmail, txs, trades, investments, wallets, openings, categories, liveSaldo, liveInvest,
       })
     } catch (e) {
       toast.error(e.message || 'Gagal membuat PDF')
     }
     setPdfBusy(false)
   }

  const groups = groupWithTotals(visible, countInv)
  const sparse = summary.every((r) => !r.income && !r.expense)
  const vis = (k) => (sec === k ? '' : 'hidden lg:block')
  /* Chip hanya dipakai di dalam lembar filter: di sana butuh kotak statis,
     sebab tanpa latar ia terbaca sebagai teks biasa dan tidak terlihat bisa
     ditekan. Latar aktif `--chip` sama dengan pil indikator segmen.
     (Baris jenis transaksi tidak lagi memakai chip — lihat SegTabs.) */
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
    <div className="mt-4">
      {/* Bilah konteks: navigator bulan + unduh. Navigator tetap tampil di Tren
          karena batang grafik sekarang ikut memindah bulan terpilih (rincian
          muncul di bawah grafik, tanpa pindah tab). Pilihan rentang grafik
          ada di dalam kartu grafik. */}
      <div className="flex items-center gap-2">
        {monthBar}
        <button className={roundBtn} aria-label="Unduh atau ekspor" aria-haspopup="dialog" aria-expanded={pdfOpen}
                onClick={() => setPdfOpen(true)}>
          <Icon name="download" size={18} />
        </button>
      </div>

      <SegTabs className="mt-3 lg:hidden" role="tablist" label="Bagian riwayat"
               value={sec} onChange={setSec}
               items={[['transaksi', 'Daftar'], ['analisis', 'Statistik']].map(([key, label]) => ({ key, label }))} />

      {/* Mobile: satu bagian per tab. Desktop: daftar transaksi di kolom kiri,
          Analisis (masuk-keluar, kategori, kekayaan) di kolom kanan. `grid-cols-1` wajib: tanpa `minmax(0,1fr)` track
          auto melebar mengikuti min-content kartu (grafik & baris chip), jadi
          kartu bisa lebih lebar dari layar 390 px. */}
      <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start">
        {/* ===== Analisis ===== */}
        <section className={vis('analisis') + ' min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1'}>
          <div className="flex flex-col gap-4">
            <SegTabs role="group" label="Jenis statistik" value={akind} onChange={setAkind}
                     itemClass="h-11 text-[14px]" items={CAT_KIND_ITEMS} />
            <CategoryCard key={akind} kind={akind} lines={lines} month={month}
                          total={akind === 'pengeluaran' ? expense : income}
                          prev={prevSum(akind)} prevMap={prevMap(akind)} catName={catName}
                          onPick={setCatDetail} onAll={() => setSec('transaksi')} />
            <section className={card}>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <h2 className="m-0 text-[22px] font-extrabold leading-tight">Masuk dan keluar</h2>
                <SegTabs fill={false} className="shrink-0" role="group" label="Rentang grafik" value={range}
                         onChange={setRange} itemClass="h-8 text-[13px]" items={RANGE_ITEMS} />
              </div>
              {sparse ? (
                <p className="mt-3 text-sm text-muted">Belum ada transaksi untuk ditampilkan.</p>
              ) : (
                <>
                  <div className="mt-3 flex gap-4 text-[13.5px] text-muted">
                    <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-brand-500" />Pemasukan</span>
                    <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-neg" />Pengeluaran</span>
                  </div>
                  {/* Grafik selebar kartu, tanpa scroller. Kolom `minmax(0,1fr)`
                      wajib supaya batangnya menyusut, bukan melebarkan kartu.
                      Mengetuk kolom memilih bulan dan membuka lembar rincian
                      transaksinya (seperti rincian kategori), jadi tidak ada
                      lagi lompat ke tab Transaksi. Label bulan ada di dalam
                      tombol supaya ikut tersorot. Batang = span
                      (bukan div) karena berada di dalam button. */}
                  <div className="mt-3 grid items-end"
                       style={{ gap: dense ? 1 : 3, gridTemplateColumns: `repeat(${summary.length}, minmax(0, 1fr))` }}>
                    {summary.map((r) => {
                      const on = r.month === month
                      return (
                        <button key={r.month} onClick={() => { setMonth(r.month); setDayFilter(null); setMonthDetail(r.month) }}
                                aria-haspopup="dialog"
                                aria-label={`Lihat transaksi ${label(r.month)} · selisih ${signed(Number(r.income) - Number(r.expense))}`}
                                aria-current={on ? 'true' : undefined}
                                className={'flex min-w-0 cursor-pointer flex-col items-center rounded-2xl pb-1.5 pt-2 ' + (on ? 'bg-[var(--chip)]' : '')}>
                          <span className="flex h-[124px] w-full items-end justify-center" style={{ gap: dense ? 0 : 2 }}>
                            <span className={'max-w-[14px] flex-1 bg-brand-500 ' + (dense ? 'rounded-t-[2px]' : 'rounded-t-[7px] rounded-b-[3px]')}
                                  style={{ height: `${h(Number(r.income), maxBar)}%` }} />
                            <span className={'max-w-[14px] flex-1 bg-neg ' + (dense ? 'rounded-t-[2px]' : 'rounded-t-[7px] rounded-b-[3px]')}
                                  style={{ height: `${h(Number(r.expense), maxBar)}%` }} />
                          </span>
                          {!dense && (
                            <span className={'mt-1.5 max-w-full truncate ' + (summary.length > 6 ? 'text-[10.5px] ' : 'text-[13px] ')
                              + (on ? 'font-bold text-ink' : 'text-muted')}>
                              {label(r.month, { month: 'short' })}
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                  {dense && (
                    <div className="mt-1 flex items-baseline justify-between text-[10px] text-muted">
                      <span>{label(summary[0].month, colFmt)}</span>
                      <span>{label(summary[summary.length - 1].month, colFmt)}</span>
                    </div>
                  )}
                  {/* Ringkasan bulan terpilih. Angka dari kartu hero (kategori),
                      jadi sama persis dengan yang di atas dan tetap benar untuk
                      bulan di luar rentang grafik. */}
                  <div className="mt-4 rounded-2xl bg-[var(--chip2)] p-4" data-tren-month>
                    <div className="text-[16px] font-extrabold">{label(month)}</div>
                    <div className="mt-2 grid grid-cols-3 gap-3">
                      <div className="min-w-0">
                        <div className="text-[13.5px] text-muted">Masuk</div>
                        <b className="block truncate text-[18px] tabular-nums text-brand-600" title={rupiah(income)}>{compact(income)}</b>
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13.5px] text-muted">Keluar</div>
                        <b className="block truncate text-[18px] tabular-nums text-neg" title={rupiah(expense)}>{compact(expense)}</b>
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13.5px] text-muted">Selisih</div>
                        <b className="block truncate text-[18px] tabular-nums" title={signed(net)}>
                          {(net > 0 ? '+ ' : net < 0 ? '- ' : '') + compact(net)}
                        </b>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </section>

          </div>
        </section>

        {/* ===== Transaksi ===== */}
        <section className={vis('transaksi') + ' min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1'}>
          <div>
            {/* Jenis transaksi: segmen bergaya dock — satu pil absolut yang
                diukur dari tombol aktif lalu digeser `translate3d`, jadi latar
                tombol tidak pernah berubah (itu yang membuat chip lama
                berkedip saat ditekan). `fill={false}`: lebar mengikuti isi
                label supaya "Transfer"/"Investasi" tetap utuh di 320 px walau
                ikon filter memakai ujung baris. Ikon kanan membuka lembar
                filter kategori + perhitungan investasi, dan menyala hanya saat
                lembar terbuka atau filter kategori aktif. */}
            {/* Kolom cari langsung di atas daftar (semua bulan). Panel Cari di header tetap ada. */}
            <div className="mb-2 flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <label htmlFor="riwayat-cari" className="sr-only">Cari transaksi</label>
                <span aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted">
                  <Icon name="search" size={18} />
                </span>
                <input id="riwayat-cari" type="search" value={q} onChange={(e) => setQ(e.target.value)}
                       enterKeyHint="search" autoComplete="off" placeholder="Cari nama, kategori, atau nominal"
                       className="h-12 w-full appearance-none rounded-full border border-line bg-white pl-11 pr-11 text-[16px] text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand-400 [&::-webkit-search-cancel-button]:appearance-none" />
                {q ? (
                  <button type="button" aria-label="Hapus pencarian" onClick={() => setQ('')}
                          className="absolute right-1.5 top-1/2 grid h-10 w-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-muted">
                    <Icon name="x" size={16} />
                  </button>
                ) : onScan && (
                  <button type="button" aria-label="Scan struk dengan kamera" onClick={onScan}
                          className="absolute right-1.5 top-1/2 grid h-10 w-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-brand-600">
                    <Icon name="camera" size={22} />
                  </button>
                )}
              </div>
              <button type="button" aria-pressed={bulk.selecting} data-select-toggle onClick={bulk.toggleMode}
                      className={btn2 + ' shrink-0 !min-h-12 !rounded-full !px-4 !text-[12.5px]'}>
                {bulk.selecting ? 'Selesai' : 'Pilih'}
              </button>
            </div>
            <BulkInfo bulk={bulk} />
            <div className="flex items-center gap-1">
              <SegTabs fill={false} className="min-w-0 flex-1" role="group"
                       label="Filter jenis transaksi" value={kind}
                       onChange={(k) => { setKind(k); setCatFilter('') }}
                       itemClass="h-8 text-[10px] min-[360px]:text-[11px]"
                       items={KIND_ITEMS} />
              <button aria-label="Filter transaksi" aria-haspopup="dialog" aria-expanded={filterOpen}
                      onClick={() => setFilterOpen(true)}
                      className={'-mr-1 grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full '
                        + (filterOpen || advCount > 0 ? 'bg-[var(--chip)] text-brand-600' : 'text-muted')}>
                <Icon name="sliders" size={16} />
              </button>
            </div>
            {activeChips.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2" data-active-filters>
                {activeChips.map((c) => (
                  <button key={c.key} type="button" onClick={c.clear} aria-label={'Hapus filter ' + c.text}
                          className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full bg-[var(--chip)] pl-3.5 pr-3 text-[13px] font-bold text-brand-600">
                    {c.text}<Icon name="x" size={12} />
                  </button>
                ))}
              </div>
            )}
            {/* Ringkasan daftar yang tampil: jumlah + total masuk/keluar. Selalu ada (kartu hero lama
                dihapus); saat disaring menambah "dari N" dan tombol Atur ulang. */}
            <div className="mt-2 rounded-2xl bg-[var(--chip2)] px-3.5 py-3 text-[13px]" data-filter-summary>
              <div className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 truncate">
                  <b>{shown.count}</b>{hasFilter ? ` dari ${pool.length}` : ''} transaksi
                  {searching ? ` · “${q.trim()}” di semua bulan` : wide ? ' · lintas bulan' : ' · ' + label(month)}
                </span>
                {hasFilter && (
                  <button type="button" onClick={resetFilters}
                          className="shrink-0 cursor-pointer font-bold text-brand-600">Atur ulang</button>
                )}
              </div>
              {(shown.masuk > 0 || shown.keluar > 0) && (
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-bold tabular-nums">
                  {shown.masuk > 0 && <span className="text-pos">Masuk + {rupiah(shown.masuk)}</span>}
                  {shown.keluar > 0 && <span className="text-neg">Keluar - {rupiah(shown.keluar)}</span>}
                </div>
              )}
              {searching && searchRes.similar && <div className="mt-1 text-muted">Tidak ada yang persis sama, ini hasil yang mirip.</div>}
            </div>
            {groups.length === 0 && (
              <div className="py-8 text-center text-sm text-muted">
                <p className="m-0">{searching ? `Tidak ada hasil untuk “${q.trim()}”.` : hasFilter ? 'Tidak ada transaksi untuk filter ini.' : 'Tidak ada transaksi.'}</p>
              </div>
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
            <BulkBar bulk={bulk} categories={categories} className="bottom-[calc(7.75rem+env(safe-area-inset-bottom))] lg:bottom-4" />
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
          <div className="max-h-[85vh] w-full max-w-md overflow-auto rounded-card bg-white">
            <SheetHead title="Filter transaksi" sub={label(month)} onClose={() => setFilterOpen(false)} />
            <div className="p-4">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.09em] text-muted">Kategori</div>
              {catEnabled ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button className={chipSheet(!catFilter)} onClick={() => setCatFilter('')}>Semua</button>
                  {catOptions.map((c) => (
                    <button key={c.id} className={chipSheet(catFilter === c.id)}
                            onClick={() => setCatFilter(c.id)}>{c.name}</button>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-[12.5px] text-muted">Kategori tidak berlaku untuk jenis transaksi ini.</p>
              )}

              {/* Wallet: cocok di wallet asal maupun tujuan transfer. */}
              {wallets.length > 1 && (
                <>
                  <div className="mt-4 text-[11px] font-extrabold uppercase tracking-[0.09em] text-muted">Wallet</div>
                  <div className="mt-2 flex flex-wrap gap-1.5" data-wallet-filter>
                    <button className={chipSheet(!walletFilter)} onClick={() => setWalletFilter('')}>Semua</button>
                    {wallets.map((w) => (
                      <button key={w.id} className={chipSheet(walletFilter === w.id)}
                              onClick={() => setWalletFilter(w.id)}>{w.name}</button>
                    ))}
                  </div>
                </>
              )}

              {/* Rentang tanggal kustom: melintasi bulan, jadi menggantikan bulan
                  terpilih selama aktif. Boleh diisi sebelah saja. */}
              <div className="mt-4 text-[11px] font-extrabold uppercase tracking-[0.09em] text-muted">Rentang tanggal</div>
              {/* Ditumpuk, bukan dua kolom: kalender terbuka di bawah kolomnya dan
                  butuh lebar penuh lembar. */}
              <div className="mt-2 grid gap-2" data-date-range>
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
              </div>
              {(dateFrom || dateTo) && (
                <p className="mt-1.5 text-[11.5px] text-muted">Rentang ini mengabaikan bulan yang dipilih di atas.</p>
              )}

              {/* Rentang nominal: memakai nominal transaksi, bukan nominal + biaya. */}
              <div className="mt-4 text-[11px] font-extrabold uppercase tracking-[0.09em] text-muted">Nominal</div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <label className="min-w-0 text-[12px] text-muted">Minimal
                  <div className="mt-1"><MoneyInput value={minAmt} onChange={setMinAmt} placeholder="Tanpa batas" /></div>
                </label>
                <label className="min-w-0 text-[12px] text-muted">Maksimal
                  <div className="mt-1"><MoneyInput value={maxAmt} onChange={setMaxAmt} placeholder="Tanpa batas" /></div>
                </label>
              </div>

              {/* Preferensi perangkat (kunci `avara:inv:count`), bukan filter
                  tampilan: ikut mengubah ringkasan dan PDF. Karena itu tinggal di
                  sini, bukan sebagai baris tersendiri di atas daftar. */}
              <div className="mt-4 flex items-start justify-between gap-3 border-t border-line pt-4">
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold">Hitung investasi sebagai arus kas</div>
               
                </div>
                <Switch checked={countInv} label="Hitung investasi sebagai arus kas"
                        onChange={(v) => { setCountInv(v); localStorage.setItem('avara:inv:count', v ? 'on' : 'off') }} />
              </div>
              {monthTrades.length > 0 && (
                <p className="mt-2 text-[11.5px] text-muted">
                  Bulan ini: dibeli {rupiah(bought)}, dijual {rupiah(sold)}.
                </p>
              )}
            </div>
            <div className="flex gap-2 border-t border-line p-4">
              <button className={btn2 + ' flex-1 !min-h-12 !rounded-full'}
                      onClick={resetFilters}>Atur ulang</button>
              <button className={btn + ' flex-1 !min-h-12 !rounded-full'} onClick={() => setFilterOpen(false)}>Selesai</button>
            </div>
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
              {/* CSV mengikuti daftar yang sedang tampil (bulan + semua filter), jadi hasil "Makan, Oktober" bisa langsung dibuka di Excel. */}
              <button className={sheetRow} disabled={visible.length === 0} onClick={exportCsv} data-export-csv>
                <span className={sheetIcon}><Icon name="file" size={18} /></span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-bold">Ekspor CSV</span>
                 
                </span>
              </button>
             
            </div>
          </div>
        </Modal>
      )}
      {sheet.data?.type === 'cat' && (
        <Modal closing={sheet.closing} onClose={closeOverlay}>
          <div className="max-h-[80vh] w-full max-w-md overflow-auto rounded-2xl bg-white">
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
        <Modal closing={sheet.closing} onClose={closeOverlay}>
          <div className="max-h-[80vh] w-full max-w-md overflow-auto rounded-card bg-white">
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
