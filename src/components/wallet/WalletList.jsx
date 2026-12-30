import { useState } from 'react'
import { rupiah, WALLET_KIND } from '../../lib/util/format'
import { groupByInduk, kantongName } from '../../lib/finance/walletInduk'
import { amountLabel, cashTotal, paylaterBill, shownAmount } from '../../lib/finance/paylater'
import { pillBtn2 } from '../../lib/view/ui'
import { SPRING_LIST } from '../../lib/view/motion'
import { motion } from 'motion/react'
import Icon from '../ui/Icon'
import AnimatedRupiah from '../ui/AnimatedRupiah'
import IconTile from '../ui/IconTile'
import Collapse from '../ui/Collapse'
import WalletMark from './WalletMark'
import { KCARD } from '../layout/KelolaHead'

/* Pemisah baris simetris: 16 px dari tepi kiri dan kanan kartu. Sama persis
   dengan pola `Row` di Controls.jsx (menu Kelola dan Profil). */
const SEP = '[&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-4 '
  + '[&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 '
  + '[&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line'

/* Tab Wallet di Kelola: total saldo, satu kartu berisi wallet aktif (ketuk
   baris = buka sheet opsi), dan baris "Diarsipkan" bila ada. */
export default function WalletList({ accounts, archived, onOpen, onOpenArchived }) {
  /* Total saldo = uang yang dipegang; tagihan paylater dipisah di bawahnya. */
  const total = cashTotal(accounts)
  const tagihan = paylaterBill(accounts)
  /* Wallet berkantong (induk + kantongnya) jadi satu kartu yang bisa dibuka; wallet lain tampil seperti biasa. */
  const [open, setOpen] = useState(() => new Set())
  const toggle = (k) => setOpen((s) => {
    const next = new Set(s)
    if (next.has(k)) next.delete(k)
    else next.add(k)
    return next
  })
  /* `label`/`sub`: di dalam kelompok kantong, nama tanpa awalan bank dan keterangan Utama/Kantong. */
  const row = (a, label = a.name, sub = WALLET_KIND[a.kind]) => (
    <motion.button key={a.id} layout transition={SPRING_LIST} type="button" onClick={() => onOpen(a)}
            aria-label={`Opsi ${a.name}, ${amountLabel(a).toLowerCase()} ${rupiah(shownAmount(a))}`}
            className={'relative flex min-h-[72px] w-full cursor-pointer items-center gap-3 px-4 py-3 text-left ' + SEP}>
      <WalletMark name={a.name} kind={a.kind} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[17px] font-bold leading-tight">{label}</span>
        <span className="block text-[13.5px] text-muted">{sub}</span>
      </span>
      <b className="shrink-0 text-[16px] font-extrabold tabular-nums">{rupiah(shownAmount(a))}</b>
    </motion.button>
  )
  return (
    <div>
      <div className="px-2">
        <div className="text-[15px] font-semibold text-muted">Total saldo</div>
        <div className={'mt-0.5 break-words font-extrabold leading-[1.1] tracking-tight tabular-nums ' + (rupiah(total).length > 17 ? 'text-[30px]' : rupiah(total).length > 14 ? 'text-[34px]' : 'text-[40px]')}>
          <AnimatedRupiah value={total} />
        </div>
        <div className="mt-1 text-[14px] text-muted">{accounts.length} wallet aktif</div>
        {tagihan > 0 && <div className="mt-0.5 text-[14px] font-semibold text-neg">Tagihan paylater {rupiah(tagihan)}</div>}
      </div>

      {accounts.length > 0 && (
        <motion.section layout transition={SPRING_LIST} className={KCARD + ' mt-5'}>
          {groupByInduk(accounts).map((e) => (e.type === 'wallet' ? row(e.wallet) : (
            <div key={'induk-' + e.key} className={'relative ' + SEP}>
              <button type="button" onClick={() => toggle(e.key)} aria-expanded={open.has(e.key)}
                      aria-label={`${e.name}, ${e.items.length} kantong, saldo ${rupiah(e.total)}`}
                      className="flex min-h-[72px] w-full cursor-pointer items-center gap-3 px-4 py-3 text-left">
                <WalletMark name={e.main.name} kind={e.main.kind} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px] font-bold leading-tight">{e.name}</span>
                  <span className="block text-[13.5px] text-muted">{e.items.length} kantong</span>
                </span>
                <b className="shrink-0 text-[16px] font-extrabold tabular-nums">{rupiah(e.total)}</b>
                <Icon name="chevron-down" size={16}
                      className={'shrink-0 text-muted opacity-70 transition-transform ' + (open.has(e.key) ? 'rotate-180' : '')} />
              </button>
              <Collapse open={open.has(e.key)} className="bg-[var(--inset)]">
                {e.items.map((a) => row(a, kantongName(a, e.name), e.main?.id === a.id ? 'Utama' : 'Kantong'))}
              </Collapse>
            </div>
          )))}
        </motion.section>
      )}

      {archived.length > 0 && (
        <button type="button" onClick={onOpenArchived}
                className={KCARD + ' mt-3 flex min-h-[64px] w-full cursor-pointer items-center gap-3 px-4 py-3 text-left'}>
          <IconTile icon="archive" tint="slate" size={44} />
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-bold leading-tight">Diarsipkan</span>
            <span className="block text-[13.5px] text-muted">{archived.length} wallet · bisa dipulihkan</span>
          </span>
          <Icon name="chevron-right" size={16} className="shrink-0 text-muted opacity-70" />
        </button>
      )}
    </div>
  )
}

/* Isi lembar "Diarsipkan". Riwayat transaksinya tetap ada, jadi wallet bisa
   dipulihkan atau diganti namanya (mis. bentrok dengan nama aktif). */
export function ArchivedWallets({ archived, onClose, onRename, onRestore }) {
  return (
    <div>
      <header className="flex items-center justify-between gap-2">
        <h3 className="m-0 min-w-0 flex-1 truncate text-[22px] font-extrabold tracking-tight">Diarsipkan</h3>
        <button type="button" onClick={onClose} aria-label="Tutup"
                className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--inset)] text-muted">
          <Icon name="x" size={14} />
        </button>
      </header>
      <p className="mb-0 mt-1 text-[13px] leading-snug text-muted">
        Disembunyikan dari daftar dan pilihan; riwayat transaksinya tetap tersimpan.
      </p>
      {archived.length === 0 ? (
        <p className="mb-2 mt-5 text-center text-[14px] text-muted">Tidak ada wallet yang diarsipkan.</p>
      ) : (
        <motion.section layout transition={SPRING_LIST} className="mt-4 overflow-hidden rounded-card bg-[var(--inset)]">
          {archived.map((a) => (
            <motion.div key={a.id} layout transition={SPRING_LIST}
                 className={'relative flex min-h-[72px] items-center gap-3 px-3.5 py-3 ' + SEP}>
              <WalletMark name={a.name} kind={a.kind} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-bold leading-tight">{a.name}</span>
                <span className="block text-[13px] text-muted">{WALLET_KIND[a.kind]}</span>
              </span>
              <button type="button" onClick={() => onRename(a)} aria-label={`Ganti nama ${a.name}`}
                      className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full bg-white text-muted">
                <Icon name="av-pencil" size={14} />
              </button>
              <button type="button" onClick={() => onRestore(a)} className={pillBtn2 + ' !min-h-10 !px-4 !text-[13px]'}>
                Pulihkan
              </button>
            </motion.div>
          ))}
        </motion.section>
      )}
    </div>
  )
}
