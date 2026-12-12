import { useMemo, useState } from 'react'
import { rupiah, WALLET_KIND, maskedRupiah, useMasked } from '../../lib/util/format'
import { groupByInduk } from '../../lib/finance/walletInduk'
import { balanceSeries, entryMain, entryWallets } from '../../lib/finance/walletFlow'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import { SHARE_TONES, ShareBar } from '../ui/DetailParts'
import WalletMark from './WalletMark'
import WalletStack from './WalletStack'
import WalletTrend from './WalletTrend'
import WalletFocus from './WalletFocus'
import { KCARD, KLABEL } from '../layout/KelolaHead'

/* Tab Wallet di menu Kekayaan (HP): wallet tampil sebagai tumpukan kartu berwarna (WalletStack). Geser kartu
   depan ke atas/bawah untuk ganti wallet, ketuk untuk membaliknya dan melihat grafik saldo 30 hari. Wallet
   berkantong (induk + kantongnya) jadi SATU kartu berisi total gabungan; kantongnya terdaftar di rincian
   di bawah kartu (WalletFocus), bersama aksi cepat, masuk/keluar bulan ini, dan transaksi terakhir.
   Ketuk satu baris kantong = buka sheet opsi (sama dengan WalletList). `children` tampil di bawah rincian
   (kartu komposisi), sebelum baris "Diarsipkan". */

/* Warna kartu mengikuti jenis wallet; ketiganya cukup gelap untuk teks putih. */
const TONE = { bank: 'var(--a600)', ewallet: '#6B4BC8', tunai: '#1B7A5A' }
const HIST_DAYS = 30

export default function WalletCards({ accounts, archived, txs = [], ctx = {}, onOpen, onAdjust, onOpenArchived, onAdd, children }) {
  const [topId, setTopId] = useState(null)
  const entries = useMemo(() => groupByInduk(accounts), [accounts])

  const cards = useMemo(() => entries.map((e) => {
    const wallets = entryWallets(e)
    const main = entryMain(e)
    const id = e.type === 'wallet' ? 'w-' + e.wallet.id : 'i-' + e.key
    const name = e.type === 'wallet' ? e.wallet.name : e.name
    const amount = e.type === 'wallet' ? e.wallet.balance : e.total
    const sub = e.type === 'wallet' ? WALLET_KIND[main.kind] : `${WALLET_KIND[main.kind]} \u00B7 ${e.items.length} kantong`
    const series = balanceSeries(txs, new Set(wallets.map((w) => w.id)), amount, HIST_DAYS)
    return {
      id, entry: e, tone: TONE[main.kind] ?? TONE.bank,
      label: `${name}, saldo ${rupiah(amount)}`,
      front: (
        <>
          <span className="flex items-center gap-2.5">
            <span className="rounded-xl bg-white p-0.5"><WalletMark name={main.name} kind={main.kind} size={36} /></span>
            <span className="min-w-0 truncate text-[15px] font-extrabold uppercase tracking-wide">{name}</span>
          </span>
          <span className="mt-auto block truncate text-[13.5px] font-semibold text-white/85">{sub}</span>
          <span className="mt-0.5 block truncate text-[28px] font-extrabold leading-tight tracking-tight tabular-nums">{rupiah(amount)}</span>
        </>
      ),
      back: <WalletTrend series={series} name={name} />,
    }
  }), [entries, txs])

  const top = cards.find((c) => c.id === topId)?.entry

  return (
    <div>
      {entries.length > 0 && (
        <>
          <div className={KLABEL + ' flex items-center'}>
            <h2 className="m-0 text-[13px] font-semibold">Wallet saya</h2>
            <span className="ml-2 text-[13px] font-normal">{entries.length} wallet</span>
            {onAdd && (
              <button type="button" onClick={onAdd} aria-label="Tambah wallet"
                      className="-my-3 -mr-2 ml-auto min-h-11 cursor-pointer px-2 text-[13px] font-semibold text-brand-600">
                + Tambah
              </button>
            )}
          </div>
          <WalletStack cards={cards} onTop={setTopId} />
          {top && <WalletFocus key={topId} entry={top} txs={txs} ctx={ctx} onOpen={onOpen} onAdjust={onAdjust} />}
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
