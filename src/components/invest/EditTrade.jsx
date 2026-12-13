import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import { LOT, COIN_QTY, coinInput, cryptoCode, hasQty, qtyText, toCoinQty } from '../../lib/finance/investasi'
import { hargaKripto } from '../../lib/pasar/crypto'
import { btn, btn2, input } from '../../lib/view/ui'
import { useViewLayer } from '../../lib/view/history'
import MoneyInput from '../ui/MoneyInput'
import Collapse from '../ui/Collapse'
import Icon from '../ui/Icon'
import WalletMark from '../wallet/WalletMark'
import { DateSheet, FL, FL1, PanelHead, RowField, TimeSheet, WalletSheet, dateLabel } from '../ui/PanelParts'
import { timeLabel } from '../../lib/util/dates'

const toNum = (s) => Number(String(s).trim().replace(',', '.'))
const fmtIn = (n) => String(Number(n)).replace('.', ',')

/* Panel ubah CATATAN beli/jual — kerangkanya sama dengan form Tambah
   Investasi: bilah judul menempel di atas, isi menggulir, kaki Simpan menempel
   di bawah. Yang diubah di sini hanya angka catatannya (jumlah, total, biaya,
   wallet, tanggal); identitas aset (nama, kode, merek, bunga deposito) diubah
   lewat pensil di judul asetnya. Jadi tidak ada dua tempat yang bisa
   bertentangan. */
