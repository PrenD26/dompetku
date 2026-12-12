import { useState } from 'react'
import { rupiah, WALLET_KIND, maskedRupiah, useMasked } from '../../lib/util/format'
import { groupByInduk, kantongName } from '../../lib/finance/walletInduk'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import { SHARE_TONES, ShareBar } from '../ui/DetailParts'
import WalletMark from './WalletMark'
import { KCARD, KLABEL } from '../layout/KelolaHead'

/* Tab Wallet di menu Kekayaan (HP): wallet tampil sebagai kartu berwarna yang digeser ke samping,
   satu kartu per wallet. Wallet berkantong (induk + kantongnya) jadi SATU kartu berisi total gabungan;
   mengetuknya membuka daftar Utama dan kantongnya di bawah deretan kartu. Ketuk kartu wallet biasa,
   atau satu baris di daftar kantong, = buka sheet opsi (sama dengan WalletList). `children` tampil
   di bawah deretan kartu (kartu komposisi), sebelum baris "Diarsipkan". */
const SEP = '[&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-4 '
  + '[&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 '
  + '[&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line'

/* Warna kartu mengikuti jenis wallet; ketiganya cukup gelap untuk teks putih. */
const TONE = { bank: 'var(--a600)', ewallet: '#6B4BC8', tunai: '#1B7A5A' }
const STEP = 236 + 12
const MAX_DOTS = 8

export default function WalletCards({ accounts, archived, onOpen, onOpenArchived, children }) {
  const [open, setOpen] = useState(null)
  const [at, setAt] = useState(0)
  const entries = groupByInduk(accounts)
  const openEntry = entries.find((e) => e.type === 'induk' && e.key === open)
  const here = Math.min(at, Math.max(entries.length - 1, 0))

  const row = (a, label = a.name, sub = WALLET_KIND[a.kind]) => (
    <button key={a.id} type="button" onClick={() => onOpen(a)}
            aria-label={`Opsi ${a.name}, saldo ${rupiah(a.balance)}`}
            className={'relative flex min-h-[72px] w-full cursor-pointer items-center gap-3 px-4 py-3 text-left ' + SEP}>
      <WalletMark name={a.name} kind={a.kind} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[17px] font-bold leading-tight">{label}</span>
        <span className="block text-[13.5px] text-muted">{sub}</span>
      </span>
      <b className="shrink-0 text-[16px] font-extrabold tabular-nums">{rupiah(a.balance)}</b>
    </button>
  )

  const card = ({ key, mark, label, sub, amount, kind, onClick, ...aria }) => (
    <button key={key} type="button" onClick={onClick} {...aria}
            className="flex h-[136px] w-[236px] shrink-0 snap-start cursor-pointer flex-col rounded-card p-4 text-left text-white"
            style={{ background: TONE[kind] ?? TONE.bank }}>
      <span className="flex items-center gap-2 text-[12.5px] font-semibold">
        <span className="rounded-xl bg-white p-0.5">{mark}</span>
        <span className="min-w-0 truncate">{sub}</span>
      </span>
      <span className="mt-auto block truncate text-[15px] font-semibold">{label}</span>
      <span className="block truncate text-[21px] font-extrabold tracking-tight tabular-nums">{rupiah(amount)}</span>
    </button>
  )

  return (
    <div>
      {entries.length > 0 && (
        <>
          <div className={KLABEL + ' flex items-baseline'}>
            <h2 className="m-0 text-[13px] font-semibold">Wallet saya</h2>
            <span className="ml-auto">{accounts.length} wallet aktif</span>
          </div>
          <div onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / STEP))}
               className="-mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-3 px-3 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {entries.map((e) => (e.type === 'wallet'
              ? card({
                key: e.wallet.id, kind: e.wallet.kind, label: e.wallet.name, sub: WALLET_KIND[e.wallet.kind],
                amount: e.wallet.balance, mark: <WalletMark name={e.wallet.name} kind={e.wallet.kind} size={30} />,
                onClick: () => onOpen(e.wallet), 'aria-label': `Opsi ${e.wallet.name}, saldo ${rupiah(e.wallet.balance)}`,
              })
              : card({
                key: 'induk-' + e.key, kind: e.main.kind, label: e.name, sub: `${WALLET_KIND[e.main.kind]} \u00B7 ${e.items.length} kantong`,
                amount: e.total, mark: <WalletMark name={e.main.name} kind={e.main.kind} size={30} />,
                onClick: () => setOpen(open === e.key ? null : e.key),
                'aria-expanded': open === e.key, 'aria-label': `${e.name}, ${e.items.length} kantong, saldo ${rupiah(e.total)}`,
              })))}
          </div>
          {entries.length > 1 && entries.length <= MAX_DOTS && (
            <div aria-hidden="true" className="mt-2 flex justify-center gap-1.5 text-ink">
              {entries.map((e, i) => (
                <span key={i} className={'h-1.5 rounded-full bg-current transition-all ' + (i === here ? 'w-[18px]' : 'w-1.5 opacity-20')} />
              ))}
            </div>
          )}
          {openEntry && (
            <section className={KCARD + ' mt-3'}>
              {openEntry.items.map((a) => row(a, kantongName(a, openEntry.name), openEntry.main?.id === a.id ? 'Utama' : 'Kantong'))}
            </section>
          )}
        </>
      )}

      {children}

      {archived.length > 0 && (
        <button type="button" onClick={onOpenArchived}
                className={KCARD + ' mt-3 flex min-h-[64px] w-full cursor-pointer items-center gap-3 px-4 py-3 text-left'}>
          <IconTile icon="archive" tint="slate" size={44} />
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-bold leading-tight">Diarsipkan</span>
            <span className="block text-[13.5px] text-muted">{archived.length} wallet {'\u00B7'} bisa dipulihkan</span>
          </span>
          <Icon name="chevron-right" size={16} className="shrink-0 text-muted opacity-70" />
        </button>
      )}
    </div>
  )
}

