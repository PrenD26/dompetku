import { pillBtn } from '../lib/view/ui'
import EmptyState from '../components/ui/EmptyState'
import { useEffect, useMemo, useRef, useState, useLayoutEffect } from 'react'
import { rupiah } from '../lib/util/format'
import { btn, card } from '../lib/view/ui'
import { toast } from '../lib/view/toast'
import {
  activeFilterCount, applyFilters, categoryLines, categoryTrend, CSV_HEADER, csvRows, detailItems,
  groupWithTotals, totalsOf,
} from '../lib/finance/riwayat'
import { downloadCsv } from '../lib/impor/csv'
import MoneyInput from '../components/ui/MoneyInput'
import { monthlySummary, categorySummary } from '../lib/data/local'
import Icon, { hasIcon } from '../components/ui/Icon'
import IconTile from '../components/ui/IconTile'
import CatArt from '../components/ui/CatArt'
import { hasSeni } from '../lib/finance/kategoriSeni'
import WalletMark from '../components/wallet/WalletMark'
import TxRow from '../components/transaction/TxRow'
import { BulkBar, BulkNote, BulkTop, useBulkSelect } from '../components/transaction/BulkSelect'
import Modal from '../components/ui/Modal'
import CalendarPicker from '../components/ui/CalendarPicker'
import DateField from '../components/ui/DateField'
import UnderlineTabs from '../components/ui/UnderlineTabs'
import TabMenempel from '../components/ui/TabMenempel'
import { useIsDesktop } from '../components/layout/OneHeader'
import { Switch } from '../components/ui/Controls'
import Reveal from '../components/ui/Reveal'
import { useViewLayer } from '../lib/view/history'
import { useHeldPanel } from '../lib/view/panel'
import { newestFirst } from '../lib/util/dates'
import { kelompokMap, walletLabels } from '../lib/finance/walletInduk'
import { DESK_COL, DESK_SPLIT } from '../components/layout/Desktop'
import {
  compact, dayLabel, fullDate, label, monthOf, monthsBetween, shift, short, signed, tone, ymd,
} from '../components/riwayat/format'
import {
  FILTER_TITLE, KIND_LABEL, KINDS, NOM_PRESETS, RANGES, roundBtn, segBtn,
} from '../components/riwayat/gaya'
import { namaGrup, petakanKeGrup } from '../lib/finance/kategoriGrup'
import CategoryCard from '../components/riwayat/CategoryCard'
import FlowChart from '../components/riwayat/FlowChart'
import SheetHead from '../components/riwayat/SheetHead'
import FilterOption from '../components/riwayat/FilterOption'
import LaporanBulanan from '../components/riwayat/LaporanBulanan'

