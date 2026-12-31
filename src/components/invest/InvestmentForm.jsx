import AssetSearch from './AssetSearch'
import { BOX, Chips, Hero, QTY_STEP, SheetFoot, SheetHead, Stepper, stepQty } from './SheetParts'
import Collapse from '../ui/Collapse'
import { SaveBar } from '../ui/AmountPad'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { kompresFoto, unggahFotoAset, hapusFotoAset, fotoAsetUrl } from '../../lib/data/fotoAset'
import { labelDokumen, labelPajak, punyaPajak } from '../../lib/finance/asetFisik'
import { outstanding } from '../../lib/finance/networth'
import { toast } from '../../lib/view/toast'
import { rupiah, walletMono } from '../../lib/util/format'
import { TYPE_LABEL, SUBTYPE_LABEL, LOT, today, investKey, qtyText, depositPreview, hasQty, toCoinQty, ASET_FISIK } from '../../lib/finance/investasi'
import { goldDayLabel, useGoldLatest } from '../../lib/pasar/gold'
import { sahamDayLabel, sahamName, useSahamLatest } from '../../lib/pasar/saham'
import { hargaKripto, loadCoins } from '../../lib/pasar/crypto'
import { quoteOf, useQuote } from '../../lib/pasar/pasar'
import { input, pillBtn } from '../../lib/view/ui'
import { useViewLayer } from '../../lib/view/history'
import { gerakMs } from '../../lib/view/gerak'
import { Switch } from '../ui/Controls'
import Icon from '../ui/Icon'
import { DateSheet, Sheet, TimeSheet, WalletSheet, dateLabel } from '../ui/PanelParts'
import { clock } from '../../lib/util/dates'
import { walletLabel } from '../../lib/finance/walletInduk'

/* Tambah / ubah investasi sebagai LEMBAR (`Modal` biasa), sama gayanya dengan lembar Anggaran dan Tujuan.

   Semua yang WAJIB tampil langsung di lembar. Pilihan yang sering dipakai (produk emas, sekuritas, tenor)
   diketuk di tempat; daftar lengkapnya, pemilih wallet, kalender, dan jam tetap lembar di atasnya.

   Jumlah aset dan total beli tetap dipisah: total diisi langsung (Rp), dan harga per gram/lembar hanya
   DITURUNKAN dari total ÷ jumlah supaya tidak ada dua angka yang bisa bertentangan.

   Jenis aset tetap dikirim ke RPC `add_investment` (bukan insert biasa): RPC itu yang membuat transaksi
   pasangannya sekaligus. */

const toNum = (s) => Number(String(s).trim().replace(',', '.'))

/* Listing emas datar: memilih ubin sekaligus menentukan bentuk + merek, jadi
   tidak perlu dua tingkat pilihan. Urutan "Lainnya" di akhir mengikuti kebiasaan
   daftar pilihan. */
const EMAS_TILES = [
  { label: 'Antam', subtype: 'batangan', provider: 'Antam' },
  { label: 'UBS', subtype: 'batangan', provider: 'UBS' },
  { label: 'Galeri24', subtype: 'batangan', provider: 'Galeri24' },
  { label: 'Treasury', subtype: 'digital', provider: 'Treasury' },
  { label: 'Pegadaian', subtype: 'digital', provider: 'Pegadaian' },
  { label: 'Indogold', subtype: 'digital', provider: 'Indogold' },
  { label: 'LakuEmas', subtype: 'digital', provider: 'LakuEmas' },
  { label: 'Pluang', subtype: 'digital', provider: 'Pluang' },
  { label: 'Perhiasan', subtype: 'perhiasan', provider: '' },
  { label: 'Lainnya', subtype: 'digital', provider: 'Lainnya' },
]
const VENUES = ['Ajaib', 'Stockbit', 'IPOT', 'Bibit', 'Mirae']
const CRYPTO_VENUES = ['Indodax', 'Tokocrypto', 'Pintu', 'Binance']
const TENORS = [1, 3, 6, 12]
/* Sekuritas/tempat yang tampil sebagai pilihan langsung; sisanya lewat "Lainnya". */
const QUICK_VENUES = { saham: ['Stockbit', 'Ajaib', 'IPOT'], reksadana: ['Bibit', 'Ajaib', 'IPOT'], crypto: ['Indodax', 'Tokocrypto', 'Pintu'] }
const QUICK_GRAMS = ['0,5', '1', '2,5', '5']
const QUICK_AMOUNTS = {
  reksadana: [[100000, '+100 rb'], [500000, '+500 rb'], [1000000, '+1 jt']],
  deposito: [[1000000, '+1 jt'], [5000000, '+5 jt'], [10000000, '+10 jt']],
}
/* Produk emas di kisi lembar (7 + ubin "Semua"). */
const GRID_EMAS = ['Treasury', 'Antam', 'UBS', 'Galeri24', 'Pegadaian', 'Indogold', 'Perhiasan']
const TYPES = Object.entries(TYPE_LABEL).map(([key, label]) => ({ key, label }))

/* Baris pilihan: ketuk untuk membuka lembar pemilihnya. */
function PickRow({ label, value, sub, warn = false, onClick }) {
  return (
    <button type="button" onClick={onClick} aria-label={`${label}: ${value}`}
            className="flex min-h-[52px] w-full cursor-pointer items-center gap-3 px-4 py-1 text-left text-[15px]">
      <span className="shrink-0 text-muted">{label}</span>
      <span className="flex min-w-0 flex-1 flex-col items-end">
        <span className="max-w-full truncate font-semibold">{value}</span>
        {sub && <span className={'text-xs ' + (warn ? 'font-semibold text-neg' : 'text-muted')}>{sub}</span>}
      </span>
      <Icon name="chevron-right" size={16} className="shrink-0 text-muted" />
    </button>
  )
}

/* Nama yang disimpan sebagai ISIAN pada mode ubah. Nama turunan (emas dari
   merek, deposito dari tenor) sengaja dibiarkan kosong supaya mengubah pilihan
   ikut memperbarui namanya; nama kustom (termasuk nama lama dari versi
   sebelumnya) dipertahankan apa adanya. */
const storedName = (h) => {
  if (!h) return ''
  if (h.type === 'emas') {
    const derived = h.subtype === 'perhiasan' ? 'Perhiasan emas'
      : h.provider === 'Lainnya' ? `Emas ${h.subtype === 'digital' ? 'digital' : 'batangan'} lainnya`
        : h.provider ? `Emas ${h.provider}` : ''
    return h.name && h.name !== derived ? h.name : ''
  }
  if (h.type === 'deposito') return /^Deposito( \d+ bulan)?$/.test(h.name ?? '') ? '' : h.name ?? ''
  return h.name ?? ''
}

