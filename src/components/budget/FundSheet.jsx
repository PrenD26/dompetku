import { rupiah } from '../../lib/util/format'
import { pillBtn } from '../../lib/view/ui'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import GoalTile from './GoalTile'
import Modal from '../ui/Modal'
import MoneyInput from '../ui/MoneyInput'
import SegTabs from '../ui/SegTabs'
import WalletMark from '../wallet/WalletMark'
import { KCARD, KLABEL } from '../layout/KelolaHead'

/* Form Tambah/Tarik dana tujuan tabungan, tampil sebagai lembar (modal) dari bawah.
   Satu lembar untuk dua mode: tab Tambah dana | Tarik dana ada di dalamnya, jadi berganti mode tidak perlu
   keluar-masuk halaman. Tambah memilih wallet yang masih punya saldo bebas (saldo dikurangi semua alokasi);
   Tarik memilih wallet tempat tujuan ini punya dana. Aturannya sama dengan `checkAllocation`, yang dipakai
   juga saat menyimpan. `options` = [{ id, name, note, limit, disabled, wallet }] dari pemanggil; `wallet`
   (atau null untuk wallet yang sudah dihapus) dipakai untuk logonya.
   `funding` = { goalId, mode, accountId, amount, note }. */

const ROW = 'flex min-h-14 w-full items-center gap-3 border-b border-line px-5 py-2 text-left last:border-b-0 focus-within:bg-[var(--chip2)]'
const CIRCLE = 'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-[var(--surface)] text-ink'
const CHIP = 'min-h-11 cursor-pointer rounded-full bg-[var(--chip)] px-4 text-[13px] font-bold text-brand-600'
const MODES = [{ key: 'tambah', label: 'Tambah dana' }, { key: 'tarik', label: 'Tarik dana' }]

export default function FundSheet({
  funding, patch, goal, look, options, error, busy, closing, onMode, onSubmit, onClose,
}) {
  const tarik = funding.mode === 'tarik'
  const current = options.find((o) => o.id === funding.accountId)
  const amount = Number(funding.amount) || 0
  const target = Number(goal.target_amount) || 0
  const saved = goal.saved ?? 0
  const left = Math.max(0, target - saved)
  const after = Math.max(0, saved + (tarik ? -amount : amount))
  const pct = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0
  const canSave = amount > 0 && Boolean(current) && !current.disabled && !busy

  return (
    <Modal closing={closing} label={tarik ? 'Tarik dana' : 'Tambah dana'} onClose={onClose} smooth>
      <form onSubmit={onSubmit} className="mx-auto w-full max-w-md">
        <div className="flex h-12 items-center gap-2.5">
          <h2 className="m-0 min-w-0 flex-1 truncate pl-2 text-[20px] font-bold">{tarik ? 'Tarik dana' : 'Tambah dana'}</h2>
          <button type="button" className={CIRCLE} onClick={onClose} aria-label="Tutup" disabled={busy}>
            <Icon name="x" size={16} />
          </button>
        </div>

        <div className="mt-1.5 flex items-center gap-3.5 px-2">
          <GoalTile icon={look.icon} tint={look.color} size={48} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[17px] font-bold">{goal.name}</div>
            <div className="truncate text-[13px] tabular-nums text-muted">{rupiah(saved)} dari {rupiah(target)}</div>
          </div>
          <span className="shrink-0 rounded-full bg-brand-100 px-3 py-1 text-[13px] font-bold text-brand-600">{pct}%</span>
        </div>

        {(saved > 0 || tarik) && (
          <SegTabs className="mt-3.5" label="Jenis" items={MODES} value={funding.mode}
                   onChange={(k) => { if (k !== funding.mode && !busy) onMode(k) }} />
        )}

        <div className={KCARD + ' mt-3'}>
          <div className="px-5 pt-4 text-center">
            <label htmlFor="fund-amount" className="text-xs font-semibold text-muted">
              {tarik ? 'Jumlah yang ditarik' : 'Jumlah yang disisihkan'}
            </label>
            <div className="mt-1">
              <MoneyInput bare xl center id="fund-amount" value={funding.amount} onChange={(v) => patch({ amount: v })} />
            </div>
          </div>
          <div className="flex min-h-[66px] flex-wrap items-center justify-center gap-2 px-4 pb-3.5 pt-2.5">
            {current && !current.disabled && (
              <>
                <button type="button" className={CHIP} onClick={() => patch({ amount: String(current.limit) })}>
                  Semua · {rupiah(current.limit)}
                </button>
                {!tarik && left > 0 && (
                  <button type="button" className={CHIP} onClick={() => patch({ amount: String(Math.min(left, current.limit)) })}>
                    Sisa target · {rupiah(Math.min(left, current.limit))}
                  </button>
                )}
              </>
            )}
          </div>
          <div className="border-t border-line px-5 py-2.5">
            <label htmlFor="fund-note" className="sr-only">Catatan (opsional)</label>
            <input id="fund-note" value={funding.note} maxLength={120}
                   placeholder={tarik ? 'Catatan (opsional), misal: dipakai untuk tiket' : 'Catatan (opsional), misal: sisa gaji'}
                   onChange={(e) => patch({ note: e.target.value })}
                   className="min-h-11 w-full bg-transparent p-0 text-[15px] font-semibold text-ink placeholder:font-medium placeholder:text-muted focus:outline-none" />
          </div>
        </div>

        <div className={KLABEL}>{tarik ? 'Tarik dari' : 'Ambil dari wallet'}</div>
        <div className={KCARD} role="radiogroup" aria-label="Wallet">
          {options.map((o) => {
            const on = funding.accountId === o.id
            return (
              <button key={o.id || 'lama'} type="button" role="radio" aria-checked={on} disabled={o.disabled || busy}
                      onClick={() => patch({ accountId: o.id })}
                      className={ROW + ' cursor-pointer disabled:cursor-not-allowed disabled:opacity-50'}>
                {o.wallet
                  ? <WalletMark name={o.wallet.name} kind={o.wallet.kind} size={40} />
                  : <IconTile icon="av-wallet" tint="slate" size={40} />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-semibold">{o.name}</span>
                  <span className="block text-[13px] tabular-nums text-muted">{o.note}</span>
                </span>
                <span aria-hidden="true" className={'h-6 w-6 shrink-0 rounded-full border-2 ' + (on ? 'border-[7px] border-brand-500' : 'border-muted/60')} />
              </button>
            )
          })}
          {options.length === 0 && (
            <p className="m-0 px-5 py-4 text-[13px] text-muted">Belum ada wallet. Tambahkan wallet dulu.</p>
          )}
        </div>

        {amount > 0 && (
          <p className="mb-0 mt-3 rounded-box bg-brand-100 px-4 py-3 text-[13px] font-semibold leading-relaxed text-brand-600">
            Setelah disimpan: {rupiah(after)} dari {rupiah(target)}.{tarik ? ' Dana kembali jadi saldo bebas di wallet asalnya.' : ''}
          </p>
        )}

        {error && <p role="alert" className="mb-0 mt-4 px-2 text-sm text-neg">{error}</p>}

        <div data-sheet-foot="" className="sticky bottom-0 -mx-5 mt-4 px-5 pb-1 pt-3"
             style={{ background: 'linear-gradient(to top, var(--surface) 70%, transparent)' }}>
          <button type="submit" className={pillBtn + ' !min-h-14 w-full !text-base'} disabled={!canSave}>
            {busy ? 'Menyimpan...' : tarik ? 'Tarik dana' : 'Tambah dana'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
