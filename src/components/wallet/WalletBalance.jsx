import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import { pillBtn } from '../../lib/view/ui'
import { toast, useToastFrom } from '../../lib/view/toast'
import { sumWalletEffects } from '../../lib/impor/impor'
import { isPaylater, shownAmount } from '../../lib/finance/paylater'
import Icon from '../ui/Icon'
import WalletMark from './WalletMark'

/* Penyesuaian saldo satu wallet.

   Saldo yang terlihat di aplikasi = saldo awal (`accounts.opening_balance`)
   + seluruh efek transaksi dan trade wallet itu. Jadi supaya saldo wallet
   sama dengan angka di rekening, yang diubah bukan saldonya, melainkan saldo
   awalnya: `target − sumWalletEffects()`. Semua efek dihitung oleh
   `lib/impor.js` supaya aturannya sama dengan layar impor.

   Tampilan: angka besar di tengah + papan angka sendiri (tanpa keyboard HP,
   jadi lembar tidak melompat). Pegangan lembar dan penutupnya milik pemanggil
   (`BottomSheet` di Kelola). Keyboard fisik tetap bisa mengetik angka.

   Wallet paylater: yang diisi adalah TAGIHAN sebenarnya (angka positif), disimpan sebagai saldo minus. */
const MAX_DIGITS = 13
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'back']

export default function WalletBalance({ account, txs = [], trades = [], online = true, onSaved }) {
  const [target, setTarget] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useToastFrom(error, setError)

  const effect = useMemo(
    () => sumWalletEffects({ accountId: account?.id, txs, trades }),
    [account?.id, txs, trades]
  )
  const bill = isPaylater(account)
  const now = shownAmount(account)
  const next = target === '' ? null : Number(target)
  const opening = next == null ? null : Math.round((bill ? -next : next) - effect)
  const diff = next == null ? null : next - now

  const press = (k) => setTarget((t) => {
    if (k === 'back') return t.slice(0, -1)
    const n = (t + k).replace(/^0+/, '')
    return n.length > MAX_DIGITS ? t : n
  })

  useEffect(() => {
    const on = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (/^\d$/.test(e.key)) press(e.key)
      else if (e.key === 'Backspace') press('back')
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])

  const submit = async () => {
    if (!online) return setError('Menyamakan saldo butuh internet.')
    if (!account?.id) return setError('Wallet tidak dikenal.')
    if (next == null) return setError(bill ? 'Isi dulu tagihan yang sebenarnya.' : 'Isi dulu saldo yang sebenarnya.')
    setBusy(true)
    const { error } = await supabase
      .from('accounts')
      .update({ opening_balance: opening })
      .eq('id', account.id)
    setBusy(false)
    if (error) return setError(error.message)
    toast.success(`${bill ? 'Tagihan' : 'Saldo'} ${account.name} disesuaikan`, { id: 'saldo', duration: 2500 })
    onSaved?.()
  }

  const shown = rupiah(next ?? 0)
  const size = shown.length > 17 ? 28 : shown.length > 14 ? 34 : shown.length > 11 ? 40 : 46
  /* Tagihan naik = kabar buruk, jadi warnanya terbalik dari saldo. */
  const good = bill ? diff < 0 : diff > 0
  const bad = bill ? diff > 0 : diff < 0
  const deltaTone = good
    ? 'bg-[var(--ok-bg)] text-pos'
    : bad ? 'bg-[var(--alert-bg)] text-neg' : 'bg-[var(--chip)] text-muted'

  return (
    <div data-wallet-saldo={account?.id || ''}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="m-0 min-w-0 flex-1 truncate text-[22px] font-extrabold tracking-tight">{bill ? 'Sesuaikan tagihan' : 'Sesuaikan saldo'}</h3>
        <span className="inline-flex max-w-[45%] shrink-0 items-center gap-2 rounded-full bg-[var(--inset)] py-1.5 pl-1.5 pr-4 text-[16px] font-bold">
          <WalletMark name={account?.name} kind={account?.kind} size={28} />
          <span className="min-w-0 truncate">{account?.name}</span>
        </span>
      </div>

      <div className="mt-6 text-center">
        <div className="text-[15px] font-semibold text-muted">{bill ? 'Tagihan sebenarnya di aplikasi' : 'Saldo sebenarnya di rekening'}</div>
        <div aria-live="polite" data-saldo-target
             className={'mt-1 font-extrabold leading-tight tracking-tight tabular-nums ' + (next == null ? 'text-muted opacity-50' : '')}
             style={{ fontSize: size }}>
          {shown}
        </div>
        <div className="mt-2 flex min-h-9 flex-wrap items-center justify-center gap-2 text-[15px] text-muted">
          <span data-saldo-now>{bill ? 'Tagihan' : 'Saldo'} di app {rupiah(now)}</span>
          {diff != null && (
            <b data-saldo-diff className={'rounded-full px-3 py-1.5 text-[14px] font-extrabold tabular-nums ' + deltaTone}>
              {diff === 0 ? 'Sama' : (diff > 0 ? '+' : '\u2212') + rupiah(Math.abs(diff))}
            </b>
          )}
        </div>
      </div>

      <p className="mb-0 mt-3 flex items-start gap-2.5 text-[14px] leading-snug text-muted">
        <Icon name="info" size={16} className="mt-0.5 shrink-0" />
        <span>Selisih disimpan sebagai saldo awal; transaksi tidak berubah.{bill ? ' Tagihan dicatat sebagai saldo minus.' : ''}</span>
      </p>

      <div className="mt-4 grid grid-cols-3 gap-2.5" role="group" aria-label="Papan angka">
        {KEYS.map((k) => (
          <button key={k} type="button" onClick={() => press(k)}
                  aria-label={k === 'back' ? 'Hapus satu angka' : k}
                  className="grid min-h-[52px] cursor-pointer place-items-center rounded-2xl bg-[var(--inset)] text-[22px] font-bold tabular-nums">
            {k === 'back' ? <Icon name="backspace" size={20} /> : k}
          </button>
        ))}
      </div>

      {!online && (
        <p role="alert" className="mb-0 mt-3 rounded-xl bg-[var(--alert-bg)] px-3 py-2 text-[12px] text-neg">
          Menyamakan saldo butuh internet.
        </p>
      )}

      <button type="button" className={pillBtn + ' mt-4 w-full !min-h-14 !text-[17px]'}
              onClick={submit} disabled={busy || next == null || !online}
              data-saldo-opening={opening ?? ''}>
        {busy ? 'Menyimpan…' : bill ? 'Simpan tagihan' : 'Simpan saldo'}
      </button>
    </div>
  )
}
