import Collapse from '../ui/Collapse'
import { SaveBar } from '../ui/AmountPad'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah, walletMono } from '../../lib/util/format'
import { TYPE_LABEL, SUBTYPE_LABEL, LOT, today, investKey, qtyText, depositPreview, hasQty, toCoinQty } from '../../lib/finance/investasi'
import { goldDayLabel, useGoldLatest } from '../../lib/pasar/gold'
import { sahamDayLabel, useSahamLatest } from '../../lib/pasar/saham'
import { hargaKripto, loadCoins } from '../../lib/pasar/crypto'
import { quoteOf, useQuote } from '../../lib/pasar/pasar'
import { input, pillBtn } from '../../lib/view/ui'
import { useViewLayer } from '../../lib/view/history'
import { Switch } from '../ui/Controls'
import Icon from '../ui/Icon'
import TickerPicker from './TickerPicker'
import CoinPicker from './CoinPicker'
import FundPicker from './FundPicker'
import { DateSheet, Sheet, TimeSheet, WalletSheet, dateLabel } from '../ui/PanelParts'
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

/* Baris pilihan: ketuk untuk membuka lembar pemilihnya. */
function PickRow({ label, value, sub, warn = false, onClick }) {
  return (
    <button type="button" onClick={onClick} aria-label={`${label}: ${value}`}
            className="flex min-h-[60px] w-full cursor-pointer items-center gap-3 px-5 text-left text-[15px]">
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

/* Caption di atas kelompok kartu, kelompok kartu, dan baris di dalamnya. */
const CAP = 'mx-4 mb-1.5 mt-3.5 block text-[13px] text-muted'
const GROUP = 'overflow-hidden rounded-card bg-white'
const TICKER_INPUT = 'min-h-12 w-full rounded-2xl border border-transparent bg-[var(--base)] px-3.5 text-[17px] font-semibold tracking-wide text-ink placeholder:font-medium placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand-400'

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
    setCustomTenor(false)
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

  const emasTile = EMAS_TILES.find((t) => t.subtype === subtype && t.provider === provider)
  const emasKind = !emasTile ? ''
    : emasTile.subtype === 'perhiasan' ? 'Perhiasan emas'
      : `Emas ${SUBTYPE_LABEL[emasTile.subtype].toLowerCase()}`
  const pickEmas = (t) => {
    setSubtype(t.subtype); setProvider(t.provider)
    setVenue(''); setName(''); setSeparate(false); setError('')
    setAmountTouched(false)
    clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(() => setView('form'), 180)
  }
  const title = edit ? `Ubah ${TYPE_LABEL[type]}`
    : preset ? `Catat pembelian ${preset.label ?? ''}`.trim()
      : 'Tambah investasi'

  const venues = isSaham ? VENUES : isCrypto ? CRYPTO_VENUES : null
  const assetLabel = isSaham ? 'Saham' : isCrypto ? 'Koin' : 'Reksa dana'
  const card = 'mt-3 divide-y divide-line overflow-hidden rounded-card bg-white'
  /* Baris isian ketik langsung: label di kiri, isinya rata kanan. */
  const typed = (id, label, value, onChange, { unit, ...props } = {}) => (
    <label htmlFor={id} className="flex min-h-[60px] cursor-text items-center gap-3 px-5">
      <span className="shrink-0 text-[15px] text-muted">{label}</span>
      <input id={id} value={value} autoComplete="off" onChange={(e) => { onChange(e.target.value); setError('') }}
             className="min-w-0 flex-1 bg-transparent p-0 text-right text-base font-semibold text-ink outline-none placeholder:font-medium placeholder:text-muted" {...props} />
      {unit && <span className="shrink-0 text-[15px] text-muted">{unit}</span>}
    </label>
  )

  return (
    <div className="relative flex min-h-full flex-col">
      <div className="mx-auto flex w-full max-w-md items-center gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button type="button" aria-label={view === 'form' ? 'Kembali' : 'Tutup'}
                onClick={() => (view === 'form' ? onClose() : setView('form'))}
                className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-ink">
          <Icon name="chevron-right" size={22} className="rotate-180" />
        </button>
        <h1 className="m-0 min-w-0 flex-1 truncate text-[18px] font-bold">{title}</h1>
        {!edit && !preset && !startType && (
          <button type="button" onClick={() => setView('jenis')} aria-label={`Jenis investasi: ${TYPE_LABEL[type]}`}
                  className="flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-white px-4 text-[14px] font-semibold text-brand-600">
            {TYPE_LABEL[type]}<Icon name="chevron-down" size={14} />
          </button>
        )}
      </div>

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-3 pb-2">
        {!edit && (
          <div className="flex min-h-[150px] flex-1 flex-col items-center justify-center gap-2 text-center">
            <label htmlFor="inv-total" className="text-[15px] text-muted">{isDeposito ? 'Nominal deposito' : 'Total beli'}</label>
            <div className="flex items-baseline justify-center gap-1.5 tabular-nums">
              <span className="text-[22px] text-muted">Rp</span>
              <input id="inv-total" inputMode="numeric" autoComplete="off" placeholder="0"
                     value={amount ? amount.toLocaleString('id-ID') : ''}
                     style={{ width: `${Math.max(1, amount ? amount.toLocaleString('id-ID').length : 1)}ch` }}
                     onChange={(e) => { setAmountStr(e.target.value.replace(/\D/g, '').slice(0, 13)); setAmountTouched(true); setError('') }}
                     className="min-w-[1ch] max-w-[16rem] bg-transparent p-0 text-center text-[44px] font-bold tracking-tight text-ink outline-none placeholder:text-muted" />
            </div>
            {derived && <p className="m-0 text-[13px] text-muted">{derived}</p>}
            {buyPrice && (
              <p className="m-0 text-[13px] text-muted">{priceLabel} {dayLabelOf(priceDay)} · {priceText(buyPrice)}/{priceUnit}</p>
            )}
            {buyPrice && amountTouched && q > 0 && (
              <button type="button" onClick={() => { setAmountTouched(false); setAmountStr(String(Math.round(q * buyPrice))) }}
                      className="cursor-pointer text-[13px] font-semibold text-brand-600 underline">
                Pakai harga terbaru
              </button>
            )}
            {isDeposito && prev && (
              <p className="m-0 text-[13px] text-muted">Perkiraan bunga {rupiah(prev.total)} · jatuh tempo {dateLabel(prev.end)}</p>
            )}
          </div>
        )}

        {isDeposito && (
          <div role="group" aria-label="Tenor" className="flex gap-1 rounded-full bg-white p-1">
            {[...TENORS, 0].map((m) => {
              const on = m ? !customTenor && Number(tenor) === m : customTenor
              return (
                <button key={m} type="button" aria-pressed={on}
                        onClick={() => { if (m) setTenor(String(m)); setCustomTenor(!m); setError('') }}
                        className={'h-11 min-w-0 flex-1 cursor-pointer rounded-full text-[14px] font-semibold ' + (on ? 'bg-brand-500 text-white' : 'text-ink')}>
                  {m ? `${m} bln` : 'Lain'}
                </button>
              )
            })}
          </div>
        )}

        <div className={card}>
          {isEmas && <PickRow label="Produk" value={emasTile?.label ?? 'Pilih'} sub={emasKind} onClick={() => setView('produk')} />}
          {(isSaham || isCrypto || isReksadana) && (
            <PickRow label={assetLabel} value={name || 'Pilih'} onClick={() => setView('aset')} />
          )}
          {type === 'lainnya' && typed('inv-nama-aset', 'Nama aset', name, setName, { placeholder: 'misal: Obligasi' })}
          {isDeposito && customTenor && typed('inv-tenor', 'Jumlah bulan', tenor, (v) => setTenor(v.replace(/\D/g, '').slice(0, 3)), { inputMode: 'numeric', placeholder: '9', unit: 'bulan' })}
          {isDeposito && typed('inv-bunga', 'Bunga per tahun', rate, (v) => setRate(v.replace(/[^\d.,]/g, '').slice(0, 6)), { inputMode: 'decimal', placeholder: '4,75', unit: '%' })}
          {isDeposito && (
            <PickRow label="Hitung bunga" value={accrue ? 'Berjalan' : 'Saat jatuh tempo'}
                     sub={toNum(tax) > 0 ? `Pajak ${tax}%` : 'Tanpa pajak'} onClick={() => setView('bunga')} />
          )}
          {!edit && qtyMode && typed('inv-qty', 'Jumlah', qty,
            (v) => setQty(v.replace(isSaham ? /\D/g : /[^\d.,]/g, '').slice(0, isCrypto ? 18 : 9)),
            { inputMode: isSaham ? 'numeric' : 'decimal', placeholder: isSaham ? '3' : isEmas ? '2,5' : isCrypto ? '0,005' : '100',
              unit: isSaham ? 'lot' : isEmas ? 'gram' : isCrypto ? (coinCode || 'koin') : 'unit' })}
          {hasVenue && (
            <PickRow label={isSaham ? 'Sekuritas' : isEmas ? 'Disimpan di' : 'Dibeli di'} value={venue || 'Tanpa'} onClick={() => setView('venue')} />
          )}
          {(isDeposito || isPerhiasan || (edit && isEmas)) && typed('inv-name-opt', 'Nama', name, setName,
            { placeholder: isDeposito ? autoDepositName : isEmas ? emasName : 'Opsional' })}
        </div>

        {!edit && (
          <div className={card}>
            <PickRow label="Dari wallet" value={wallet ? walletLabel(wallet, wallets) : 'Tanpa wallet'}
                     sub={wallet ? `Saldo ${rupiah(wallet.balance)}` : ''} warn={short} onClick={() => setView('wallet')} />
            {qtyMode && typed('inv-fee', 'Biaya', feeN ? feeN.toLocaleString('id-ID') : '',
              (v) => setFee(v.replace(/\D/g, '').slice(0, 12)), { inputMode: 'numeric', placeholder: 'Opsional' })}
            <div className="flex min-h-[60px] items-center gap-3 px-5 text-[15px]">
              <span className="flex-1 text-muted">{isDeposito ? 'Mulai' : 'Tanggal'}</span>
              <button type="button" onClick={() => setView('date')} aria-label={`Tanggal: ${dateLabel(date)}`}
                      className="min-h-11 cursor-pointer font-semibold">{dateLabel(date)}</button>
              <button type="button" onClick={() => setView('time')} aria-label={`Jam: ${time || 'belum diisi'}`}
                      className="min-h-11 cursor-pointer rounded-full bg-[var(--chip)] px-3 font-semibold text-brand-600">{time || 'Jam'}</button>
            </div>
          </div>
        )}

        {edit && (
          <p className="m-0 mt-3 rounded-card bg-brand-100 px-5 py-4 text-[13px] leading-relaxed text-muted">
            Di sini hanya identitas aset. Jumlah, total, biaya, wallet, dan tanggal
            diubah lewat ikon pensil pada catatan beli/jual aset ini.
          </p>
        )}

        {/* Posisi yang sudah ada: pilihan gabung harus terlihat. */}
        <Collapse open={!!existing}>
        {existing && (
          <div className="mt-3 rounded-card bg-brand-100 px-5 py-4 text-[13px]">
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
      </div>

      <div className="sticky bottom-0 z-10 mt-auto bg-[var(--base)] px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto w-full max-w-md">
          {error && <p role="alert" className="m-0 mb-2 px-1 text-[13px] font-semibold text-neg">{error}</p>}
          <SaveBar busy={busy} quickLabel={edit ? 'Hapus aset' : 'Simpan cepat'} quickDanger={edit}
                   onQuick={edit ? onDelete : () => save(true)} onSave={() => save(false)} />
        </div>
      </div>

      {view === 'jenis' && (
        <Sheet centered title="Jenis investasi" onClose={() => setView('form')}>
          <div className="flex flex-wrap gap-2 pb-2">
            {TYPES.map((t) => <Chip key={t.key} label={t.label} on={type === t.key} onClick={() => { if (t.key !== type) changeType(t.key); setView('form') }} />)}
          </div>
        </Sheet>
      )}
      {view === 'aset' && (
        <Sheet centered title={assetLabel} onClose={() => setView('form')}>
          {isSaham && <TickerPicker id="inv-kode" value={name} inputClass={TICKER_INPUT} onChange={(v) => { changeName(v); setError('') }} />}
          {isCrypto && <CoinPicker id="inv-koin" value={name} inputClass={TICKER_INPUT} onChange={(v) => { changeName(v); setError('') }} />}
          {isReksadana && <FundPicker id="inv-reksadana" value={name} inputClass={TICKER_INPUT} onChange={(v) => { setName(v); setError('') }} />}
          <button type="button" className={pillBtn + ' mt-4 w-full'} onClick={() => setView('form')}>Selesai</button>
        </Sheet>
      )}
      {view === 'venue' && (
        <Sheet centered title={isSaham ? 'Sekuritas' : 'Tempat'} onClose={() => setView('form')}>
          {venues ? (
            <div className="flex flex-wrap gap-2 pb-2">
              {['', ...venues].map((v) => <Chip key={v} label={v || 'Tanpa'} on={venue === v} onClick={() => { setVenue(v); setError(''); setView('form') }} />)}
            </div>
          ) : (
            <>
              <input aria-label="Tempat" className={input} value={venue} placeholder="misal: Bibit, Pegadaian" autoComplete="off"
                     onChange={(e) => setVenue(e.target.value)} />
              <button type="button" className={pillBtn + ' mt-4 w-full'} onClick={() => setView('form')}>Selesai</button>
            </>
          )}
        </Sheet>
      )}
      {view === 'bunga' && (
        <Sheet centered title="Bunga deposito" onClose={() => setView('form')}>
          <div className="flex min-h-14 items-center justify-between gap-3">
            <span>Hitung bunga berjalan</span>
            <Switch checked={accrue} onChange={setAccrue} label="Hitung bunga berjalan" />
          </div>
          {typed('inv-pajak', 'Pajak bunga', tax, setTax, { inputMode: 'decimal', placeholder: '0', unit: '%' })}
          <p className="mt-2 text-[12px] text-muted">Bawaan: bunga masuk saat jatuh tempo, tanpa pajak.</p>
          <button type="button" className={pillBtn + ' mt-2 w-full'} onClick={() => setView('form')}>Selesai</button>
        </Sheet>
      )}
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