/* Caption dan kelompok di lembar pemilih produk. */
const CAP = 'mx-4 mb-1.5 mt-3.5 block text-[13px] text-muted'
const GROUP = 'overflow-hidden rounded-card bg-[var(--inset)]'

/* Potongan tampilan murni (tanpa state) — fungsi di tingkat modul supaya React
   tidak me-remount-nya setiap render. */

/* Monogram bulat 44 px (inisial 2 huruf) untuk baris dengan sub-judul. */
const Mono = ({ text, on = false, size = 'h-11 w-11' }) => (
  <span className={'grid shrink-0 place-items-center rounded-full text-[13px] font-bold ' + size + ' '
    + (on ? 'bg-brand-500 text-white' : 'bg-brand-100 text-brand-600')}>
    {text}
  </span>
)

/* Chip pilihan 40–44 px: terpilih = terisi aksen. Dipakai untuk pilihan yang
   jumlahnya sedikit (sekuritas, tenor). */
function Chip({ label, on, onClick, className = '' }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
            className={'min-h-11 min-w-0 cursor-pointer truncate rounded-full px-4 text-[14px] ' + className + ' '
              + (on ? 'bg-brand-500 font-semibold text-white' : 'bg-[var(--base)] font-medium text-ink')}>
      {label}
    </button>
  )
}

/* `preset` = pembelian yang dimulai dari tab Pasar ({ type, subtype, provider,
   name, label }). Jenis dan kode/merek sudah terisi dan pemilih jenisnya
   disembunyikan, jadi pengguna tinggal mengisi jumlah, wallet, dan tanggal.
   Tanpa `preset` form berperilaku seperti biasa.
   `startType` = jenis yang sudah dipilih dari halaman jenis aset / pilihan tombol
   "+ Tambah": pemilih jenis disembunyikan, isian menyesuaikan jenisnya. */
