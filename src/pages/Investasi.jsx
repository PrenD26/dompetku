import EmptyState from '../components/ui/EmptyState'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/data/supabase'
import { rupiah, useMasked } from '../lib/util/format'
import { btn, btn2, card } from '../lib/view/ui'
import {
  TYPE_LABEL, SUBTYPE_LABEL, LOT, COIN_DECIMALS, hasQty, incomeLabel, qtyText, fmtNum, daysSince, gainPct, totalOf, marketKey, allSales, cryptoCode, priceStale,
} from '../lib/finance/investasi'
import { dayLabel, groupByDay, timeLabel } from '../lib/util/dates'
import { toast, useToastFrom, done } from '../lib/view/toast'
import Modal from '../components/ui/Modal'
import Collapse from '../components/ui/Collapse'
import Icon from '../components/ui/Icon'
import AssetIcon from '../components/invest/AssetIcon'
import AnimatedRupiah from '../components/ui/AnimatedRupiah'
import BackButton from '../components/ui/BackButton'
import InvestmentForm from '../components/invest/InvestmentForm'
import TradeForm from '../components/invest/TradeForm'
import PriceUpdate from '../components/invest/PriceUpdate'
import EditTrade from '../components/invest/EditTrade'
import GoldChart from '../components/invest/GoldChart'
import StockChart from '../components/invest/StockChart'
import MarketTab from '../components/invest/MarketTab'
import MarketDetail from '../components/invest/MarketDetail'
import { buyPreset, heldSets, positionOf } from '../lib/pasar/pasar'
import { useWatchlist } from '../lib/pasar/pantauan'
import { monthSeries, daySeries } from '../lib/pasar/chart'
import { cachedGold, hasGoldChart, loadGold } from '../lib/pasar/gold'
import { cryptoSymbol } from '../lib/pasar/crypto'
import { syncCryptoPrices } from '../lib/pasar/cryptoSync'
import { syncReksadanaPrices } from '../lib/pasar/reksadanaSync'
import ProgressBar from '../components/ui/ProgressBar'
import SegTabs from '../components/ui/SegTabs'
import UnderlineTabs from '../components/ui/UnderlineTabs'
import { ask } from '../lib/view/confirm'
import { useViewLayer } from '../lib/view/history'
import { navTransition } from '../lib/view/vt'
import { useHeldPanel } from '../lib/view/panel'
import { walletLabels } from '../lib/finance/walletInduk'
import { DESK_COL, DESK_SEG, DESK_SPLIT } from '../components/layout/Desktop'

/* Jenis aset di ringkasan. */
const LABEL = TYPE_LABEL
const BADGE = { saham: 'SH', emas: 'Au', reksadana: 'RD', crypto: 'BTC', deposito: 'DP', lainnya: '···' }
const HINT = {
  saham: 'Kode emiten, lot, harga beli', emas: 'Merek, gram, batangan atau digital',
  reksadana: 'Produk, unit, NAV', crypto: 'Koin, jumlah, harga beli', deposito: 'Nominal, bunga, tenor', lainnya: 'Aset lain dengan nilai manual',
}
/* Teks ubin logo di baris aset: kode emiten/koin, selain itu singkatan jenisnya. */
const tileText = (h) => h.type === 'saham' ? String(h.name).trim().toUpperCase().slice(0, 4)
  : h.type === 'crypto' ? String(cryptoCode(h)).slice(0, 4) : (BADGE[h.type] ?? '···')
const ALWAYS = ['saham', 'emas', 'reksadana', 'crypto']
const sgnPct = (n) => (n > 0 ? '+' : n < 0 ? '-' : '') + Math.abs(n).toFixed(1).replace('.', ',') + '%'
const signed = (n) => (n > 0 ? '+ ' : n < 0 ? '- ' : '') + rupiah(Math.abs(n))
const tone = (n) => (n > 0 ? 'text-pos' : n < 0 ? 'text-neg' : 'text-muted')
const pct = (n) => n.toFixed(1).replace('.', ',') + '%'
const shortDate = (d) => new Date(d + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
const SRC = { auto: 'otomatis', manual: 'manual', transaksi: 'dari transaksi' }
/* Tombol aksi: permukaan statis `btn`/`btn2` + ukuran dipadatkan. Tanpa
   `hover:brightness-*` tambahan supaya tidak ada sorot yang menempel di layar
   sentuh (sumber kesan berkedip pada tombol aksi). */
const act = 'min-w-0 flex-1 !min-h-10 !px-2 !text-[13px] whitespace-nowrap'
const iconBtn = 'grid shrink-0 place-items-center rounded-xl border border-line bg-white text-brand-600'

const tradeQty = (h, t) =>
  h.type === 'saham' ? `${fmtNum(t.quantity / LOT)} lot`
    : h.type === 'emas' ? `${fmtNum(t.quantity)} gram`
      : h.type === 'reksadana' ? `${fmtNum(t.quantity)} unit`
        : h.type === 'crypto' ? `${fmtNum(t.quantity, COIN_DECIMALS)} ${cryptoCode(h)}` : ''

function Tile({ label, value, sub, cls = '' }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] text-muted">{label}</div>
      <div className={'mt-0.5 truncate text-[13.5px] font-bold tabular-nums ' + cls}>{value}</div>
      {sub && <div className="truncate text-[10.5px] text-muted">{sub}</div>}
    </div>
  )
}

