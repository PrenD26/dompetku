import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/data/supabase'
import { rupiah, useMasked } from '../lib/util/format'
import { btn, btn2, card } from '../lib/view/ui'
import {
  TYPE_LABEL, SUBTYPE_LABEL, LOT, COIN_DECIMALS, hasQty, qtyText, fmtNum, daysSince, gainPct, totalOf, marketKey, allSales, cryptoCode,
} from '../lib/finance/investasi'
import { dayLabel, groupByDay, timeLabel } from '../lib/util/dates'
import { toast, useToastFrom } from '../lib/view/toast'
import Modal from '../components/ui/Modal'
import Collapse from '../components/ui/Collapse'
import Icon from '../components/ui/Icon'
import AnimatedRupiah from '../components/ui/AnimatedRupiah'
import BackButton from '../components/ui/BackButton'
import InvestmentForm from '../components/invest/InvestmentForm'
import TradeForm from '../components/invest/TradeForm'
import PriceUpdate from '../components/invest/PriceUpdate'
import EditTrade from '../components/invest/EditTrade'
import GoldChart from '../components/invest/GoldChart'
import StockChart from '../components/invest/StockChart'
import PortfolioLine from '../components/invest/PortfolioLine'
import MarketTab from '../components/invest/MarketTab'
import MarketDetail from '../components/invest/MarketDetail'
import { buyPreset, heldSets, positionOf, useWatchlist } from '../lib/pasar/pasar'
import { monthSeries, daySeries } from '../lib/pasar/chart'
import { hasGoldChart } from '../lib/pasar/gold'
import { cryptoSymbol } from '../lib/pasar/crypto'
import { syncCryptoPrices } from '../lib/pasar/cryptoSync'
import { syncReksadanaPrices } from '../lib/pasar/reksadanaSync'
import ProgressBar from '../components/ui/ProgressBar'
import SegTabs from '../components/ui/SegTabs'
import { ask } from '../lib/view/confirm'
import { useViewLayer } from '../lib/view/history'
import { navTransition } from '../lib/view/vt'
import { useHeldPanel } from '../lib/view/panel'
import { walletLabels } from '../lib/finance/walletInduk'

