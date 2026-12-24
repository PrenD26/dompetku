import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { rupiah } from '../../lib/util/format'
import { input, label } from '../../lib/view/ui'
import { useFocusTrap } from '../../lib/view/focus'
import { useViewLayer } from '../../lib/view/history'
import { useHeldPanel } from '../../lib/view/panel'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import { BottomSheet } from './WalletSheets'
import WalletMark from './WalletMark'
import { orderByInduk, walletLabel } from '../../lib/finance/walletInduk'
import { amountLabel, kurangSaldo, shownAmount } from '../../lib/finance/paylater'

/* Pemilih wallet untuk form di dalam Modal (tabungan bersama, jual-beli investasi).

   Dulu `<select>` bawaan browser: tidak bisa menampilkan logo, jadi wallet berlogo (OVO, BCA, …) tampil
   sebagai teks polos. Sekarang kolomnya memperlihatkan logo + nama + saldo wallet terpilih, dan
   mengetuknya membuka lembar daftar berlogo yang sama dengan form Hutang (`BottomSheet`).

   Lembar dirender lewat portal ke <body> di atas Modal (z-[55], sama dengan kalender `DateField`):
   Modal memakai transform, jadi lapisan `fixed` di dalamnya tidak akan menutupi layar penuh.
   `useViewLayer` membuat tombol back perangkat menutup lembar ini dulu, bukan seluruh Modal. */
export function PickerLayer({ children }) {
  const box = useRef(null)
  useFocusTrap(box)
  return createPortal(
    <div ref={box} data-no-swipe="" tabIndex={-1} className="focus:outline-none">{children}</div>,
    document.body,
  )
}

export const ROW = 'relative flex min-h-[68px] w-full cursor-pointer items-center gap-3 px-4 py-3 text-left '
  + '[&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-4 [&:not(:first-child)]:before:right-4 '
  + '[&:not(:first-child)]:before:top-0 [&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line'

export default function WalletPick({ wallets, value, onChange, title, need = 0, allowNone = true, card = false }) {
  const [open, setOpen] = useState(false)
  /* `|| null`: useHeldPanel menganggap `false` sebagai nilai (bukan kosong). */
  const held = useHeldPanel(open || null)
  useViewLayer(open, () => setOpen(false), 'wal')

  const w = wallets.find((x) => x.id === value)
  const short = need > 0 && kurangSaldo(w, need)
  const none = value === 'none'
  const pick = (id) => { onChange(id); setOpen(false) }

  return (
    <>
      {card ? (
        <button type="button" onClick={() => setOpen(true)} disabled={wallets.length === 0} aria-haspopup="dialog"
                className="mt-3 flex min-h-[68px] w-full cursor-pointer items-center gap-3 rounded-[24px] bg-[var(--inset)] px-3.5 py-3 text-left disabled:cursor-not-allowed disabled:opacity-60">
          {w ? <WalletMark name={w.name} kind={w.kind} size={44} /> : <IconTile icon="av-wallet" tint="slate" size={44} />}
          <span className="min-w-0 flex-1">
            <span className="block text-[12.5px] text-muted">{title}</span>
            <span className={'block truncate text-[16px] font-bold ' + (w ? 'text-ink' : 'text-muted')}>
              {w ? walletLabel(w, wallets) : (wallets.length === 0 ? 'Belum ada wallet' : 'Pilih wallet')}
            </span>
            {w && <span className="block truncate text-[12.5px] tabular-nums text-muted">{amountLabel(w)} {rupiah(shownAmount(w))}</span>}
          </span>
          <Icon name="chevron-right" size={16} className="shrink-0 text-muted" />
        </button>
      ) : (
        <>
        <label className={label}>{title}</label>
        <button type="button" onClick={() => setOpen(true)} disabled={wallets.length === 0} aria-haspopup="dialog"
                aria-label={`${title}: ${w ? walletLabel(w, wallets) : (none ? 'Tidak dari wallet' : 'belum dipilih')}`}
                className={input + ' flex !min-h-14 cursor-pointer items-center gap-3 text-left disabled:cursor-not-allowed disabled:opacity-60'}>
          {w ? <WalletMark name={w.name} kind={w.kind} size={34} /> : <IconTile icon="av-wallet" tint="slate" size={34} />}
          <span className="min-w-0 flex-1">
            <span className={'block truncate text-[15px] font-bold leading-tight ' + (w || none ? 'text-ink' : 'text-muted')}>
              {w ? walletLabel(w, wallets) : (none ? 'Tidak dari wallet' : wallets.length === 0 ? 'Belum ada wallet' : 'Pilih wallet')}
            </span>
            {w && <span className="block text-[12.5px] tabular-nums text-muted">{amountLabel(w)} {rupiah(shownAmount(w))}</span>}
          </span>
          <Icon name="chevron-down" size={14} className="shrink-0 text-muted" />
        </button>
        </>
      )}
      {none && (
        <p className="mt-1 text-xs text-muted">
          Saldo wallet tidak berubah, jadi Total Kekayaan bisa tidak sesuai.
        </p>
      )}
      {short && !card && (
        <p role="alert" className="mt-3 rounded-xl bg-[#FBEAE8] px-3 py-2 text-sm text-neg">
          Saldo tidak mencukupi. Saldo wallet ini {rupiah(w.balance)}.
        </p>
      )}

      {held.mounted && (
        <PickerLayer>
          <BottomSheet label={title} layer="z-[55]" onClose={() => setOpen(false)} closing={held.closing}>
            <h3 className="m-0 text-[22px] font-extrabold tracking-tight">{title}</h3>
            <div className="mt-4 overflow-hidden rounded-card bg-[var(--inset)]">
              {orderByInduk(wallets).map((a) => {
                const on = a.id === value
                return (
                  <button key={a.id} type="button" aria-pressed={on} onClick={() => pick(a.id)} className={ROW}>
                    <WalletMark name={a.name} kind={a.kind} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[16px] font-bold leading-tight">{walletLabel(a, wallets)}</span>
                      <span className="block text-[13.5px] tabular-nums text-muted">{rupiah(shownAmount(a))}</span>
                    </span>
                    {on && <Icon name="av-check-circle" size={20} className="shrink-0 text-brand-600" />}
                  </button>
                )
              })}
              {allowNone && (
                <button type="button" aria-pressed={none} onClick={() => pick('none')} className={ROW}>
                  <IconTile icon="av-wallet" tint="slate" size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-bold leading-tight">Tidak dari wallet</span>
                    <span className="block text-[13.5px] text-muted">Saldo wallet tidak berubah</span>
                  </span>
                  {none && <Icon name="av-check-circle" size={20} className="shrink-0 text-brand-600" />}
                </button>
              )}
            </div>
          </BottomSheet>
        </PickerLayer>
      )}
    </>
  )
}