/* Garis mini nilai portofolio di kartu atas Ringkasan (tanpa sumbu; skala dari data itu sendiri). */
function Spark({ values }) {
  if (values.length < 2) return null
  const lo = Math.min(...values)
  const span = Math.max(...values) - lo || 1
  const d = values.map((v, i) => `${i === 0 ? 'M' : 'L'}${((i / (values.length - 1)) * 104).toFixed(1)} ${(36 - ((v - lo) / span) * 32).toFixed(1)}`).join(' ')
  return (
    <svg viewBox="0 0 104 40" preserveAspectRatio="none" aria-hidden="true" className="h-11 w-[104px] shrink-0">
      <path d={d} fill="none" stroke="var(--wgt-bar-on)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export default function Investasi({ userId, holdings, wallets = [], snapshots = [], online, reload }) {
  const [panel, setPanel] = useState(null)
  /* `exp` = aset yang rinciannya dibuka (ketuk barisnya), `open` = aset yang
     riwayat transaksinya dibuka. */
  const [exp, setExp] = useState({})
  const [open, setOpen] = useState({})
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  /* Kode aset yang harganya tidak ditemukan server. Ditampilkan sebagai catatan
     di baris asetnya, bukan toast global: kode yang salah ketik tidak perlu
     menyodok layar setiap kali halaman dibuka. */
  const [missed, setMissed] = useState([])
  const [view, setView] = useState('portfolio')
  /* Dua tingkat: Ringkasan (`kelas` null: satu kartu per jenis aset) dan halaman
     satu jenis aset (`kelas` = saham | emas | reksadana | crypto | ...), yang punya
     bagian `sub` sendiri: Dimiliki / Jelajahi (harga pasar) / Riwayat. `detail` =
     pilihan di Jelajahi yang sedang dibuka di view 'detail', disimpan terpisah
     supaya Jelajahi tidak kehilangan tempatnya saat kembali. `tab` hanya kunci
     posisi gulir. */
  const [kelas, setKelas] = useState(null)
  const [sub, setSub] = useState('dimiliki')
  const tab = kelas ? kelas + ':' + sub : 'ringkasan'
  const [detail, setDetail] = useState(null)
  /* Teks kotak cari Pasar ada di sini, bukan di MarketTab: tab itu di-unmount saat
     detail dibuka, jadi kembali tanpa ini daftar berubah dari hasil cari ke daftar
     biasa dan posisi gulir yang dipulihkan tidak lagi cocok. */
  const [marketText, setMarketText] = useState('')
  const [marketFilter, setMarketFilter] = useState('semua')
  const [watch, toggleWatch] = useWatchlist()
  const [salesFilter, setSalesFilter] = useState('semua')
  useToastFrom(error, setError)
  useToastFrom(info, setInfo, 'info')

  /* Dua lapisan: "Riwayat jual" (halaman di dalam tab) dan modal form.
     Kunci berbeda supaya back pertama menutup modal, berikutnya kembali ke portofolio. */
  useViewLayer(view !== 'portfolio', () => navTransition('fade', () => setView('portfolio')), 'inv')
  useViewLayer(!!panel, () => setPanel(null), 'view')
  /* Lapisan halaman jenis aset tetap terpasang selama layar anak (Riwayat jual, detail pasar) terbuka di atasnya.
     Dulu lapisan ini dilepas saat itu (`view === 'portfolio'`), sehingga `history.back()`-nya bertabrakan dengan
     lapisan 'inv' yang baru didorong dan layar langsung terpental kembali: tombol Riwayat terasa mati. */
  useViewLayer(!!kelas, () => navTransition('fade', () => { setKelas(null); setSub('dimiliki') }), 'kelas')

  /* Posisi gulir. Seluruh aplikasi menggulir `window`, dan Portofolio / Pasar /
     Detail / Riwayat jual hanyalah isi berbeda di halaman yang sama, jadi tanpa
     ini: membuka detail dari daftar yang sudah digulir mendarat di tengah
     halaman detail (grafik/ringkasan, bukan harga di atas), dan kembali ke
     daftar mendarat di posisi sisa detail.
     - Meninggalkan daftar: simpan gulir per tab (`remember`, dipanggil SEBELUM
       isi diganti — setelahnya tinggi dokumen sudah menyusut dan gulir terjepit).
     - Layar anak (detail, riwayat jual) selalu mulai dari atas.
     - Kembali ke daftar: pulihkan gulir tab itu.
     Dijalankan di layout effect supaya terjadi sebelum frame dilukis, juga di
     dalam `flushSync` milik navTransition (snapshot baru sudah di posisi benar).
     Pemulihan bawaan browser dimatikan di main.jsx. */
  const scrollAt = useRef({})
  const shownView = useRef(view)
  const remember = () => { scrollAt.current[tab] = window.scrollY }
  useLayoutEffect(() => {
    if (shownView.current === view) return
    shownView.current = view
    window.scrollTo(0, view === 'portfolio' ? scrollAt.current[tab] ?? 0 : 0)
  }, [view]) // eslint-disable-line react-hooks/exhaustive-deps
  /* Pindah antara ringkasan, halaman jenis aset, dan bagiannya: pulihkan gulir
     halaman tujuan (belum pernah dibuka = dari atas). */
  const shownTab = useRef(tab)
  useLayoutEffect(() => {
    if (shownTab.current === tab) return
    shownTab.current = tab
    window.scrollTo(0, scrollAt.current[tab] ?? 0)
  }, [tab])

  const hasAuto = holdings.some((h) => h.qty > 0 && marketKey(h))

  /* `holdings` terbaru dibaca saat respons tiba, bukan saat permintaan dibuat —
     lihat penyaringan `failed` di bawah. */
  const holdingsRef = useRef(holdings)
  holdingsRef.current = holdings
  const inflight = useRef(false)

  /* mode 'auto' = latar belakang (halaman dibuka, kembali online, setelah
     simpan): SENYAP, tidak pernah memunculkan toast. mode 'manual' = tombol
     "Ambil harga otomatis": boleh melapor. Tanpa pemisahan ini, kode saham yang
     salah ketik (mis. BBCQ) memunculkan toast setiap kali halaman dibuka. */
  const refresh = async (mode = 'auto') => {
    if (!navigator.onLine || inflight.current) return
    inflight.current = true
    setRefreshing(true)
    const { data, error } = await supabase.functions.invoke('update-prices')
    inflight.current = false
    setRefreshing(false)
    /* Respons lama bisa mendarat SETELAH asetnya dihapus atau diganti nama.
       Saring dengan aset yang benar-benar ada sekarang, supaya toast untuk
       kode yang sudah tidak dipakai tidak muncul lagi. */
    const live = new Set(holdingsRef.current.filter((h) => h.qty > 0).map(marketKey).filter(Boolean))
    const failed = (data?.failed ?? []).filter((k) => live.has(k))
    setMissed(failed)
    if (mode === 'manual') {
      if (error || data?.error) return setError('Gagal mengambil harga otomatis. Harga terakhir tetap dipakai.')
      if (failed.length)
        setInfo(`Belum berhasil diambil: ${failed.map((k) => k.split(':').pop()).join(', ')}. Harga lama tetap dipakai.`)
    }
    reload()
  }
  useEffect(() => { if (hasAuto && online) refresh() }, [hasAuto, online]) // eslint-disable-line react-hooks/exhaustive-deps

  /* Harga crypto diambil dari Indodax di sisi aplikasi (lihat cryptoSync.js) dan ditulis ke
     asetnya, jadi nilai di Ringkasan dan Total Kekayaan ikut. Dijalankan saat daftar koin
     yang dimiliki berubah atau kembali online; senyap, tidak pernah memunculkan toast. */
  const cryptoKey = holdings.filter((h) => h.type === 'crypto' && h.qty > 0).map((h) => h.id).join(',')
  useEffect(() => {
    if (!cryptoKey || !online) return undefined
    let alive = true
    syncCryptoPrices(supabase, holdingsRef.current).then((n) => { if (alive && n > 0) reload() }).catch(() => {})
    return () => { alive = false }
  }, [cryptoKey, online]) // eslint-disable-line react-hooks/exhaustive-deps

  /* NAV reksa dana diambil dari daftar harian di sisi aplikasi (lihat reksadanaSync.js),
     lalu ditulis ke asetnya. Dijalankan saat daftar reksa dana yang dimiliki berubah
     atau kembali online; senyap, sama seperti crypto. */
  const reksaKey = holdings.filter((h) => h.type === 'reksadana' && h.qty > 0).map((h) => h.id).join(',')
  useEffect(() => {
    if (!reksaKey || !online) return undefined
    let alive = true
    syncReksadanaPrices(supabase, holdingsRef.current).then((n) => { if (alive && n > 0) reload() }).catch(() => {})
    return () => { alive = false }
  }, [reksaKey, online]) // eslint-disable-line react-hooks/exhaustive-deps

  /* Harga buyback emas dimuat untuk merek yang dimiliki, supaya rincian aset bisa menunjukkan
     nilai bila dijual hari ini. Hanya dibaca untuk tampilan; nilai portofolio tidak berubah. */
  const goldKey = [...new Set(holdings.filter((h) => h.type === 'emas' && !h.jewelry && h.qty > 0 && hasGoldChart(h.provider)).map((h) => h.provider))].join(',')
  const [, setGoldTick] = useState(0)
  useEffect(() => {
    if (!goldKey || !online) return undefined
    let alive = true
    Promise.all(goldKey.split(',').map((p) => loadGold(p).catch(() => null))).then(() => { if (alive) setGoldTick((n) => n + 1) })
    return () => { alive = false }
  }, [goldKey, online])

  const close = () => setPanel(null)
  /* `flag === 'again'` = "Simpan cepat" di panel investasi: panel TETAP terbuka
     (isinya sudah dikosongkan di sana) dan hanya data yang dimuat ulang. Panel
     lain menutup seperti biasa. */
  const saved = async (flag) => {
    if (flag !== 'again') setPanel(null)
    await reload(); if (navigator.onLine) refresh()
    if (navigator.onLine) syncCryptoPrices(supabase, holdingsRef.current).then((n) => { if (n > 0) reload() }).catch(() => {})
    if (navigator.onLine) syncReksadanaPrices(supabase, holdingsRef.current).then((n) => { if (n > 0) reload() }).catch(() => {})
    toast.success(flag === 'queued' ? 'Disimpan di HP, dikirim saat internet kembali.' : 'Tersimpan', { id: 'saved', duration: 2500 })
  }
  const active = holdings.filter((h) => h.qty > 0)
  const totalValue = totalOf(holdings)
  const totalCost = active.reduce((s, h) => s + h.cost, 0)
  const totalGain = totalValue - totalCost
  const realized = holdings.reduce((s, h) => s + h.realized, 0)
  // Persen untung/rugi yang belum dijual. Nol saat modal 0 (mis. cuma deposito tanpa biaya):
  // badge-nya juga tidak dirender supaya tidak muncul "+ Rp 0 (+0,0%)".
  const gainPctTotal = totalCost > 0 ? (totalGain / totalCost) * 100 : 0
  const gainPctText = Math.abs(gainPctTotal).toFixed(1).replace('.', ',')
  const gainSign = totalGain > 0 ? '+' : totalGain < 0 ? '-' : ''
  /* Garis hero: nilai portofolio per BULAN dari `wealth_snapshots.investasi`.
     Snapshot diisi job database (biasanya lewat tengah malam), jadi bulan
     berjalan memakai angka hidup — diganti kalau bulan itu sudah punya
     snapshot, bukan ditambah. `monthSeries` menyisakan satu bulan nol sebelum
     investasi pertama supaya garis tidak rata di dasar; kalau riwayat bulanan
     belum mencapai dua bulan, `daySeries` jadi cadangan 30 hari terakhir supaya
     hero tetap punya grafik. */
  const investSeries = useMemo(() => {
    const todayKey = new Date().toLocaleDateString('en-CA')
    const rows = (snapshots || [])
      .filter((s) => s.day)
      .map((s) => ({ day: s.day, val: Number(s.investasi || 0) }))
    const live = { day: todayKey, val: totalValue }
    return { monthly: monthSeries(rows, live), daily: daySeries(rows, live) }
  }, [snapshots, totalValue])
  const masked = useMasked()
  /* Crypto yang dikenal Indodax harganya otomatis, jadi tidak ditawari isian manual
     (akan tertimpa); koin di luar Indodax tetap boleh diisi sendiri. */
  const updatable = active.filter((h) => !h.jewelry && !h.dep && !(h.type === 'crypto' && cryptoSymbol(h.name)))
  const shownTypes = kelas ? [kelas] : []
  /* Merek emas yang punya grafik GoldPedia, diurutkan dari nilai terbesar.
     Dipakai kartu informasi: merek pertama jadi tampilan awal, dan daftarnya
     menandai merek yang benar-benar dipegang. */
  const goldProviders = (() => {
    const total = {}
    for (const h of active) {
      if (h.type === 'emas' && !h.jewelry && hasGoldChart(h.provider)) {
        total[h.provider] = (total[h.provider] ?? 0) + h.value
      }
    }
    return Object.keys(total).sort((a, b) => total[b] - total[a])
  })()
  /* Emiten yang dimiliki, diurutkan dari nilai terbesar — chip pertama adalah
     tampilan awal kartu grafik saham. */
  const sahamCodes = (() => {
    const total = {}
    for (const h of active) {
      if (h.type === 'saham' && h.qty > 0) {
        const code = h.name.trim().toUpperCase()
        total[code] = (total[code] ?? 0) + h.value
      }
    }
    return Object.keys(total).sort((a, b) => total[b] - total[a])
  })()
  /* Grafik muncul di halaman jenisnya sendiri. */
  const goldTab = kelas === 'emas'
  const sahamTab = kelas === 'saham'
  const walletName = walletLabels(wallets)
  const balanceOf = (id) => Number(wallets.find((w) => w.id === id)?.balance ?? 0)

  /* Mengembalikan true hanya kalau aset benar-benar terhapus. Panel ubah aset
     memakai nilai itu untuk menutup dirinya (asetnya sudah tidak ada). */
  const removeInvestment = async (h) => {
    if (!navigator.onLine) { setError('Fitur ini butuh internet.'); return false }
    if (!await ask(`Hapus ${h.name} beserta seluruh riwayatnya?`)) return false
    const { error } = await supabase.from('investments').delete().eq('id', h.id)
    if (error) { setError(error.message); return false }
    setMissed((m) => m.filter((k) => k !== marketKey(h)))
    reload()
    done(`${h.name} dihapus`, { act: 'delete' })
    return true
  }

  const removeTrade = async (t) => {
    if (!navigator.onLine) return setError('Fitur ini butuh internet.')
    if (t.kind !== 'beli' && t.account_id && balanceOf(t.account_id) < Number(t.amount) - Number(t.fee))
      return setError('Tidak bisa menghapus: saldo wallet akan menjadi minus.')
    if (!await ask('Hapus catatan ini?')) return
    const { error } = await supabase.from('investment_trades').delete().eq('id', t.id)
    if (error) setError(error.message)
    else { close(); reload(); done('Catatan investasi dihapus') }
  }

  const openEdit = (h, t) => {
    if (t.account_id && !wallets.some((w) => w.id === t.account_id))
      return setError('Catatan ini memakai wallet yang diarsipkan. Pulihkan wallet dulu sebelum mengubahnya.')
    setPanel({ type: 'edit', h, t })
  }

  /* Ubah identitas aset. Menulis langsung ke server (tanpa antrean offline),
     sama seperti hapus aset — karena itu pintunya juga hanya muncul saat online. */
  const openAsset = (h) => {
    if (!navigator.onLine) return setError('Fitur ini butuh internet.')
    setPanel({ type: 'asset', h })
  }

  const TradeRow = ({ h, t }) => {
    const buy = t.kind === 'beli'
    const title = t.kind === 'dividen' ? incomeLabel(h.type) : hasQty(h.type) ? `${buy ? 'Beli' : 'Jual'} ${tradeQty(h, t)}` : buy ? 'Setoran' : 'Dicairkan'
    const wn = t.account_id ? walletName[t.account_id] ?? 'Wallet' : 'Tanpa wallet'
    const sub = [timeLabel(t.occurred_time), wn, t.fee > 0 ? `biaya ${rupiah(t.fee)}` : null, t.pending ? 'menunggu dikirim' : null].filter(Boolean).join(' · ')
    return (
      <div className="flex items-center justify-between gap-2 border-t border-line py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
                  {t.kind === 'dividen'
            ? <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#E3F4EC] text-pos"><Icon name="flow-in" size={16} /></span>
            : <AssetIcon type={h.type} arah={buy ? 'beli' : 'jual'} size={18} className="h-9 w-9 rounded-xl" fallback={<Icon name={buy ? 'flow-out' : 'flow-in'} size={16} />} />}
          <div className="min-w-0">
            <div className="truncate text-[13px] font-bold">{title}</div>
            <div className="truncate text-[11.5px] text-muted">{sub}</div>
          </div>
        </div>
             <div className="flex shrink-0 items-center gap-1.5">
          <b className={'whitespace-nowrap text-[13px] ' + (buy ? 'text-neg' : 'text-pos')}>
            {buy ? '- ' : '+ '}{rupiah(t.amount)}
          </b>
          {online && h.qty > 0 && !t.pending ? (
            <button aria-label="Ubah catatan" onClick={() => openEdit(h, t)}
                    className="grid h-8 w-8 cursor-pointer place-items-center rounded-xl bg-brand-100 text-brand-600">
              <Icon name="av-pencil" size={15} />
            </button>
          ) : <span className="w-8" />}
        </div>
      </div>
    )
  }

  /* Riwayat transaksi: hairline saja (tanpa kotak tinted) supaya kartu tidak
     punya tiga lapisan latar bertumpuk. */
  const History = ({ h }) => (
    <div className="mt-3 border-t border-line pt-1">
      {h.qty > 0 && (
        <button type="button" className="mt-2 cursor-pointer text-[13px] font-semibold text-brand-600"
                onClick={() => setPanel({ type: 'dividen', h })}>+ Catat {incomeLabel(h.type).toLowerCase()}</button>
      )}
      {groupByDay(h.trades).map((g) => (
        <div key={g.date} className="mt-2 first:mt-0">
          <div className="text-[11.5px] font-bold text-muted">{dayLabel(g.date)}</div>
          <div className="[&>*:first-child]:border-t-0">
            {g.rows.map((t) => <TradeRow key={t.id} h={h} t={t} />)}
          </div>
        </div>
      ))}
    </div>
  )

  /* Aksi per aset: dua tombol teks `flex-1` + dua tombol ikon 36 px. Muat di
     isi kartu 248 px (320 px): 79 + 79 + 36 + 36 + 3 celah 6 = 248. Slot ikon
     terakhir dulu milik hapus aset; sekarang milik pensil (ubah identitas),
     dan hapus aset tinggal di kaki panel ubah aset. */
  const Actions = ({ h }) => (
    <div className="mt-3 flex gap-1.5">
      {hasQty(h.type) && (
        <button className={btn + ' ' + act} onClick={() => setPanel({ type: 'beli', h })}>+ Beli</button>
      )}
      <button className={btn2 + ' ' + act} onClick={() => setPanel({ type: 'jual', h })}>
        {hasQty(h.type) ? 'Jual' : 'Cairkan'}
      </button>
      <button type="button" className={iconBtn + ' h-9 w-9'} aria-expanded={!!open[h.id]}
              aria-label="Riwayat transaksi" title="Riwayat transaksi"
              onClick={() => setOpen({ ...open, [h.id]: !open[h.id] })}>
        <Icon name="chevron-down" size={16} className={'transition-transform ' + (open[h.id] ? 'rotate-180' : '')} />
      </button>
      {online && (
        <button type="button" className={iconBtn + ' h-9 w-9'} aria-label={`Ubah ${h.name}`} title="Ubah aset"
                onClick={() => openAsset(h)}>
          <Icon name="av-pencil" size={16} />
        </button>
      )}
    </div>
  )

  /* Satu aset: baris ringkas; rincian, aksi, dan riwayat terbuka saat diketuk.
     Dipakai akordeon Ringkasan dan halaman satu jenis aset. */
  const renderAsset = (h, logo = false) => {
    const age = daysSince(h.price_updated_at)
    const stale = priceStale(h, age)
    const share = totalValue > 0 && h.value > 0 ? (h.value / totalValue) * 100 : 0
    const goldRows = h.type === 'emas' && !h.jewelry && hasGoldChart(h.provider) ? cachedGold(h.provider)?.rows : null
    const sellback = goldRows?.length ? goldRows[goldRows.length - 1].sellback : 0
    const sellValue = sellback > 0 ? Math.round(h.qty * sellback) : 0
    /* Hanya tampil bila beda berarti dari nilai di portofolio (selisih beli-buyback emas). */
    const showSell = sellValue > 0 && Math.abs(sellValue - h.value) / Math.max(h.value, 1) > 0.005
    const notFound = missed.includes(marketKey(h))
    const isOpen = !!exp[h.id]
    const meta = [h.subtype && SUBTYPE_LABEL[h.subtype], h.venue, qtyText(h)].filter(Boolean).join(' · ')
      || (h.dep ? `${h.rate_pa}% p.a. · ${h.tenor_months} bulan` : '')
    return (
      <div key={h.id} className="border-t border-line">
        {/* Satu baris per aset; rincian, aksi, dan riwayat baru terbuka saat diketuk. */}
        <button type="button" aria-expanded={isOpen} onClick={() => setExp({ ...exp, [h.id]: !isOpen })}
                className="flex w-full cursor-pointer items-center gap-3 py-3 text-left">
          {logo && (
            <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-brand-100 text-[10.5px] font-extrabold tracking-tight text-brand-600">
              {tileText(h)}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <b className="truncate text-[14px]">{h.name}</b>
              {(stale || notFound) && (
                <span className="shrink-0 rounded-full bg-[var(--alert-bg)] px-1.5 py-[1px] text-[9px] font-extrabold uppercase tracking-wide text-[#9A6700]">
                  Cek harga
                </span>
              )}
            </span>
            {meta && <span className="block truncate text-[11.5px] text-muted">{meta}</span>}
          </span>
          <span className="shrink-0 text-right">
            <b className="block text-[14px] tabular-nums">{rupiah(h.value)}</b>
            {!h.jewelry && (
              <span className={'block whitespace-nowrap text-[11px] font-bold tabular-nums ' + tone(h.gain)}>
                {signed(h.gain)} ({pct(gainPct(h))})
              </span>
            )}
          </span>
          <Icon name="chevron-down" size={14} className={'shrink-0 text-muted transition-transform ' + (isOpen ? 'rotate-180' : '')} />
        </button>

        <Collapse open={isOpen} className="pb-4">
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              <Tile label="Modal" value={rupiah(h.cost)} />
              {hasQty(h.type) && <Tile label="Rata-rata" value={rupiah(Math.round(h.avg))} />}
              {share > 0 && <Tile label="Porsi portofolio" value={pct(share)} />}
              {showSell && (
                <Tile label="Nilai jika dijual" value={rupiah(sellValue)}
                      sub={`buyback · ${signed(sellValue - h.cost)} dari modal`} />
              )}
              {hasQty(h.type) && !h.jewelry && (
                <Tile label="Harga sekarang" value={rupiah(h.price)}
                      sub={`${SRC[h.price_source] ?? 'harga'} · ${shortDate(h.price_updated_at)}`} />
              )}
            </div>
            {h.jewelry && <div className="mt-2 text-xs text-muted">Nilai dicatat sebesar harga beli</div>}
            {stale && (
              <div className="mt-2 text-xs text-[#9A6700]">
                {h.price_source === 'auto'
                  ? `Harga otomatis tidak bergerak ${age} hari. Sumber harganya mungkin bermasalah, cek atau isi harga manual.`
                  : `Harga ${age} hari belum diperbarui.`}
              </div>
            )}
            {notFound && (
              <div className="mt-2 text-xs text-[#9A6700]">
                Kode tidak ditemukan di sumber harga. Periksa ejaannya atau isi harga manual.
              </div>
            )}

            {h.dep && (
              <div className="mt-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-bold">Bunga {h.rate_pa}% p.a.</span>
                  <span className="text-[11px] text-muted">{h.tenor_months} bulan</span>
                </div>
                <div className="my-2"><ProgressBar thin value={(h.dep.elapsed / h.dep.days) * 100} /></div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                  <Tile label="Jatuh tempo" value={`${shortDate(h.dep.end)} ${h.dep.end.slice(0, 4)}`} />
                  <Tile label={h.dep.matured ? 'Bunga diterima' : 'Bunga per hari'}
                        value={h.dep.matured ? rupiah(h.dep.netTotal) : '± ' + rupiah(Math.round(h.dep.perDay * (1 - h.dep.taxPct / 100)))} />
                  {!h.dep.matured && (
                    <>
                      <Tile label="Terkumpul" value={rupiah(h.dep.netAccrued)} />
                      <Tile label="Bunga jatuh tempo" value={'+ ' + rupiah(h.dep.netTotal)} cls="text-pos" />
                    </>
                  )}
                </div>
                <div className="mt-2 text-[11px] text-muted">
                  {(h.dep.matured ? 'Sudah masuk ke nilai' : h.accrue_interest ? 'Bunga berjalan sudah masuk ke nilai' : 'Belum masuk ke nilai') + (h.dep.taxPct > 0 ? ` · setelah pajak ${h.dep.taxPct}%` : ' · sebelum pajak')}
                </div>
              </div>
            )}

            <Actions h={h} />
            {open[h.id] && <History h={h} />}
        </Collapse>
      </div>
    )
  }

  const sheet = useHeldPanel(panel)
  /* Panel berbentuk form (tambah aset, ubah aset, beli, jual, ubah catatan) tampil sebagai
     lembar bawah, sama dengan lembar Anggaran dan Tujuan. */
  const fullForm = ['add', 'buy', 'asset', 'edit', 'beli', 'jual', 'dividen'].includes(sheet.data?.type)
  const modals = sheet.data && (fullForm ? (
    <Modal closing={sheet.closing} onClose={close} label="Form investasi"
           penuh={['add', 'buy', 'asset'].includes(sheet.data.type)}>
      {sheet.data.type === 'add' && (
        <InvestmentForm holdings={holdings} wallets={wallets} onSaved={saved} onClose={close} startType={sheet.data.startType} />
      )}
      {sheet.data.type === 'buy' && (
        <InvestmentForm preset={sheet.data.preset} holdings={holdings} wallets={wallets} onSaved={saved} onClose={close} />
      )}
      {sheet.data.type === 'asset' && (
        <InvestmentForm holding={sheet.data.h} holdings={holdings} wallets={wallets}
                        onSaved={saved} onClose={close}
                        onDelete={async () => { if (await removeInvestment(sheet.data.h)) close() }} />
      )}
      {sheet.data.type === 'edit' && (
        <EditTrade holding={sheet.data.h} trade={sheet.data.t} wallets={wallets}
                   onSaved={saved} onClose={close} onDelete={() => removeTrade(sheet.data.t)} />
      )}
      {(sheet.data.type === 'beli' || sheet.data.type === 'jual' || sheet.data.type === 'dividen') && (
        <TradeForm userId={userId} holding={sheet.data.h} mode={sheet.data.type} wallets={wallets} onSaved={saved} onClose={close} />
      )}
    </Modal>
  ) : (
    <Modal closing={sheet.closing} onClose={close}>
      {sheet.data.type === 'pilih' && (
        <div className="pb-2">
          <h2 className="m-0 text-[18px] font-extrabold">Tambah investasi</h2>
          <p className="mb-2 mt-1 text-[12.5px] text-muted">Pilih jenisnya, formulir menyesuaikan.</p>
          {['saham', 'emas', 'reksadana', 'crypto', 'deposito', 'lainnya'].map((k) => (
            <button key={k} type="button" onClick={() => setPanel({ type: 'add', startType: k })}
                    className="flex min-h-14 w-full cursor-pointer items-center gap-3 border-t border-line py-2 text-left first:border-t-0">
              <AssetIcon type={k} size={22} className="h-10 w-10 rounded-xl" fallback={<b className="text-[11px]">{BADGE[k]}</b>} />
              <span className="min-w-0">
                <b className="block text-[14px]">{LABEL[k]}</b>
                <span className="block text-[12px] text-muted">{HINT[k]}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      {sheet.data.type === 'price' && (
        <PriceUpdate userId={userId} items={sheet.data.items} onSaved={saved} onClose={close}
                     onAuto={() => refresh('manual')} canAuto={hasAuto && online} refreshing={refreshing} />
      )}
    </Modal>
  ))

  /* Daftar penjualan per hari: dipakai layar Riwayat jual (dari Ringkasan) dan tab Riwayat di halaman satu jenis aset. */
  const salesList = (list) => (
    <section className={card + ' !py-3'}>
      {list.length === 0 && <p className="py-6 text-center text-sm text-muted">Belum ada penjualan.</p>}
      {groupByDay(list.map((s) => ({ ...s, occurred_on: s.date }))).map((g) => (
        <div key={g.date} className="mt-3 first:mt-0">
          <div className="text-[12px] font-bold text-muted">{dayLabel(g.date)}</div>
          <div className="[&>*:first-child]:border-t-0">
            {g.rows.map((s) => {
                               const q = s.type === 'saham' ? `${fmtNum(s.qty / LOT)} lot`
                : s.type === 'emas' ? `${fmtNum(s.qty)} gram`
                  : s.type === 'reksadana' ? `${fmtNum(s.qty)} unit`
                    : s.type === 'crypto' ? `${fmtNum(s.qty, COIN_DECIMALS)} ${String(s.name).trim().toUpperCase()}` : ''
             
              return (
                <div key={s.id} className="flex items-center justify-between gap-3 border-t border-line py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <AssetIcon type={s.type} arah="jual" fallback={<Icon name="trend" size={18} />} />
                                          <div className="min-w-0">
                      <div className="truncate text-sm font-bold">{s.type === 'deposito' ? 'Cairkan' : 'Jual'} {s.name}</div>
                                            {q && <div className="truncate text-xs"><b>{q}</b></div>}
                      <div className="truncate text-xs text-muted">
                        {[s.venue, `masuk ke ${s.account_id ? walletName[s.account_id] ?? 'wallet diarsipkan' : 'tanpa wallet'}`].filter(Boolean).join(' · ')}
                        {s.pending && ' · menunggu dikirim'}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="whitespace-nowrap text-sm font-bold">{rupiah(Math.round(s.proceeds))}</div>
                    <div className={'whitespace-nowrap text-xs font-medium ' + tone(s.gain)}>{signed(Math.round(s.gain))}</div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </section>
  )

  // ===== Riwayat penjualan =====
  if (view === 'sales') {
    const sales = allSales(holdings)
    const stypes = Object.keys(TYPE_LABEL).filter((t) => sales.some((s) => s.type === t))
    const sf = stypes.includes(salesFilter) ? salesFilter : 'semua'
    const list = sales.filter((s) => sf === 'semua' || s.type === sf)
    const gain = list.reduce((a, s) => a + s.gain, 0)
    return (
      <div>
        <div className="mt-4"><BackButton onClick={() => navTransition('fade', () => setView('portfolio'))}>{kelas ? LABEL[kelas] : 'Investasi'}</BackButton></div>
        <div className={DESK_SPLIT + ' mt-3'}>
          <div className={DESK_COL}>
            <section className="rounded-card border border-line bg-white p-5">
              <div className="text-sm text-muted">Hasil penjualan terealisasi</div>
              <div className={'mt-1 text-3xl font-extrabold ' + tone(gain)}>{signed(Math.round(gain))}</div>
              <div className="mt-1 text-xs text-muted">{list.length} penjualan{sf !== 'semua' ? ` · ${TYPE_LABEL[sf]}` : ''}</div>
            </section>
            <div className="mt-3">
              {stypes.length > 0 && (
                <SegTabs label="Jenis" value={sf} onChange={setSalesFilter} className={'mb-4 ' + DESK_SEG}
                         items={[{ key: 'semua', label: 'Semua' }, ...stypes.map((t) => ({ key: t, label: TYPE_LABEL[t] }))]} />
              )}
            </div>
          </div>
          <div className="min-w-0">{salesList(list)}</div>
        </div>
        {modals}
      </div>
    )
  }

  // ===== Detail pasar =====
  if (view === 'detail' && detail) {
    const goPortfolio = () => {
      const k = detail.kind === 'emas' || detail.kind === 'crypto' ? detail.kind : 'saham'
      scrollAt.current[k + ':dimiliki'] = 0
      navTransition('fade', () => { setKelas(k); setSub('dimiliki'); setView('portfolio') })
    }
    return (
      <div>
        <div className="mt-4"><BackButton onClick={() => navTransition('fade', () => setView('portfolio'))}>{kelas ? LABEL[kelas] : 'Pasar'}</BackButton></div>
        <MarketDetail key={detail.kind + ':' + detail.id} kind={detail.kind} id={detail.id}
                      position={positionOf(detail.kind, detail.id, holdings)}
                      online={online} watched={watch.includes(detail.id)} onToggleWatch={(code) => {
                        const on = watch.includes(code)
                        toggleWatch(code)
                        done(on ? 'Dihapus dari pantauan' : 'Ditambahkan ke pantauan')
                      }}
                      onBuy={() => setPanel({ type: 'buy', preset: buyPreset(detail.kind, detail.id) })}
                      onSell={(h) => setPanel({ type: 'jual', h })}
                      onOpenPortfolio={goPortfolio} />
        {modals}
      </div>
    )
  }

  const openMarket = (item) => { remember(); setDetail(item); navTransition('fade', () => setView('detail')) }
  const goHub = () => { remember(); navTransition('fade', () => { setKelas(null); setSub('dimiliki') }) }
  /* Dimiliki / Jelajahi / Riwayat adalah isi berbeda di halaman yang sama; gulir tiap tab diingat. */
  const pickSub = (v) => { remember(); setSub(v) }

  // ===== Ringkasan: akordeon jenis aset =====
  if (!kelas) {
    /* Urut dari nilai terbesar; jenis yang belum ada ikut di akhir dengan urutan bawaan. */
    const cards = ['saham', 'emas', 'reksadana', 'crypto', 'deposito', 'lainnya']
      .filter((k) => ALWAYS.includes(k) || active.some((h) => h.type === k))
      .map((k, i) => ({ k, i, rows: active.filter((h) => h.type === k), value: totalOf(holdings, k) }))
      .sort((a, b) => (b.value - a.value) || (a.i - b.i))
    const attention = active.filter((h) => {
      return priceStale(h) || missed.includes(marketKey(h))
    })
    const trend = (investSeries.daily.length >= 2 ? investSeries.daily : investSeries.monthly).map((r) => r.val)
    /* Warna bilah dan titik: aksen dengan keburaman menurun, jadi ikut tema dan mode gelap. */
    const seg = (n) => ({ background: 'var(--wgt-bar-on)', opacity: Math.max(0.2, 1 - n * 0.24) })
    /* Teks cari dikosongkan: kotak cari dipakai bersama semua jenis, dan "bbca" tidak
       berarti apa-apa di daftar crypto. */
    const toKelas = (k, s) => { remember(); setMarketText(''); navTransition('fade', () => { setKelas(k); setSub(s) }) }
    const toSales = (k) => { setSalesFilter(k); remember(); navTransition('fade', () => setView('sales')) }
    return (
      <div className="lg:mt-4">
      <div className={DESK_SPLIT}>
      <div className={DESK_COL}>
      {/* Kartu atas dipadatkan: nilai + garis mini, bilah komposisi, lalu modal dan terealisasi satu baris. */}
      <section className="relative mt-4 overflow-hidden rounded-card border border-line bg-white px-5 py-4">
        <div className="pointer-events-none absolute inset-0 hero-wash" />
        <div className="relative">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-extrabold uppercase tracking-[0.12em] text-muted">Nilai Portofolio</span>
            <button type="button" aria-label="Tambah investasi" title="Tambah investasi" disabled={!online}
                    onClick={() => setPanel({ type: 'pilih' })}
                    className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full bg-brand-500 text-white disabled:cursor-not-allowed disabled:opacity-60">
              <Icon name="plus" size={18} />
            </button>
          </div>
          <div className="mt-1 flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-[clamp(24px,7.4vw,30px)] font-extrabold leading-tight tracking-tight tabular-nums">
                <AnimatedRupiah value={totalValue} />
              </div>
              {/* Badge = untung/rugi yang belum dijual. Disembunyikan (bukan dilepas) saat angka disamarkan, supaya tinggi kartu tetap. */}
              {totalCost > 0 && (
                <div aria-hidden={masked || undefined}
                     className={'mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-[3px] text-[11px] font-bold '
                       + (totalGain > 0 ? 'bg-[var(--ok-bg)] text-pos'
                         : totalGain < 0 ? 'bg-[var(--alert-bg)] text-neg' : 'bg-brand-100 text-muted')
                       + (masked ? ' invisible' : '')}>
                  <Icon name="trend" size={12} className={totalGain < 0 ? 'rotate-180' : ''} />
                  {signed(totalGain)} ({gainSign}{gainPctText}%)
                </div>
              )}
            </div>
            <Spark values={trend} />
          </div>
          {totalValue > 0 && (
            <div className="mt-3 flex h-2 gap-[3px]" role="img" aria-label="Komposisi portofolio">
              {cards.filter((c) => c.value > 0).map((c, n) => (
                <i key={c.k} className="block min-w-[6px] rounded-full" style={{ flex: c.value, ...seg(n) }} />
              ))}
            </div>
          )}
          <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-line pt-3 text-[12px] text-muted">
            <span>Modal <b className="tabular-nums text-ink">{rupiah(totalCost)}</b></span>
            {realized !== 0
              ? (
                <button type="button" onClick={() => toSales('semua')} aria-label="Lihat semua penjualan"
                        className="inline-flex cursor-pointer items-center gap-0.5 text-[12px] text-muted">
                  Terealisasi <b className={'tabular-nums ' + tone(realized)}>{signed(realized)}</b>
                  <Icon name="chevron-right" size={14} />
                </button>
              )
              : <span>Di luar Total Saldo</span>}
          </div>
        </div>
      </section>

      {attention.length > 0 && (
        <button type="button" onClick={() => toKelas(attention[0].type, 'dimiliki')}
                className="mt-3 flex w-full cursor-pointer items-center gap-2 rounded-2xl bg-[var(--warn-bg)] px-4 py-2.5 text-left text-[12.5px] font-bold text-[var(--amber)]">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--amber)]" />
          {attention.length} aset perlu dicek
          <span className="ml-auto truncate font-semibold">{attention[0].name}</span>
        </button>
      )}
      </div>

      <div className={DESK_COL}>
      {/* Halaman ini hanya pintu masuk: satu baris per jenis aset, ketuk langsung masuk ke halamannya
          (Dimiliki, Jelajahi, Riwayat, tambah, dan perbarui harga ada di sana). */}
      <h2 className="m-0 mb-1.5 mt-5 px-2 text-[12px] font-bold text-muted lg:mt-0">Jenis aset</h2>
      <section className={card + ' !px-4 !py-1'}>
        {cards.map(({ k, rows, value }, n) => {
          const cost = rows.reduce((a, h) => a + h.cost, 0)
          const gain = rows.reduce((a, h) => a + h.gain, 0)
          const share = totalValue > 0 ? Math.round((value / totalValue) * 100) : 0
          return (
            <button key={k} type="button" onClick={() => toKelas(k, 'dimiliki')}
                    className="flex w-full cursor-pointer items-center gap-3 border-t border-line py-3.5 text-left first:border-t-0">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={rows.length ? seg(n) : { background: 'var(--tile-line)' }} />
              <span className="min-w-0 flex-1">
                <b className="block text-[14px]">{LABEL[k]}</b>
                <span className="block text-[11.5px] text-muted">{rows.length ? `${rows.length} aset · ${share}%` : 'Belum ada'}</span>
              </span>
              {rows.length > 0 && (
                <span className="shrink-0 text-right">
                  <b className="block text-[14px] tabular-nums">{rupiah(value)}</b>
                  <span className={'block text-[11.5px] font-bold ' + tone(gain)}>{cost > 0 ? sgnPct((gain / cost) * 100) : signed(gain)}</span>
                </span>
              )}
              <Icon name="chevron-right" size={16} className="shrink-0 text-muted" />
            </button>
          )
        })}
      </section>
      </div>
      </div>
      {modals}
      </div>
    )
  }

  // ===== Halaman satu jenis aset =====
  const rowsK = active.filter((h) => h.type === kelas)
  const valueK = totalOf(holdings, kelas)
  const costK = rowsK.reduce((a, h) => a + h.cost, 0)
  const gainK = rowsK.reduce((a, h) => a + h.gain, 0)
  const canExplore = kelas === 'saham' || kelas === 'emas' || kelas === 'crypto'
  const subItems = [
    { key: 'dimiliki', label: 'Dimiliki', count: rowsK.length },
    ...(canExplore ? [{ key: 'jelajahi', label: 'Jelajahi' }] : []),
    { key: 'riwayat', label: 'Riwayat' },
  ]
  const subShown = sub === 'jelajahi' && !canExplore ? 'dimiliki' : sub
  const salesK = subShown === 'riwayat' ? allSales(holdings).filter((s) => s.type === kelas) : []
  const gainSales = salesK.reduce((a, s) => a + s.gain, 0)
  return (
    <div>
      <div className="mt-4 flex items-center justify-between gap-2">
        <BackButton onClick={goHub}>Investasi</BackButton>
        {subShown === 'dimiliki' && updatable.some((h) => h.type === kelas) && (
          <button type="button" aria-label="Perbarui harga" title="Perbarui harga"
                  className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-white text-brand-600"
                  onClick={() => setPanel({ type: 'price', items: updatable.filter((h) => h.type === kelas) })}>
            <Icon name="rotate" size={20} />
          </button>
        )}
      </div>

      {/* Nilai jenis aset tanpa kotak: label, angka + lencana, lalu satu baris untung dan modal. */}
      <section className="mt-4 px-1">
        <div className="text-[12px] font-extrabold uppercase tracking-[0.12em] text-muted">{LABEL[kelas]}</div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="text-[clamp(26px,7.4vw,32px)] font-extrabold leading-tight tracking-tight tabular-nums"><AnimatedRupiah value={valueK} /></span>
          {costK > 0 && (
            <span aria-hidden={masked || undefined}
                  className={'inline-flex items-center gap-1 rounded-full px-2 py-[3px] text-[11px] font-bold '
                    + (gainK > 0 ? 'bg-[var(--ok-bg)] text-pos' : gainK < 0 ? 'bg-[var(--alert-bg)] text-neg' : 'bg-brand-100 text-muted')
                    + (masked ? ' invisible' : '')}>
              <Icon name="trend" size={12} className={gainK < 0 ? 'rotate-180' : ''} />
              {sgnPct((gainK / costK) * 100)}
            </span>
          )}
        </div>
        {costK > 0 && (
          <div aria-hidden={masked || undefined} className={'mt-1 text-[12.5px] text-muted' + (masked ? ' invisible' : '')}>
            {gainK < 0 ? 'Rugi' : 'Untung'} <b className={'tabular-nums ' + tone(gainK)}>{signed(gainK)}</b>
            {' · '}Modal <b className="tabular-nums text-ink">{rupiah(costK)}</b>
          </div>
        )}
      </section>

      {/* Tab menempel di bawah bilah atas saat digulir, jadi tiga bagian selalu terjangkau. */}
      <UnderlineTabs label={'Bagian ' + LABEL[kelas]} value={subShown} onChange={pickSub} items={subItems}
                     className="sticky top-[calc(env(safe-area-inset-top)+56px)] z-10 mt-3 lg:top-0" />

      {subShown === 'riwayat' ? (
        <div className="mt-3 lg:max-w-[860px]">
          <div className="px-2 pb-2 text-[12.5px] text-muted">
            Hasil terealisasi <b className={'tabular-nums ' + tone(gainSales)}>{signed(Math.round(gainSales))}</b> · {salesK.length} penjualan
          </div>
          {salesList(salesK)}
        </div>
      ) : subShown === 'jelajahi' ? (
        <div className="mt-3">
          <MarketTab only={kelas} held={heldSets(holdings)} watch={watch} onOpen={openMarket}
                     text={marketText} onText={setMarketText}
                     filter={marketFilter} onFilter={setMarketFilter} />
          {kelas === 'crypto' && (
            <p className="mb-0 mt-4 text-[10.5px] leading-4 text-muted">Harga: Indodax (rupiah). Bisa tertunda.</p>
          )}
        </div>
      ) : (
        <div className="mt-3">
          {rowsK.length === 0 && (
            <EmptyState art="investasi" title={`Belum ada ${LABEL[kelas]}`} className={card + ' lg:max-w-[560px]'}
                        hint={`Tambahkan lewat tombol di bawah${canExplore ? ', atau lihat harga di Jelajahi' : ''}.`} />
          )}
          {(() => {
            const adaGrafik = goldTab || (sahamTab && sahamCodes.length > 0)
            const listNode = (
              <div className={'min-w-0' + (adaGrafik ? ' lg:col-start-1 lg:row-start-1' : '')}>
                <div className={'grid grid-cols-1 gap-3 ' + ''}>
                  {shownTypes.map((type) => {
                    const rows = active.filter((h) => h.type === type)
                    return (
                    <section key={type} className="min-w-0">
                      <h2 className="m-0 mb-1.5 px-2 text-[12px] font-bold text-muted">{TYPE_LABEL[type]} saya</h2>
                      <div className={card + ' !px-4 !py-1'}>
                        <div className="[&>*:first-child]:border-t-0">{rows.map((h) => renderAsset(h, true))}</div>
                        <button type="button" disabled={!online} onClick={() => setPanel({ type: 'add', startType: kelas })}
                                className="flex w-full cursor-pointer items-center gap-3 border-t border-line py-3 text-left text-[14px] font-extrabold text-brand-600 disabled:cursor-not-allowed disabled:opacity-60">
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-[var(--chip)]"><Icon name="plus" size={20} /></span>
                          Tambah {LABEL[kelas]}
                        </button>
                      </div>
                    </section>
                    )
                  })}
                </div>
                {(kelas === 'saham' || kelas === 'emas') && (
                  <p className="mb-0 mt-4 text-[10.5px] leading-4 text-muted">Harga otomatis: GoldPedia, Yahoo Finance (bisa tertunda).</p>
                )}
                {kelas === 'crypto' && (
                  <p className="mb-0 mt-4 text-[10.5px] leading-4 text-muted">Harga otomatis: Indodax, dalam rupiah (bisa tertunda).</p>
                )}
              </div>
            )
            return (
              <div className={adaGrafik
                ? 'lg:grid lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:items-start lg:gap-5'
                : 'lg:max-w-[860px]'}>
                {adaGrafik && (
                  <div className="min-w-0 lg:col-start-2 lg:row-start-1">
                    {goldTab && <GoldChart defaultProvider={goldProviders[0] ?? 'Antam'} held={goldProviders} className="mb-3 lg:mb-0" />}
                    {sahamTab && sahamCodes.length > 0 && <StockChart codes={sahamCodes} className="mb-3 lg:mb-0" />}
                  </div>
                )}
                {listNode}
              </div>
            )
          })()}
        </div>
      )}
      {modals}
    </div>
  )
}
