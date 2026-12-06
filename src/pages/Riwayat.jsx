import { useMemo, useState } from 'react'
import { initialsOf, rupiah } from '../lib/util/format'
import { btn, btn2, card, input } from '../lib/view/ui'
import { toast } from '../lib/view/toast'
import { ask } from '../lib/view/confirm'
import { downloadCsv } from '../lib/impor/csv'
import {
  CSV_HEADER, activeFilterCount, applyFilters, categoryTrend, csvRows, detailItems,
  groupWithTotals, isSelectable, totalsOf,
} from '../lib/finance/riwayat'
import MoneyInput from '../components/ui/MoneyInput'
import { monthlySummary, categorySummary, wealthHistory } from '../lib/data/local'
import Icon from '../components/ui/Icon'
import TxRow from '../components/transaction/TxRow'
import Modal from '../components/ui/Modal'
import CalendarPicker from '../components/ui/CalendarPicker'
import DateField from '../components/ui/DateField'
import PriceLine from '../components/invest/PriceLine'
import SegTabs from '../components/ui/SegTabs'
import { Switch } from '../components/ui/Controls'
import Reveal from '../components/ui/Reveal'
import { useViewLayer } from '../lib/view/history'
import { describeSegments, segments, topMover, withChange } from '../lib/finance/kategori'
import { useHeldPanel } from '../lib/view/panel'
import { newestFirst } from '../lib/util/dates'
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
/* Donat di kartu kategori: satu warna (mengikuti jenis), dibedakan lewat
   opasitas supaya aman di mode terang/gelap dan semua warna aksen. Urutan
   opasitas = urutan potongan (terbesar paling pekat); teks persen di tiap
   baris yang membawa informasi, bukan warnanya. Panjang array ini juga batas
   potongan donat: sisanya digabung jadi satu potongan "Lainnya". */
const SEG_OPACITY = [1, 0.78, 0.62, 0.5, 0.4, 0.31, 0.24, 0.18]
const TONE = {
  pengeluaran: { bg: 'bg-neg', text: 'text-neg' },
  pemasukan: { bg: 'bg-brand-500', text: 'text-brand-500' },
}
/* Angka ringkas untuk lubang donat: 4,26 jt / 1,2 M / 850 rb. */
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
const fabBtn = 'flex min-h-14 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-full text-[11.5px] font-bold disabled:cursor-not-allowed disabled:opacity-40'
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
/* Garis kekayaan selebar kartu — bahasa visualnya sama dengan grafik Total
   Kekayaan di Ringkasan (isi bergradasi `--a400` + garis 2,2 px), tapi tanpa
   scroller: jumlah bulan tidak boleh membuat grafik bisa digeser ke samping.
   Grafiknya bisa di-scrub; pilihan disimpan sebagai `month_start`, bukan
   indeks, supaya rentang yang berganti tidak menunjuk bulan yang salah.
   Bulan tanpa snapshot investasi digambar putus-putus dan diberi legenda. */
