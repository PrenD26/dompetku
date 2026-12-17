import { useEffect, useState } from 'react'
import { rupiah } from '../../lib/util/format'
import { LOT, COIN_QTY, today, coinInput, cryptoCode, fmtNum, hasQty, incomeLabel, qtyText, toCoinQty } from '../../lib/finance/investasi'
import { goldDayLabel, useGoldLatest } from '../../lib/pasar/gold'
import { sahamDayLabel, useSahamLatest } from '../../lib/pasar/saham'
import { hargaKripto, loadCoins } from '../../lib/pasar/crypto'
import { quoteOf, useQuote } from '../../lib/pasar/pasar'
import { pillBtn, pillBtn2 } from '../../lib/view/ui'
import { useViewLayer } from '../../lib/view/history'
import { clock, timeLabel } from '../../lib/util/dates'
import MoneyInput from '../ui/MoneyInput'
import Icon from '../ui/Icon'
import CalendarView from '../ui/CalendarView'
import TimeWheel from '../ui/TimeWheel'
import { Sheet, WalletSheet, dateLabel } from '../ui/PanelParts'

const toNum = (s) => Number(String(s).trim().replace(',', '.'))
const fmtIn = (n) => String(Number(n)).replace('.', ',')
const yesterday = () => new Date(Date.now() - 86400000).toLocaleDateString('en-CA')
/* "Hari ini, 14.20" / "Kemarin" / "12 Nov 2026, 09.05". Jam kosong = hanya tanggal. */
const whenText = (d, t) => {
  const day = d === today() ? 'Hari ini' : d === yesterday() ? 'Kemarin' : dateLabel(d)
  return t ? `${day}, ${t.replace(':', '.')}` : day
}
const CHIP = 'h-11 min-w-0 cursor-pointer rounded-full px-5 text-[15px] font-bold '
const sheetBtn = 'inline-flex h-12 min-w-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-5 text-[15px] disabled:opacity-60 '
const FIELD = 'mt-3 rounded-[26px] border border-line px-[18px] py-3.5'

/* Baris kartu: label di kiri, nilai tebal di kanan (keterangan kecil di bawahnya), chevron. */
function Row({ label, value, sub, warn = false, muted = false, onClick }) {
  return (
    <button type="button" onClick={onClick} aria-label={`${label}: ${value}${sub ? `, ${sub}` : ''}`}
            className="flex min-h-[62px] w-full cursor-pointer items-center gap-3 px-5 py-2 text-left text-[15px]">
      <span className="shrink-0 text-muted">{label}</span>
      <span className="flex min-w-0 flex-1 flex-col items-end">
        <span className={'max-w-full truncate font-bold ' + (muted ? 'text-muted' : 'text-ink')}>{value}</span>
        {sub && <span className={'max-w-full truncate text-[13px] ' + (warn ? 'font-semibold text-neg' : 'text-muted')}>{sub}</span>}
      </span>
      <Icon name="chevron-right" size={16} className="shrink-0 text-muted" />
    </button>
  )
}
const Sep = () => <div aria-hidden="true" className="mx-5 h-px bg-line" />

/* Lembar ketik jumlah (lot / gram / unit / koin). Isian ditahan di sini dan baru
   dikirim saat Selesai, jadi Batal tidak mengubah apa pun. */
function QtySheet({ title, unit, value, hint, numeric, clean, onDone, onClose }) {
  const [v, setV] = useState(value)
  return (
    <Sheet dialog title={title} onClose={onClose}>
      {(close) => (
        <form onSubmit={(e) => { e.preventDefault(); onDone(v); close() }}>
          {hint && <p className="mb-0 mt-1 text-[13px] text-muted">{hint}</p>}
          <div className={FIELD + ' flex items-baseline gap-2'}>
            <input autoFocus aria-label={title} autoComplete="off" value={v} placeholder="0"
                   inputMode={numeric ? 'numeric' : 'decimal'}
                   onChange={(e) => setV(clean(e.target.value))}
                   style={{ fontSize: 26 }}
                   className="min-w-0 flex-1 bg-transparent p-0 font-semibold tabular-nums text-ink outline-none placeholder:text-muted" />
            <span className="shrink-0 text-[15px] text-muted">{unit}</span>
          </div>
          <div className="mt-4 flex gap-3">
            <button type="button" className={sheetBtn + 'flex-1 bg-[var(--chip)] font-medium text-brand-600'} onClick={() => close()}>Batal</button>
            <button type="submit" className={sheetBtn + 'flex-[1.4] bg-brand-500 font-semibold text-white'}>Selesai</button>
          </div>
        </form>
      )}
    </Sheet>
  )
}

