import { useMemo, useState } from 'react'
import { rupiah } from '../../lib/util/format'
import { kantongName } from '../../lib/finance/walletInduk'
import { entryMain, entryWallets, monthFlow, recentTxs } from '../../lib/finance/walletFlow'
import Icon from '../ui/Icon'
import TxRow from '../transaction/TxRow'
import WalletMark from './WalletMark'
import { KCARD, KLABEL } from '../layout/KelolaHead'

/* Rincian wallet yang sedang di depan tumpukan kartu (Kekayaan → Wallet), di bawah kartunya.
   Urutannya: empat aksi, masuk/keluar bulan ini, kantong (hanya wallet berkantong), transaksi terakhir.

   `entry` = satu elemen `groupByInduk`: wallet biasa, atau induk + kantongnya. Untuk induk, angka bulan ini
   dan transaksi terakhir mencakup seluruh kelompok (perpindahan antar kantong tidak dihitung), sedangkan
   Catat/Transfer/Sesuaikan/Opsi bekerja pada wallet Utama-nya; kantong lain dibuka dari barisnya.
   `ctx` = { catName, catIcon, accName, invName, kelompok, onEditTx, onCatat(kind, wallet) } dari Dashboard. */

const ACTIONS = [
  ['plus', 'Catat'],
  ['av-transfer', 'Transfer'],
  ['av-tune', 'Sesuaikan'],
  ['av-more', 'Opsi'],
]

export default function WalletFocus({ entry, dir = 0, txs, ctx, onOpen, onAdjust }) {
  const wallets = entryWallets(entry)
  const main = entryMain(entry)
  /* Identitas kartu/galeri induk: rincian dipasang ulang tiap wallet berganti supaya bloknya
     beranimasi masuk (`.wf-swap`); `dir` menentukan arah datangnya mengikuti arah geser kartu. */
  const key = entry.type === 'induk' ? 'i-' + entry.key : 'w-' + entry.wallet.id
  const ids = useMemo(() => new Set(wallets.map((w) => w.id)), [wallets])
  /* Bulan berjalan dipatok saat rincian dipasang (rincian tetap terpasang saat wallet berganti, tanpa animasi masuk supaya tidak berkedip). */
  const [month] = useState(() => new Date().toLocaleDateString('en-CA').slice(0, 7))
  const flow = useMemo(() => monthFlow(txs, ids, month), [txs, ids, month])
  const recent = useMemo(() => recentTxs(txs, ids, 3), [txs, ids])

  const run = {
    Catat: () => ctx.onCatat?.('pengeluaran', main),
    Transfer: () => ctx.onCatat?.('transfer', main),
    Sesuaikan: () => onAdjust(main),
    Opsi: () => onOpen(main),
  }
  /* Panel Kelola mandiri tidak membuka form Catat/Transfer; sembunyikan aksi yang
     tidak punya tujuan di sana, sementara menu Kekayaan tetap menampilkan semuanya. */
  const actions = ACTIONS.filter(([, label]) =>
    (label === 'Catat' || label === 'Transfer' ? typeof ctx.onCatat === 'function' : true))

  return (
    <div key={key} data-dir={dir < 0 ? 'next' : dir > 0 ? 'prev' : 'none'} className="wf-swap mt-4">
      <div className="flex gap-1.5">
        {actions.map(([icon, label]) => (
          <button key={label} type="button" onClick={run[label]}
                  className="flex min-h-[56px] flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-box bg-[var(--chip)] text-[12px] font-semibold text-ink">
            <Icon name={icon} size={18} />
            {label}
          </button>
        ))}
      </div>

      <div className="mt-2.5 flex gap-2">
        <div className={KCARD + ' min-w-0 flex-1 px-3.5 py-2.5'}>
          <div className="text-[11.5px] text-muted">Masuk bulan ini</div>
          <div className="truncate text-[15px] font-extrabold tabular-nums text-pos">+ {rupiah(flow.inn)}</div>
        </div>
        <div className={KCARD + ' min-w-0 flex-1 px-3.5 py-2.5'}>
          <div className="text-[11.5px] text-muted">Keluar bulan ini</div>
          <div className="truncate text-[15px] font-extrabold tabular-nums text-neg">- {rupiah(flow.out)}</div>
        </div>
      </div>

      {entry.type === 'induk' && (
        <>
          <h3 className={KLABEL + ' m-0 mb-2 mt-4'}>Kantong</h3>
          <section className={KCARD}>
            {entry.items.map((a) => (
              <button key={a.id} type="button" onClick={() => onOpen(a)}
                      aria-label={`Opsi ${a.name}, saldo ${rupiah(a.balance)}`}
                      className="relative flex min-h-[56px] w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left [&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-4 [&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 [&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line">
                <WalletMark name={a.name} kind={a.kind} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-bold leading-tight">{kantongName(a, entry.name)}</span>
                  <span className="block text-[12.5px] text-muted">{entry.main?.id === a.id ? 'Utama' : 'Kantong'}</span>
                </span>
                <b className="shrink-0 text-[15px] font-extrabold tabular-nums">{rupiah(a.balance)}</b>
              </button>
            ))}
          </section>
        </>
      )}

      <h3 className={KLABEL + ' m-0 mb-2 mt-4'}>Transaksi terakhir</h3>
      <section className={KCARD}>
        {recent.length === 0 && (
          <p className="m-0 px-4 py-4 text-center text-[13px] text-muted">Belum ada transaksi di {entry.type === 'induk' ? entry.name : main.name}.</p>
        )}
        {recent.map((x) => (
          <TxRow key={x.id} x={x} card accName={ctx.accName} catName={ctx.catName} catIcon={ctx.catIcon}
                 invName={ctx.invName} kelompok={ctx.kelompok} onOpen={ctx.onEditTx} />
        ))}
      </section>
    </div>
  )
}