/* Kartu komposisi kekayaan di bawah deretan kartu wallet: bilah dan satu baris per sumber
   (saldo wallet, investasi, tabungan bersama) dengan persen dan nominalnya. Baris bisa diketuk
   dan membuka rincian. Hanya sumber yang positif digambar, sama dengan WealthHero. */
export function WealthMix({ saldo = 0, investTotal = 0, groupNow = 0, onDetail }) {
  const masked = useMasked()
  const parts = [
    { key: 'saldo', label: 'Saldo wallet', value: saldo },
    { key: 'investasi', label: 'Investasi', value: investTotal },
    { key: 'bersama', label: 'Tabungan bersama', value: groupNow },
  ]
  const list = parts.filter((p) => p.value > 0)
  const sum = list.reduce((s, p) => s + p.value, 0)
  if (list.length === 0) return null
  return (
    <section aria-label="Komposisi kekayaan" className={KCARD + ' mt-4 px-5 pb-2 pt-4'}>
      <ShareBar parts={parts} legend={false} className="mt-0" />
      <ul className="m-0 mt-1 list-none p-0">
        {list.map((p, k) => (
          <li key={p.key}>
            <button type="button" onClick={onDetail}
                    className="flex min-h-12 w-full cursor-pointer items-center gap-2.5 text-left">
              <span aria-hidden="true" className={'h-2 w-2 shrink-0 rounded-full ' + (masked ? 'bg-[var(--chip)]' : SHARE_TONES[k % SHARE_TONES.length])} />
              <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">
                {p.label}
                <span className="font-medium text-muted"> {'\u00B7'} {masked ? '\u2022\u2022' : Math.round((p.value / sum) * 100) + '%'}</span>
              </span>
              <span className="shrink-0 text-[13px] font-extrabold tabular-nums">{maskedRupiah(p.value)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
