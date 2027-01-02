import { useMemo, useRef, useState } from 'react'
import { WALLET_KIND, maskedRupiah, useMasked } from '../../lib/util/format'
import { groupByInduk } from '../../lib/finance/walletInduk'
import { kartuWarna, tampilSemua } from '../../lib/finance/walletKartu'
import { useHeldPanel } from '../../lib/view/panel'
import { useViewLayer } from '../../lib/view/history'
import { balanceSeries, entryMain, entryWallets } from '../../lib/finance/walletFlow'
import { amountLabel, shownAmount } from '../../lib/finance/paylater'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import { SHARE_TONES, ShareBar } from '../ui/DetailParts'
import WalletCard from './WalletCard'
import WalletStack from './WalletStack'
import WalletCardMini from './WalletCardMini'
import WalletGrid from './WalletGrid'
import { BottomSheet } from './WalletSheets'
import WalletTrend from './WalletTrend'
import WalletFocus from './WalletFocus'
import { KCARD } from '../layout/KelolaHead'
import { useIsDesktop } from '../layout/OneHeader'
import { DESK_COL, DESK_MAIN, DESK_SPLIT } from '../layout/Desktop'

/* Tab Wallet di menu Kekayaan (HP): wallet tampil sebagai tumpukan kartu berwarna (WalletStack). Geser kartu
   depan ke kiri/kanan untuk ganti wallet, ketuk untuk membaliknya dan melihat grafik saldo 30 hari. Wallet
   berkantong (induk + kantongnya) jadi SATU kartu berisi total gabungan; kantongnya terdaftar di rincian
   di bawah kartu (WalletFocus), bersama aksi cepat, masuk/keluar bulan ini, dan transaksi terakhir.
   Ketuk satu baris kantong = buka sheet opsi (sama dengan WalletList). `children` tampil di bawah rincian
   (kartu komposisi), sebelum baris "Diarsipkan".

   Bila kartunya lebih dari 3, tombol "Tampilkan semua" di bawah tumpukan membuka lembar berisi grid kartu mini
   (WalletGrid). Mengetuk kartu mini menutup lembar, lalu tumpukan memutar supaya kartu itu di depan. Ketuk
   kartu di tumpukan tetap membalik ke grafik. */

/* Warna, desain, dan wajah kartu: lihat WalletCard (desain klasik/minimalis/geometris/mewah/dompet/
   gelombang/pita/kaca/pesawat/timbul/platinum/obsidian/holo/aurora/guilloche/titik/blok) dan lib/finance/walletKartu (warna + pilihan desain). */
const HIST_DAYS = 30