/* Lembar ketik nominal rupiah (harga per lembar, biaya). `alt` = jalan pintas di
   kiri yang langsung menyimpan nilai lain (harga pasar, tanpa biaya). */
function MoneySheet({ title, hint, value, alt, onDone, onClose }) {
  const [v, setV] = useState(value)
  return (
    <Sheet dialog title={title} onClose={onClose}>
      {(close) => (
        <form onSubmit={(e) => { e.preventDefault(); onDone(v); close() }}>
          {hint && <p className="mb-0 mt-1 text-[13px] text-muted">{hint}</p>}
          <div className={FIELD}>
            <MoneyInput bare xl autoFocus value={v} onChange={setV} />
          </div>
          <div className="mt-4 flex gap-3">
            {alt
              ? <button type="button" className={sheetBtn + 'flex-1 bg-[var(--chip)] font-medium text-brand-600'} onClick={() => { onDone(alt.value); close() }}>{alt.label}</button>
              : <button type="button" className={sheetBtn + 'flex-1 bg-[var(--chip)] font-medium text-brand-600'} onClick={() => close()}>Batal</button>}
            <button type="submit" className={sheetBtn + 'flex-[1.4] bg-brand-500 font-semibold text-white'}>Selesai</button>
          </div>
        </form>
      )}
    </Sheet>
  )
}

/* Lembar Tanggal & waktu: kalender di atas, roda jam di bawah, Selesai menempel.
   Bulan yang tampil disimpan di sini. Jam kosong (catatan lama tanpa jam) tetap
   boleh: "Hapus jam" mengosongkan, "Sekarang" mengisi dari jam perangkat. */
function WhenSheet({ date, time, onDate, onTime, onClose }) {
  const [cur, setCur] = useState((date || today()).slice(0, 7) + '-01')
  return (
    <Sheet centered fill title="Tanggal & waktu" onClose={onClose}>
      {(close) => (
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <div className="min-h-0 flex-1 rounded-card bg-white p-2">
            <CalendarView fill cur={cur} setCur={setCur} selected={date} onPick={onDate} />
          </div>
          <div className="shrink-0 rounded-card bg-white px-2 pb-1.5 pt-2">
            <div className="flex items-center justify-between px-3">
              <span className="text-[13px] font-medium text-muted">
                Waktu{!time && <span className="ml-1.5 text-[12px]">belum diisi</span>}
              </span>
              <button type="button" onClick={() => onTime(time ? '' : clock())}
                      className="cursor-pointer text-[13px] font-semibold text-brand-600">
                {time ? 'Hapus jam' : 'Sekarang'}
              </button>
            </div>
            <TimeWheel compact value={time || clock()} onChange={onTime} />
          </div>
          <button type="button" className={sheetBtn + 'w-full shrink-0 bg-brand-500 font-semibold text-white'} onClick={() => close()}>
            Selesai
          </button>
        </div>
      )}
    </Sheet>
  )
}

/* Satu kerangka untuk beli, jual, dan ubah catatan investasi. Urutannya sama di
   ketiganya: kepala (judul + posisi sekarang), pilihan Beli/Jual atau keterangan
   catatan, angka hasil yang besar di tengah, kartu Jumlah/Harga, kartu
   wallet/Biaya/Tanggal, lalu dua tombol di bawah. Tiap baris kartu membuka lembar
   kecil untuk mengisinya, jadi layar tidak pernah berisi kolom ketik yang berdesakan.

   - `trade` terisi = mode ubah: angka diisi dari catatan, tanpa Beli/Jual, tanpa
     harga pasar dan perkiraan untung, ada tombol Hapus. Saldo wallet yang tampil
     adalah saldo SETELAH catatan lama dibatalkan, supaya menyimpan nominal yang
     sama tidak ditolak "saldo tidak mencukupi".
   - Transaksi baru bisa berpindah Beli ↔ Jual di dalam layar yang sama; isian
     jumlah, wallet, dan tanggal tetap terbawa. `payload.kind` membawa pilihan akhir.
   - Saham dengan harga per lembar: total dihitung dari lot × harga. Aset lain
     (emas, reksadana, kripto, deposito): total adalah isian di angka besar, harga
     per satuan hanya keterangan. Catatan saham lama yang totalnya tidak habis
     dibagi jumlah lembar tetap memakai isian total supaya angkanya tidak berubah.
   - `onSubmit(payload)` menyimpan dan mengembalikan `{ error, queued }`. */
