import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah, walletMono } from '../../lib/util/format'
import { TYPE_LABEL, SUBTYPE_LABEL, LOT, today, investKey, qtyText, depositPreview, hasQty, toCoinQty } from '../../lib/finance/investasi'
import { goldDayLabel, useGoldLatest } from '../../lib/pasar/gold'
import { sahamDayLabel, useSahamLatest } from '../../lib/pasar/saham'
import { hargaKripto, loadCoins } from '../../lib/pasar/crypto'
import { quoteOf, useQuote } from '../../lib/pasar/pasar'
import { input, pillBtn, pillBtn2 } from '../../lib/view/ui'
import { useViewLayer } from '../../lib/view/history'
import MoneyInput from '../ui/MoneyInput'
import { Switch } from '../ui/Controls'
import Collapse from '../ui/Collapse'
import SegTabs from '../ui/SegTabs'
import Icon from '../ui/Icon'
import OneHeader from '../layout/OneHeader'
import TickerPicker from './TickerPicker'
import CoinPicker from './CoinPicker'
import FundPicker from './FundPicker'
import { DateSheet, FL, Sheet, TimeSheet, WalletSheet, dateLabel } from '../ui/PanelParts'
import { clock } from '../../lib/util/dates'
import { walletLabel } from '../../lib/finance/walletInduk'

/* Tambah investasi sebagai FORM biasa yang menggulir, bukan papan angka.

   Riwayat bentuknya: dulu semua isian ada di lembar yang dibuka ikon pensil —
   kode saham, bunga deposito, dan nama aset duduk di grid yang sama dengan
   pilihan, jadi terbaca seperti pilihan dan orang tidak menyangka itu tempat
   mengisi. Versi sesudahnya memindahkannya ke chip di layar, tapi kerangka
   papan angka + chip + lembar tetap terasa "ribet" bagi pemilik.

   Aturan yang sekarang: bentuknya form. Semua yang WAJIB adalah kolom isian
   berlabel yang terlihat begitu panel dibuka — tidak ada yang bersembunyi di
   balik ikon atau tombol "Lainnya". Pilihan (produk emas / sekuritas / tenor)
   juga tampil langsung sebagai ubin 44 px, bukan lembar. Yang benar-benar
   opsional (biaya, dibeli di, nama alternatif) dilipat di baris "Detail".
   Lembar tinggal tiga: pemilih wallet, kalender, dan jam.

   Tampilan (gaya One UI, lega): judul besar 36 px di TENGAH, panah di bawahnya; saat digulir
   panah naik ke bilah dengan judul kecil (lihat OneHeader.jsx) (dikaitkan ke posisi gulir lewat
   variabel CSS `--tp`/`--bp`, tanpa render ulang). Isi = kartu bersudut
   28 px, rapat antarkelompok di atas kanvas `--base`, tiap kelompok diberi caption kecil. Pilihan
   berbutir banyak (produk emas) dipindah ke lembar bawah; pilihan sedikit
   (sekuritas, tenor) jadi chip. Jumlah dan bunga = baris berlabel dengan angka
   rata kanan; Total beli = angka besar. Logika simpan tidak berubah dari
   versi sebelumnya — hanya bagian tampilan (`return`).

   Jumlah aset dan total beli tetap dipisah: total diisi langsung (Rp), dan
   harga per gram/lembar hanya DITURUNKAN dari total ÷ jumlah supaya tidak ada
   dua angka yang bisa bertentangan.

   Jenis aset tetap dikirim ke RPC `add_investment` (bukan insert biasa): RPC
   itu yang membuat transaksi pasangannya sekaligus. */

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
const TYPES = Object.entries(TYPE_LABEL).map(([key, label]) => ({ key, label }))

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

const LABEL = 'text-[13px] text-muted'
/* Caption di atas kelompok kartu, kelompok kartu, dan baris di dalamnya. */
const CAP = 'mx-4 mb-1.5 mt-3.5 block text-[13px] text-muted'
const GROUP = 'overflow-hidden rounded-card bg-white'
const ROW = 'flex min-h-[58px] w-full cursor-pointer items-center justify-between gap-3 px-5 text-left'
const NUM_INPUT = 'min-w-0 bg-transparent p-0 text-right text-[17px] font-semibold tabular-nums text-ink placeholder:font-medium placeholder:text-muted focus:outline-none'
const TICKER_INPUT = 'min-h-12 w-full rounded-2xl border border-transparent bg-[var(--base)] px-3.5 text-[17px] font-semibold tracking-wide text-ink placeholder:font-medium placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand-400'

