import { useEffect, useState } from 'react'
import { rupiah } from '../../lib/util/format'
import { saveOp } from '../../lib/data/offline'
import { LOT, today, qtyText, toCoinQty, coinInput, cryptoCode } from '../../lib/finance/investasi'
import { goldDayLabel, useGoldLatest } from '../../lib/pasar/gold'
import { sahamDayLabel, useSahamLatest } from '../../lib/pasar/saham'
import { hargaKripto, loadCoins } from '../../lib/pasar/crypto'
import { quoteOf, useQuote } from '../../lib/pasar/pasar'
import { btn, btn2, input, label } from '../../lib/view/ui'
import { useToastFrom } from '../../lib/view/toast'
import MoneyInput from '../ui/MoneyInput'
import WalletPick from '../wallet/WalletPick'
import DateField from '../ui/DateField'
import TimeWheel from '../ui/TimeWheel'
import { clock } from '../../lib/util/dates'
const toNum = (s) => Number(String(s).trim().replace(',', '.'))
const alertBox = 'mt-3 rounded-xl bg-[#FBEAE8] px-3 py-2 text-sm text-neg'

export default function TradeForm({ userId, holding: h, mode, wallets = [], onSaved, onClose }) {
  const sell = mode === 'jual'
  const isSaham = h.type === 'saham'
  const isEmas = h.type === 'emas'
  const isReksadana = h.type === 'reksadana'
  const isCrypto = h.type === 'crypto'
  const qtyMode = isSaham || isEmas || isReksadana || isCrypto
  const [qty, setQty] = useState('')
  const [price, setPrice] = useState('')
  const [total, setTotal] = useState('')
  const [fee, setFee] = useState('')
  const [walletId, setWalletId] = useState('')
  const [date, setDate] = useState(today())
  const [time, setTime] = useState(clock())
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)
  /* Total yang diketik sendiri tidak ditimpa harga terbaru. */
  const [totalTouched, setTotalTouched] = useState(false)
  /* Harga per lembar saham yang diketik sendiri juga tidak ditimpa. */
  const [priceTouched, setPriceTouched] = useState(false)
  /* Beli memakai harga beli, jual memakai buyback. */
  const goldLatest = useGoldLatest(isEmas ? h.provider : null)
  const goldPrice = goldLatest ? (sell ? goldLatest.sellback : goldLatest.buy) : null
  /* Saham memakai harga pasar terakhir, baik saat beli maupun jual. */
  const sahamLatest = useSahamLatest(isSaham ? h.name : null)
  const sahamPrice = sahamLatest ? sahamLatest.price : null
  /* Crypto memakai harga terakhir Indodax untuk beli maupun jual. Daftar koin dimuat dulu
     supaya koin di luar daftar populer dikenal sebelum harganya diminta. */
  const [coinsReady, setCoinsReady] = useState(!isCrypto)
  useEffect(() => {
    if (!isCrypto) return undefined
    let alive = true
    loadCoins().catch(() => null).finally(() => { if (alive) setCoinsReady(true) })
    return () => { alive = false }
  }, [isCrypto])
  const coinQuote = useQuote('crypto', isCrypto ? cryptoCode(h) : '', isCrypto && coinsReady)
  const coinPrice = isCrypto ? quoteOf('crypto', coinQuote.data)?.price ?? null : null
  const coinDay = coinQuote.data?.rows?.[coinQuote.data.rows.length - 1]?.day
  const marketPrice = goldPrice || coinPrice

  const q = isSaham ? Number(qty) * LOT : isCrypto ? toCoinQty(qty) : isEmas || isReksadana ? toNum(qty) : h.qty
  const amount = isSaham ? Math.round(Number(qty) * LOT * Number(price)) : Number(total)
  const feeN = Number(fee) || 0
  const over = sell && qtyMode && q > h.qty + 1e-9
  const pl = sell && q > 0 && amount > 0 && !over ? amount - feeN - h.avg * q : null
  const wallet = wallets.find((w) => w.id === walletId)
  const short = !sell && !!wallet && amount + feeN > Number(wallet.balance)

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

  const sellAll = () => setQty(isSaham ? String(h.qty / LOT) : isCrypto ? coinInput(h.qty) : String(h.qty).replace('.', ','))

  const submit = async (e) => {
    e.preventDefault()
    if (qtyMode) {
      const raw = qty.trim()
      const ok = isSaham ? /^\d+$/.test(raw) : isCrypto ? q > 0 : /^\d+([.,]\d{1,4})?$/.test(raw)
      if (!ok || !(q > 0)) return setError(isSaham ? 'Jumlah lot harus bilangan bulat' : isReksadana ? 'Jumlah unit tidak valid, contoh: 100' : isCrypto ? 'Jumlah koin tidak valid, contoh: 0,005 (maksimal 8 desimal)' : 'Jumlah gram tidak valid, contoh: 2,5')
    }
    if (!(amount > 0)) return setError('Nominal harus lebih dari 0')
    if (over) return setError('Jumlah melebihi yang kamu miliki')
    if (sell && feeN > amount) return setError('Biaya melebihi hasil penjualan')
    if (!walletId) return setError('Pilih wallet, atau pilih "Tidak dari wallet"')
    if (short) return setError('Saldo wallet tidak mencukupi')
    setBusy(true)
    const res = await saveOp(userId, 'trade', {
      investment_id: h.id,
      kind: mode,
      quantity: q,
      amount,
      fee: feeN,
      occurred_on: date,
      occurred_time: time,
      account_id: walletId === 'none' ? null : walletId,
    })
    setBusy(false)
    if (res.error) return setError(res.error.message)
    onSaved(res.queued ? 'queued' : undefined)
  }

  const title = (!sell ? 'Tambah pembelian' : qtyMode ? 'Jual' : 'Cairkan') + ' ' + h.name

  return (
    <form onSubmit={submit}>
      <h3 className="text-lg font-extrabold">{title}</h3>
      <p className="mt-1 text-sm text-muted">
        {qtyMode ? `Kamu punya ${qtyText(h)}` : `Nilai tercatat ${rupiah(h.price)}`}
      </p>

      {qtyMode && (
        <>
          <label className={label}>{isSaham ? 'Jumlah (lot)' : isEmas ? 'Jumlah (gram)' : isCrypto ? `Jumlah (${cryptoCode(h)})` : 'Jumlah (unit)'}</label>
          <input className={input} inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} />
          {sell && (
            <button type="button" className="mt-1 cursor-pointer text-xs font-medium text-brand-600 underline"
                    onClick={sellAll}>Jual semua</button>
          )}
        </>
      )}

      {isSaham ? (
        <>
          <label className={label}>Harga per lembar</label>
          <MoneyInput value={price} onChange={(v) => { setPrice(v); setPriceTouched(true) }} />
          {amount > 0 && <p className="mt-1 text-xs text-muted">Total: {rupiah(amount)}</p>}
          {sahamPrice && (
            <p className="m-0 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
              <span>Harga pasar {sahamDayLabel(sahamLatest.day)} · {rupiah(sahamPrice)}/lembar</span>
              {priceTouched && (
                <button type="button"
                        onClick={() => { setPriceTouched(false); setPrice(String(Math.round(sahamPrice))) }}
                        className="cursor-pointer font-semibold text-brand-600 underline">
                  Pakai harga terbaru
                </button>
              )}
            </p>
          )}
        </>
      ) : (
        <>
          <label className={label}>
            {!sell ? 'Total harga beli' : qtyMode ? 'Total yang diterima' : 'Nilai yang dicairkan'}
          </label>
          <MoneyInput value={total} onChange={(v) => { setTotal(v); setTotalTouched(true) }} />
          {isCrypto && amount > 0 && q > 0 && (
            <p className="mt-1 text-xs text-muted">≈ {hargaKripto(amount / q)} per {cryptoCode(h)}</p>
          )}
          {marketPrice && (
            <p className="m-0 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
              <span>
                {isCrypto
                  ? `Harga Indodax ${sahamDayLabel(coinDay)} · ${hargaKripto(marketPrice)}/koin`
                  : `${sell ? 'Buyback' : 'Harga beli'} ${goldDayLabel(goldLatest.day)} · ${rupiah(goldPrice)}/gram`}
              </span>
              {totalTouched && q > 0 && (
                <button type="button"
                        onClick={() => { setTotalTouched(false); setTotal(String(Math.round(q * marketPrice))) }}
                        className="cursor-pointer font-semibold text-brand-600 underline">
                  Pakai harga terbaru
                </button>
              )}
            </p>
          )}
        </>
      )}

      {qtyMode && (
        <>
          <label className={label}>Biaya (opsional)</label>
          <MoneyInput value={fee} onChange={setFee} />
        </>
      )}

      <WalletPick wallets={wallets} value={walletId} onChange={setWalletId}
                  title={sell ? 'Uang masuk ke wallet' : 'Dibayar dari wallet'}
                  need={sell ? 0 : amount + feeN} />

      <label className={label}>Tanggal</label>
      <DateField value={date} onChange={setDate} />

      <div className="mt-3 rounded-card bg-[var(--inset)] px-2 pb-1.5 pt-2">
        <div className="flex items-center justify-between px-3">
          <span className="text-[13px] font-medium text-muted">Waktu</span>
          <button type="button" onClick={() => setTime(clock())}
                  className="cursor-pointer text-[13px] font-semibold text-brand-600">
            Sekarang
          </button>
        </div>
        <TimeWheel compact value={time} onChange={setTime} />
      </div>

      {over && <p role="alert" className={alertBox}>Jumlah melebihi yang kamu miliki ({qtyText(h)}).</p>}
      {pl !== null && (
        <p className="mt-3 rounded-xl bg-brand-100 px-3 py-2 text-sm">
          Perkiraan {pl >= 0 ? 'untung' : 'rugi'} dari penjualan ini:{' '}
          <b className={pl >= 0 ? 'text-pos' : 'text-neg'}>{pl >= 0 ? '+ ' : '- '}{rupiah(Math.round(Math.abs(pl)))}</b>
        </p>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <button className={btn} disabled={busy || over || short}>{busy ? 'Menyimpan...' : 'Simpan'}</button>
        <button type="button" className={btn2} onClick={onClose}>Batal</button>
      </div>
    </form>
  )
}