const WEALTH_LABEL = { month: 'short', year: 'numeric' }
function WealthLine({ rows, summary }) {
  const n = rows.length
  const [picked, setPicked] = useState(null)
  const vals = rows.map((r) => Math.max(0, Number(r.saldo)) + Number(r.investasi) + Number(r.tabungan || 0))
  const found = picked ? rows.findIndex((r) => r.month_start === picked) : -1
  const at = found >= 0 ? found : n - 1
  const row = rows[at]
  const prev = at > 0 ? vals[at - 1] : null
  const delta = prev == null ? null : vals[at] - prev
  const firstReal = rows.findIndex((r) => !r.estimated)
  const dashedBefore = firstReal < 0 ? n - 1 : firstReal > 0 ? firstReal : null
  const anyEstimated = firstReal !== 0
  const s = summary?.[at]
  const sp = summary?.[at - 1]
  const insight = s && sp && sp.expense > 0 && s.expense > 0
    ? (() => {
        const d = s.expense - sp.expense
        if (!d) return { text: 'Pengeluaran sama dengan bulan lalu' }
        const pct = Math.abs((d / sp.expense) * 100).toFixed(1).replace('.', ',')
        return { text: `Pengeluaran ${d > 0 ? 'naik' : 'turun'} ${pct}% dari bulan lalu`, up: d > 0 }
      })()
    : null
  return (
    <>
      {n > 1 && (
        <PriceLine values={vals} gradientId="riwayatWealthFill" label="Total kekayaan per bulan"
                   ariaLabel="Grafik total kekayaan per bulan. Geser atau ketuk untuk membaca satu bulan."
                   pick={found >= 0 ? found : null} onPick={(k) => setPicked(rows[k].month_start)}
                   dashedBefore={dashedBefore} className="mt-2" />
      )}
      <div className="mt-1.5 flex items-baseline justify-between gap-2 text-[11px]">
        <span className="min-w-0 truncate text-muted" data-wealth-month>
          {label(row.month_start, WEALTH_LABEL)}{row.estimated ? ' · perkiraan' : ''}
        </span>
        <span className="flex shrink-0 items-baseline gap-2">
          {delta !== null && delta !== 0 && (
            <span data-wealth-delta
                  className={'text-[10.5px] font-bold tabular-nums ' + (delta > 0 ? 'text-pos' : 'text-neg')}>
              {(delta > 0 ? '+' : '') + short(delta)}
            </span>
          )}
          <b className="tabular-nums" data-wealth-total>{short(vals[at])}</b>
        </span>
      </div>
      {n > 1 && (
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-muted">
          {anyEstimated && (
            <>
              <span className="inline-flex items-center gap-1">
                <span aria-hidden="true" className="h-[2px] w-4 rounded-full bg-[var(--a400)]" />Aktual
              </span>
              <span className="inline-flex items-center gap-1">
                <span aria-hidden="true" className="w-4 border-t-2 border-dashed border-[var(--a400)]" />Perkiraan
              </span>
            </>
          )}
          {found >= 0 ? (
            <button type="button" onClick={() => setPicked(null)}
                    className="ml-auto cursor-pointer rounded-full border border-line px-2.5 py-1 text-[11px] font-bold text-brand-600 transition-colors hover:bg-[var(--chip)]">
              Terbaru
            </button>
          ) : (
            <span className={anyEstimated ? '' : 'ml-auto'}>· geser grafik untuk melihat bulan lain</span>
          )}
        </div>
      )}
      {insight && (
        <div className="mt-2.5 border-t border-line pt-2.5" data-wealth-insight>
          {insight.up === undefined ? (
            <span className="text-[11.5px] text-muted">{insight.text}</span>
          ) : (
            <span className={'inline-flex items-center gap-1 text-[11.5px] font-bold ' + (insight.up ? 'text-neg' : 'text-pos')}>
              <Icon name="trend" size={12} className={insight.up ? '' : 'rotate-180'} />
              {insight.text}
            </span>
          )}
        </div>
      )}
    </>
  )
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

/* Donat proporsi. Satu lingkaran per potongan (`stroke-dasharray`), dimulai
   dari jam 12 searah jarum jam; jeda kecil antar potongan dikurangkan dari
   panjang busur supaya tetap rapi tanpa path manual. Angka total ringkas ada
   di lubang tengah; nilai penuhnya lewat `title` dan teks pembaca layar. */
const DONUT_R = 43.75
const DONUT_SW = 12.5
const DONUT_GAP = 1.2
function Donut({ segs, tone, total, ariaLabel }) {
  const C = 2 * Math.PI * DONUT_R
  const gap = segs.length > 1 ? DONUT_GAP : 0
  let acc = 0
  return (
    <div className="relative mx-auto mt-5 h-40 w-40">
      <svg role="img" aria-label={ariaLabel} viewBox="0 0 100 100" className={'h-full w-full -rotate-90 ' + tone.text}>
        {segs.map((sg, i) => {
          const len = sg.share * C
          const dash = Math.max(len - gap, 0.5)
          const el = (
            <circle key={sg.key} cx="50" cy="50" r={DONUT_R} fill="none" stroke="currentColor"
                    strokeWidth={DONUT_SW} strokeDasharray={`${dash} ${C - dash}`} strokeDashoffset={-acc}
                    style={{ opacity: SEG_OPACITY[i] ?? SEG_OPACITY[SEG_OPACITY.length - 1] }} />
          )
          acc += len
          return el
        })}
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <span className="text-[13px] leading-tight text-muted">Total</span>
        <b className="text-[24px] font-extrabold leading-tight tabular-nums" title={rupiah(total)}>{compact(total)}</b>
        <span className="sr-only">{rupiah(total)}</span>
      </div>
    </div>
  )
}

/* Rincian kategori untuk satu jenis (pengeluaran/pemasukan).
   Di scope modul, BUKAN di dalam `Riwayat`: komponen yang dideklarasikan di
   dalam render punya identitas baru setiap render, jadi setiap ganti jenis/
   bulan/filter React menganggapnya tipe lain dan me-remount seluruh kartu.
   Data, pembanding bulan lalu, dan pembuka rincian masuk lewat prop. */
function Breakdown({ title, k, rows: rawRows, total, prev, prevMap = {}, onPick, catIcon = {} }) {
  const rows = withChange(rawRows, prevMap, prev ?? 0)
  const segs = segments(rows, total, SEG_OPACITY.length)
  const mover = topMover(rows)
  const tone = TONE[k] ?? TONE.pengeluaran
  const pct = (v) => (total > 0 ? Math.round((v / total) * 100) : 0)
  const delta = prev === null ? null : total - prev
  const up = delta !== null && delta > 0
  /* Warnanya mengikuti makna, bukan arah panah: pengeluaran naik = perlu
     perhatian (merah), pemasukan naik = kabar baik (hijau). */
  const good = k === 'pengeluaran' ? delta < 0 : delta > 0
  const deltaTone = !delta ? 'text-muted' : good ? 'text-pos' : 'text-neg'
  const showDelta = delta !== null && total + prev > 0
  return (
    <section className={card}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="m-0 text-[22px] font-extrabold leading-tight">{title}</h2>
        {rows.length > 0 && <span className="shrink-0 text-[13px] text-muted">{rows.length} kategori</span>}
      </div>
      {rows.length === 0 && <p className="mt-2 text-sm text-muted">Belum ada data bulan ini.</p>}
      {segs.length >= 1 && (
        <Donut segs={segs} tone={tone} total={total}
               ariaLabel={'Proporsi ' + title.toLowerCase() + ': ' + describeSegments(segs)} />
      )}
      <div className="mt-5">
        {rows.map((r, i) => {
          const inv = r.category_id === '__inv_beli' || r.category_id === '__inv_jual'
          const none = !r.category_id
          const icon = inv ? 'trend' : none ? 'question' : catIcon[r.category_id]
          const shade = SEG_OPACITY[Math.max(0, Math.min(i, segs.length - 1))] ?? SEG_OPACITY[0]
          return (
            <button
              key={r.category_id + r.name}
              onClick={() => onPick({ kind: k, category_id: r.category_id, name: r.name })}
              className={'flex w-full cursor-pointer items-center gap-3.5 py-3.5 text-left ' + (i > 0 ? 'border-t border-line' : '')}
            >
              {/* Lingkaran ikon 44 px: ikon kategori, inisial dua kata bila tak
                  ada ikon, atau ikon khusus (investasi & tanpa kategori).
                  Murni hiasan, jadi aria-hidden. */}
              <span aria-hidden="true"
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--chip2)] text-[13px] font-extrabold text-ink">
                {icon ? <Icon name={icon} size={18} /> : initialsOf(r.name)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-semibold leading-tight">{r.name}</span>
                <span className="mt-1 flex items-center gap-1.5 text-[13.5px] text-muted">
                  {/* Titik warna = warna potongan di donat. */}
                  <span aria-hidden="true" className={'h-2.5 w-2.5 shrink-0 rounded-full ' + tone.bg}
                        style={{ opacity: shade }} />
                  <span className="tabular-nums">{pct(r.total)}%</span>
                  <ChangeChip change={r.change} k={k} />
                </span>
              </span>
              <b className="shrink-0 text-[16px] tabular-nums">{rupiah(r.total)}</b>
            </button>
          )
        })}
      </div>
      {/* Satu blok pembanding bulan lalu di dasar kartu: kategori yang paling
          berubah + total kartu dan arah perubahannya. */}
      {(mover || showDelta) && (
        <div className="mt-1 border-t border-line pt-3">
          {mover && (
            <p className="m-0 mb-2 text-[12px] leading-snug text-muted">
              {mover.change.type === 'new'
                ? <>Baru bulan ini: <b className="text-ink">{mover.name}</b> {rupiah(mover.total)}</>
                : <><b className="text-ink">{mover.name}</b> paling berubah: {mover.change.type === 'up' ? 'naik' : 'turun'} {rupiah(Math.abs(mover.change.diff))} dari bulan lalu</>}
            </p>
          )}
          {showDelta && (prev === 0 ? (
            <div className="text-[12px] text-muted">Belum ada data bulan lalu</div>
          ) : delta === 0 ? (
            <div className="text-[12px] text-muted">Sama dengan bulan lalu</div>
          ) : (
            <>
              <div className={'inline-flex items-center gap-1 text-[12px] font-bold ' + deltaTone}>
                <Icon name={up ? 'arrow-up' : 'arrow-down'} size={11} />
                {up ? 'Naik ' : 'Turun '}{rupiah(Math.abs(delta))}
              </div>
              <div className="text-[11.5px] text-muted">
                {Math.abs((delta / prev) * 100).toFixed(1).replace('.', ',')}% dari bulan lalu
              </div>
            </>
          ))}
        </div>
      )}
    </section>
  )
}

