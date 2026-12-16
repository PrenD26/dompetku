import { useEffect, useState } from 'react'
import { rupiah } from '../../lib/util/format'
import { LOT, COIN_QTY, today, coinInput, cryptoCode, hasQty, incomeLabel, qtyText, toCoinQty } from '../../lib/finance/investasi'
import { goldDayLabel, useGoldLatest } from '../../lib/pasar/gold'
import { sahamDayLabel, useSahamLatest } from '../../lib/pasar/saham'
import { hargaKripto, loadCoins } from '../../lib/pasar/crypto'
import { quoteOf, useQuote } from '../../lib/pasar/pasar'
import { btn, btn2, input } from '../../lib/view/ui'
import { useViewLayer } from '../../lib/view/history'
import { clock, timeLabel } from '../../lib/util/dates'
import MoneyInput from '../ui/MoneyInput'
import Collapse from '../ui/Collapse'
import Icon from '../ui/Icon'
import WalletMark from '../wallet/WalletMark'
import AssetLogo from './AssetLogo'
import { DateSheet, EYEBROW, FL, FL1, PanelHead, RowField, TimeSheet, WalletSheet, dateLabel } from '../ui/PanelParts'

const toNum = (s) => Number(String(s).trim().replace(',', '.'))
const fmtIn = (n) => String(Number(n)).replace('.', ',')
const NAMA = { saham: 'saham', emas: 'emas', reksadana: 'reksadana', crypto: 'kripto' }
const CHIP = 'min-h-8 cursor-pointer rounded-full bg-brand-100 px-3 py-1.5 text-[12px] font-bold text-brand-600'
const CHIP_ON = 'min-h-8 cursor-pointer rounded-full bg-brand-500 px-3 py-1.5 text-[12px] font-bold text-white'

/* Satu kerangka untuk beli, jual, dan ubah catatan investasi (dulu form Beli/Jual
   berupa lembar panjang, sedangkan Ubah sudah panel penuh). Urutannya sama di
   ketiganya: kartu aset, kartu angka (hasil besar di atas), baris wallet/tanggal/
   jam/biaya, lalu kaki dengan ringkasan dan Simpan menempel di bawah.

   - `trade` terisi = mode ubah: angka diisi dari catatan, tanpa harga pasar dan
     perkiraan untung, ada tombol Hapus. Saldo wallet yang tampil adalah saldo
     SETELAH catatan lama dibatalkan, supaya menyimpan nominal yang sama tidak
     ditolak "saldo tidak mencukupi".
   - Saham dengan harga per lembar: total dihitung dari lot × harga. Aset lain
     (emas, reksadana, kripto, deposito): total adalah isian, harga per satuan
     hanya keterangan. Catatan saham lama yang totalnya tidak habis dibagi
     jumlah lembar tetap memakai isian total supaya angkanya tidak berubah.
   - `onSubmit(payload)` menyimpan dan mengembalikan `{ error, queued }`. */
