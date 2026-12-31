import AnimatedRupiah from '../ui/AnimatedRupiah'
import { rupiah } from '../../lib/util/format'
import { pillBtn, pillBtn2 } from '../../lib/view/ui'
import { cashWalletIds, dueLabel, installmentOn, interestOf, isOverdue, isUncollectible, owed, rateOf, statusChip, typeText } from '../../lib/finance/debts'
import Icon from '../ui/Icon'
import { teksGabungan } from '../../lib/finance/patungan'
import { kirimWa } from '../../lib/view/wa'
import KelolaHead, { KCARD, KLABEL } from '../layout/KelolaHead'
import ProgressBar from '../ui/ProgressBar'
import { walletLabel } from '../../lib/finance/walletInduk'

/* Pemisah baris simetris 16 px, pola yang sama dengan WalletList/Controls. */
const SEP = '[&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-4 '
  + '[&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 '
  + '[&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line'

const CHIP = 'rounded-full px-3 py-1 text-[13px] font-bold'

function InfoRow({ label, value, tone = '' }) {
  return (
    <div className={'relative flex min-h-14 items-center justify-between gap-4 px-4 py-3 ' + SEP}>
      <span className="shrink-0 text-[16px] text-muted">{label}</span>
      <b className={'min-w-0 break-words text-right text-[16px] font-extrabold ' + tone}>{value}</b>
    </div>
  )
}

/* Halaman rincian satu hutang/piutang. `payments` = { rows, loading } dimuat
   induk (dialog Hapus butuh data yang sama). Tombol kembali mundur ke daftar. */