export default function TradePanel({ holding: h, mode, trade: t = null, wallets = [], onSubmit, onSaved, onClose, onDelete }) {
  const div = mode === 'dividen'
  const edit = !!t
  const isSaham = h.type === 'saham'
  const isEmas = h.type === 'emas'
  const isReksadana = h.type === 'reksadana'
  const isCrypto = h.type === 'crypto'
  const qtyMode = hasQty(h.type) && !div
  const lbl = incomeLabel(h.type)
  const canSwitch = !edit && qtyMode
  const [kind, setKind] = useState(mode)
  const sell = (canSwitch ? kind : mode) === 'jual' || div

  const initQty = !edit || !qtyMode ? '' : isSaham ? String(Number(t.quantity) / LOT) : isCrypto ? coinInput(t.quantity) : fmtIn(t.quantity)
  const initPrice = edit && isSaham && Number(initQty) > 0 ? Number(t.amount) / (Number(initQty) * LOT) : null
  /* Mode harga per lembar: transaksi baru, atau catatan lama yang totalnya pas. */
  const priceMode = !div && isSaham && (!edit || Number.isInteger(initPrice))

  const [view, setView] = useState('form')
  const [qty, setQty] = useState(initQty)
  const [price, setPrice] = useState(priceMode && edit ? String(initPrice) : '')
  const [total, setTotal] = useState(edit ? String(Math.round(Number(t.amount))) : '')
  const [fee, setFee] = useState(edit && t.fee > 0 ? String(t.fee) : '')
  const [walletId, setWalletId] = useState(edit ? (t.account_id ?? 'none') : '')
  const [date, setDate] = useState(edit ? t.occurred_on : today())
  /* Catatan lama tanpa jam tetap kosong; mengubahnya tidak boleh mengarang jam. */
  const [time, setTime] = useState(edit ? timeLabel(t.occurred_time) : clock())
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  /* Angka yang diketik sendiri tidak ditimpa harga pasar terbaru. */
  const [totalTouched, setTotalTouched] = useState(false)
  const [priceTouched, setPriceTouched] = useState(false)

  /* Lembar jumlah/harga/biaya/wallet/tanggal memakai kunci `sheet` (bukan `view`):
     panel Investasi di luarnya sudah memegang `view`. */
  useViewLayer(view !== 'form', () => setView('form'), 'sheet')
  const back = () => setView('form')

  /* Harga pasar hanya untuk transaksi baru. Beli emas memakai harga beli, jual
     memakai buyback; saham memakai harga terakhir; kripto memakai harga terakhir
     Indodax. Daftar koin dimuat dulu supaya koin di luar daftar populer dikenal
     sebelum harganya diminta. */
  const live = !edit
  const goldLatest = useGoldLatest(live && isEmas ? h.provider : null)
  const goldPrice = goldLatest ? (sell ? goldLatest.sellback : goldLatest.buy) : null
  const sahamLatest = useSahamLatest(live && isSaham ? h.name : null)
  const sahamPrice = sahamLatest ? sahamLatest.price : null
  const [coinsReady, setCoinsReady] = useState(!(live && isCrypto))
  useEffect(() => {
    if (!live || !isCrypto) return undefined
    let alive = true
    loadCoins().catch(() => null).finally(() => { if (alive) setCoinsReady(true) })
    return () => { alive = false }
  }, [live, isCrypto])
  const coinQuote = useQuote('crypto', live && isCrypto ? cryptoCode(h) : '', live && isCrypto && coinsReady)
  const coinPrice = live && isCrypto ? quoteOf('crypto', coinQuote.data)?.price ?? null : null
  const coinDay = coinQuote.data?.rows?.[coinQuote.data.rows.length - 1]?.day
  const marketPrice = goldPrice || coinPrice

  const q = div ? 0 : isSaham ? Number(qty) * LOT : isCrypto ? toCoinQty(qty) : isEmas || isReksadana ? toNum(qty) : edit ? Number(t.quantity) : h.qty
  const amount = priceMode ? Math.round(Number(qty) * LOT * Number(price)) : Number(total) || 0
  const feeN = Number(fee) || 0
  /* Yang boleh dijual: sisa posisi, ditambah jumlah catatan ini bila sedang diubah. */
  const maxQ = h.qty + (edit && sell ? Number(t.quantity) : 0)
  const over = sell && qtyMode && q > maxQ + 1e-9
  const pl = !edit && sell && q > 0 && amount > 0 && !over ? amount - feeN - h.avg * q : null

  const old = edit ? Number(t.amount) : 0
  const oldFee = edit ? Number(t.fee || 0) : 0
  const adj = wallets.map((w) =>
    !edit || w.id !== t.account_id ? w : { ...w, balance: Number(w.balance) + (sell ? -(old - oldFee) : old + oldFee) },
  )
  const wal = adj.find((w) => w.id === walletId)
  const short = !sell && !!wal && amount + feeN > Number(wal.balance)

  /* Total mengikuti harga terbaru sampai pengguna mengetiknya sendiri. */
  useEffect(() => {
    if (!marketPrice || totalTouched) return
    setTotal(q > 0 ? String(Math.round(q * marketPrice)) : '')
  }, [marketPrice, totalTouched, q])

  /* Harga per lembar saham terisi otomatis; mengetik sendiri mematikannya. */
  useEffect(() => {
    if (!sahamPrice || priceTouched) return
    setPrice(String(Math.round(sahamPrice)))
  }, [sahamPrice, priceTouched])

  const unit = isSaham ? 'lembar' : isEmas ? 'gram' : isCrypto ? cryptoCode(h) : 'unit'
  const qtyUnit = isSaham ? 'lot' : isEmas ? 'gram' : isCrypto ? cryptoCode(h) : 'unit'
  const cleanQty = (s) => s.replace(isSaham ? /\D/g : /[^\d.,]/g, '').slice(0, isCrypto ? 18 : 9)

  /* Jual 25% / 50% / semua: isi jumlah dari sisa posisi. */
  const fillQty = (f) => {
    if (f === 1) return isSaham ? String(maxQ / LOT) : isCrypto ? coinInput(maxQ) : String(maxQ).replace('.', ',')
    if (isSaham) return String(Math.max(1, Math.floor((maxQ / LOT) * f)))
    if (isCrypto) return coinInput(Math.floor(maxQ * f * 1e8) / 1e8)
    return String(Math.floor(maxQ * f * 1e4) / 1e4).replace('.', ',')
  }
  const isAll = qtyMode && q > 0 && Math.abs(q - maxQ) < 1e-9
  const chipOn = isAll ? 1 : qty.trim() === fillQty(0.5) ? 0.5 : qty.trim() === fillQty(0.25) ? 0.25 : 0

  /* Per satuan di bawah total: keterangan, bukan isian, jadi tidak ada dua angka yang bisa bertentangan. */
  const derived = priceMode || !qtyMode || !(amount > 0) || !(q > 0) ? ''
    : isCrypto ? `≈ ${hargaKripto(amount / q)} per ${cryptoCode(h)}`
      : `≈ ${rupiah(Math.round(amount / q))} per ${unit}`

  const submit = async () => {
    if (qtyMode) {
      const raw = qty.trim()
      const ok = isSaham ? /^\d+$/.test(raw) : isCrypto ? COIN_QTY.test(raw) : /^\d+([.,]\d{1,4})?$/.test(raw)
      if (!ok || !(q > 0)) return setError(isSaham ? 'Jumlah lot harus bilangan bulat' : isReksadana ? 'Jumlah unit tidak valid, contoh: 100' : isCrypto ? 'Jumlah koin tidak valid, contoh: 0,005 (maksimal 8 desimal)' : 'Jumlah gram tidak valid, contoh: 2,5')
    }
    if (!(amount > 0)) return setError('Nominal harus lebih dari 0')
    if (over) return setError('Jumlah melebihi yang kamu miliki')
    if (sell && feeN > amount) return setError('Biaya melebihi hasil penjualan')
    if (!walletId) return setError('Pilih wallet, atau pilih "Tanpa wallet"')
    if (short) return setError('Saldo wallet tidak mencukupi')
    setBusy(true)
    const res = await onSubmit({
      /* `kind` hanya untuk catatan baru; mengubah catatan tidak boleh menukar jenisnya. */
      ...(edit ? null : { kind: canSwitch ? kind : mode }),
      quantity: q,
      amount,
      fee: feeN,
      occurred_on: date,
      occurred_time: time || null,
      account_id: walletId === 'none' ? null : walletId,
    })
    setBusy(false)
    if (res?.error) return setError(res.error.message)
    onSaved(res?.queued ? 'queued' : undefined)
  }

  /* Kepala. Judul memuat nama aset hanya untuk beli/jual aset berjumlah; selain itu
     nama ikut di baris bawahnya (mode ubah sudah punya nama di keterangan catatan). */
  const named = !edit && qtyMode
  const title = div ? `${edit ? 'Ubah' : 'Catat'} ${lbl.toLowerCase()}` : edit
    ? (sell ? (qtyMode ? 'Ubah penjualan' : 'Ubah pencairan') : qtyMode ? 'Ubah pembelian' : 'Ubah setoran')
    : sell ? (qtyMode ? `Jual ${h.name}` : 'Cairkan') : qtyMode ? `Beli ${h.name}` : 'Tambah setoran'
  const holdText = hasQty(h.type)
    ? (h.qty > 0
      ? `Punya ${qtyText(h).replace(/ \(.*\)$/, '')}${h.avg > 0 ? ` · rata-rata ${isCrypto ? hargaKripto(h.avg) : rupiah(Math.round(h.avg))}` : ''}`
      : 'Belum punya')
    : `Nilai tercatat ${rupiah(h.price)}`
  const subtitle = edit || named ? holdText : `${h.name} · ${holdText}`
  const created = t?.created_at ? new Date(t.created_at) : null
  const notedOn = created && !Number.isNaN(created.getTime()) ? created.toLocaleDateString('en-CA') : t?.occurred_on

  /* Angka besar di tengah. Saham: hasil hitung (jual = uang diterima setelah biaya).
     Aset lain: isian total. */
  const heroLabel = div ? `${lbl} diterima`
    : !sell ? (qtyMode ? 'Total beli' : 'Total setoran')
      : qtyMode ? (priceMode ? 'Uang diterima' : 'Total diterima') : 'Nilai yang dicairkan'
  const heroNum = priceMode ? (sell ? Math.max(0, amount - feeN) : amount) : Number(total) || 0
  const heroText = heroNum ? heroNum.toLocaleString('id-ID') : ''
  const heroSize = heroText.length > 11 ? 34 : 44

  const lots = Number(qty)
  const newAvg = priceMode && !sell && !edit && q > 0 ? (h.avg * h.qty + amount + feeN) / (h.qty + q) : 0
  const heroNote = !priceMode ? ''
    : sell && pl !== null ? `Perkiraan ${pl >= 0 ? 'untung +' : 'rugi −'}${rupiah(Math.round(Math.abs(pl)))}`
      : lots > 0 && Number(price) > 0
        ? `${fmtNum(lots)} lot × ${LOT} × ${rupiah(Number(price))}${newAvg > 0 ? ` · rata-rata baru ${rupiah(Math.round(newAvg))}` : ''}`
        : 'Isi jumlah lot dan harga per lembar'

  const walName = wal ? wal.name : walletId === 'none' ? 'Tanpa wallet' : 'Pilih wallet'
  const qtyShown = qty.trim() ? `${qty.trim()} ${qtyUnit}` : 'Isi jumlah'
  const qtySub = isSaham && q > 0 ? (sell ? `dari ${fmtNum(maxQ / LOT)} lot` : `${fmtNum(q)} lembar`)
    : sell && qtyMode && maxQ > 0 ? `dari ${isCrypto ? coinInput(maxQ) : fmtIn(maxQ)} ${qtyUnit}` : ''
  const qtyHint = sell && maxQ > 0
    ? `Maksimal ${isSaham ? `${fmtNum(maxQ / LOT)} lot` : `${isCrypto ? coinInput(maxQ) : fmtIn(maxQ)} ${qtyUnit}`}`
    : isSaham ? '1 lot = 100 lembar' : ''
  const marketText = priceMode ? '' : marketPrice
    ? (isCrypto ? `Harga Indodax ${sahamDayLabel(coinDay)} · ${hargaKripto(marketPrice)}/koin`
      : `${sell ? 'Buyback' : 'Harga beli'} ${goldDayLabel(goldLatest.day)} · ${rupiah(goldPrice)}/gram`) : ''
  const priceSub = !live || !sahamPrice ? ''
    : `Harga pasar ${sahamDayLabel(sahamLatest.day)}${Number(price) !== Math.round(sahamPrice) ? ` · ${rupiah(Math.round(sahamPrice))}` : ''}`

  const chipBtn = (f, text) => (
    <button key={f} type="button" aria-pressed={chipOn === f}
            className={CHIP + (chipOn === f ? 'bg-brand-500 text-white' : 'bg-[var(--chip)] text-brand-600')}
            onClick={() => { setQty(fillQty(f)); setError('') }}>
      {text}
    </button>
  )

  return (
    <div className="relative flex min-h-full flex-col">
      <div className="mx-auto flex w-full max-w-md items-center gap-2 px-4 pt-[max(1.25rem,env(safe-area-inset-top))]">
        <button type="button" aria-label="Kembali" onClick={onClose}
                className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-ink">
          <Icon name="chevron-right" size={22} className="rotate-180" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="m-0 truncate text-[18px] font-bold leading-tight">{title}</h1>
          <p className="m-0 mt-0.5 truncate text-[13px] text-muted">{subtitle}</p>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-2">
        {canSwitch && (
          <div role="group" aria-label="Jenis transaksi" className="mt-3 flex gap-1 rounded-full bg-white p-1">
            {[{ k: 'beli', l: 'Beli' }, { k: 'jual', l: 'Jual' }].map(({ k, l }) => {
              const on = kind === k
              const off = k === 'jual' && !on && !(h.qty > 0)
              return (
                <button key={k} type="button" aria-pressed={on} disabled={off}
                        onClick={() => { setKind(k); setError('') }}
                        className={'h-11 min-w-0 flex-1 cursor-pointer rounded-full text-[14px] font-bold disabled:cursor-not-allowed disabled:opacity-40 '
                          + (on ? 'bg-brand-500 text-white' : 'text-ink')}>
                  {l}
                </button>
              )
            })}
          </div>
        )}
        {edit && (
          <div className="mt-3 flex justify-center">
            <span className="inline-flex max-w-full items-center rounded-full bg-brand-100 px-4 py-2 text-[15px] font-bold text-brand-600">
              <span className="truncate">{h.name} · dicatat {dateLabel(notedOn)}</span>
            </span>
          </div>
        )}

        <div className="flex min-h-[150px] flex-1 flex-col items-center justify-center gap-2 text-center">
          <label htmlFor="trade-total" className="text-[15px] text-muted">{heroLabel}</label>
          <div className="flex items-baseline justify-center gap-1.5 tabular-nums">
            <span className="text-[22px] text-muted">Rp</span>
            {priceMode ? (
              <output id="trade-total" className={'font-bold tracking-tight ' + (heroText ? 'text-ink' : 'text-muted')}
                      style={{ fontSize: heroSize, lineHeight: 1.1 }}>{heroText || '0'}</output>
            ) : (
              <span className="inline-grid font-bold tracking-tight" style={{ fontSize: heroSize, lineHeight: 1.1 }}>
                <span aria-hidden="true" className="invisible whitespace-pre [grid-area:1/1]">{heroText || '0'}</span>
                <input id="trade-total" inputMode="numeric" autoComplete="off" placeholder="0" size={1} value={heroText}
                       style={{ fontSize: 'inherit' }}
                       onChange={(e) => { setTotal(e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 13)); setTotalTouched(true); setError('') }}
                       className="w-full min-w-0 bg-transparent p-0 text-center text-ink outline-none [grid-area:1/1] placeholder:text-muted" />
              </span>
            )}
          </div>
          {heroNote && <p className="m-0 text-[13px] text-muted">{heroNote}</p>}
          {derived && <p className="m-0 text-[13px] text-muted">{derived}</p>}
          {marketText && <p className="m-0 text-[13px] text-muted">{marketText}</p>}
          {!priceMode && marketPrice && totalTouched && q > 0 && (
            <button type="button" onClick={() => { setTotalTouched(false); setTotal(String(Math.round(q * marketPrice))) }}
                    className="cursor-pointer text-[13px] font-semibold text-brand-600 underline">
              Pakai harga terbaru
            </button>
          )}
          {over && <p role="alert" className="m-0 text-[13px] font-semibold text-neg">Jumlah melebihi yang kamu miliki ({qtyText(h)}).</p>}
        </div>

        {qtyMode && (
          <div className="mt-3 overflow-hidden rounded-card bg-white">
            <Row label="Jumlah" value={qtyShown} sub={qtySub} muted={!qty.trim()} onClick={() => setView('qty')} />
            {sell && maxQ > 0 && (
              <div className="-mt-1.5 flex justify-end gap-2 px-5 pb-3">
                {chipBtn(0.25, '25%')}
                {chipBtn(0.5, '50%')}
                {chipBtn(1, 'Semua')}
              </div>
            )}
            {priceMode && (
              <>
                <Sep />
                <Row label="Harga per lembar" value={Number(price) > 0 ? rupiah(Number(price)) : 'Isi harga'} sub={priceSub} muted={!(Number(price) > 0)}
                     onClick={() => setView('price')} />
              </>
            )}
          </div>
        )}

        <div className="mt-3 overflow-hidden rounded-card bg-white">
          <Row label={sell ? 'Uang masuk ke' : 'Dibayar dari'} value={walName} muted={!wal && walletId !== 'none'}
               sub={wal ? `Saldo ${rupiah(wal.balance)}${short ? ' · tidak cukup' : ''}` : ''} warn={short}
               onClick={() => setView('wallet')} />
          {qtyMode && (
            <>
              <Sep />
              <Row label="Biaya" value={feeN > 0 ? rupiah(feeN) : 'Tanpa biaya'} muted={!(feeN > 0)} onClick={() => setView('fee')} />
            </>
          )}
          <Sep />
          <Row label="Tanggal" value={whenText(date, time)} onClick={() => setView('when')} />
        </div>
      </div>

      <div className="sticky bottom-0 z-10 bg-[var(--base)] px-4 pb-[max(1rem,calc(env(safe-area-inset-bottom)+0.5rem))] pt-2">
        <div className="mx-auto w-full max-w-md">
          {error && <p role="alert" className="m-0 mb-2 px-2 text-[13px] font-semibold text-neg">{error}</p>}
          <div className="flex gap-3">
            <button type="button" disabled={busy} onClick={edit ? onDelete : onClose}
                    className={pillBtn2 + ' w-36 shrink-0 !min-h-14 !text-[16px] ' + (edit ? '!text-neg' : '')}>
              {edit ? 'Hapus catatan' : 'Batal'}
            </button>
            <button type="button" disabled={busy || over || short} onClick={submit}
                    className={pillBtn + ' min-w-0 flex-1 !min-h-14 !text-[16px]'}>
              {busy ? 'Menyimpan…' : edit ? 'Simpan' : div ? `Simpan ${lbl.toLowerCase()}` : sell ? (qtyMode ? 'Simpan penjualan' : 'Simpan pencairan') : qtyMode ? 'Simpan pembelian' : 'Simpan setoran'}
            </button>
          </div>
        </div>
      </div>

      {view === 'qty' && (
        <QtySheet title={isSaham ? 'Jumlah lot' : `Jumlah ${qtyUnit}`} unit={qtyUnit} value={qty} hint={qtyHint}
                  numeric={isSaham} clean={cleanQty}
                  onDone={(v) => { setQty(v); setError('') }} onClose={back} />
      )}
      {view === 'price' && (
        <MoneySheet title="Harga per lembar" value={price}
                    hint={sahamPrice ? `Harga pasar ${sahamDayLabel(sahamLatest.day)}: ${rupiah(Math.round(sahamPrice))}` : ''}
                    alt={sahamPrice ? { label: 'Harga pasar', value: String(Math.round(sahamPrice)) } : null}
                    onDone={(v) => {
                      setPrice(v)
                      setPriceTouched(!sahamPrice || Number(v) !== Math.round(sahamPrice))
                      setError('')
                    }} onClose={back} />
      )}
      {view === 'fee' && (
        <MoneySheet title="Biaya transaksi" value={fee}
                    hint={sell ? 'Dipotong dari uang yang diterima.' : 'Ditambahkan ke yang dibayar.'}
                    alt={{ label: 'Tanpa biaya', value: '' }}
                    onDone={(v) => { setFee(v); setError('') }} onClose={back} />
      )}
      {view === 'wallet' && (
        <WalletSheet title={sell ? 'Uang masuk ke wallet' : 'Dibayar dari wallet'} wallets={adj} value={walletId}
                     onPick={(id) => { setWalletId(id); setError('') }}
                     onClose={back} />
      )}
      {view === 'when' && (
        <WhenSheet date={date} time={time} onDate={setDate} onTime={setTime} onClose={back} />
      )}
    </div>
  )
}