export default function Riwayat({
 onEdit, onBulkDelete, onBulkCategory, onDuplicate, onSelecting, liveGroup = 0, categories, grupGroups = [], grupMap = [], wallets, investments, trades, txs, openings, liveSaldo, liveInvest, userName, userEmail, focusTxs = null,
 budgets = [], spent = null, goals = [], goalEntries = [], paydayDay = null,
}) {
  const current = monthOf(new Date())
  const isDesktop = useIsDesktop()
  const [range, setRange] = useState('6')
  const [month, setMonth] = useState(current)
  const [kind, setKind] = useState('semua')
  const [catFilter, setCatFilter] = useState('')
  const [sec, setSec] = useState('transaksi')
  const [reportOpen, setReportOpen] = useState(false)
  const [reportMonth, setReportMonth] = useState(current)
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

  /* Kalender, rincian kategori, lembar filter, dan laporan bulanan adalah
     modal di halaman ini: back menutupnya, bukan keluar dari tab Riwayat. */
  const closeOverlay = () => {
    setCalOpen(false); setCatDetail(null); setMonthDetail(null); setFilterOpen(''); setReportOpen(false)
  }
  useViewLayer(calOpen || !!catDetail || !!monthDetail || filterOpen || reportOpen, closeOverlay)

  /* Modal di halaman ini ditahan sebentar saat ditutup supaya
     `anim-swipe-out` sempat tergambar (lihat lib/panel.js). Nilainya digabung
     jadi satu karena hanya satu yang boleh terbuka; `detail` ikut dibawa agar
     rincian kategori tetap bisa dirender selama animasi tutup. */
  const overlay = catDetail ? { type: 'cat', detail: catDetail }
    : monthDetail ? { type: 'month', month: monthDetail }
    : reportOpen ? { type: 'report' }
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
  /* Mode "Per grup" di kartu kategori: kategori tiap transaksi diganti kunci grupnya, lalu kartu yang sama
     menggambar grup, bukan kategori. Hanya bila jenis itu punya grup. */
  const [modeGrup, setModeGrup] = useState(false)
  const adaGrup = grupGroups.some((g) => g.kind === akind)
  const grupAktif = modeGrup && adaGrup
  const txsKat = useMemo(() => (grupAktif ? petakanKeGrup(txs, grupMap) : txs), [grupAktif, txs, grupMap])
  const lines = useMemo(
    () => categoryLines({ txs: txsKat, trades, kind: akind, endMonth: current, n: lineN, includeInv: countInv }),
    [txsKat, trades, akind, current, lineN, countInv]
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
  const prevCatsKat = useMemo(
    () => (grupAktif ? categorySummary(txsKat, shift(month, -1), trades, countInv) : prevCats),
    [grupAktif, txsKat, month, trades, countInv, prevCats]
  )
  const prevMap = (k) =>
    Object.fromEntries(prevCatsKat.filter((c) => c.kind === k).map((c) => [String(c.category_id ?? ''), Number(c.total)]))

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
  /* Layout effect: header harus sudah berganti saat snapshot transisi diambil. */
  useLayoutEffect(() => {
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

   const exportPdf = async (all, range = null) => {
     setPdfBusy(true)
     try {
       const { buildStatement } = await import('../lib/impor/statement')
       const week = range?.week
       await buildStatement({
         includeInvest: countInv, liveGroup, all,
         month: week ? undefined : reportMonth,
         ...(week ? { from: week, to: range.end, label: range.label, file: `avara-laporan-minggu-${week}.pdf` } : {}),
         userName, userEmail, txs, trades, investments, wallets, openings, categories, liveSaldo, liveInvest,
       })
       toast.success('Laporan PDF diunduh', { id: 'pdf', duration: 2500 })
     } catch (e) {
       toast.error(e.message || 'Gagal membuat PDF')
     }
     setPdfBusy(false)
   }

  const exportCsv = (m = reportMonth, end = shift(m, 1), name = `laporan-${m.slice(0, 7)}.csv`) => {
    const list = txs
      .filter((t) => t.occurred_on >= m && t.occurred_on < end && (t.kind === 'pemasukan' || t.kind === 'pengeluaran'))
      .map((t) => ({ ...t, type: t.kind }))
    downloadCsv(
      name, CSV_HEADER,
      csvRows(list, { cat: catName, wallet: walletName, inv: invName })
    )
    toast.success('CSV laporan diunduh', { id: 'csv', duration: 2500 })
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

  const monthTitle = dayFilter ? fullDate(dayFilter) : label(month)
  const clearRange = () => { setDateFrom(''); setDateTo('') }

  /* Navigator bulan di bilah konteks. Tombolnya h-10 + p-1 = 48 px, sama
     dengan tinggi slot h-12 supaya bilah tidak melompat. */
  const monthBar = (
    <div className="relative flex min-w-0 flex-1 items-center justify-between rounded-full border border-line bg-white p-1">
      <button className={segBtn} aria-label="Bulan sebelumnya" onClick={() => { setMonth(shift(month, -1)); setDayFilter(null) }}>
        <Icon name="chevron-left" size={20} />
      </button>
      <button type="button" onClick={() => setCalOpen(true)} aria-haspopup="dialog"
              className="flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full py-2 text-[15px] font-bold">
        {monthTitle}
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
          <button className={roundBtn} aria-label="Laporan bulanan" aria-haspopup="dialog" aria-expanded={reportOpen}
                  onClick={() => { setReportMonth(current); setReportOpen(true) }}>
            <Icon name="report" size={20} />
          </button>
        </div>
      </div>

      {!isDesktop && !bulk.selecting && (
        <TabMenempel>
          <UnderlineTabs label="Bagian riwayat" value={sec} onChange={setSec}
                         items={[{ key: 'transaksi', label: 'Daftar' }, { key: 'analisis', label: 'Statistik' }]} />
        </TabMenempel>
      )}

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
                          prev={prevSum(akind)} prevMap={prevMap(akind)}
                          catName={grupAktif ? { ...catName, ...namaGrup(grupGroups) } : catName}
                          grup={grupAktif} canGrup={adaGrup} onGrup={setModeGrup}
                          onKind={setAkind} onPick={setCatDetail} onAll={() => setSec('transaksi')} />
            <section className={card}>
              <div className="flex items-center justify-between gap-3">
                <h2 className="m-0 text-[22px] font-extrabold leading-tight">Masuk dan keluar</h2>
                <label className="relative shrink-0">
                  <span className="sr-only">Rentang grafik</span>
                  <select value={range} onChange={(e) => setRange(e.target.value)}
                          className="h-[34px] cursor-pointer appearance-none rounded-full border-0 bg-[var(--chip)] pl-3.5 pr-8 pt-1 text-[13px] font-bold text-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-400">
                    {RANGES.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
                  </select>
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
                    {monthTitle}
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
                          onPick={(d) => { setMonth(d.slice(0, 7) + '-01'); setDayFilter(d); clearRange(); setSec('transaksi'); setCalOpen(false) }}
                          onMonth={(m) => { setMonth(m); setDayFilter(null); clearRange(); setCalOpen(false) }}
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
                                    lead={<span className="oui-tone oui-accent oui-soft grid h-8 w-8 shrink-0 place-items-center rounded-full">
                                      {hasSeni(c.icon)
                                        ? <CatArt name={c.icon} size={22} />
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
                  <FilterOption label="Semua wallet" sel={!walletFilter} lead={<IconTile icon="av-wallet" tint="slate" size={36} />}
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
                    <div className="anim-pilih-in mx-3 mt-2 grid gap-2" data-date-range>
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
      {sheet.data?.type === 'report' && (
        <Modal full closing={sheet.closing} label="Laporan" onClose={closeOverlay}>
          <LaporanBulanan
            month={reportMonth} current={current} today={todayYmd} onMonth={setReportMonth} onClose={() => setReportOpen(false)}
            txs={txs} trades={trades} categories={categories} grupGroups={grupGroups} grupMap={grupMap}
            budgets={budgets} spent={spent} goals={goals} goalEntries={goalEntries} paydayDay={paydayDay}
            onPdf={(all, range) => exportPdf(all, range)} onCsv={(m, end, name) => exportCsv(m, end, name)} pdfBusy={pdfBusy} />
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
