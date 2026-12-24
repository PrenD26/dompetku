/* Lembar bawah impor: formulir wallet baru, pilih wallet, ubah baris. */
import { rupiah } from '../../lib/util/format'
import { input, label, pillBtn } from '../../lib/view/ui'
import { walletKind } from '../../lib/util/walletLogo'
import { kategoriPilihan } from '../../lib/finance/kategoriSistem'
import { clock, timeLabel } from '../../lib/util/dates'
import Icon from '../ui/Icon'
import SegTabs from '../ui/SegTabs'
import IconTile from '../ui/IconTile'
import { CatTile } from '../layout/KelolaHead'
import DateField from '../ui/DateField'
import MoneyInput from '../ui/MoneyInput'
import TimeWheel from '../ui/TimeWheel'
import WalletMark from '../wallet/WalletMark'
import { ROW as SHEET_ROW } from '../wallet/WalletPick'
import { KIND_TEXT, segCls } from './importHelpers'
import { tagSoft } from './ImportReviewBits'

export function ImportBackBtn({ onClick }) {
  return (
    <button type="button" aria-label="Kembali" onClick={onClick}
            className="-ml-1 grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--chip)] text-brand-600">
      <Icon name="chevron-left" size={20} />
    </button>
  )
}

export function ImportNewWalletForm({
  newName, setNewName, newKind, setNewKind, onAdd, onClose,
}) {
  const kind = newKind || walletKind(newName)
  return (
    <div data-new-wallet>
      <label className={label + ' !mt-0'}>Nama wallet baru</label>
      <div className="flex items-center gap-3">
        {newName.trim()
          ? <WalletMark name={newName.trim()} kind={kind} size={40} />
          : <IconTile icon="av-wallet" tint="slate" size={40} />}
        <input className={input} value={newName} maxLength={30} autoFocus placeholder="mis. SeaBank, GoPay, BCA"
               onChange={(e) => setNewName(e.target.value)}
               onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onAdd() } }} />
      </div>
      <label className={label}>Jenis</label>
      <div className="flex gap-1 rounded-2xl bg-[var(--chip2)] p-1" role="radiogroup" aria-label="Jenis wallet">
        {Object.entries(KIND_TEXT).map(([k, text]) => (
          <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setNewKind(k)} className={segCls(kind === k)}>
            {text}
          </button>
        ))}
      </div>
      <p className="mb-0 mt-3 text-[12.5px] leading-snug text-muted">
        Wallet baru dibuat saat impor disimpan. Saldo 0 tidak masalah; saldo awalnya ikut cara mencocokkan saldo.
      </p>
      <div className="mt-5 flex flex-col gap-1">
        <button type="button" className={pillBtn + ' w-full !min-h-14 !text-[17px]'} onClick={onAdd} disabled={!newName.trim()}>
          Tambah wallet
        </button>
        <button type="button" className="min-h-11 cursor-pointer text-[15px] font-extrabold text-brand-600" onClick={onClose}>
          Batal
        </button>
      </div>
    </div>
  )
}

export function ImportWalletPick({
  target, account, rows, walletList, onAssign, onClosePick, onOpenNew,
}) {
  const current = target === 'default' ? account : rows[target]?.account_id
  return (
    <div data-wallet-pick>
      <div className="flex items-center gap-2.5">
        {target !== 'default' && <ImportBackBtn onClick={onClosePick} />}
        <h3 className="m-0 text-[22px] font-extrabold tracking-tight">Pilih wallet</h3>
      </div>
      <div className="mt-4 overflow-hidden rounded-card bg-[var(--inset)]">
        {walletList.map((a) => {
          const on = a.id === current
          return (
            <button key={a.id} type="button" aria-pressed={on} data-wallet-option={a.id}
                    onClick={() => { onAssign(target, a.id); onClosePick() }} className={SHEET_ROW}>
              <WalletMark name={a.name} kind={a.kind} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-bold leading-tight">{a.name}</span>
                <span className="block text-[13.5px] tabular-nums text-muted">
                  {a.pending ? 'Baru, dibuat saat menyimpan' : rupiah(a.balance)}
                </span>
              </span>
              {on && <Icon name="av-check-circle" size={20} className="shrink-0 text-brand-600" />}
            </button>
          )
        })}
        <button type="button" onClick={() => onOpenNew(target)} className={SHEET_ROW} data-wallet-new>
          <IconTile soft icon="plus" tint="accent" size={40} />
          <span className="min-w-0 flex-1 text-[16px] font-bold">Buat wallet baru</span>
        </button>
      </div>
    </div>
  )
}