export default function WalletCards({ accounts, archived, txs = [], ctx = {}, onOpen, onAdjust, onOpenArchived, onAdd, children }) {
  const [topId, setTopId] = useState(null)
  /* Arah kartu datang (dari WalletStack) untuk gerak rincian di bawahnya: -1 = berikutnya,
     +1 = sebelumnya, 0 = pilihan dari grid/desktop. */
  const [topDir, setTopDir] = useState(0)
  const [openAll, setOpenAll] = useState(false)
  const [jump, setJump] = useState(null) // { id }: kartu pilihan dari grid, diterapkan WalletStack lalu dikosongkan
  const [flipped, setFlipped] = useState(null) // desktop: kartu terpilih yang sedang menampilkan grafik
  const pending = useRef(null)
  const trigger = useRef(null)
  const masked = useMasked()
  const isDesktop = useIsDesktop()
  const entries = useMemo(() => groupByInduk(accounts), [accounts])
  const onTop = (id, dir = 0) => {
    setTopId(id)
    setTopDir(dir)
  }

  const cards = useMemo(() => entries.map((e) => {
    const wallets = entryWallets(e)
    const main = entryMain(e)
    const id = e.type === 'wallet' ? 'w-' + e.wallet.id : 'i-' + e.key
    const name = e.type === 'wallet' ? e.wallet.name : e.name
    /* Grafik memakai saldo asli; kartu menampilkan tagihan (positif) untuk paylater. */
    const balance = e.type === 'wallet' ? e.wallet.balance : e.total
    const amount = e.type === 'wallet' ? shownAmount(e.wallet) : e.total
    const sub = e.type === 'wallet' ? WALLET_KIND[main.kind] : `${WALLET_KIND[main.kind]} \u00B7 ${e.items.length} kantong`
    const series = balanceSeries(txs, new Set(wallets.map((w) => w.id)), balance, HIST_DAYS)
    return {
      id, entry: e, tone: kartuWarna(main).hex,
      label: `${name}, ${amountLabel(main).toLowerCase()} ${maskedRupiah(amount)}`,
      front: <WalletCard main={main} name={name} amount={amount} sub={sub} />,
      mini: <WalletCardMini main={main} name={name} amount={amount} kantong={e.type === 'wallet' ? 0 : e.items.length} />,
      back: <WalletTrend series={series} name={name} main={main} />,
    }
  // `masked` ikut deps: label aksesibel memuat saldo, jadi harus ikut tersamar.
  }), [entries, txs, masked])

  const activeId = cards.some((c) => c.id === topId) ? topId : cards[0]?.id ?? null
  const top = cards.find((c) => c.id === (isDesktop ? activeId : topId))?.entry

  /* `|| null`: useHeldPanel menganggap `false` sebagai nilai. Lembar ditahan selama animasi tutupnya; kartu
     pilihan baru diputar ke depan SETELAH lembar hilang, supaya geraknya terlihat. */
  const semua = tampilSemua(entries.length)
  const held = useHeldPanel(openAll && semua ? true : null, 320, () => {
    if (pending.current) { setJump({ id: pending.current }); pending.current = null }
    trigger.current?.focus({ preventScroll: true })
  })
  useViewLayer(openAll && semua, () => setOpenAll(false), 'sheet')
  const pick = (id) => { pending.current = id === topId ? null : id; setOpenAll(false) }

  const archivedButton = archived.length > 0 && (
    <button type="button" onClick={onOpenArchived}
            className={KCARD + ' mt-3 flex min-h-[60px] w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left'}>
      <IconTile icon="archive" tint="slate" size={40} />
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-bold leading-tight">Diarsipkan</span>
        <span className="block text-[13px] text-muted">{archived.length} wallet {'\u00B7'} bisa dipulihkan</span>
      </span>
      <Icon name="chevron-right" size={16} className="shrink-0 text-muted opacity-70" />
    </button>
  )

  /* Desktop (lg): kartu wallet tampil sebagai grid 2–3 kolom (semua terlihat), kartu terpilih
     menampilkan grafik saat diketuk, dan rinciannya ada di bawah grid bersama komposisi kekayaan.
     HP tetap memakai tumpukan kartu (`WalletStack`) dan lembar "Tampilkan semua". */
  if (isDesktop) {
    return (
      <div>
        {entries.length > 0 && (
          <div className={DESK_SPLIT + ' mt-4'}>
            <div className={DESK_COL}>
            <div className="mb-3 flex items-center">
              <h2 className="m-0 text-[13px] font-semibold">Wallet saya</h2>
              <span className="ml-2 text-[13px] font-normal">{entries.length} wallet</span>
              {onAdd && (
                <button type="button" onClick={onAdd} aria-label="Tambah wallet"
                        className="-my-3 -mr-2 ml-auto min-h-11 cursor-pointer px-2 text-[13px] font-semibold text-brand-600">
                  + Tambah
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4 min-[1600px]:grid-cols-3">
              {cards.map((c) => {
                const picked = c.id === activeId
                const turned = picked && flipped === c.id
                return (
                  <button key={c.id} type="button" aria-pressed={picked}
                          aria-label={`${c.label}. ${picked
                            ? (turned ? 'Sisi grafik. Ketuk untuk kembali ke saldo' : 'Ketuk untuk melihat grafik')
                            : 'Ketuk untuk memilih wallet'}`}
                          onClick={() => {
                            if (picked) setFlipped((f) => (f === c.id ? null : c.id))
                            else { onTop(c.id, 0); setFlipped(null) }
                          }}
                          className={'relative flex aspect-[1.59/1] w-full min-w-0 cursor-pointer select-none flex-col overflow-hidden rounded-card p-5 text-left text-white outline-none ring-offset-2 transition-transform active:scale-[.99] focus-visible:ring-2 focus-visible:ring-brand-500 '
                            + (picked ? 'ring-2 ring-brand-500' : '')}
                          style={{ background: c.tone }}>
                    {turned ? c.back : c.front}
                  </button>
                )
              })}
            </div>
            {top && <WalletFocus entry={top} dir={topDir} txs={txs} ctx={ctx} onOpen={onOpen} onAdjust={onAdjust} />}
            </div>
            <div className={DESK_COL}>
              {children}
              {archivedButton}
            </div>
          </div>
        )}
        {entries.length === 0 && (
          <div className={DESK_MAIN}>
            {children}
            {archivedButton}
          </div>
        )}
      </div>
    )
  }

  return (
    <div>
      {entries.length > 0 && (
        <>
          <div className="mb-2 mt-4 flex items-center px-2 text-[13px] font-semibold text-muted">
            <h2 className="m-0 text-[13px] font-semibold">Wallet saya</h2>
            <span className="ml-2 text-[13px] font-normal">{entries.length} wallet</span>
            {onAdd && (
              <button type="button" onClick={onAdd} aria-label="Tambah wallet"
                      className="-my-3 -mr-2 ml-auto min-h-11 cursor-pointer px-2 text-[13px] font-semibold text-brand-600">
                + Tambah
              </button>
            )}
          </div>
          <WalletStack cards={cards} onTop={onTop} jumpTo={jump} onJumped={() => setJump(null)} />
          {semua && (
            <div className="mt-1 flex justify-center">
              <button ref={trigger} type="button" onClick={() => setOpenAll(true)} aria-haspopup="dialog"
                      aria-label={`Tampilkan semua wallet, ${entries.length} wallet`}
                      className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-brand-600">
                <Icon name="widget" size={16} />
                Tampilkan semua
              </button>
            </div>
          )}
          {top && <WalletFocus entry={top} dir={topDir} txs={txs} ctx={ctx} onOpen={onOpen} onAdjust={onAdjust} />}
        </>
      )}

      {held.mounted && (
        <BottomSheet label="Semua wallet" onClose={() => setOpenAll(false)} closing={held.closing}>
          <WalletGrid cards={cards} topId={topId} onPick={pick} />
        </BottomSheet>
      )}

      {children}

      {archivedButton}
    </div>
  )
}

/* Kartu komposisi kekayaan di bawah deretan kartu wallet: bilah dan satu baris per sumber
   (saldo wallet, aset, tabungan bersama) dengan persen dan nominalnya. Baris bisa diketuk
   dan membuka rincian. Hanya sumber yang positif digambar, sama dengan WealthHero. */
export function WealthMix({ saldo = 0, investTotal = 0, groupNow = 0, onDetail }) {
  const masked = useMasked()
  const parts = [
    { key: 'saldo', label: 'Saldo wallet', value: saldo },
    { key: 'investasi', label: 'Aset', value: investTotal },
    { key: 'bersama', label: 'Tabungan bersama', value: groupNow },
  ]
  const list = parts.filter((p) => p.value > 0)
  const sum = list.reduce((s, p) => s + p.value, 0)
  if (list.length === 0) return null
  return (
    <section aria-label="Komposisi kekayaan" className={KCARD + ' mt-3 px-4 pb-1.5 pt-3.5'}>
      <ShareBar parts={parts} legend={false} className="mt-0" />
      <ul className="m-0 mt-1 list-none p-0">
        {list.map((p, k) => (
          <li key={p.key}>
            <button type="button" onClick={onDetail}
                    className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 text-left">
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