/* Jenis aset di ringkasan. */
const LABEL = TYPE_LABEL
const BADGE = { saham: 'SH', emas: 'Au', reksadana: 'RD', crypto: 'BTC', deposito: 'DP', lainnya: '···' }
const HINT = {
  saham: 'Kode emiten, lot, harga beli', emas: 'Merek, gram, batangan atau digital',
  reksadana: 'Produk, unit, NAV', crypto: 'Koin, jumlah, harga beli', deposito: 'Nominal, bunga, tenor', lainnya: 'Aset lain dengan nilai manual',
}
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
    return true
  }

  const removeTrade = async (t) => {
    if (!navigator.onLine) return setError('Fitur ini butuh internet.')
    if (t.kind === 'jual' && t.account_id && balanceOf(t.account_id) < Number(t.amount) - Number(t.fee))
      return setError('Tidak bisa menghapus: saldo wallet akan menjadi minus.')
    if (!await ask('Hapus catatan ini?')) return
    const { error } = await supabase.from('investment_trades').delete().eq('id', t.id)
    if (error) setError(error.message)
    else { close(); reload() }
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
    const title = hasQty(h.type) ? `${buy ? 'Beli' : 'Jual'} ${tradeQty(h, t)}` : buy ? 'Setoran' : 'Dicairkan'
    const wn = t.account_id ? walletName[t.account_id] ?? 'Wallet' : 'Tanpa wallet'
    const sub = [timeLabel(t.occurred_time), wn, t.fee > 0 ? `biaya ${rupiah(t.fee)}` : null, t.pending ? 'menunggu dikirim' : null].filter(Boolean).join(' · ')
    return (
      <div className="flex items-center justify-between gap-2 border-t border-line py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
                  <span className={'grid h-9 w-9 shrink-0 place-items-center rounded-xl ' + (buy ? 'bg-[#FBEAE8] text-neg' : 'bg-[#E3F4EC] text-pos')}>
            <Icon name={buy ? 'arrow-up' : 'arrow-down'} size={16} />
          </span>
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
              <Icon name="pencil" size={15} />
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
          <Icon name="pencil" size={16} />
        </button>
      )}
    </div>
  )

  const sheet = useHeldPanel(panel)
  /* Panel berbentuk form (tambah aset, ubah aset, ubah catatan) memakai
     kerangka panel Catat: layar penuh + geser naik/turun (`Modal full` tanpa
     `origin`). Panel sisanya tetap lembar bawah biasa. */
  const fullForm = ['add', 'buy', 'asset', 'edit'].includes(sheet.data?.type)
  const modals = sheet.data && (fullForm ? (
    <Modal full closing={sheet.closing}>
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
    </Modal>
  ) : (
    <Modal closing={sheet.closing} onClose={close}>
      {(sheet.data.type === 'beli' || sheet.data.type === 'jual') && (
        <TradeForm userId={userId} holding={sheet.data.h} mode={sheet.data.type} wallets={wallets} onSaved={saved} onClose={close} />
      )}
      {sheet.data.type === 'pilih' && (
        <div className="pb-2">
          <h2 className="m-0 text-[18px] font-extrabold">Tambah investasi</h2>
          <p className="mb-2 mt-1 text-[12.5px] text-muted">Pilih jenisnya, formulir menyesuaikan.</p>
          {['saham', 'emas', 'reksadana', 'crypto', 'deposito', 'lainnya'].map((k) => (
            <button key={k} type="button" onClick={() => setPanel({ type: 'add', startType: k })}
                    className="flex min-h-14 w-full cursor-pointer items-center gap-3 border-t border-line py-2 text-left first:border-t-0">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-100 text-[11px] font-extrabold text-brand-600">{BADGE[k]}</span>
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
        <section className="mt-3 rounded-card border border-line bg-white p-5">
          <div className="text-sm text-muted">Hasil penjualan terealisasi</div>
          <div className={'mt-1 text-3xl font-extrabold ' + tone(gain)}>{signed(Math.round(gain))}</div>
          <div className="mt-1 text-xs text-muted">{list.length} penjualan{sf !== 'semua' ? ` · ${TYPE_LABEL[sf]}` : ''}</div>
        </section>
        <div className="mt-3">
          {stypes.length > 0 && (
            <SegTabs label="Jenis" value={sf} onChange={setSalesFilter} className="mb-4"
                     items={[{ key: 'semua', label: 'Semua' }, ...stypes.map((t) => ({ key: t, label: TYPE_LABEL[t] }))]} />
          )}
        </div>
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
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-brand-100 text-brand-600">
                          <Icon name="trend" size={18} />
                        </span>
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
                      online={online} watched={watch.includes(detail.id)} onToggleWatch={toggleWatch}
                      onBuy={() => setPanel({ type: 'buy', preset: buyPreset(detail.kind, detail.id) })}
                      onSell={(h) => setPanel({ type: 'jual', h })}
                      onOpenPortfolio={goPortfolio} />
        {modals}
      </div>
    )
  }

  const openMarket = (item) => { remember(); setDetail(item); navTransition('fade', () => setView('detail')) }
  /* Teks cari dikosongkan: kotak cari dipakai bersama semua jenis, dan "bbca" tidak
     berarti apa-apa di daftar crypto. */
  const goKelas = (k) => { remember(); setMarketText(''); navTransition('fade', () => { setKelas(k); setSub('dimiliki') }) }
  const goHub = () => { remember(); navTransition('fade', () => { setKelas(null); setSub('dimiliki') }) }
  /* "Riwayat" membuka layar riwayat jual yang sudah ada, disaring ke jenis ini. */
  const pickSub = (v) => {
    if (v !== 'riwayat') return setSub(v)
    setSalesFilter(kelas); remember(); navTransition('fade', () => setView('sales'))
  }

  // ===== Ringkasan: satu kartu per jenis aset =====
  if (!kelas) {
    const cards = ['saham', 'emas', 'reksadana', 'crypto', 'deposito', 'lainnya']
      .filter((k) => ALWAYS.includes(k) || active.some((h) => h.type === k))
    const attention = active.filter((h) => {
      const age = daysSince(h.price_updated_at)
      return (!h.jewelry && !h.dep && h.price_source !== 'auto' && age > 30) || missed.includes(marketKey(h))
    })
    return (
      <div>
      {/* Hero bergaya Ringkasan: pendar `.hero-wash`, label uppercase, angka clamp,
          badge untung/rugi, lalu komposisi baris berhairline (bukan kotak tinted). */}
      <section className="relative mt-4 overflow-hidden rounded-card border border-line bg-white p-5">
        <div className="pointer-events-none absolute inset-0 hero-wash" />
        <div className="relative">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[12px] font-extrabold uppercase tracking-[0.12em] text-muted">Nilai Portofolio</span>
            <span className="shrink-0 text-[10.5px] text-muted">Di luar Total Saldo</span>
          </div>
          <div className="mt-1.5 text-[clamp(26px,8vw,34px)] font-extrabold leading-tight tracking-tight tabular-nums">
            <AnimatedRupiah value={totalValue} />
          </div>
          {/* Badge = untung/rugi yang belum dijual. Disembunyikan (bukan dilepas)
              saat angka disamarkan, supaya tinggi hero tetap. */}
          {totalCost > 0 && (
            <div aria-hidden={masked || undefined}
                 className={'mt-2 inline-flex items-center gap-1 rounded-full px-2 py-[3px] text-[11px] font-bold '
                   + (totalGain > 0 ? 'bg-[var(--ok-bg)] text-pos'
                     : totalGain < 0 ? 'bg-[var(--alert-bg)] text-neg' : 'bg-brand-100 text-muted')
                   + (masked ? ' invisible' : '')}>
              <Icon name="trend" size={12} className={totalGain < 0 ? 'rotate-180' : ''} />
              {signed(totalGain)} ({gainSign}{gainPctText}%)
            </div>
          )}
          <div className="mt-3 grid grid-cols-2 gap-x-4 border-t border-line pt-3">
            <Tile label="Modal" value={rupiah(totalCost)} />
            {realized !== 0 && <Tile label="Terealisasi" value={signed(realized)} cls={tone(realized)} />}
          </div>
        </div>
        {/* Garis nilai portofolio. Menempel tepi dalam kartu (margin negatif
            membatalkan padding 20 px), jadi hero tidak terdorong keluar layar
            320 px. Per bulan bila riwayatnya sudah dua bulan; kalau belum,
            cadangan harian 30 titik. Seret/ketuk untuk membaca satu periode;
            "Terbaru" mengembalikan ke yang terakhir. Id gradasi wajib beda dari
            punya Ringkasan (`wealthFillFull`) — kedua halaman ter-mount
            bersamaan di Dashboard. */}
        <PortfolioLine monthly={investSeries.monthly} daily={investSeries.daily} />
      </section>

      <button type="button" className={btn + ' my-3 w-full'} disabled={!online} onClick={() => setPanel({ type: 'pilih' })}>+ Tambah investasi</button>

      <h2 className="m-0 mb-2 text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-muted">Jenis aset</h2>
      <div className="grid grid-cols-2 gap-3">
        {cards.map((k) => {
          const rows = active.filter((h) => h.type === k)
          const value = rows.length ? totalOf(holdings, k) : 0
          const cost = rows.reduce((a, h) => a + h.cost, 0)
          const gain = rows.reduce((a, h) => a + h.gain, 0)
          const share = totalValue > 0 ? Math.round((value / totalValue) * 100) : 0
          return (
            <button key={k} type="button" onClick={() => goKelas(k)} className={card + ' min-w-0 cursor-pointer !p-4 text-left'}>
              <span className="flex items-center justify-between gap-2">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-100 text-[11px] font-extrabold text-brand-600">{BADGE[k]}</span>
                {rows.length > 0 && <span className="text-[11px] text-muted">{share}%</span>}
              </span>
              <b className="mt-2.5 block text-[14px]">{LABEL[k]}</b>
              {rows.length > 0 ? (
                <>
                  <b className="block truncate text-[16px] tabular-nums">{rupiah(value)}</b>
                  <span className={'block text-[12px] font-bold ' + tone(gain)}>{cost > 0 ? sgnPct((gain / cost) * 100) : signed(gain)}</span>
                </>
              ) : (
                <span className="mt-0.5 block text-[12px] text-muted">Belum ada</span>
              )}
            </button>
          )
        })}
      </div>

      {attention.length > 0 && (
        <section className={card + ' mt-3 !px-4 !py-3'}>
          <h2 className="m-0 text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-muted">Perlu dicek</h2>
          {attention.map((h) => (
            <button key={h.id} type="button" onClick={() => goKelas(h.type)}
                    className="flex w-full cursor-pointer items-center gap-3 border-t border-line py-3 text-left first:border-t-0">
              <span className="min-w-0 flex-1">
                <b className="block truncate text-[14px]">{h.name}</b>
                <span className="block truncate text-[11.5px] text-[#9A6700]">
                  {missed.includes(marketKey(h)) ? 'Kode tidak ditemukan di sumber harga' : `Harga ${daysSince(h.price_updated_at)} hari belum diperbarui`}
                </span>
              </span>
              <Icon name="chevron-down" size={14} className="-rotate-90 shrink-0 text-muted" />
            </button>
          ))}
        </section>
      )}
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
    { key: 'dimiliki', label: 'Dimiliki' },
    ...(canExplore ? [{ key: 'jelajahi', label: 'Jelajahi' }] : []),
    { key: 'riwayat', label: 'Riwayat' },
  ]
  const subShown = canExplore || sub === 'dimiliki' ? sub : 'dimiliki'
  return (
    <div>
      <div className="mt-4 flex items-center justify-between gap-2">
        <BackButton onClick={goHub}>Investasi</BackButton>
        {subShown === 'dimiliki' && updatable.some((h) => h.type === kelas) && (
          <button type="button" className={btn2 + ' !min-h-10 !px-3 !text-[13px]'}
                  onClick={() => setPanel({ type: 'price', items: updatable.filter((h) => h.type === kelas) })}>
            Perbarui harga
          </button>
        )}
      </div>

      <section className="mt-3 rounded-card border border-line bg-white p-5">
        <div className="text-[12px] font-extrabold uppercase tracking-[0.12em] text-muted">{LABEL[kelas]}</div>
        <div className="mt-1 text-[clamp(24px,7vw,30px)] font-extrabold leading-tight tabular-nums"><AnimatedRupiah value={valueK} /></div>
        {costK > 0 && (
          <div aria-hidden={masked || undefined} className={'mt-1 text-[12px] font-bold ' + tone(gainK) + (masked ? ' invisible' : '')}>
            {signed(gainK)} ({sgnPct((gainK / costK) * 100)})
          </div>
        )}
      </section>

      {subItems.length > 0 && (
        <SegTabs label={'Bagian ' + LABEL[kelas]} value={subShown} onChange={pickSub} className="mt-3" items={subItems} />
      )}

      {subShown === 'jelajahi' ? (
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
            <div className={card}>
              <p className="text-sm text-muted">
                Belum ada {LABEL[kelas]}. Tambahkan lewat tombol di bawah{canExplore ? ', atau lihat harga di Jelajahi' : ''}.
              </p>
            </div>
          )}
          {goldTab && <GoldChart defaultProvider={goldProviders[0] ?? 'Antam'} held={goldProviders} className="mb-3" />}
          {sahamTab && sahamCodes.length > 0 && <StockChart codes={sahamCodes} className="mb-3" />}
      <div className={'grid grid-cols-1 gap-3 ' + ''}>
        {shownTypes.map((type) => {
          const rows = active.filter((h) => h.type === type)
          return (
          <section key={type} className={card + ' min-w-0 !px-4 !py-3'}>
            <div className="mb-0.5 flex items-baseline justify-between gap-3">
              <h2 className="m-0 truncate text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-muted">
                {TYPE_LABEL[type]}
              </h2>
              <b className="shrink-0 text-[13px] tabular-nums">{rupiah(totalOf(holdings, type))}</b>
            </div>
            {rows.map((h) => {
              const age = daysSince(h.price_updated_at)
              const stale = !h.jewelry && !h.dep && h.price_source !== 'auto' && age > 30
              const notFound = missed.includes(marketKey(h))
              const isOpen = !!exp[h.id]
              const meta = [h.subtype && SUBTYPE_LABEL[h.subtype], h.venue, qtyText(h)].filter(Boolean).join(' · ')
                || (h.dep ? `${h.rate_pa}% p.a. · ${h.tenor_months} bulan` : '')
              return (
                <div key={h.id} className="border-t border-line">
                  {/* Satu baris per aset; rincian, aksi, dan riwayat baru terbuka saat diketuk. */}
                  <button type="button" aria-expanded={isOpen} onClick={() => setExp({ ...exp, [h.id]: !isOpen })}
                          className="flex w-full cursor-pointer items-center gap-3 py-3 text-left">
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
                        {hasQty(h.type) && !h.jewelry && (
                          <Tile label="Harga sekarang" value={rupiah(h.price)}
                                sub={`${SRC[h.price_source] ?? 'harga'} · ${shortDate(h.price_updated_at)}`} />
                        )}
                      </div>
                      {h.jewelry && <div className="mt-2 text-xs text-muted">Nilai dicatat sebesar harga beli</div>}
                      {stale && <div className="mt-2 text-xs text-[#9A6700]">Harga {age} hari belum diperbarui.</div>}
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
                                  value={h.dep.matured ? rupiah(h.dep.total) : '± ' + rupiah(Math.round(h.dep.perDay))} />
                            {!h.dep.matured && (
                              <>
                                <Tile label="Terkumpul" value={rupiah(h.dep.accrued)} />
                                <Tile label="Bunga jatuh tempo" value={'+ ' + rupiah(h.dep.total)} cls="text-pos" />
                              </>
                            )}
                          </div>
                          <div className="mt-2 text-[11px] text-muted">
                            {h.dep.matured ? 'Sudah masuk ke nilai · sebelum pajak' : 'Perkiraan sebelum pajak · belum masuk ke nilai'}
                          </div>
                        </div>
                      )}

                      <Actions h={h} />
                      {open[h.id] && <History h={h} />}
                  </Collapse>
                </div>
              )
            })}
          </section>
          )
        })}
      </div>

          <button type="button" className={btn + ' mt-3 w-full'} disabled={!online} onClick={() => setPanel({ type: 'add', startType: kelas })}>
            + Tambah {LABEL[kelas]}
          </button>
          {(kelas === 'saham' || kelas === 'emas') && (
            <p className="mb-0 mt-4 text-[10.5px] leading-4 text-muted">Harga otomatis: GoldPedia, Yahoo Finance (bisa tertunda).</p>
          )}
          {kelas === 'crypto' && (
            <p className="mb-0 mt-4 text-[10.5px] leading-4 text-muted">Harga otomatis: Indodax, dalam rupiah (bisa tertunda).</p>
          )}
        </div>
      )}
      {modals}
    </div>
  )
}