export default function EditTrade({ holding: h, trade: t, wallets, onSaved, onClose, onDelete }) {
  const isSaham = h.type === 'saham'
  const isEmas = h.type === 'emas'
  const isReksadana = h.type === 'reksadana'
  const isCrypto = h.type === 'crypto'
  const qtyMode = hasQty(h.type)
  const sell = t.kind === 'jual'
  const [view, setView] = useState('form')
  const [qty, setQty] = useState(qtyMode ? (isSaham ? String(Number(t.quantity) / LOT) : isCrypto ? coinInput(t.quantity) : fmtIn(t.quantity)) : '')
  const [amountStr, setAmountStr] = useState(String(Math.round(Number(t.amount))))
  const [fee, setFee] = useState(t.fee > 0 ? String(t.fee) : '')
  const [walletId, setWalletId] = useState(t.account_id ?? 'none')
  const [date, setDate] = useState(t.occurred_on)
  /* Catatan lama tanpa jam tetap kosong; mengubahnya tidak boleh mengarang jam. */
  const [time, setTime] = useState(timeLabel(t.occurred_time))
  const [more, setMore] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  /* Lembar wallet/tanggal memakai kunci `sheet` (bukan `view`): panel Investasi
     di luarnya sudah memegang `view`. */
  useViewLayer(view !== 'form', () => setView('form'), 'sheet')

  const q = isSaham ? Number(qty) * LOT : isCrypto ? toCoinQty(qty) : isEmas || isReksadana ? toNum(qty) : Number(t.quantity)
  const amount = Number(amountStr) || 0
  const feeN = Number(fee) || 0
  const old = Number(t.amount)
  const oldFee = Number(t.fee || 0)
  /* Saldo yang ditampilkan adalah saldo SETELAH catatan ini dibatalkan, supaya
     menyimpan nominal yang sama tidak ditolak "saldo tidak mencukupi". */
  const adj = wallets.map((w) =>
    w.id !== t.account_id ? w : { ...w, balance: Number(w.balance) + (sell ? -(old - oldFee) : old + oldFee) },
  )
  const wal = adj.find((w) => w.id === walletId)
  const short = !sell && !!wal && amount + feeN > Number(wal.balance)

  /* Angka turunan di bawah total — keterangan, bukan kolom isian, jadi tidak
     ada dua angka yang bisa bertentangan. */
  const derived = !qtyMode || !(amount > 0)
    ? ''
    : isSaham
      ? (Number(qty) > 0 ? `≈ ${rupiah(Math.round(amount / (Number(qty) * LOT)))} per lembar` : '')
      : isCrypto ? (q > 0 ? `≈ ${hargaKripto(amount / q)} per ${cryptoCode(h)}` : '')
        : q > 0 ? `≈ ${rupiah(Math.round(amount / q))} per ${isEmas ? 'gram' : 'unit'}` : ''

  const submit = async () => {
    if (qtyMode) {
      const ok = isSaham ? /^\d+$/.test(qty.trim()) : isCrypto ? COIN_QTY.test(qty.trim()) : /^\d+([.,]\d{1,4})?$/.test(qty.trim())
      if (!ok || !(q > 0)) return setError(isSaham ? 'Jumlah lot harus bilangan bulat' : isReksadana ? 'Jumlah unit tidak valid' : isCrypto ? 'Jumlah koin tidak valid, maksimal 8 desimal' : 'Jumlah gram tidak valid')
      if (sell && q > h.qty + Number(t.quantity) + 1e-9) return setError('Jumlah melebihi yang dimiliki')
    }
    if (!(amount > 0)) return setError('Nominal harus lebih dari 0')
    if (sell && feeN > amount) return setError('Biaya melebihi hasil penjualan')
    if (short) return setError('Saldo wallet tidak mencukupi')

    const payload = { quantity: q, amount, fee: feeN, occurred_on: date, occurred_time: time || null, account_id: walletId === 'none' ? null : walletId }
    setBusy(true)
    const { error: err } = await supabase.from('investment_trades').update(payload).eq('id', t.id)
    setBusy(false)
    if (err) return setError(err.message)
    onSaved()
  }

  const title = sell ? (qtyMode ? 'Ubah penjualan' : 'Ubah pencairan') : qtyMode ? 'Ubah pembelian' : 'Ubah setoran'

  return (
    <div className="flex min-h-full flex-col">
      <div className="sticky top-0 z-10">
        <PanelHead title={title} backLabel="Tutup"
                   onBack={() => (view === 'form' ? onClose() : setView('form'))} />
      </div>

      <div className="mx-auto w-full max-w-md flex-1 px-5 pb-6">
        {/* Aset dan posisinya sekarang: konteks yang dibutuhkan sebelum mengubah
            angkanya. Sengaja bukan isian — identitas aset diubah dari daftar. */}
        <div className="mt-1 rounded-2xl bg-brand-100 px-3.5 py-3">
          <p className="m-0 truncate text-[13.5px] font-bold text-ink">{h.name}</p>
          <p className="m-0 mt-0.5 text-[11.5px] text-muted">
            {qtyMode ? `Sekarang kamu punya ${qtyText(h)}` : `Nilai tercatat ${rupiah(h.price)}`}
          </p>
        </div>

        {qtyMode && (
          <>
            <label className={FL1 + ' mt-4'} htmlFor="trade-qty">Jumlah</label>
            <div className="relative">
              <input id="trade-qty" className={input + (isCrypto ? ' pr-20' : ' pr-[4.5rem]')} value={qty}
                     inputMode={isSaham ? 'numeric' : 'decimal'}
                     placeholder={isSaham ? '3' : isEmas ? '2,5' : isCrypto ? '0,005' : '100'}
                     onChange={(e) => {
                       setQty(e.target.value.replace(isSaham ? /\D/g : /[^\d.,]/g, '').slice(0, isCrypto ? 18 : 9))
                       setError('')
                     }} />
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[12.5px] font-semibold text-muted">
                {isSaham ? 'lot' : isEmas ? 'gram' : isCrypto ? cryptoCode(h) : 'unit'}
              </span>
            </div>
          </>
        )}

        <label className={(qtyMode ? FL : FL1 + ' mt-4')}>{sell ? 'Total diterima' : 'Total beli'}</label>
        <MoneyInput value={amountStr} onChange={(v) => { setAmountStr(v); setError('') }} />
        {derived && <p className="m-0 mt-1.5 text-[11.5px] text-muted">{derived}</p>}

        <div className="mt-4 grid grid-cols-2 gap-2">
          <RowField label="Wallet" value={wal?.name ?? 'Tanpa wallet'} icon="wallet"
                    lead={wal ? <WalletMark name={wal.name} kind={wal.kind} size={24} /> : null}
                    onClick={() => setView('wallet')} />
          <RowField label="Tanggal" value={dateLabel(date)} icon="calendar"
                    onClick={() => setView('date')} />
        </div>
        <div className="mt-2">
          <RowField label="Jam" value={time || 'Belum diisi'} icon="clock"
                    onClick={() => setView('time')} />
        </div>
        {wal && !sell && (
          <p className={'m-0 mt-1.5 text-[11.5px] ' + (short ? 'font-bold text-neg' : 'text-muted')}>
            Saldo {rupiah(wal.balance)}
          </p>
        )}

        {qtyMode && (
          <div className="mt-6 overflow-hidden rounded-2xl border border-line bg-white">
            <button type="button" aria-expanded={more} onClick={() => setMore((v) => !v)}
                    className="flex min-h-11 w-full cursor-pointer items-center gap-2 px-3.5 py-2.5 text-left">
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-bold text-ink">Detail</span>
                <span className="block truncate text-[11px] text-muted">Opsional · biaya</span>
              </span>
              <Icon name="chevron-down" size={13}
                    className={'shrink-0 text-muted transition-transform ' + (more ? 'rotate-180' : '')} />
            </button>
            <Collapse open={more}>
              <div className="border-t border-line px-3.5 pb-3.5">
                <label className={FL}>Biaya (opsional)</label>
                <MoneyInput value={fee} onChange={(v) => { setFee(v); setError('') }} />
              </div>
            </Collapse>
          </div>
        )}
      </div>

      <div className="sticky bottom-0 z-10 border-t border-line bg-[var(--base)] px-5 pb-[max(0.75rem,calc(env(safe-area-inset-bottom)+0.25rem))] pt-3">
        <div className="mx-auto w-full max-w-md">
          {error && <p role="alert" className="m-0 mb-2 text-[12.5px] font-semibold text-neg">{error}</p>}
          <div className="flex gap-2">
            <button type="button" className={btn2 + ' shrink-0 !text-neg'} disabled={busy} onClick={onDelete}>
              Hapus catatan
            </button>
            <button type="button" className={btn + ' min-w-0 flex-1'} disabled={busy} onClick={submit}>
              {busy ? 'Menyimpan…' : 'Simpan'}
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