export default function Riwayat({
 onEdit, onBulkDelete, onBulkCategory, onDuplicate, gtx = [], liveGroup = 0,categories, wallets, investments, trades, txs, openings, snapshots, liveSaldo, liveInvest, userName, userEmail,
}) {
  const current = monthOf(new Date())
  const [range, setRange] = useState('6')
  const [month, setMonth] = useState(current)
  const [kind, setKind] = useState('semua')
  const [catFilter, setCatFilter] = useState('')
  const [sec, setSec] = useState('transaksi')
  const [pdfOpen, setPdfOpen] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
   const [dayFilter, setDayFilter] = useState(null)
   const [calOpen, setCalOpen] = useState(false)

const [pdfBusy, setPdfBusy] = useState(false)
   const [countInv, setCountInv] = useState(() => localStorage.getItem('avara:inv:count') !== 'off')
   const [catDetail, setCatDetail] = useState(null) // { kind, category_id, name }
   const [monthDetail, setMonthDetail] = useState(null) // 'YYYY-MM-01' saat rincian bulan dari grafik Tren terbuka
   /* Filter lanjutan (lembar filter) + pencarian di daftar. `scopeAll` melebarkan
      daftar ke semua bulan; rentang tanggal juga melebarkannya. */
   const [query, setQuery] = useState('')
   const [walletFilter, setWalletFilter] = useState('')
   const [dateFrom, setDateFrom] = useState('')
   const [dateTo, setDateTo] = useState('')
   const [minAmt, setMinAmt] = useState('')
   const [maxAmt, setMaxAmt] = useState('')
   const [scopeAll, setScopeAll] = useState(false)
   /* Mode pilih: aksi massal (hapus, ganti kategori, duplikat). Tidak memakai
      gestur geser per baris karena geser horizontal sudah dipakai pindah menu. */
   const [selecting, setSelecting] = useState(false)
   const [picked, setPicked] = useState(() => new Set())
   const [catPick, setCatPick] = useState(null) // { n, kind } saat pemilih kategori massal terbuka
   const [bulkBusy, setBulkBusy] = useState(false)

  /* Kalender, rincian kategori, lembar filter, unduhan PDF, dan pemilih
     kategori massal adalah modal di halaman ini: back menutupnya, bukan keluar
     dari tab Riwayat. */
  const closeOverlay = () => {
    setCalOpen(false); setCatDetail(null); setMonthDetail(null); setFilterOpen(false); setPdfOpen(false); setCatPick(null)
  }
  useViewLayer(calOpen || !!catDetail || !!monthDetail || filterOpen || pdfOpen || !!catPick, closeOverlay)

  /* Modal di halaman ini ditahan sebentar saat ditutup supaya
     `anim-swipe-out` sempat tergambar (lihat lib/panel.js). Nilainya digabung
     jadi satu karena hanya satu yang boleh terbuka; `detail` ikut dibawa agar
     rincian kategori tetap bisa dirender selama animasi tutup. */
  const overlay = catPick ? { type: 'catpick', ...catPick }
    : catDetail ? { type: 'cat', detail: catDetail }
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
  const wealth = useMemo(
    () => wealthHistory({ openings, txs, trades, snapshots, months: n + 1, gtx }),
    [openings, txs, trades, snapshots, n, gtx]
  )
   const cats = useMemo(() => categorySummary(txs, month, trades, countInv), [txs, month, trades, countInv])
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
  const walletName = Object.fromEntries(wallets.map((w) => [w.id, w.name]))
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

  // Total kekayaan: bulan berjalan memakai angka langsung
  const wealthRows = wealth.map((r, i) =>
    i === wealth.length - 1 ? { ...r, saldo: liveSaldo, investasi: liveInvest, tabungan: liveGroup, estimated: false } : r
  )
  const shownWealth = wealthRows.slice(-n)
  const prevRow = wealthRows.length >= 2 ? wealthRows[wealthRows.length - 2] : null
  const nowTotal = liveSaldo + liveInvest + liveGroup
  const prevTotal = prevRow ? Number(prevRow.saldo) + Number(prevRow.investasi) + Number(prevRow.tabungan || 0) : null
  const diff = prevTotal === null ? null : nowTotal - prevTotal
  const diffPct = prevTotal ? (diff / prevTotal) * 100 : null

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
  /* Daftar memakai bulan terpilih, kecuali rentang tanggal kustom atau "semua
     bulan" sedang aktif — keduanya melintasi bulan. Filter, pencarian, total,
     CSV, dan aksi massal semuanya bekerja pada `visible` yang sama. */
  const wide = scopeAll || Boolean(dateFrom || dateTo)
  const pool = wide ? allItems : items
  const names = { cat: catName, wallet: walletName, inv: invName }
  const filters = { kind, catFilter, walletFilter, dayFilter, query, minAmt, maxAmt, dateFrom, dateTo, countInv }
  const visible = applyFilters(pool, filters, names)
  const shown = totalsOf(visible, countInv)
  const advCount = activeFilterCount(filters)
  const hasFilter = kind !== 'semua' || advCount > 0 || Boolean(dayFilter) || query.trim() !== '' || scopeAll
  const resetFilters = () => {
    setKind('semua'); setCatFilter(''); setDayFilter(null); setWalletFilter(''); setQuery('')
    setDateFrom(''); setDateTo(''); setMinAmt(''); setMaxAmt(''); setScopeAll(false)
  }

  /* Rentang tanggal memakai kalender aplikasi (DateField), bukan input date
     bawaan perangkat. Kalender tidak punya batas min/max, jadi ujung lain
     ikut digeser bila rentangnya terbalik (Dari > Sampai atau sebaliknya). */
  const pickFrom = (d) => { setDateFrom(d); if (dateTo && dateTo < d) setDateTo(d); setDayFilter(null) }
  const pickTo = (d) => { setDateTo(d); if (dateFrom && dateFrom > d) setDateFrom(d); setDayFilter(null) }

  /* Aksi massal hanya berlaku untuk baris yang SEDANG terlihat: pilihan yang
     tersembunyi oleh filter/bulan baru tidak ikut terhapus diam-diam. */
  const selectable = visible.filter(isSelectable)
  const pickedRows = selectable.filter((x) => picked.has(x.id))
  const pickedKinds = new Set(pickedRows.map((x) => x.kind))
  const pickedKind = pickedKinds.size === 1 ? [...pickedKinds][0] : null
  const canCategory = pickedRows.length > 0 && (pickedKind === 'pemasukan' || pickedKind === 'pengeluaran')
  const clearSelection = () => { setSelecting(false); setPicked(new Set()) }
  const togglePick = (id) => setPicked((prev) => {
    const next = new Set(prev)
    if (next.has(id)) next.delete(id); else next.add(id)
    return next
  })
  const runBulk = async (fn) => {
    if (bulkBusy) return
    setBulkBusy(true)
    try {
      if ((await fn()) !== false) clearSelection()
    } finally {
      setBulkBusy(false)
    }
  }
  const bulkDelete = () => runBulk(async () => {
    const n = pickedRows.length
    if (!await ask(`Hapus ${n} transaksi? Kamu masih bisa mengurungkannya sebentar setelah ini.`)) return false
    return onBulkDelete(pickedRows)
  })
  const bulkCategory = (categoryId) => {
    setCatPick(null)
    return runBulk(() => onBulkCategory(pickedRows, categoryId))
  }
  const duplicate = () => {
    if (pickedRows.length !== 1) return
    onDuplicate(pickedRows[0])
    clearSelection()
  }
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
  const wEmpty = shownWealth.every((r) => Number(r.saldo) + Number(r.investasi) === 0)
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

      {/* Kartu hero bulan ini: hasil (Saldo Bersih) jadi angka besar, komponennya
          jadi dua sel kecil di bawah. Pendar `.hero-wash` sama dengan kartu Total
          Kekayaan (index.css) — di mode gelap arahnya dibalik. */}
      <section className="relative mt-3 overflow-hidden rounded-card border border-line bg-white">
        <div className="pointer-events-none absolute inset-0 hero-wash" />
        <div className="relative p-4 sm:p-5">
          <div className="text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-muted">Saldo Bersih</div>
          {/* `break-words`: nominal 12 digit ("- Rp 999.999.999.999") lebih lebar
              dari 254 px di layar 320, dan angka ini tidak boleh terpotong atau
              keluar kartu — lebih baik turun baris. */}
          <div className={'mt-0.5 break-words text-[26px] font-extrabold leading-tight tabular-nums ' + tone(net)}>{signed(net)}</div>
          <div className="mt-3 grid grid-cols-2 divide-x divide-line border-t border-line pt-3">
            <div className="min-w-0 pr-3">
              <div className="text-[12px] text-muted">Pemasukan</div>
              <div className="mt-0.5 truncate text-[14px] font-bold tabular-nums text-pos">{rupiah(income)}</div>
            </div>
            <div className="min-w-0 pl-3">
              <div className="text-[12px] text-muted">Pengeluaran</div>
              <div className="mt-0.5 truncate text-[14px] font-bold tabular-nums text-neg">{rupiah(expense)}</div>
            </div>
          </div>
        </div>
      </section>

      <SegTabs className="mt-3 lg:hidden" role="tablist" label="Bagian riwayat"
               value={sec} onChange={setSec}
               items={[['transaksi', 'Transaksi'], ['kategori', 'Kategori'], ['tren', 'Tren']].map(([key, label]) => ({ key, label }))} />

      {/* Mobile: satu bagian per tab. Desktop: daftar transaksi di kolom kiri,
          Tren + Kategori di kolom kanan (urutan lama `lg:order` digantikan
          penempatan grid). `grid-cols-1` wajib: tanpa `minmax(0,1fr)` track
          auto melebar mengikuti min-content kartu (grafik & baris chip), jadi
          kartu bisa lebih lebar dari layar 390 px. */}
      <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start">
        {/* ===== Tren ===== */}
        <section className={vis('tren') + ' min-w-0 lg:col-start-2 lg:row-start-1'}>
          <div className="flex flex-col gap-4">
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

            <section className={card}>
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="m-0 text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-muted">Total Kekayaan</h2>
                {diff !== null && diff !== 0 && (
                  <span className={'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-[3px] text-[11px] font-bold '
                    + (diff > 0 ? 'bg-[var(--ok-bg)] text-pos' : 'bg-[var(--alert-bg)] text-neg')}>
                    <Icon name="trend" size={12} className={diff > 0 ? '' : 'rotate-180'} />
                    {diffPct !== null
                      ? `${diff > 0 ? '+' : ''}${diffPct.toFixed(1).replace('.', ',')}%`
                      : signed(diff)}
                  </span>
                )}
              </div>
              {/* Angka kekayaan diturunkan (20 px) dan badge selisih menggantikan
                  kotak pembanding: kartu ini pelengkap, bukan hero halaman. */}
              <div className="mt-1 break-words text-[20px] font-extrabold leading-tight tabular-nums">{rupiah(nowTotal)}</div>
              {/* Komposisi kekayaan sebagai baris bertumpuk, bukan satu kalimat
                  "Saldo … + Investasi … + Tabungan bersama …": tiga nominal
                  panjang berdesakan di 11,5 px membungkus tak beraturan di
                  320 px. Label kiri + nominal kanan juga membuat angkanya bisa
                  dibandingkan sekilas. Baris terakhir hanya muncul bila ada
                  bagian tabungan bersama. */}
              <div className="mt-2 text-[12px]">
                {[
                  ['Saldo wallet', liveSaldo],
                  ['Investasi', liveInvest],
                  ...(liveGroup > 0 ? [['Tabungan bersama', liveGroup]] : []),
                ].map(([name, val]) => (
                  <div key={name} className="flex items-baseline justify-between gap-2 border-t border-line py-1.5">
                    <span className="min-w-0 truncate text-muted">{name}</span>
                    <b className="shrink-0 text-right font-bold tabular-nums">{rupiah(val)}</b>
                  </div>
                ))}
              </div>
              {wEmpty ? (
                <p className="mt-3 text-xs text-muted">Belum ada data kekayaan untuk ditampilkan.</p>
              ) : (
                <>
                  <WealthLine key={range} rows={shownWealth} summary={summary} />
                </>
              )}
            </section>
          </div>
        </section>

        {/* ===== Kategori ===== */}
        {/* Tanpa toggle jenis: dua kartu ditumpuk, pengeluaran dulu. Satu kontrol
            lebih sedikit, dan di kolom kanan desktop ruangnya memang sempit. */}
        <section className={vis('kategori') + ' min-w-0 lg:col-start-2 lg:row-start-2'}>
          <div className="flex flex-col gap-4">
            <Breakdown title="Pengeluaran" k="pengeluaran" rows={breakdown('pengeluaran')}
                       total={expense} prev={prevSum('pengeluaran')} prevMap={prevMap('pengeluaran')} onPick={setCatDetail} catIcon={catIcon} />
            <Breakdown title="Pemasukan" k="pemasukan" rows={breakdown('pemasukan')}
                       total={income} prev={prevSum('pemasukan')} prevMap={prevMap('pemasukan')} onPick={setCatDetail} catIcon={catIcon} />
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
            {/* Cari di daftar + tombol mode pilih. Pencarian bekerja pada bulan
                terpilih (atau semua bulan bila diperlebar); `Cari` di header
                Dashboard tetap ada untuk pencarian global. */}
            <div className="mb-2 flex items-center gap-2">
              <label className="relative min-w-0 flex-1">
                <span className="sr-only">Cari di daftar transaksi</span>
                <Icon name="search" size={15} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
                <input type="text" inputMode="search" enterKeyHint="search" autoComplete="off"
                       value={query} onChange={(e) => setQuery(e.target.value)}
                       placeholder="Cari catatan, kategori, nominal"
                       className={input + ' !min-h-11 !rounded-full pl-10 pr-10'} data-riwayat-search />
                {query && (
                  <button type="button" aria-label="Hapus pencarian" onClick={() => setQuery('')}
                          className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 cursor-pointer place-items-center text-muted">
                    <Icon name="x" size={15} />
                  </button>
                )}
              </label>
              <button type="button" aria-pressed={selecting} data-select-toggle
                      onClick={() => (selecting ? clearSelection() : setSelecting(true))}
                      className={btn2 + ' !min-h-11 !rounded-full !px-4 !text-[12.5px]'}>
                {selecting ? 'Selesai' : 'Pilih'}
              </button>
            </div>
            {selecting && (
              <div className="mb-2 px-2" data-selectbar>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-extrabold" aria-live="polite">{pickedRows.length} dipilih</span>
                  <button type="button" disabled={selectable.length === 0}
                          onClick={() => setPicked(pickedRows.length === selectable.length ? new Set() : new Set(selectable.map((x) => x.id)))}
                          className="cursor-pointer text-[12.5px] font-bold text-brand-600 disabled:opacity-40">
                    {pickedRows.length > 0 && pickedRows.length === selectable.length ? 'Kosongkan' : `Pilih semua (${selectable.length})`}
                  </button>
                </div>
                {pickedRows.length > 0 && !canCategory && (
                  <p className="m-0 mt-1 text-[11px] text-muted">
                    Ganti kategori hanya untuk pilihan yang semuanya pemasukan atau semuanya pengeluaran.
                  </p>
                )}
                {selectable.length < visible.length && (
                  <p className="m-0 mt-1 text-[11px] text-muted">
                    Investasi, tabungan bersama, dan catatan yang belum terkirim tidak bisa dipilih.
                  </p>
                )}
              </div>
            )}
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
            {/* Ringkasan hasil filter: jumlah + total masuk/keluar dari baris yang
                tampil, supaya "berapa total Makan bulan ini?" terjawab tanpa
                menjumlah sendiri. Tidak muncul saat tidak ada filter (kartu
                hero di atas sudah memuat total bulan). */}
            {hasFilter && (
              <div className="mt-2 rounded-2xl bg-[var(--chip2)] px-3.5 py-2.5 text-[12px]" data-filter-summary>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate">
                    {dayFilter ? <><b>{dayLabel(dayFilter)}</b> · </> : null}
                    <b>{shown.count}</b> dari {pool.length} transaksi{wide ? ' · lintas bulan' : ''}
                  </span>
                  <button type="button" onClick={resetFilters}
                          className="shrink-0 cursor-pointer font-bold text-brand-600">Atur ulang</button>
                </div>
                {(shown.masuk > 0 || shown.keluar > 0) && (
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-bold tabular-nums">
                    {shown.masuk > 0 && <span className="text-pos">Masuk + {rupiah(shown.masuk)}</span>}
                    {shown.keluar > 0 && <span className="text-neg">Keluar - {rupiah(shown.keluar)}</span>}
                  </div>
                )}
              </div>
            )}
            {groups.length === 0 && (
              <div className="py-8 text-center text-sm text-muted">
                <p className="m-0">{hasFilter ? 'Tidak ada transaksi untuk filter ini.' : 'Tidak ada transaksi.'}</p>
                {query.trim() && !wide && (
                  <button type="button" onClick={() => setScopeAll(true)}
                          className="mt-2 cursor-pointer text-[13px] font-bold text-brand-600">Cari di semua bulan</button>
                )}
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
                    <TxRow card key={x.type + x.id} x={x} accName={walletName} catName={catName} catIcon={catIcon} invName={invName} onOpen={onEdit}
                           select={selecting ? { can: isSelectable(x), checked: picked.has(x.id), toggle: () => togglePick(x.id) } : null} />
                  ))}
                </div>
              </Reveal>
            ))}
            {selecting && (
              <div className="sticky bottom-[calc(7.75rem+env(safe-area-inset-bottom))] z-10 mt-4 lg:bottom-4" data-bulkbar>
                <div className="grid grid-cols-3 gap-1 rounded-full border border-line bg-white p-1.5 pop-shadow">
                  <button type="button" disabled={bulkBusy || pickedRows.length !== 1} onClick={duplicate}
                          className={fabBtn + ' text-brand-600'}>
                    <Icon name="copy" size={18} />Duplikat
                  </button>
                  <button type="button" disabled={bulkBusy || !canCategory}
                          onClick={() => setCatPick({ n: pickedRows.length, kind: pickedKind })}
                          className={fabBtn + ' text-brand-600'}>
                    <Icon name="tag" size={18} />Kategori
                  </button>
                  <button type="button" disabled={bulkBusy || pickedRows.length === 0} onClick={bulkDelete}
                          className={fabBtn + ' text-neg'}>
                    <Icon name="trash" size={18} />Hapus
                  </button>
                </div>
              </div>
            )}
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
              {/* CSV mengikuti daftar yang sedang tampil (bulan + semua filter +
                  pencarian), jadi hasil "Makan, Oktober" bisa langsung dibuka di Excel. */}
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
                          {gr.rows.map((x) => <TxRow key={x.type + x.id} x={x} accName={walletName} catName={catName} catIcon={catIcon} invName={invName} onOpen={onEdit} />)}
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
                            <TxRow key={x.type + x.id} x={x} accName={walletName} catName={catName} catIcon={catIcon} invName={invName} onOpen={onEdit} />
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
      {sheet.data?.type === 'catpick' && (
        <Modal closing={sheet.closing} onClose={closeOverlay}>
          <div className="max-h-[80vh] w-full max-w-md overflow-auto rounded-card bg-white">
            <SheetHead title={'Ubah kategori · ' + sheet.data.n + ' transaksi'} sub={sheet.data.kind === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'}
                       onClose={() => setCatPick(null)} />
            <div className="flex flex-wrap gap-1.5 p-4" data-catpick>
              {categories.filter((c) => c.kind === sheet.data.kind).map((c) => (
                <button key={c.id} className={chipSheet(false) + ' disabled:opacity-50'} disabled={bulkBusy}
                        onClick={() => bulkCategory(c.id)}>{c.name}</button>
              ))}
              <button className={chipSheet(false) + ' disabled:opacity-50'} disabled={bulkBusy}
                      onClick={() => bulkCategory(null)}>Tanpa kategori</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