export default function DebtDetail({ debt, accounts, payments, tagihan, onBack, onPay, onEdit, onDelete, onToggleUncollectible }) {
  const chip = statusChip(debt)
  const piutang = debt.type === 'piutang'
  const cicil = installmentOn(debt)
  const overdue = isOverdue(cicil ? debt.installment_next : debt.due_date) && debt.status !== 'paid'
  const total = Number(debt.amount) || 0
  /* Kemajuan dihitung dari pokok; bunga ditampilkan terpisah. */
  const paid = Math.max(0, total - (Number(debt.remaining) || 0))
  const pct = total ? Math.min(100, Math.round((paid / total) * 100)) : 0
  const interest = interestOf(debt).total
  const dead = isUncollectible(debt)
  const wallet = accounts.find((a) => a.id === debt.wallet_id)
  const open = debt.status !== 'paid'
  const refunds = cashWalletIds(debt, payments.rows).length > 0

  return (
    <div>
      <KelolaHead title={debt.contact_name || '-'} onBack={onBack} />

      <div className="mt-2 flex flex-wrap items-center gap-2 px-1">
        <span className={CHIP + ' ' + chip.cls}>{chip.label}</span>
        <span className={CHIP + ' bg-[var(--inset)] text-muted'}>{typeText(debt.type)}</span>
        {debt.pending && <span className={CHIP + ' bg-[var(--inset)] text-muted'}>Menunggu sinkron</span>}
      </div>

      <section className={KCARD + ' mt-4 p-5'}>
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[15px] text-muted">Sisa</div>
            <div className={'break-words text-[34px] font-extrabold leading-[1.1] tracking-tight tabular-nums '
              + (piutang ? 'text-pos' : 'text-neg')}>
              <AnimatedRupiah value={owed(debt)} />
            </div>
            {interest > 0 && <div className="mt-0.5 text-[13.5px] tabular-nums text-muted">Pokok {rupiah(debt.remaining)} + bunga {rupiah(interest)}</div>}
          </div>
          <div className="shrink-0 text-right">
            <div className="text-[15px] text-muted">Total</div>
            <div className="text-[17px] font-extrabold tabular-nums">{rupiah(total)}</div>
          </div>
        </div>
        <div className="mt-4"><ProgressBar value={pct} /></div>
        <div className="mt-2 flex justify-between gap-3 text-[14px] text-muted">
          <span>{pct}% lunas</span>
          <span className="tabular-nums">Dibayar {rupiah(paid)}</span>
        </div>
      </section>

      <section className={KCARD + ' mt-3'}>
        {cicil && (
          <InfoRow label="Cicilan" value={`${rupiah(debt.installment_amount)} per bulan`} />
        )}
        {cicil && (
          <InfoRow label="Cicilan berikutnya" value={dueLabel(debt.installment_next) + (overdue ? ' · lewat' : '')}
                   tone={overdue ? 'text-neg' : ''} />
        )}
        {!cicil && debt.due_date && (
          <InfoRow label="Jatuh tempo" value={dueLabel(debt.due_date) + (overdue ? ' · lewat' : '')}
                   tone={overdue ? 'text-neg' : ''} />
        )}
        {rateOf(debt) > 0 && <InfoRow label="Bunga" value={`${String(rateOf(debt)).replace('.', ',')}% per bulan`} />}
        <InfoRow label="Pengaruh kas" value={debt.affects_cashflow ? 'Ya' : 'Tidak'} />
        {debt.affects_cashflow && <InfoRow label="Wallet" value={wallet ? walletLabel(wallet, accounts) : '—'} />}
        {debt.description && <InfoRow label="Catatan" value={debt.description} />}
      </section>

      <div className="mt-3 flex gap-3">
        {open && (
          <>
            <button type="button" className={pillBtn + ' min-w-0 flex-1 !min-h-14 !text-[17px]'} onClick={onPay}>
              Catat pelunasan
            </button>
            <button type="button" className={pillBtn2 + ' !min-h-14 !px-7 !text-[17px]'} onClick={onEdit}>
              Edit
            </button>
          </>
        )}
      </div>

      {piutang && open && !dead && tagihan && (
        <button type="button" onClick={() => kirimWa(teksGabungan(tagihan))}
                className={KCARD + ' mt-3 flex min-h-[72px] w-full cursor-pointer items-center gap-4 px-5 py-3 text-left'}>
          <Icon name="users" size={20} className="w-6 shrink-0 text-muted" />
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-bold leading-tight">Kirim tagihan</span>
            <span className="block text-[14px] text-muted">
              Lewat WhatsApp{tagihan.rincian.length > 1 ? ` · ${tagihan.rincian.length} catatan, ${rupiah(tagihan.total)}` : ''}
            </span>
          </span>
        </button>
      )}

      {piutang && open && (
        <button type="button" onClick={onToggleUncollectible}
                className={KCARD + ' mt-3 flex min-h-[72px] w-full cursor-pointer items-center gap-4 px-5 py-3 text-left'}>
          <Icon name="alert" size={20} className="w-6 shrink-0 text-muted" />
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-bold leading-tight">{dead ? 'Hitung lagi' : 'Tandai tak tertagih'}</span>
            <span className="block text-[14px] text-muted">
              {dead ? 'Masuk lagi ke kekayaan bersih' : 'Keluar dari kekayaan bersih, catatan tetap ada'}
            </span>
          </span>
        </button>
      )}

      <button type="button" onClick={onDelete} disabled={payments.loading}
              className={KCARD + ' mt-3 flex min-h-[72px] w-full items-center gap-4 px-5 py-3 text-left '
                + (payments.loading ? 'cursor-default opacity-55' : 'cursor-pointer')}>
        <Icon name="trash" size={20} className="w-6 shrink-0 text-neg" />
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-bold leading-tight text-neg">Hapus data</span>
          <span className="block text-[14px] text-muted">
            {payments.loading ? 'Memeriksa…' : refunds ? 'Saldo dikembalikan otomatis' : 'Tidak memengaruhi saldo'}
          </span>
        </span>
      </button>

      <h2 className={KLABEL}>Riwayat pelunasan</h2>
      {payments.rows.length === 0 ? (
        <p className="m-0 px-2 text-[14px] text-muted">{payments.loading ? 'Memuat…' : 'Belum ada pelunasan'}</p>
      ) : (
        <section className={KCARD}>
          {payments.rows.map((p) => (
            <div key={p.id} className={'relative flex min-h-16 items-center justify-between gap-3 px-4 py-3 ' + SEP}>
              <span className="min-w-0">
                <span className="block text-[17px] font-extrabold tabular-nums">{rupiah(p.amount)}</span>
                {p.note && <span className="block truncate text-[13.5px] text-muted">{p.note}</span>}
              </span>
              <span className="shrink-0 text-[14px] text-muted">{p.paid_at ? dueLabel(p.paid_at) : ''}</span>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