export function ImportRowEdit({
  idx, row: r, categories, walletList, otherName, showTime, setShowTime,
  onPatch, onChangeKind, onClose, onExclude, onOpenWalletPick,
}) {
  if (!r) return null
  const w = walletList.find((a) => a.id === r.account_id)
  const plus = r.pair ? r.pair.fromAccountId !== r.account_id : r.kind === 'pemasukan'
  const kindNow = r.pair ? 'transfer' : r.kind
  const kinds = [['pengeluaran', 'Pengeluaran'], ['pemasukan', 'Pemasukan'], ...(r.pair ? [['transfer', 'Transfer']] : [])]
  const cats = kategoriPilihan(categories, r.kind)
  return (
    <div data-row-sheet>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="m-0 min-w-0 truncate text-[22px] font-extrabold tracking-tight">{r.note || '(tanpa keterangan)'}</h3>
        <b className={'shrink-0 text-[22px] tracking-tight tabular-nums ' + (plus ? 'text-pos' : 'text-ink')}>
          {plus ? '+' : '−'}{rupiah(r.amount)}
        </b>
      </div>

      <label className={label}>Jenis</label>
      <SegTabs label="Jenis transaksi" items={kinds.map(([key, text]) => ({ key, label: text }))} value={kindNow}
               onChange={(k) => { if (k !== kindNow) onChangeKind(idx, k) }} itemClass="text-[14px]" />

      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0">
          <label className={label}>Nominal</label>
          <MoneyInput value={String(r.amount)} onChange={(v) => onPatch(idx, { amount: Number(v) || 0 })} />
        </div>
        <div className="min-w-0">
          <label className={label}>Tanggal</label>
          <DateField short value={r.date} onChange={(d) => onPatch(idx, { date: d })} />
        </div>
      </div>

      {/* Jam: terisi dari berkas bila tercetak; boleh dikosongkan. */}
      <div className="mt-3 flex items-center justify-between gap-3">
        <label className="block text-[13px] font-semibold text-muted">Jam</label>
        <div className="flex items-center gap-2">
          {r.time && (
            <button type="button" onClick={() => { onPatch(idx, { time: null }); setShowTime(false) }}
                    className="min-h-11 cursor-pointer text-[13px] font-bold text-neg">
              Hapus jam
            </button>
          )}
          <button type="button" onClick={() => setShowTime((v) => !v)} aria-expanded={showTime}
                  className="min-h-10 cursor-pointer rounded-full bg-[var(--chip)] px-3.5 text-[13px] font-bold text-brand-600">
            {r.time ? timeLabel(r.time) : 'Tanpa jam'}
          </button>
        </div>
      </div>
      {showTime && (
        <div className="rounded-card bg-white px-2 pb-1.5">
          <TimeWheel compact value={timeLabel(r.time) || clock()} onChange={(v) => onPatch(idx, { time: v })} />
          <div className="flex justify-end px-2 pb-1">
            <button type="button" onClick={() => onPatch(idx, { time: clock() })}
                    className="min-h-11 cursor-pointer text-[13px] font-extrabold text-brand-600">
              Sekarang
            </button>
          </div>
        </div>
      )}

      <label className={label}>Wallet</label>
      <button type="button" onClick={() => onOpenWalletPick(idx)} aria-haspopup="dialog" data-row-wallet
              aria-label={`Wallet: ${w?.name ?? 'belum dipilih'}`}
              className={input + ' flex !min-h-12 cursor-pointer items-center gap-3 text-left'}>
        {w ? <WalletMark name={w.name} kind={w.kind} size={32} /> : <IconTile icon="av-wallet" tint="slate" size={34} />}
        <span className={'min-w-0 flex-1 truncate text-[15px] font-bold ' + (w ? 'text-ink' : 'text-muted')}>
          {w ? `${w.name}${w.pending ? ' · baru' : ''}` : 'Pilih wallet'}
        </span>
        <Icon name="chevron-down" size={14} className="shrink-0 text-muted" />
      </button>

      <label className={label}>Keterangan</label>
      <textarea className={input + ' min-h-16 resize-none'} rows={2} value={r.note || ''}
                onChange={(e) => onPatch(idx, { note: e.target.value, categoryGuessed: false, categoryAi: false })} />
      {r.noteAi && r.rawNote && (
        <p className="mb-0 mt-1.5 text-xs text-muted">
          Asli dari bank: {r.rawNote}{' '}
          <button type="button" className="cursor-pointer font-bold text-brand-600 underline"
                  onClick={() => onPatch(idx, { note: r.rawNote, noteAi: false })}>
            Pakai yang asli
          </button>
        </p>
      )}

      <div className={label + ' flex items-center gap-2'}>
        Kategori{r.categoryGuessed && <span className={tagSoft}>ditebak</span>}
      </div>
      {r.pair ? (
        <p className="mb-0 text-xs text-muted">
          Baris ini digabung jadi transfer ke {otherName}. Lepas chip transfer kalau ini transaksi biasa.
        </p>
      ) : cats.length === 0 ? (
        <p className="mb-0 text-xs text-muted">Belum ada kategori {r.kind}.</p>
      ) : (
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Kategori">
          {cats.map((c) => {
            const on = r.category_id === c.id
            return (
              <button key={c.id} type="button" role="radio" aria-checked={on} data-cat={c.id}
                      onClick={() => onPatch(idx, { category_id: on ? '' : c.id, categoryGuessed: false })}
                      className={'inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border-[1.5px] py-0.5 pl-1 pr-3.5 text-[14px] font-bold '
                        + (on ? 'border-brand-500 bg-[var(--chip)] text-brand-600' : 'border-line bg-white text-ink')}>
                <CatTile name={c.name} icon={c.icon} size={28} />{c.name}
              </button>
            )
          })}
        </div>
      )}

      <div className="mt-6 flex flex-col gap-1">
        <button className={pillBtn + ' w-full !min-h-14 !text-[17px]'} onClick={onClose}>Selesai</button>
        {r.include && (
          <button className="min-h-11 cursor-pointer text-[15px] font-extrabold text-neg"
                  onClick={onExclude}>
            Jangan sertakan baris ini
          </button>
        )}
      </div>
    </div>
  )
}