export default function InvestmentForm({ holding = null, preset = null, startType = null, holdings = [], wallets = [], debts = [], userId = '', onSaved, onClose, onDelete }) {
  const edit = !!holding
  const [view, setView] = useState('form')
  const [type, setType] = useState(holding?.type ?? preset?.type ?? startType ?? 'emas')
  const [subtype, setSubtype] = useState(holding ? (holding.subtype ?? '') : preset ? (preset.subtype ?? '') : startType && startType !== 'emas' ? '' : 'digital')
  const [provider, setProvider] = useState(holding ? (holding.provider ?? '') : preset ? (preset.provider ?? '') : startType && startType !== 'emas' ? '' : 'Treasury')
  const [name, setName] = useState(holding ? storedName(holding) : preset?.type === 'saham' || preset?.type === 'crypto' ? (preset.name ?? '') : '')
  const [qty, setQty] = useState('')
  const [amountStr, setAmountStr] = useState('')
  const [fee, setFee] = useState('')
  const [rate, setRate] = useState(holding?.rate_pa ? String(holding.rate_pa).replace('.', ',') : '')
  const [tenor, setTenor] = useState(holding?.tenor_months ? String(holding.tenor_months) : '')
  /* Pilihan fase 7: bunga masuk nilai tiap hari (bawaan: baru saat jatuh tempo) dan pajak bunga yang diisi sendiri. */
  const [accrue, setAccrue] = useState(!!holding?.accrue_interest)
  const [tax, setTax] = useState(Number(holding?.interest_tax) > 0 ? String(holding.interest_tax).replace('.', ',') : '')
  /* Tenor punya SATU nilai (`tenor`). Ubin 1/3/6/12 menulisnya; ubin "Lain"
     hanya menyalakan isian bulan (`customTenor` = mode tampilan), jadi tidak ada
     dua angka yang bisa bertentangan. Saat mengubah, tenor lama yang tidak ada
     di daftar ubin langsung membuka isian bulan. */
  const [customTenor, setCustomTenor] = useState(
    holding ? !!(holding.tenor_months && !TENORS.includes(Number(holding.tenor_months))) : false,
  )
  const [venue, setVenue] = useState(holding?.venue ?? '')
  /* Data penting aset fisik (foto, nomor dokumen, pajak tahunan, tautan hutang). */
  const [plate, setPlate] = useState(holding?.asset_plate ?? '')
  const [doc, setDoc] = useState(holding?.asset_doc ?? '')
  const [taxDue, setTaxDue] = useState(holding?.asset_tax_due ?? '')
  const [debtId, setDebtId] = useState(holding?.asset_debt_id ?? '')
  const [fotoPath, setFotoPath] = useState(holding?.asset_photo ?? '')
  const [fotoFile, setFotoFile] = useState(null)
  const [fotoLocal, setFotoLocal] = useState('')
  useEffect(() => () => { if (fotoLocal) URL.revokeObjectURL(fotoLocal) }, [fotoLocal])
  const [separate, setSeparate] = useState(false)
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? 'none')
  const [date, setDate] = useState(today())
  /* Jam pembelian: terisi otomatis, bisa dikosongkan seperti catatan lain. */
  const [time, setTime] = useState(clock())
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  /* Total beli yang diketik sendiri tidak boleh ditimpa harga terbaru. Flag ini
     hanya untuk isian total; jumlah gram tetap bebas diubah. */
  const [amountTouched, setAmountTouched] = useState(false)

  const sheetExit = useRef(null)
  /* Lembar di dalam panel memakai kunci `sheet`: panel Investasi sudah memegang
     `view`, dan dua lapisan berkunci sama tidak bisa ditutup back. Back menutup
     lewat animasi lembarnya; layar cari aset (`aset`) tetap lewat setView. */
  useViewLayer(view !== 'form', () => (sheetExit.current ? sheetExit.current() : setView('form')), 'sheet')

  /* Memilih produk emas: pilihan langsung terlihat (centang), lembar menutup
     180 ms kemudian — bukan seketika. */
  const closeTimer = useRef(null)
  useEffect(() => () => clearTimeout(closeTimer.current), [])

  const isSaham = type === 'saham'
  const isEmas = type === 'emas'
  const isDeposito = type === 'deposito'
  const isReksadana = type === 'reksadana'
  const isCrypto = type === 'crypto'
  const isFisik = ASET_FISIK.includes(type)
  const isPerhiasan = isEmas && subtype === 'perhiasan'
  const pakaiDokumen = isFisik || isPerhiasan
  const docLabel = pakaiDokumen ? labelDokumen({ type, subtype }) : ''
  const taxLabel = punyaPajak({ type }) ? labelPajak({ type }) : ''
  const debtTerpilih = debts.find((d) => d.id === debtId) ?? null
  const fotoSekarang = fotoLocal || (fotoPath ? fotoAsetUrl(fotoPath) : '')
  const sortedDebts = debts.filter((d) => d.type === 'hutang')
    .sort((a, b) => (Number(a.status === 'paid') - Number(b.status === 'paid')) || (outstanding(b) - outstanding(a)))
  const qtyMode = hasQty(type)

  const amount = Number(amountStr) || 0
  const q = isSaham ? Number(qty) * LOT : isCrypto ? toCoinQty(qty) : isEmas || isReksadana ? toNum(qty) : 1
  /* Harga pasar terbaru untuk mengisi total: emas dari merek yang dipilih,
     saham dari kode yang dipilih. Perhiasan, merek "Lainnya", dan mode ubah
     tidak punya sumber harga — total diketik manual seperti sebelumnya. */
  const goldLatest = useGoldLatest(!edit && isEmas && !isPerhiasan ? provider : null)
  const sahamLatest = useSahamLatest(!edit && isSaham ? name : null)
  /* Crypto: harga terakhir Indodax untuk koin yang dipilih. Daftar koin dimuat dulu supaya
     koin di luar daftar populer dikenal. */
  const [coinsReady, setCoinsReady] = useState(!isCrypto)
  useEffect(() => {
    if (!isCrypto) return undefined
    let alive = true
    loadCoins().catch(() => null).finally(() => { if (alive) setCoinsReady(true) })
    return () => { alive = false }
  }, [isCrypto])
  const coinCode = isCrypto ? name.trim().toUpperCase() : ''
  const coinQuote = useQuote('crypto', coinCode, !edit && isCrypto && coinsReady && coinCode.length >= 2)
  const coinPrice = isCrypto ? quoteOf('crypto', coinQuote.data)?.price ?? null : null
  const buyPrice = isCrypto ? coinPrice : isSaham ? (sahamLatest ? sahamLatest.price : null) : goldLatest ? goldLatest.buy : null
  const priceDay = isCrypto ? coinQuote.data?.rows?.[coinQuote.data.rows.length - 1]?.day : isSaham ? sahamLatest?.day : goldLatest?.day
  const priceUnit = isCrypto ? 'koin' : isSaham ? 'lembar' : 'gram'
  const priceLabel = isCrypto ? 'Harga Indodax' : isSaham ? 'Harga pasar' : 'Harga beli'
  const dayLabelOf = (day) => (isSaham || isCrypto ? sahamDayLabel(day) : goldDayLabel(day))
  const priceText = (n) => (isCrypto ? hargaKripto(n) : rupiah(n))
  const feeN = Number(fee) || 0
  const wallet = wallets.find((w) => w.id === walletId)
  const short = !!wallet && amount + feeN > Number(wallet.balance)
  const prev = isDeposito ? depositPreview(amount, toNum(rate), Number(tenor), date) : null
  const depositNet = prev ? Math.round(prev.total * (1 - Math.min(100, Math.max(0, toNum(tax) || 0)) / 100)) : 0

  /* Total mengikuti harga terbaru selama belum disentuh. Mengetik total sendiri
     mematikan isian otomatis, jadi angka pengguna tidak pernah ditimpa. */
  useEffect(() => {
    if (!buyPrice || amountTouched) return
    setAmountStr(q > 0 ? String(Math.round(q * buyPrice)) : '')
  }, [buyPrice, amountTouched, q])

  /* Nama yang disimpan. Emas dan deposito diberi nama otomatis dari pilihannya,
     jadi tidak ada isian wajib yang tersembunyi; nama deposito dan perhiasan
     boleh ditimpa di bagian Detail. */
  const autoDepositName = Number(tenor) > 0 ? `Deposito ${tenor} bulan` : 'Deposito'
  const depositName = name.trim() || (Number(tenor) > 0 ? `Deposito ${tenor} bulan` : '')
  const emasName = isPerhiasan
    ? name.trim() || 'Perhiasan emas'
    : provider === 'Lainnya'
      ? `Emas ${subtype === 'digital' ? 'digital' : 'batangan'} lainnya`
      : provider ? `Emas ${provider}` : ''
  const finalName = isEmas
    ? (name.trim() || emasName)
    : isSaham || isCrypto
      ? name.trim().toUpperCase()
      : isDeposito
        ? depositName
        : name.trim()

  const hasVenue = isSaham || isReksadana || isCrypto || (isEmas && subtype === 'batangan')
  const venueN = hasVenue ? venue.trim() : ''
  const key = investKey(type, subtype, provider, finalName, venueN, false)
  const sameKey = (h) => investKey(h.type, h.subtype, h.provider, h.name, h.venue, h.separate) === key
  /* Satu aset hanya boleh satu baris per identitas. Saat menambah, baris yang
     cocok ditawari "gabung / posisi terpisah"; saat MENGUBAH, baris lain yang
     identitasnya jadi sama harus ditolak — kalau tidak, dua baris akan
     bertabrakan di laporan. */
  const existing = !edit && key && finalName ? holdings.find(sameKey) : null
  const clash = edit && key && finalName ? holdings.find((h) => h.id !== holding.id && sameKey(h)) : null

  const changeType = (v) => {
    setType(v)
    setError('')
    setName(''); setQty(''); setFee(''); setRate(''); setTenor(''); setVenue(''); setSeparate(false)
    setCustomTenor(false)
    setPlate(''); setDoc(''); setTaxDue(''); setDebtId('')
    setFotoPath(''); setFotoFile(null); setFotoLocal('')
    /* Total milik jenis sebelumnya tidak boleh ikut pindah: harganya berbeda
       dan isian otomatis harus boleh jalan lagi. */
    setAmountStr(''); setAmountTouched(false)
    if (v === 'emas') { setSubtype('digital'); setProvider('Treasury') }
    else { setSubtype(''); setProvider('') }
  }
  const changeName = (v) => setName(isSaham || isCrypto ? v.toUpperCase().replace(/[^A-Z0-9]/g, '') : v)
  const pickFoto = (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (!/^image\//.test(f.type || '')) return setError('Pilih berkas gambar.')
    setFotoFile(f)
    setFotoLocal(URL.createObjectURL(f))
    setError('')
    return undefined
  }
  const buangFoto = () => { setFotoFile(null); setFotoLocal(''); setFotoPath('') }
  /* Simpan cepat: panel TETAP terbuka (Investasi yang memutuskan lewat flag
     'again'), jadi yang dikosongkan hanya nominal + isian per aset. Jenis,
     wallet, dan tanggal dipertahankan seperti panel Catat. */
  const clearAsset = () => {
    setAmountStr(''); setName(''); setQty(''); setFee(''); setAmountTouched(false)
    setPlate(''); setDoc(''); setTaxDue(''); setDebtId('')
    setFotoPath(''); setFotoFile(null); setFotoLocal('')
  }

  const save = async (stay) => {
    if (!finalName) return setError(isSaham ? 'Kode saham wajib diisi' : isCrypto ? 'Pilih koinnya dulu' : isDeposito ? 'Pilih tenor deposito' : isEmas ? 'Pilih produk emas' : 'Nama wajib diisi')
    if (isSaham && !/^[A-Z0-9]{2,6}$/.test(finalName)) return setError('Kode saham tidak valid, contoh: BBCA')
    if (isCrypto && !/^[A-Z0-9]{1,12}$/.test(finalName)) return setError('Kode koin tidak valid, contoh: BTC')
    if (isDeposito) {
      const r = toNum(rate)
      const m = Number(tenor)
      if (!Number.isInteger(m) || m < 1 || m > 360) return setError('Tenor deposito minimal 1 bulan')
      if (!(r > 0 && r <= 100)) return setError('Isi bunga deposito, contoh: 4,75')
      if (!(toNum(tax) >= 0 && toNum(tax) <= 100)) return setError('Pajak bunga antara 0 dan 100 persen')
    }
    /* Kolom baru hanya dikirim bila dipakai, supaya aset biasa tetap jalan tanpa migrasi fase 7. */
    const depExtras = isDeposito && (accrue || toNum(tax) > 0 || holding?.accrue_interest || Number(holding?.interest_tax) > 0)
      ? { accrue_interest: accrue, interest_tax: toNum(tax) || 0 } : null
    /* Data penting aset fisik hanya dikirim bila ada isinya (atau baris lama sudah
       punya), supaya mengubah nama aset biasa tidak menuntut migrasi baru. */
    const dataLama = !!holding && ['asset_photo', 'asset_plate', 'asset_doc', 'asset_tax_due', 'asset_debt_id'].some((k) => holding[k])
    const pakaiKolomBaru = pakaiDokumen && (dataLama || !!(fotoFile || fotoPath || plate.trim() || doc.trim() || taxDue || debtTerpilih))
    const dokExtras = () => {
      const out = { asset_doc: doc.trim() || null, asset_debt_id: debtTerpilih ? debtTerpilih.id : null }
      if (isFisik) out.asset_plate = type === 'kendaraan' ? (plate.trim() || null) : null
      if (punyaPajak({ type })) out.asset_tax_due = taxDue || null
      return out
    }
    const siapkanFoto = async () => {
      if (!userId) throw new Error('Akun belum siap, muat ulang aplikasi.')
      if (!navigator.onLine) throw new Error('Unggah foto butuh internet.')
      const blob = await kompresFoto(fotoFile)
      return unggahFotoAset(userId, blob)
    }
    const pesanFoto = (e2) => {
      const m = String(e2?.message || '')
      return /bucket|not found|row-level/i.test(m) ? 'Penyimpanan foto belum siap. Jalankan migrasi terbaru dulu.' : (m || 'Gagal mengunggah foto')
    }

    /* ---- Mode ubah: hanya identitas aset dan data pentingnya, tidak menyentuh angka pembelian ---- */
    if (edit) {
      if (clash) return setError(`Sudah ada aset lain dengan identitas yang sama (${clash.name}). Ubah nama atau sekuritasnya.`)
      const payload = { name: finalName }
      if (isEmas) Object.assign(payload, { subtype, provider: provider || null, venue: venueN || null })
      if (isSaham || isReksadana || isCrypto) payload.venue = venueN || null
      if (isDeposito) Object.assign(payload, { rate_pa: toNum(rate), tenor_months: Number(tenor), ...(depExtras ? depExtras : {}) })
      if (pakaiKolomBaru) Object.assign(payload, dokExtras())

      setBusy(true)
      let baruPath = null
      if (pakaiDokumen) {
        try {
          if (fotoFile) {
            baruPath = await siapkanFoto()
            payload.asset_photo = baruPath
          } else if (fotoPath !== (holding?.asset_photo ?? '')) {
            payload.asset_photo = fotoPath || null
          }
        } catch (e2) {
          setBusy(false)
          return setError(pesanFoto(e2))
        }
      }
      const { error: err } = await supabase.from('investments').update(payload).eq('id', holding.id)
      if (err) {
        if (baruPath) hapusFotoAset(baruPath)
        setBusy(false)
        return setError(/asset_|accrue_interest|interest_tax/.test(err.message) ? 'Jalankan migrasi terbaru dulu' : err.message)
      }
      if ('asset_photo' in payload && holding?.asset_photo && payload.asset_photo !== holding.asset_photo) {
        hapusFotoAset(holding.asset_photo)
      }
      setBusy(false)
      return onSaved()
    }

    if (qtyMode) {
      const raw = String(qty).trim()
      const ok = isSaham ? /^\d+$/.test(raw) : isCrypto ? q > 0 : /^\d+([.,]\d{1,4})?$/.test(raw)
      if (!ok || !(q > 0)) return setError(isSaham ? 'Isi jumlah lot di baris Jumlah'
        : isReksadana ? 'Isi jumlah unit di baris Jumlah, contoh: 100'
          : isCrypto ? 'Isi jumlah koin di baris Jumlah, contoh: 0,005 (maksimal 8 desimal)'
            : 'Isi jumlah gram di baris Jumlah, contoh: 2,5')
    }
    if (!(amount > 0)) return setError(isFisik ? 'Nilai aset harus lebih dari 0' : 'Total beli harus lebih dari 0')
    if (!walletId) return setError('Pilih wallet pembayaran, atau pilih "Tanpa wallet"')
    if (short) return setError('Saldo wallet tidak mencukupi')

    setBusy(true)
    let baruPath = null
    if (pakaiDokumen && fotoFile) {
      try { baruPath = await siapkanFoto() } catch (e2) {
        setBusy(false)
        return setError(pesanFoto(e2))
      }
    }
    const { data: invId, error: err } = await supabase.rpc('add_investment', {
      p_type: type,
      p_subtype: isEmas ? subtype : null,
      p_provider: isEmas && provider ? provider : null,
      p_name: finalName,
      p_quantity: q,
      p_amount: amount,
      p_fee: feeN,
      p_date: date,
      p_time: time || null,
      p_account: walletId === 'none' ? null : walletId,
      p_rate: isDeposito ? toNum(rate) : null,
      p_tenor: isDeposito ? Number(tenor) : null,
      p_venue: venueN || null,
      p_separate: !!(existing && separate),
    })
    if (err) {
      if (baruPath) hapusFotoAset(baruPath)
      setBusy(false)
      return setError(err.message)
    }
    const docExtras = pakaiKolomBaru ? { ...dokExtras(), ...(baruPath ? { asset_photo: baruPath } : {}) } : null
    const updates = { ...(docExtras || {}), ...(depExtras || {}) }
    if (Object.keys(updates).length > 0) {
      let id = typeof invId === 'string' ? invId : null
      if (!id) {
        const { data: row } = await supabase.from('investments').select('id').eq('type', type).eq('name', finalName)
          .order('created_at', { ascending: false }).limit(1)
        id = row?.[0]?.id ?? null
      }
      if (id) {
        const { error: e2 } = await supabase.from('investments').update(updates).eq('id', id)
        if (e2) {
          if (baruPath) hapusFotoAset(baruPath)
          if (docExtras) {
            toast.warn(/asset_|accrue_interest|interest_tax/.test(e2.message)
              ? 'Aset tersimpan, tapi data penting/foto butuh migrasi terbaru.' : e2.message)
          } else {
            setError(/accrue_interest|interest_tax/.test(e2.message) ? 'Deposito tersimpan, tapi pilihan bunga berjalan butuh migrasi terbaru.' : e2.message)
          }
        }
      }
    }
    setBusy(false)
    if (stay) { clearAsset(); onSaved('again'); return }
    onSaved()
  }

  /* Angka turunan di bawah Total beli — keterangan, bukan kolom isian. Kosong
     selama datanya belum lengkap, jadi "Rp 0" tidak pernah muncul. */
  const derived = isSaham
    ? (amount > 0 && Number(qty) > 0
        ? `≈ ${rupiah(Math.round(amount / (Number(qty) * LOT)))} per lembar`
        : '')
    : isCrypto
      ? (amount > 0 && q > 0 ? `≈ ${hargaKripto(amount / q)} per ${coinCode || 'koin'}` : '')
      : isEmas || isReksadana
        ? (amount > 0 && q > 0
            ? `≈ ${rupiah(Math.round(amount / q))} per ${isEmas ? 'gram' : 'unit'}`
            : '')
        : '' /* deposito: perkiraan bunga tampil di kartu aksen khusus (lihat `prev` di bawah) */

  /* Isian opsional yang tersedia untuk jenis yang sedang dipilih. Kalau tidak
     ada satu pun, baris Detail tidak dirender sama sekali. */

  const emasTile = EMAS_TILES.find((t) => t.subtype === subtype && t.provider === provider)
  const pickEmas = (t, close) => {
    setSubtype(t.subtype); setProvider(t.provider)
    setVenue(''); setName(''); setSeparate(false); setError('')
    setAmountTouched(false)
    clearTimeout(closeTimer.current)
    if (!close) return undefined /* diketuk langsung dari kisi, tidak ada lembar yang ditutup */
    const wait = gerakMs(180)
    if (!wait) return close()
    closeTimer.current = setTimeout(() => close(), wait)
  }
  const title = edit ? `Ubah ${TYPE_LABEL[type].toLowerCase()}`
    : preset ? 'Catat pembelian'
      : type === 'lainnya' ? 'Tambah aset' : `Tambah ${TYPE_LABEL[type].toLowerCase()}`
  const subtitle = edit ? 'Identitas aset'
    : preset ? (preset.label ?? '')
      : isDeposito ? 'Simpanan berjangka' : isFisik ? 'Catat nilai aset' : 'Catat pembelian'

  const amountText = amount ? amount.toLocaleString('id-ID') : ''
  const venues = isSaham ? VENUES : isCrypto ? CRYPTO_VENUES : null
  const assetLabel = isSaham ? 'Saham' : isCrypto ? 'Koin' : 'Reksa dana'
  const card = BOX + 'divide-y divide-line overflow-hidden'
  /* Baris isian ketik langsung: label di kiri, isinya rata kanan. */
  const typed = (id, label, value, onChange, { unit, ...props } = {}) => (
    <label htmlFor={id} className="flex min-h-[52px] cursor-text items-center gap-3 px-4">
      <span className="shrink-0 text-[15px] text-muted">{label}</span>
      <input id={id} value={value} autoComplete="off" onChange={(e) => { onChange(e.target.value); setError('') }}
             className="min-w-0 flex-1 bg-transparent p-0 text-right text-base font-semibold text-ink outline-none placeholder:font-medium placeholder:text-muted" {...props} />
      {unit && <span className="shrink-0 text-[15px] text-muted">{unit}</span>}
    </label>
  )
  const typeAmount = (v) => { setAmountStr(v); setAmountTouched(true); setError('') }
  const changeQty = (v) => { setQty(v.replace(isSaham ? /\D/g : /[^\d.,]/g, '').slice(0, isCrypto ? 18 : 9)); setError('') }
  const qtyUnit = isSaham ? 'lot' : isEmas ? 'gram' : isCrypto ? (coinCode || 'koin') : 'unit'
  const step = QTY_STEP[type]

  const quick = QUICK_VENUES[type]
  const otherVenue = quick && venue && !quick.includes(venue) ? venue : ''
  const venueChips = quick && (
    <>
      <span className="mb-2 block text-[12.5px] text-muted">{isSaham ? 'Sekuritas' : 'Dibeli di'}</span>
      <Chips label={isSaham ? 'Sekuritas' : 'Dibeli di'} items={[
        ...quick.map((v) => ({ key: v, label: v, on: venue === v, onClick: () => { setVenue(venue === v ? '' : v); setError('') } })),
        { key: 'lain', label: otherVenue || 'Lainnya', on: !!otherVenue, onClick: () => setView('venue') },
      ]} />
    </>
  )

  const gridNames = !emasTile || GRID_EMAS.includes(emasTile.label)
    ? GRID_EMAS
    : [emasTile.label, ...GRID_EMAS.slice(0, -1)]
  const tileCls = 'flex min-w-0 cursor-pointer flex-col items-center gap-1 rounded-[20px] border-2 px-0 pb-1.5 pt-2 text-[11.5px] font-semibold '

  if (view === 'aset') {
    return (
      <AssetSearch type={type} value={name} onBack={() => setView('form')}
                   onPick={(v) => { if (isReksadana) setName(v); else changeName(v); setError(''); setView('form') }} />
    )
  }

  return (
    <div className="mx-auto w-full max-w-md max-sm:flex max-sm:min-h-[calc(100%-0.625rem)] max-sm:flex-col max-sm:[&>[data-sheet-foot]]:mt-auto">
      <SheetHead title={title} subtitle={subtitle} onClose={onClose}>
        {!edit && !preset && !startType && (
          <button type="button" onClick={() => setView('jenis')} aria-label={`Jenis aset: ${TYPE_LABEL[type]}`}
                  className="flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[var(--chip)] px-4 text-[14px] font-semibold text-brand-600">
            {TYPE_LABEL[type]}<Icon name="chevron-down" size={14} />
          </button>
        )}
      </SheetHead>

      {!edit && (
        <Hero id="inv-total" label={isDeposito ? 'Nominal deposito' : isFisik ? 'Nilai aset' : 'Total beli'} value={amountText} onChange={typeAmount}>
          {derived && <p className="m-0 text-[12.5px] text-muted">{derived}</p>}
          {buyPrice && (
            <p className="m-0 mt-1 text-[12.5px] font-semibold text-brand-600">{priceLabel} {dayLabelOf(priceDay)} · {priceText(buyPrice)}/{priceUnit}</p>
          )}
          {buyPrice && amountTouched && q > 0 && (
            <button type="button" onClick={() => { setAmountTouched(false); setAmountStr(String(Math.round(q * buyPrice))) }}
                    className="min-h-11 cursor-pointer text-[13px] font-semibold text-brand-600 underline">
              Pakai harga terbaru
            </button>
          )}
        </Hero>
      )}

      {!edit && QUICK_AMOUNTS[type] && (
        <Chips inBox={false} label="Tambah nominal" items={QUICK_AMOUNTS[type].map(([n, label]) => ({
          key: n, label, on: false, onClick: () => typeAmount(String(Math.min(amount + n, 9999999999999))),
        }))} />
      )}

      {(isSaham || isCrypto || isReksadana) && (
        <button type="button" onClick={() => setView('aset')} aria-label={`${assetLabel}: ${name || 'Pilih'}`}
                className={BOX + 'flex w-full cursor-pointer items-center gap-3 px-3.5 py-3 text-left'}>
          <span className="grid h-[52px] w-[52px] shrink-0 place-items-center overflow-hidden rounded-[18px] bg-brand-100 text-[13px] font-extrabold text-brand-600">
            {!name ? <Icon name="search" size={20} /> : isReksadana ? walletMono(name) : name.slice(0, 4)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[12.5px] text-muted">{assetLabel}</span>
            <span className="block truncate text-[16px] font-bold">
              {!name ? `Pilih ${assetLabel.toLowerCase()}` : isSaham ? (sahamName(name) || name) : name}
            </span>
          </span>
          <Icon name="chevron-right" size={16} className="shrink-0 text-muted" />
        </button>
      )}

      {isEmas && (
        <div className={BOX + 'px-2 pb-2 pt-3'}>
          <p className="m-0 mb-1.5 px-2 text-[14px] font-bold">Produk</p>
          <div className="grid grid-cols-4 gap-1" role="group" aria-label="Produk emas">
            {gridNames.map((label) => {
              const t = EMAS_TILES.find((x) => x.label === label)
              const on = emasTile?.label === label
              return (
                <button key={label} type="button" aria-pressed={on} onClick={() => pickEmas(t)}
                        className={tileCls + (on ? 'border-brand-500 bg-[var(--chip)] text-brand-600' : 'border-transparent text-ink')}>
                  <Mono size="h-10 w-10" on={on} text={walletMono(label)} />
                  <span className="w-full truncate text-center">{label}</span>
                </button>
              )
            })}
            <button type="button" onClick={() => setView('produk')} className={tileCls + 'border-transparent text-ink'}>
              <span className="grid h-10 w-10 place-items-center rounded-full bg-[var(--chip)] text-brand-600"><Icon name="av-shapes" size={20} /></span>
              <span className="w-full truncate text-center">Semua</span>
            </button>
          </div>
        </div>
      )}

      {isDeposito && (
        <div className={BOX + 'pt-3'}>
          <div className="px-3">
            <span className="mb-2 block px-1 text-[12.5px] text-muted">Tenor</span>
            <Chips label="Tenor" items={[...TENORS, 0].map((m) => ({
              key: m, label: m ? `${m} bln` : 'Lain', on: m ? !customTenor && Number(tenor) === m : customTenor,
              onClick: () => { if (m) setTenor(String(m)); setCustomTenor(!m); setError('') },
            }))} />
          </div>
          <div className="mt-2 divide-y divide-line">
            {customTenor && typed('inv-tenor', 'Jumlah bulan', tenor, (v) => setTenor(v.replace(/\D/g, '').slice(0, 3)), { inputMode: 'numeric', placeholder: '9', unit: 'bulan' })}
            {typed('inv-bunga', 'Bunga per tahun', rate, (v) => setRate(v.replace(/[^\d.,]/g, '').slice(0, 6)), { inputMode: 'decimal', placeholder: '4,75', unit: '%' })}
            <PickRow label="Hitung bunga" value={accrue ? 'Berjalan' : 'Saat jatuh tempo'}
                     sub={toNum(tax) > 0 ? `Pajak ${tax}%` : 'Tanpa pajak'} onClick={() => setView('bunga')} />
          </div>
        </div>
      )}

      {isDeposito && !edit && prev && (
        <div className="mt-3 rounded-[24px] bg-brand-100 px-4 py-3.5">
          <div className="flex justify-between gap-3 text-[12.5px] text-muted">
            <span>Diterima saat jatuh tempo</span><span className="shrink-0">{dateLabel(prev.end)}</span>
          </div>
          <div className="mt-0.5 text-[24px] font-extrabold tabular-nums text-brand-600">{rupiah(amount + depositNet)}</div>
          <div className="text-[12.5px] text-muted">Perkiraan bunga {toNum(tax) > 0 ? 'bersih ' : ''}{rupiah(depositNet)}</div>
        </div>
      )}

      {!edit && qtyMode && (
        <div className={BOX + 'px-4 py-3.5'}>
          <Stepper label="Jumlah" onStep={step ? (d) => changeQty(stepQty(qty, d * step)) : null}>
            <span className="flex items-baseline gap-1.5">
              <input aria-label={`Jumlah ${qtyUnit}`} value={qty} autoComplete="off" inputMode={isSaham ? 'numeric' : 'decimal'} placeholder="0"
                     onChange={(e) => changeQty(e.target.value)} style={{ fontSize: 22, width: `${Math.max(qty.length, 1) + 0.25}ch` }}
                     className="min-w-0 max-w-[60%] bg-transparent p-0 font-extrabold tabular-nums text-ink outline-none placeholder:text-muted" />
              <span className="truncate text-[13px] font-semibold text-muted">{qtyUnit}{isSaham && q > 0 ? ` = ${q.toLocaleString('id-ID')} lembar` : ''}</span>
            </span>
          </Stepper>
          {isEmas && (
            <div className="mt-2.5">
              <Chips label="Jumlah cepat" items={QUICK_GRAMS.map((g) => ({ key: g, label: `${g} gr`, on: qty === g, onClick: () => changeQty(g) }))} />
            </div>
          )}
          {venueChips && <div className="mt-3 border-t border-line pt-3">{venueChips}</div>}
        </div>
      )}

      {edit && venueChips && <div className={BOX + 'px-4 py-3.5'}>{venueChips}</div>}

      {(type === 'lainnya' || isFisik || isDeposito || isPerhiasan || (edit && isEmas) || (hasVenue && isEmas)) && (
        <div className={card}>
          {(type === 'lainnya' || isFisik) && typed('inv-nama-aset', 'Nama aset', name, setName,
            { placeholder: type === 'properti' ? 'misal: Rumah Bandung' : type === 'kendaraan' ? 'misal: Mobil Avanza' : type === 'barang' ? 'misal: Jam tangan' : 'misal: Obligasi' })}
          {hasVenue && isEmas && <PickRow label="Disimpan di" value={venue || 'Tanpa'} onClick={() => setView('venue')} />}
          {(isDeposito || isPerhiasan || (edit && isEmas)) && typed('inv-name-opt', 'Nama', name, setName,
            { placeholder: isDeposito ? autoDepositName : isEmas ? emasName : 'Opsional' })}
        </div>
      )}

      {pakaiDokumen && (
        <div className={card}>
          <div className="flex items-center gap-3 py-3">
            <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-[18px] bg-brand-100 text-brand-600">
              {fotoSekarang
                ? <img src={fotoSekarang} alt={`Foto ${name || 'aset'}`} decoding="async" className="h-full w-full object-cover" />
                : <Icon name="image" size={22} />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold">Foto aset</span>
              <span className="block text-[12px] text-muted">Bukti dan pengingat asetmu.</span>
              <span className="mt-2 flex flex-wrap gap-2">
                <label className="inline-flex min-h-9 cursor-pointer items-center rounded-full bg-brand-100 px-3.5 text-[12.5px] font-bold text-brand-600">
                  {fotoSekarang ? 'Ganti foto' : 'Pilih foto'}
                  <input type="file" accept="image/*" className="hidden" disabled={busy} onChange={pickFoto} />
                </label>
                {fotoSekarang && (
                  <button type="button" onClick={buangFoto}
                          className="inline-flex min-h-9 cursor-pointer items-center rounded-full bg-[var(--chip)] px-3.5 text-[12.5px] font-bold text-ink">
                    Hapus foto
                  </button>
                )}
              </span>
            </span>
          </div>
          {type === 'kendaraan' && typed('inv-plate', 'Nomor polisi', plate,
            (v) => { setPlate(v.toUpperCase().slice(0, 16)); setError('') }, { placeholder: 'B 1234 ABC' })}
          {typed('inv-doc', docLabel, doc, (v) => { setDoc(v.slice(0, 60)); setError('') }, { placeholder: 'Opsional' })}
          {taxLabel && (
            <>
              <PickRow label={`${taxLabel} berikutnya`} value={taxDue ? dateLabel(taxDue) : 'Belum diisi'}
                       sub={taxDue ? 'Diingatkan setiap tahun lewat notifikasi' : ''}
                       onClick={() => setView('tax')} />
              {taxDue && (
                <button type="button" onClick={() => { setTaxDue(''); setError('') }}
                        className="min-h-11 w-full cursor-pointer px-4 text-left text-[12.5px] font-semibold text-muted">
                  Kosongkan tanggal
                </button>
              )}
            </>
          )}
          <PickRow label="Tautkan ke hutang"
                   value={debtTerpilih
                     ? `${debtTerpilih.contact_name || 'Hutang'} · sisa ${rupiah(outstanding(debtTerpilih))}`
                     : 'Tidak ditautkan'}
                   sub={debtTerpilih ? 'Sisa hutang dikurangkan di kekayaan bersih' : ''}
                   onClick={() => setView('debt')} />
        </div>
      )}

      {!edit && (
        <div className={card}>
          <PickRow label="Dari wallet" value={wallet ? walletLabel(wallet, wallets) : 'Tanpa wallet'}
                   sub={wallet ? `Saldo ${rupiah(wallet.balance)}` : ''} warn={short} onClick={() => setView('wallet')} />
          {qtyMode && typed('inv-fee', 'Biaya', feeN ? feeN.toLocaleString('id-ID') : '',
            (v) => setFee(v.replace(/\D/g, '').slice(0, 12)), { inputMode: 'numeric', placeholder: 'Opsional' })}
          <div className="flex min-h-[52px] items-center gap-3 px-4 text-[15px]">
            <span className="flex-1 text-muted">{isDeposito ? 'Mulai' : 'Tanggal'}</span>
            <button type="button" onClick={() => setView('date')} aria-label={`Tanggal: ${dateLabel(date)}`}
                    className="min-h-11 cursor-pointer font-semibold">{dateLabel(date)}</button>
            <button type="button" onClick={() => setView('time')} aria-label={`Jam: ${time || 'belum diisi'}`}
                    className="min-h-11 cursor-pointer rounded-full bg-[var(--chip)] px-3 font-semibold text-brand-600">{time || 'Jam'}</button>
          </div>
        </div>
      )}

      {edit && (
        <p className="m-0 mt-3 rounded-[24px] bg-brand-100 px-4 py-3.5 text-[13px] leading-relaxed text-muted">
          Di sini hanya identitas aset. Jumlah, total, biaya, wallet, dan tanggal
          diubah lewat ikon pensil pada catatan beli/jual aset ini.
        </p>
      )}

      {/* Posisi yang sudah ada: pilihan gabung harus terlihat. */}
      <Collapse open={!!existing}>
      {existing && (
        <div className="mt-3 rounded-[24px] bg-brand-100 px-4 py-3.5 text-[13px]">
          <p className="m-0">
            Sudah ada <b>{existing.name}</b>{existing.venue ? ` di ${existing.venue}` : ''}
            {existing.qty > 0 ? ` (${qtyText(existing)})` : ''}.
          </p>
          {[[false, 'Gabungkan (harga dirata-rata)'], [true, 'Catat sebagai posisi terpisah']].map(([v, text]) => (
            <label key={String(v)} className="mt-2 flex min-h-11 cursor-pointer items-center gap-2">
              <input type="radio" name="merge" checked={separate === v} onChange={() => setSeparate(v)} />
              {text}
            </label>
          ))}
        </div>
      )}
      </Collapse>

      <SheetFoot>
        {error && <p role="alert" className="m-0 mb-2 px-1 text-[13px] font-semibold text-neg">{error}</p>}
        <SaveBar busy={busy} quickLabel={edit ? 'Hapus aset' : 'Simpan cepat'} quickDanger={edit}
                 onQuick={edit ? onDelete : () => save(true)} onSave={() => save(false)} />
      </SheetFoot>

      {view === 'tax' && (
        <DateSheet title={`${taxLabel} berikutnya`} value={taxDue || today()}
                   onPick={(d) => { setTaxDue(d); setError('') }}
                   onClose={() => setView('form')} exitRef={sheetExit} />
      )}
      {view === 'debt' && (
        <Sheet float title="Tautkan ke hutang" onClose={() => setView('form')} exitRef={sheetExit}>
          {(close) => (
            <div className="-mx-1 max-h-[60vh] overflow-y-auto">
              <button type="button" onClick={() => { setDebtId(''); setError(''); close() }}
                      className="flex min-h-[52px] w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-2 text-left">
                <span className="min-w-0 flex-1 text-[15px] font-semibold">Tidak ditautkan</span>
                {!debtTerpilih && <Icon name="av-check-circle" size={18} className="shrink-0 text-brand-600" />}
              </button>
              {sortedDebts.map((d) => {
                const on = debtTerpilih?.id === d.id
                const paid = d.status === 'paid'
                return (
                  <button key={d.id} type="button" onClick={() => { setDebtId(d.id); setError(''); close() }}
                          className={'flex min-h-[52px] w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-2 text-left ' + (on ? 'bg-brand-100' : '')}>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold">{d.contact_name || 'Hutang'}</span>
                      <span className="block text-[12px] text-muted">{paid ? 'Lunas' : `Sisa ${rupiah(outstanding(d))}`}</span>
                    </span>
                    {on && <Icon name="av-check-circle" size={18} className="shrink-0 text-brand-600" />}
                  </button>
                )
              })}
              {sortedDebts.length === 0 && (
                <p className="m-0 px-3 py-4 text-[13px] text-muted">Belum ada hutang tercatat. Catat dulu di menu Keuangan → Hutang.</p>
              )}
              <p className="m-0 mt-2 px-3 text-[12px] leading-relaxed text-muted">
                Tautan hanya untuk catatan. Sisa hutang tetap dikurangkan dari Total Kekayaan.
              </p>
            </div>
          )}
        </Sheet>
      )}
      {view === 'jenis' && (
        <Sheet float title="Jenis aset" onClose={() => setView('form')} exitRef={sheetExit}>
          {(close) => (
            <div className="flex flex-wrap gap-2 pb-2">
              {TYPES.map((t) => <Chip key={t.key} label={t.label} on={type === t.key} onClick={() => { if (t.key !== type) changeType(t.key); close() }} />)}
            </div>
          )}
        </Sheet>
      )}
      {view === 'venue' && (
        <Sheet float title={isSaham ? 'Sekuritas' : 'Tempat'} onClose={() => setView('form')} exitRef={sheetExit}>
          {(close) => (
            venues ? (
              <div className="flex flex-wrap gap-2 pb-2">
                {['', ...venues].map((v) => <Chip key={v} label={v || 'Tanpa'} on={venue === v} onClick={() => { setVenue(v); setError(''); close() }} />)}
              </div>
            ) : (
              <>
                <input aria-label="Tempat" className={input} value={venue} placeholder="misal: Bibit, Pegadaian" autoComplete="off"
                       onChange={(e) => setVenue(e.target.value)} />
                <button type="button" className={pillBtn + ' mt-4 w-full'} onClick={() => close()}>Selesai</button>
              </>
            )
          )}
        </Sheet>
      )}
      {view === 'bunga' && (
        <Sheet float title="Bunga deposito" onClose={() => setView('form')} exitRef={sheetExit}>
          {(close) => (
            <>
              <div className="flex min-h-14 items-center justify-between gap-3">
                <span>Hitung bunga berjalan</span>
                <Switch checked={accrue} onChange={setAccrue} label="Hitung bunga berjalan" />
              </div>
              {typed('inv-pajak', 'Pajak bunga', tax, setTax, { inputMode: 'decimal', placeholder: '0', unit: '%' })}
              <p className="mt-2 text-[12px] text-muted">Bawaan: bunga masuk saat jatuh tempo, tanpa pajak.</p>
              <button type="button" className={pillBtn + ' mt-2 w-full'} onClick={() => close()}>Selesai</button>
            </>
          )}
        </Sheet>
      )}
      {view === 'produk' && (
        <Sheet float title="Produk emas" onClose={() => setView('form')} exitRef={sheetExit}>
          {(close) => ['batangan', 'digital', 'perhiasan'].map((sub) => (
            <div key={sub}>
              <span className={CAP + ' !mt-0'}>{SUBTYPE_LABEL[sub]}</span>
              <div className={GROUP + ' mb-4'}>
                {EMAS_TILES.filter((t) => t.subtype === sub).map((t, i) => {
                  const on = subtype === t.subtype && provider === t.provider
                  return (
                    <button type="button" key={t.label} aria-pressed={on} onClick={() => pickEmas(t, close)}
                            className={'flex h-14 w-full cursor-pointer items-center gap-3.5 px-5 text-left '
                              + (on ? 'bg-brand-100 ' : '') + (i > 0 ? 'border-t border-line' : '')}>
                      <Mono size="h-9 w-9" on={on} text={t.label === 'Lainnya' ? '•••' : walletMono(t.label)} />
                      <span className={'min-w-0 flex-1 truncate text-[16px] ' + (on ? 'font-semibold' : 'font-medium')}>{t.label}</span>
                      {on && <Icon name="av-check-circle" size={18} className="shrink-0 text-brand-600" />}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </Sheet>
      )}
      {view === 'wallet' && (
        <WalletSheet wallets={wallets} value={walletId}
                     onPick={(id) => setWalletId(id)}
                     onClose={() => setView('form')} exitRef={sheetExit} />
      )}
      {view === 'date' && (
        <DateSheet title={isDeposito ? 'Tanggal mulai' : 'Tanggal beli'} value={date}
                   onPick={(d) => setDate(d)}
                   onClose={() => setView('form')} exitRef={sheetExit} />
      )}
      {view === 'time' && (
        <TimeSheet value={time} onPick={(v) => setTime(v)}
                   onClose={() => setView('form')} exitRef={sheetExit} />
      )}
    </div>
  )
}
