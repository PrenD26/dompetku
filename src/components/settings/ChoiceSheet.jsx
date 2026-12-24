import { BottomSheet } from '../wallet/WalletSheets'
import Icon from '../ui/Icon'
import OptionCards from './OptionCards'
import { btn } from '../../lib/view/ui'

/* Lembar pilihan tunggal di Preferensi (Animasi, Navigasi): daftar baris bergaya
   One UI, satu terpilih. `action` (opsional) = tombol di bawah daftar, dipakai bila
   pilihan baru berlaku setelah ditekan (Animasi: Terapkan lalu muat ulang).
   Tanpa `action`, pemanggil sendiri yang menutup lembar setelah memilih. Pemisah
   baris digambar oleh barisnya (pola yang sama dengan FontSheet).

   `cards` (opsional) = { previews, cols, descIn }: daftar baris diganti kartu bersisian dengan
   pratinjau gambar (`OptionCards`), dipakai Animasi dan Navigasi supaya perbedaannya terlihat. */
const SEP = '[&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-4 '
  + '[&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 '
  + '[&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line'

export default function ChoiceSheet({ title, options, value, onPick, onClose, closing, note, action, cards, children, icon = 'av-bolt' }) {
  return (
    <BottomSheet label={title} onClose={onClose} closing={closing}>
      <div className="mb-4 flex items-center gap-3 rounded-3xl bg-brand-500/10 p-4">
        <span aria-hidden="true" className="surface grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white text-brand-600">
          <Icon name={icon} size={24} />
        </span>
        <h2 className="m-0 text-[19px] font-bold tracking-tight">{title}</h2>
      </div>
      {cards ? (
        <OptionCards label={title} options={options} value={value} onPick={onPick} {...cards} />
      ) : (
      <div role="radiogroup" aria-label={title} className="overflow-hidden rounded-card border border-line bg-[var(--inset)]">
        {options.map((o) => {
          const on = value === o.key
          return (
            <button key={o.key} type="button" role="radio" aria-checked={on} onClick={() => onPick(o.key)}
                    className={'relative flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left ' + SEP}>
              <span className="min-w-0 flex-1">
                <span className={'block text-[15px] font-semibold ' + (on ? 'text-brand-600' : '')}>{o.label}</span>
                {o.desc && <span className="mt-px block text-[12px] leading-snug text-muted">{o.desc}</span>}
              </span>
              <span aria-hidden="true" className="grid h-5 w-5 shrink-0 place-items-center text-brand-600">
                {on && <Icon name="check" size={18} />}
              </span>
            </button>
          )
        })}
      </div>
      )}
      {children}
      {note && <p className="mx-2 mb-0 mt-3 text-[12px] leading-snug text-muted">{note}</p>}
      {action && (
        <button type="button" className={btn + ' mt-4 w-full'} disabled={action.disabled} onClick={action.onClick}>{action.label}</button>
      )}
    </BottomSheet>
  )
}