/* Potongan tampilan murni (tanpa state) — fungsi di tingkat modul supaya React
   tidak me-remount-nya setiap render. */
const Hair = () => <div aria-hidden="true" className="mx-5 h-px bg-line" />
const Chev = ({ name = 'chevron-right' }) => <Icon name={name} size={14} className="shrink-0 text-muted" />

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
export default function InvestmentForm({ holding = null, preset = null, startType = null, holdings = [], wallets = [], onSaved, onClose, onDelete }) {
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
  const [separate, setSeparate] = useState(false)
  const [more, setMore] = useState(false)
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? 'none')
  const [date, setDate] = useState(today())
  /* Jam pembelian: terisi otomatis, bisa dikosongkan seperti catatan lain. */
  const [time, setTime] = useState(clock())
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  /* Total beli yang diketik sendiri tidak boleh ditimpa harga terbaru. Flag ini
     hanya untuk isian total; jumlah gram tetap bebas diubah. */
  const [amountTouched, setAmountTouched] = useState(false)

  /* Lembar di dalam panel memakai kunci `sheet`: panel Investasi sudah memegang
     `view`, dan dua lapisan berkunci sama tidak bisa ditutup back. */
  useViewLayer(view !== 'form', () => setView('form'), 'sheet')

  /* Memilih produk emas: pilihan langsung terlihat (centang), lembar menutup
     180 ms kemudian — bukan seketika. */
  const closeTimer = useRef(null)
  useEffect(() => () => clearTimeout(closeTimer.current), [])

  const isSaham = type === 'saham'
  const isEmas = type === 'emas'
  const isDeposito = type === 'deposito'
  const isReksadana = type === 'reksadana'
  const isCrypto = type === 'crypto'
  const isPerhiasan = isEmas && subtype === 'perhiasan'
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
    setCustomTenor(false); setMore(false)
    /* Total milik jenis sebelumnya tidak boleh ikut pindah: harganya berbeda
       dan isian otomatis harus boleh jalan lagi. */
    setAmountStr(''); setAmountTouched(false)
    if (v === 'emas') { setSubtype('digital'); setProvider('Treasury') }
    else { setSubtype(''); setProvider('') }
  }
  const changeName = (v) => setName(isSaham || isCrypto ? v.toUpperCase().replace(/[^A-Z0-9]/g, '') : v)
  /* Simpan cepat: panel TETAP terbuka (Investasi yang memutuskan lewat flag
     'again'), jadi yang dikosongkan hanya nominal + isian per aset. Jenis,
     wallet, dan tanggal dipertahankan seperti panel Catat. */
  const clearAsset = () => { setAmountStr(''); setName(''); setQty(''); setFee(''); setAmountTouched(false) }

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
    const extras = isDeposito && (accrue || toNum(tax) > 0 || holding?.accrue_interest || Number(holding?.interest_tax) > 0)
      ? { accrue_interest: accrue, interest_tax: toNum(tax) || 0 } : null

    /* ---- Mode ubah: hanya identitas aset, tidak menyentuh angka pembelian ---- */
    if (edit) {
      if (clash) return setError(`Sudah ada aset lain dengan identitas yang sama (${clash.name}). Ubah nama atau sekuritasnya.`)
      const payload = { name: finalName }
      if (isEmas) Object.assign(payload, { subtype, provider: provider || null, venue: venueN || null })
      if (isSaham || isReksadana || isCrypto) payload.venue = venueN || null
      if (isDeposito) Object.assign(payload, { rate_pa: toNum(rate), tenor_months: Number(tenor), ...(extras ? extras : {}) })

      setBusy(true)
      const { error: err } = await supabase.from('investments').update(payload).eq('id', holding.id)
      setBusy(false)
      if (err) return setError(/accrue_interest|interest_tax/.test(err.message) ? 'Jalankan migrasi terbaru dulu' : err.message)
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
    if (!(amount > 0)) return setError('Total beli harus lebih dari 0')
    if (!walletId) return setError('Pilih wallet pembayaran, atau pilih "Tanpa wallet"')
    if (short) return setError('Saldo wallet tidak mencukupi')

    setBusy(true)
    const { error: err } = await supabase.rpc('add_investment', {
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
    if (!err && extras) {
      /* RPC tidak mengembalikan id: ambil deposito terbaru dengan nama ini lalu isi pilihannya. */
      const { data: row } = await supabase.from('investments').select('id').eq('type', 'deposito').eq('name', finalName)
        .order('created_at', { ascending: false }).limit(1)
      const { error: e2 } = row?.[0] ? await supabase.from('investments').update(extras).eq('id', row[0].id) : {}
      if (e2) setError(/accrue_interest|interest_tax/.test(e2.message) ? 'Deposito tersimpan, tapi pilihan bunga berjalan butuh migrasi terbaru.' : e2.message)
    }
    setBusy(false)
    if (err) return setError(err.message)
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
  const optFields = []
  if (!edit && qtyMode) optFields.push('biaya')
  if (isEmas && subtype === 'batangan') optFields.push('dibeli di')
  if (isDeposito || isPerhiasan || (edit && isEmas)) optFields.push('nama')

  const emasTile = EMAS_TILES.find((t) => t.subtype === subtype && t.provider === provider)
  const emasKind = !emasTile ? ''
    : emasTile.subtype === 'perhiasan' ? 'Perhiasan emas'
      : `Emas ${SUBTYPE_LABEL[emasTile.subtype].toLowerCase()}`
  const tenorSel = Number(tenor) > 0 ? `${tenor} bulan` : customTenor ? 'Lain' : ''
  const pickEmas = (t) => {
    setSubtype(t.subtype); setProvider(t.provider)
    setVenue(''); setName(''); setSeparate(false); setError('')
    setAmountTouched(false)
    clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(() => setView('form'), 180)
  }
  const title = edit ? `Ubah ${TYPE_LABEL[type]}`
    : preset ? `Catat pembelian ${preset.label ?? ''}`.trim()
      : 'Tambah\ninvestasi'

  return (
    <div className="relative flex min-h-full flex-col">
      <OneHeader title={title} bleed={false}
                 onBack={() => (view === 'form' ? onClose() : setView('form'))}
                 backLabel={view === 'form' ? 'Kembali' : 'Tutup'} />

      {/* Form menggulir: `<Modal full>` sudah menyediakan scroller-nya. Kaki
          Simpan ada di alur (sticky), bukan menutupi isi, jadi di bawah isi
          cukup jarak kecil — ruang cadangan besar dulu membuat ujung gulir
          terlalu kosong. */}
      <div className="mx-auto w-full max-w-md flex-1 px-3 pb-4 lg:max-w-2xl">
        {/* Jenis terkunci saat mengubah: emas tetap emas. Sama seperti panel
            ubah transaksi di Catat — pemilihnya tidak dirender sama sekali. */}
        {!edit && !preset && !startType && (
          <SegTabs items={TYPES} value={type} onChange={changeType} label="Jenis investasi"
                   className="mt-0" itemClass="min-h-11 text-[12.5px] min-[360px]:text-[13px]" />
        )}

        {/* ---- ASET: yang wajib, semuanya terlihat ---- */}
        {isEmas && (
          <>
            <span className={CAP}>Produk</span>
            <div className={GROUP}>
              <button type="button" onClick={() => setView('produk')}
                      aria-label={`Produk emas: ${emasTile?.label ?? 'belum dipilih'}. Ketuk untuk mengganti`}
                      className={ROW + ' min-h-[72px] !justify-start !gap-3.5'}>
                <Mono text={emasTile ? (emasTile.label === 'Lainnya' ? '•••' : walletMono(emasTile.label)) : '?'} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-medium">{emasTile?.label ?? 'Pilih produk'}</span>
                  {emasKind && <span className="block text-[13px] text-muted">{emasKind}</span>}
                </span>
                <Chev />
              </button>
            </div>
          </>
        )}

        {isSaham && (
          <>
            <span className={CAP}>Saham</span>
            <div className={GROUP + ' px-5 pb-5 pt-4'}>
              <label className={LABEL} htmlFor="inv-kode">Kode saham</label>
              <div className="mt-2">
                <TickerPicker id="inv-kode" value={name} inputClass={TICKER_INPUT}
                              onChange={(v) => { changeName(v); setError('') }} />
              </div>
              <p className={LABEL + ' mb-2 mt-5'}>Sekuritas</p>
              <div className="flex flex-wrap gap-2">
                <Chip label="Tanpa" on={!venue} onClick={() => { setVenue(''); setError('') }} />
                {VENUES.map((v) => (
                  <Chip key={v} label={v} on={venue === v} onClick={() => { setVenue(v); setError('') }} />
                ))}
              </div>
            </div>
          </>
        )}

        {isReksadana && (
          <>
            <span className={CAP}>Reksa dana</span>
            <div className={GROUP + ' px-5 pb-5 pt-4'}>
              <label className={LABEL} htmlFor="inv-reksadana">Nama reksa dana</label>
              <div className="mt-2">
                <FundPicker id="inv-reksadana" value={name} inputClass={TICKER_INPUT}
                            onChange={(v) => { setName(v); setError('') }} />
              </div>
              <label className={LABEL + ' mb-2 mt-5'} htmlFor="inv-reksadana-venue">Dibeli di (opsional)</label>
              <input id="inv-reksadana-venue" className={input} value={venue}
                     placeholder="misal: Bibit, Bareksa, Ajaib"
                     autoComplete="off" onChange={(e) => setVenue(e.target.value)} />
            </div>
          </>
        )}

        {isCrypto && (
          <>
            <span className={CAP}>Crypto</span>
            <div className={GROUP + ' px-5 pb-5 pt-4'}>
              <label className={LABEL} htmlFor="inv-koin">Koin</label>
              <div className="mt-2">
                <CoinPicker id="inv-koin" value={name} inputClass={TICKER_INPUT}
                            onChange={(v) => { changeName(v); setError('') }} />
              </div>
              <p className={LABEL + ' mb-2 mt-5'}>Dibeli di</p>
              <div className="flex flex-wrap gap-2">
                <Chip label="Tanpa" on={!venue} onClick={() => { setVenue(''); setError('') }} />
                {CRYPTO_VENUES.map((v) => (
                  <Chip key={v} label={v} on={venue === v} onClick={() => { setVenue(v); setError('') }} />
                ))}
              </div>
            </div>
          </>
        )}

        {isDeposito && (
          <>
            <span className={CAP}>Deposito</span>
            <div className={GROUP}>
              <label htmlFor="inv-bunga" className={ROW + ' cursor-text'}>
                <span className="text-[16px]">Bunga per tahun</span>
                <span className="flex items-baseline gap-1">
                  <input id="inv-bunga" className={NUM_INPUT + ' w-20'} inputMode="decimal" placeholder="4,75"
                         value={rate}
                         onChange={(e) => { setRate(e.target.value.replace(/[^\d.,]/g, '').slice(0, 6)); setError('') }} />
                  <span className="text-[15px] text-muted">%</span>
                </span>
              </label>
              <Hair />
              <div className="px-5 pb-[18px] pt-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-[16px]">Tenor</span>
                  <span className="text-[14px] text-muted">{tenorSel}</span>
                </div>
                <div role="group" aria-label="Tenor" className="mt-3 flex gap-2">
                  {TENORS.map((m) => (
                    <Chip key={m} label={`${m} bln`} className="flex-1 !px-1"
                          on={!customTenor && Number(tenor) === m}
                          onClick={() => { setTenor(String(m)); setCustomTenor(false); setError('') }} />
                  ))}
                  <Chip label="Lain" on={customTenor} className="flex-1 !px-1"
                        onClick={() => { setCustomTenor(true); setError('') }} />
                </div>
              </div>
              {customTenor && (
                <>
                  <Hair />
                  <label htmlFor="inv-tenor" className={ROW + ' cursor-text'}>
                    <span className="text-[16px]">Jumlah bulan</span>
                    <span className="flex items-baseline gap-1.5">
                      <input id="inv-tenor" autoFocus className={NUM_INPUT + ' w-20'} inputMode="numeric" placeholder="9"
                             value={tenor}
                             onChange={(e) => { setTenor(e.target.value.replace(/\D/g, '').slice(0, 3)); setError('') }} />
                      <span className="text-[15px] text-muted">bulan</span>
                    </span>
                  </label>
                </>
              )}
            </div>
          </>
        )}

        {isDeposito && (
          <>
            <span className={CAP}>Bunga</span>
            <div className={GROUP}>
              <div className={ROW + ' cursor-default'}>
                <span className="text-[16px]">Hitung bunga berjalan</span>
                <Switch checked={accrue} onChange={setAccrue} label="Hitung bunga berjalan" />
              </div>
              <label htmlFor="inv-pajak" className={ROW + ' cursor-text border-t border-line'}>
                <span className="text-[16px]">Pajak bunga (%)</span>
                <input id="inv-pajak" className={NUM_INPUT + ' w-20'} inputMode="decimal" placeholder="0" value={tax}
                       onChange={(e) => { setTax(e.target.value); setError('') }} />
              </label>
            </div>
            <p className="mx-4 mb-0 mt-1.5 text-[12px] text-muted">Bawaan: bunga baru masuk ke nilai saat jatuh tempo, tanpa pajak. Isi pajak bila bank memotongnya.</p>
          </>
        )}

        {type === 'lainnya' && (
          <>
            <span className={CAP}>Aset</span>
            <div className={GROUP}>
              <label htmlFor="inv-nama-aset" className={ROW + ' cursor-text !gap-4'}>
                <span className="shrink-0 text-[16px]">Nama aset</span>
                <input id="inv-nama-aset" value={name} placeholder="misal: Reksa dana pasar uang"
                       className="min-w-0 flex-1 bg-transparent p-0 text-right text-[16px] font-semibold text-ink placeholder:font-medium placeholder:text-muted focus:outline-none"
                       onChange={(e) => { setName(e.target.value); setError('') }} />
              </label>
            </div>
          </>
        )}

        {/* ---- PEMBELIAN: hanya saat menambah aset baru ----
            Saat mengubah aset, angka pembelian tidak ada di sini: jumlah, total,
            biaya, wallet, dan tanggal milik catatan beli/jualnya (ikon pensil di
            daftar aset). Satu angka, satu tempat. */}
        {!edit && (
          <>
            <span className={CAP}>Pembelian</span>
            <div className={GROUP}>
              {qtyMode && (
                <>
                  <label htmlFor="inv-qty" className={ROW + ' cursor-text'}>
                    <span className="text-[16px]">Jumlah</span>
                    <span className="flex items-baseline gap-1.5">
                      <input id="inv-qty" className={NUM_INPUT + (isCrypto ? ' w-36' : ' w-28')} value={qty}
                             inputMode={isSaham ? 'numeric' : 'decimal'}
                             placeholder={isSaham ? '3' : isEmas ? '2,5' : isCrypto ? '0,005' : '100'}
                             onChange={(e) => {
                               setQty(e.target.value.replace(isSaham ? /\D/g : /[^\d.,]/g, '').slice(0, isCrypto ? 18 : 9))
                               setError('')
                             }} />
                      <span className="text-[15px] text-muted">{isSaham ? 'lot' : isEmas ? 'gram' : isCrypto ? (coinCode || 'koin') : 'unit'}</span>
                    </span>
                  </label>
                  <Hair />
                </>
              )}

              <div className="px-5 pb-5 pt-4">
                <label className={LABEL} htmlFor="inv-total">Total beli</label>
                <div className="mt-0.5">
                  <MoneyInput id="inv-total" bare xl value={amountStr}
                              onChange={(v) => { setAmountStr(v); setAmountTouched(true); setError('') }} />
                </div>
                {derived && <p className="m-0 mt-1.5 text-[13px] text-muted">{derived}</p>}
                {buyPrice && (
                  <p className="m-0 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
                    <span>{priceLabel} {dayLabelOf(priceDay)} · {priceText(buyPrice)}/{priceUnit}</span>
                    {amountTouched && q > 0 && (
                      <button type="button"
                              onClick={() => { setAmountTouched(false); setAmountStr(String(Math.round(q * buyPrice))) }}
                              className="cursor-pointer font-semibold text-brand-600 underline">
                        Pakai harga terbaru
                      </button>
                    )}
                  </p>
                )}
              </div>
              <Hair />
              <button type="button" onClick={() => setView('wallet')} aria-label={`Wallet: ${wallet ? walletLabel(wallet, wallets) : 'Tanpa wallet'}`}
                      className={ROW + ' min-h-16'}>
                <span className="min-w-0">
                  <span className="block text-[16px]">Wallet</span>
                  {wallet && (
                    <span className={'block text-[13px] ' + (short ? 'font-semibold text-neg' : 'text-muted')}>
                      Saldo {rupiah(wallet.balance)}
                    </span>
                  )}
                </span>
                <span className="flex min-w-0 items-center gap-1.5 text-[16px] font-medium text-brand-600">
                  <span className="truncate">{wallet ? walletLabel(wallet, wallets) : 'Tanpa wallet'}</span>
                  <Chev />
                </span>
              </button>
              <Hair />
              <button type="button" onClick={() => setView('date')} aria-label={`${isDeposito ? 'Mulai' : 'Tanggal'}: ${dateLabel(date)}`}
                      className={ROW}>
                <span className="text-[16px]">{isDeposito ? 'Mulai' : 'Tanggal'}</span>
                <span className="flex items-center gap-1.5 text-[16px] font-medium">
                  {dateLabel(date)}
                  <Chev />
                </span>
              </button>
              <Hair />
              <button type="button" onClick={() => setView('time')} aria-label={`Jam: ${time || 'Belum diisi'}`}
                      className={ROW}>
                <span className="text-[16px]">Jam</span>
                <span className="flex items-center gap-1.5 text-[16px] font-medium">
                  {time || 'Belum diisi'}
                  <Chev />
                </span>
              </button>
            </div>
          </>
        )}

        {/* Perkiraan deposito: kartu aksen, bukan baris keterangan kecil. */}
        {!edit && isDeposito && prev && (
          <div className="mt-2.5 flex justify-between gap-3 rounded-card bg-brand-100 px-5 py-4">
            <div>
              <div className="text-[13px] text-brand-600">Perkiraan bunga</div>
              <div className="mt-0.5 text-[20px] font-semibold tabular-nums">{rupiah(prev.total)}</div>
            </div>
            <div className="text-right">
              <div className="text-[13px] text-brand-600">Jatuh tempo</div>
              <div className="mt-0.5 text-[20px] font-semibold">{dateLabel(prev.end)}</div>
            </div>
          </div>
        )}

        {edit && (
          <p className="m-0 mt-2.5 rounded-card bg-brand-100 px-5 py-4 text-[13px] leading-relaxed text-muted">
            Di sini hanya identitas aset. Jumlah, total, biaya, wallet, dan tanggal
            diubah lewat ikon pensil pada catatan beli/jual aset ini.
          </p>
        )}

        {/* ---- Detail opsional: dilipat, tapi tetap di form (bukan lembar) ---- */}
        {optFields.length > 0 && (
          <>
            <span className={CAP}>Opsional</span>
            <div className={GROUP}>
              <button type="button" aria-expanded={more} onClick={() => setMore((v) => !v)} className={ROW + ' min-h-16'}>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px]">Detail</span>
                  <span className="block truncate text-[13px] text-muted first-letter:uppercase">{optFields.join(', ')}</span>
                </span>
                <Icon name="chevron-down" size={14}
                      className={'shrink-0 text-muted transition-transform ' + (more ? 'rotate-180' : '')} />
              </button>

              <Collapse open={more}>
                <div className="border-t border-line px-5 pb-4">
                  {!edit && qtyMode && (
                    <>
                      <label className={FL}>Biaya (opsional)</label>
                      <MoneyInput value={fee} onChange={(v) => { setFee(v); setError('') }} />
                    </>
                  )}
                  {isEmas && subtype === 'batangan' && (
                    <>
                      <label className={FL} htmlFor="inv-venue">Dibeli di (opsional)</label>
                      <input id="inv-venue" className={input} value={venue} placeholder="misal: Pegadaian"
                             onChange={(e) => setVenue(e.target.value)} />
                    </>
                  )}
                  {(isDeposito || isPerhiasan || (edit && isEmas)) && (
                    <>
                      <label className={FL} htmlFor="inv-name-opt">Nama (opsional)</label>
                      <input id="inv-name-opt" className={input} value={name}
                             placeholder={isDeposito ? autoDepositName : isEmas ? emasName : 'misal: Gelang 3 gram'}
                             onChange={(e) => { setName(e.target.value); setError('') }} />
                    </>
                  )}
                </div>
              </Collapse>
            </div>
          </>
        )}

        {/* Posisi yang sudah ada: pilihan gabung HARUS terlihat, jadi tidak
            dilipat ke dalam Detail. */}
        {existing && (
          <div className="mt-2.5 rounded-card bg-brand-100 px-5 py-4 text-[13px]">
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
      </div>

      {/* Kaki Simpan: mengambang di bawah di atas gradasi `--base`, dua kapsul
          sama lebar (pola dialog One UI). Galat validasi punya tempat tetap di
          atas tombolnya. */}
      <div className="sticky bottom-0 z-10 mt-auto px-3 pb-[max(1.25rem,calc(env(safe-area-inset-bottom)+0.25rem))] pt-7"
           style={{ background: 'linear-gradient(to top, var(--base) 64%, transparent)' }}>
        <div className="mx-auto w-full max-w-md lg:max-w-2xl">
          {error && <p role="alert" className="m-0 mb-2 px-1 text-[13px] font-semibold text-neg">{error}</p>}
          <div className="flex gap-2.5">
            {edit && onDelete && (
              <button type="button" className={pillBtn2 + ' min-w-0 flex-1 !min-h-14 !text-[16px] !text-neg'} disabled={busy} onClick={onDelete}>
                Hapus aset
              </button>
            )}
            {!edit && (
              <button type="button" className={pillBtn2 + ' min-w-0 flex-1 !min-h-14 !text-[16px]'} disabled={busy} onClick={() => save(true)}>
                Simpan lagi
              </button>
            )}
            <button type="button" className={pillBtn + ' min-w-0 flex-1 !min-h-14 !text-[16px]'} disabled={busy} onClick={() => save(false)}>
              {busy ? 'Menyimpan…' : 'Simpan'}
            </button>
          </div>
        </div>
      </div>

      {view === 'produk' && (
        <Sheet centered title="Produk emas" onClose={() => setView('form')}>
          {['batangan', 'digital', 'perhiasan'].map((sub) => (
            <div key={sub}>
              <span className={CAP + ' !mt-0'}>{SUBTYPE_LABEL[sub]}</span>
              <div className={GROUP + ' mb-4'}>
                {EMAS_TILES.filter((t) => t.subtype === sub).map((t, i) => {
                  const on = subtype === t.subtype && provider === t.provider
                  return (
                    <button type="button" key={t.label} aria-pressed={on} onClick={() => pickEmas(t)}
                            className={'flex h-14 w-full cursor-pointer items-center gap-3.5 px-5 text-left '
                              + (on ? 'bg-brand-100 ' : '') + (i > 0 ? 'border-t border-line' : '')}>
                      <Mono size="h-9 w-9" on={on} text={t.label === 'Lainnya' ? '•••' : walletMono(t.label)} />
                      <span className={'min-w-0 flex-1 truncate text-[16px] ' + (on ? 'font-semibold' : 'font-medium')}>{t.label}</span>
                      {on && <Icon name="check" size={16} className="shrink-0 text-brand-600" />}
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
                     onPick={(id) => { setWalletId(id); setView('form') }}
                     onClose={() => setView('form')} />
      )}
      {view === 'date' && (
        <DateSheet title={isDeposito ? 'Tanggal mulai' : 'Tanggal beli'} value={date}
                   onPick={(d) => { setDate(d); setView('form') }}
                   onClose={() => setView('form')} />
      )}
      {view === 'time' && (
        <TimeSheet value={time} onPick={(v) => { setTime(v); setView('form') }}
                   onClose={() => setView('form')} />
      )}
    </div>
  )
}