export default function TradePanel({ holding: h, mode, trade: t = null, wallets = [], onSubmit, onSaved, onClose, onDelete }) {
  const div = mode === 'dividen'
  const sell = mode === 'jual' || div
  const edit = !!t
  const isSaham = h.type === 'saham'
  const isEmas = h.type === 'emas'
  const isReksadana = h.type === 'reksadana'
  const isCrypto = h.type === 'crypto'
  const qtyMode = hasQty(h.type) && !div
  const lbl = incomeLabel(h.type)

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
  const [more, setMore] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  /* Angka yang diketik sendiri tidak ditimpa harga pasar terbaru. */
  const [totalTouched, setTotalTouched] = useState(false)
  const [priceTouched, setPriceTouched] = useState(false)

  /* Lembar wallet/tanggal/jam memakai kunci `sheet` (bukan `view`): panel Investasi
     di luarnya sudah memegang `view`. */
  useViewLayer(view !== 'form', () => setView('form'), 'sheet')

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

  /* Jual semua / setengah: isi jumlah dari sisa posisi. */
  const fillQty = (f) => {
    if (f === 1) return isSaham ? String(maxQ / LOT) : isCrypto ? coinInput(maxQ) : String(maxQ).replace('.', ',')
    if (isSaham) return String(Math.max(1, Math.floor((maxQ / LOT) * f)))
    if (isCrypto) return coinInput(Math.floor(maxQ * f * 1e8) / 1e8)
    return String(Math.floor(maxQ * f * 1e4) / 1e4).replace('.', ',')
  }
  const isAll = qtyMode && q > 0 && Math.abs(q - maxQ) < 1e-9
  const isHalf = qtyMode && q > 0 && qty.trim() === fillQty(0.5) && !isAll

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

  const title = div ? `${edit ? 'Ubah' : 'Catat'} ${lbl.toLowerCase()}` : edit
    ? (sell ? (qtyMode ? 'Ubah penjualan' : 'Ubah pencairan') : qtyMode ? 'Ubah pembelian' : 'Ubah setoran')
    : sell ? (qtyMode ? `Jual ${NAMA[h.type]}` : 'Cairkan') : qtyMode ? `Beli ${NAMA[h.type]}` : 'Tambah setoran'
  const heroLabel = div ? `${lbl} diterima` : !sell ? (qtyMode ? 'Total beli' : 'Total setoran') : qtyMode ? (priceMode ? 'Perkiraan diterima' : 'Total diterima') : 'Nilai yang dicairkan'
  const avgText = !edit && qtyMode && h.qty > 0 && h.avg > 0
    ? ` · rata-rata ${isCrypto ? hargaKripto(h.avg) : rupiah(Math.round(h.avg))}/${unit}` : ''
  const net = sell ? amount - feeN : amount + feeN
  const walName = wal ? wal.name : walletId === 'none' ? 'luar wallet' : ''

  return (
    <div className="flex min-h-full flex-col">
      <div className="sticky top-0 z-10">
        <PanelHead title={title} backLabel="Tutup"
                   onBack={() => (view === 'form' ? onClose() : setView('form'))} />
      </div>

      <div className="mx-auto w-full max-w-md flex-1 px-5 pb-6 lg:max-w-2xl">
        <div className="mt-1 flex items-center gap-3 rounded-2xl bg-brand-100 px-3.5 py-3">
          <AssetLogo kind={h.type} id={h.name} badge={String(h.name).slice(0, 2).toUpperCase()} size={38} />
          <div className="min-w-0 flex-1">
            <p className="m-0 truncate text-[14px] font-extrabold text-ink">{h.name}</p>
            <p className="m-0 mt-0.5 text-[12px] text-muted">
              {hasQty(h.type) ? `${edit ? 'Sekarang kamu punya' : 'Kamu punya'} ${qtyText(h)}${avgText}` : `Nilai tercatat ${rupiah(h.price)}`}
            </p>
          </div>
        </div>

        <div className="mt-3.5 rounded-card border border-line bg-white px-4 pb-4 pt-[18px]">
          {priceMode ? (
            <>
              <span className={EYEBROW}>{heroLabel}</span>
              <p className={'m-0 mt-1 text-[32px] font-extrabold leading-[1.15] tracking-tight tabular-nums ' + (amount > 0 ? 'text-ink' : 'text-muted')}>
                {rupiah(amount)}
              </p>
              <p className="m-0 mt-1 text-[12px] text-muted">
                {Number(qty) > 0 && Number(price) > 0
                  ? `${Number(qty)} lot × ${LOT} lembar × ${rupiah(Number(price))}`
                  : 'Isi jumlah lot dan harga per lembar'}
              </p>
            </>
          ) : null}

          {qtyMode && (
            <div className={priceMode ? 'mt-4 grid grid-cols-2 gap-2.5' : ''}>
              <div>
                <label className={FL1} htmlFor="trade-qty">Jumlah</label>
                <div className="relative">
                  <input id="trade-qty" className={input + (isCrypto ? ' pr-20' : ' pr-[4.5rem]')} value={qty}
                         inputMode={isSaham ? 'numeric' : 'decimal'}
                         placeholder={isSaham ? '3' : isEmas ? '2,5' : isCrypto ? '0,005' : '100'}
                         onChange={(e) => {
                           setQty(e.target.value.replace(isSaham ? /\D/g : /[^\d.,]/g, '').slice(0, isCrypto ? 18 : 9))
                           setError('')
                         }} />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[12.5px] font-semibold text-muted">{qtyUnit}</span>
                </div>
              </div>
              {priceMode && (
                <div>
                  <label className={FL1} htmlFor="trade-price">Harga per lembar</label>
                  <MoneyInput id="trade-price" value={price}
                              onChange={(v) => { setPrice(v); setPriceTouched(true); setError('') }} />
                </div>
              )}
            </div>
          )}

          {sell && qtyMode && maxQ > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button type="button" className={isAll ? CHIP_ON : CHIP} onClick={() => { setQty(fillQty(1)); setError('') }}>
                Jual semua · {isSaham ? `${maxQ / LOT} lot` : qtyUnit === 'gram' ? `${fmtIn(maxQ)} gram` : 'posisi penuh'}
              </button>
              <button type="button" className={isHalf ? CHIP_ON : CHIP} onClick={() => { setQty(fillQty(0.5)); setError('') }}>
                Setengah
              </button>
            </div>
          )}

          {!priceMode && (
            <>
              <div className={qtyMode ? 'mt-4 border-t border-line pt-4' : ''}>
                <span className={EYEBROW}>{heroLabel}</span>
                <div className="mt-1.5">
                  <MoneyInput bare xl value={total} onChange={(v) => { setTotal(v); setTotalTouched(true); setError('') }} />
                </div>
                {derived && <p className="m-0 mt-1.5 text-[12px] text-muted">{derived}</p>}
              </div>
            </>
          )}

          {(priceMode ? sahamPrice : marketPrice) ? (
            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5">
              <span className="min-w-0 flex-1 text-[12px] text-muted">
                {isSaham
                  ? `Harga pasar ${sahamDayLabel(sahamLatest.day)} · ${rupiah(sahamPrice)}/lembar`
                  : isCrypto
                    ? `Harga Indodax ${sahamDayLabel(coinDay)} · ${hargaKripto(marketPrice)}/koin`
                    : `${sell ? 'Buyback' : 'Harga beli'} ${goldDayLabel(goldLatest.day)} · ${rupiah(goldPrice)}/gram`}
              </span>
              {priceMode && priceTouched && Number(price) !== Math.round(sahamPrice) && (
                <button type="button" className={CHIP}
                        onClick={() => { setPriceTouched(false); setPrice(String(Math.round(sahamPrice))) }}>
                  Pakai harga ini
                </button>
              )}
              {!priceMode && totalTouched && q > 0 && (
                <button type="button" className={CHIP}
                        onClick={() => { setTotalTouched(false); setTotal(String(Math.round(q * marketPrice))) }}>
                  Pakai harga ini
                </button>
              )}
            </div>
          ) : null}

          {over && <p role="alert" className="m-0 mt-3 rounded-xl bg-[var(--alert-bg)] px-3 py-2 text-[12.5px] font-semibold text-neg">Jumlah melebihi yang kamu miliki ({qtyText(h)}).</p>}
          {pl !== null && (
            <div className={'mt-3.5 flex items-center justify-between gap-2 rounded-[14px] px-3 py-2.5 text-[12.5px] font-semibold '
              + (pl >= 0 ? 'bg-[var(--ok-bg)]' : 'bg-[var(--alert-bg)]')}>
              <span>Perkiraan {pl >= 0 ? 'untung' : 'rugi'} dari penjualan ini</span>
              <b className={'text-[14px] font-extrabold ' + (pl >= 0 ? 'text-pos' : 'text-neg')}>
                {pl >= 0 ? '+ ' : '- '}{rupiah(Math.round(Math.abs(pl)))}
              </b>
            </div>
          )}
        </div>

        <div className="mt-3.5">
          <RowField label={sell ? 'Uang masuk ke' : 'Dibayar dari'}
                    value={wal ? `${wal.name} · Saldo ${rupiah(wal.balance)}` : walletId === 'none' ? 'Tanpa wallet' : 'Pilih wallet'}
                    icon="wallet"
                    lead={wal ? <WalletMark name={wal.name} kind={wal.kind} size={24} /> : null}
                    onClick={() => setView('wallet')} />
          {short && <p role="alert" className="m-0 mt-1.5 text-[12px] font-bold text-neg">Saldo wallet tidak mencukupi</p>}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <RowField label="Tanggal" value={dateLabel(date)} icon="calendar" onClick={() => setView('date')} />
          <RowField label="Jam" value={time || 'Belum diisi'} icon="clock" onClick={() => setView('time')} />
        </div>

        {qtyMode && (
          <div className="mt-2 overflow-hidden rounded-2xl border border-line bg-white">
            <button type="button" aria-expanded={more} onClick={() => setMore((v) => !v)}
                    className="flex min-h-12 w-full cursor-pointer items-center gap-2 px-3.5 py-2 text-left">
              <span className="min-w-0 flex-1">
                <span className={EYEBROW + ' block'}>Biaya · opsional</span>
                <span className="block truncate text-[13px] font-bold text-ink">{feeN > 0 ? rupiah(feeN) : 'Tambah'}</span>
              </span>
              <Icon name="chevron-down" size={13}
                    className={'shrink-0 text-brand-600 transition-transform ' + (more ? 'rotate-180' : '')} />
            </button>
            <Collapse open={more}>
              <div className="border-t border-line px-3.5 pb-3.5">
                <label className={FL} htmlFor="trade-fee">Biaya transaksi</label>
                <MoneyInput id="trade-fee" value={fee} onChange={(v) => { setFee(v); setError('') }} />
              </div>
            </Collapse>
          </div>
        )}
      </div>

      <div className="sticky bottom-0 z-10 border-t border-line bg-[var(--base)] px-5 pb-[max(0.75rem,calc(env(safe-area-inset-bottom)+0.25rem))] pt-3">
        <div className="mx-auto w-full max-w-md lg:max-w-2xl">
          {error && <p role="alert" className="m-0 mb-2 text-[12.5px] font-semibold text-neg">{error}</p>}
          {amount > 0 && walName && (
            <div className="mb-2.5 flex items-baseline justify-between gap-2">
              <span className="text-[12px] text-muted">{sell ? 'Masuk ke' : 'Keluar dari'} {walName}</span>
              <b className="text-[15px] font-extrabold tabular-nums text-ink">{rupiah(net)}</b>
            </div>
          )}
          <div className="flex gap-2">
            {edit && (
              <button type="button" className={btn2 + ' shrink-0 !text-neg'} disabled={busy} onClick={onDelete}>
                Hapus catatan
              </button>
            )}
            <button type="button" className={btn + ' min-w-0 flex-1'} disabled={busy || over || short} onClick={submit}>
              {busy ? 'Menyimpan…' : edit ? 'Simpan' : div ? `Simpan ${lbl.toLowerCase()}` : sell ? (qtyMode ? 'Simpan penjualan' : 'Simpan pencairan') : 'Simpan pembelian'}
            </button>
          </div>
        </div>
      </div>

      {view === 'wallet' && (
        <WalletSheet title={sell ? 'Uang masuk ke wallet' : 'Dibayar dari wallet'} wallets={adj} value={walletId}
                     onPick={(id) => { setWalletId(id); setView('form') }}
                     onClose={() => setView('form')} />
      )}
      {view === 'date' && (
        <DateSheet value={date} onPick={(d) => { setDate(d); setView('form') }}
                   onClose={() => setView('form')} />
      )}
      {view === 'time' && (
        <TimeSheet value={time} onPick={(v) => { setTime(v); setView('form') }}
                   onClose={() => setView('form')} />
      )}
    </div>
  )
}
