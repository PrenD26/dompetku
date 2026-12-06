import { BottomSheet } from '../wallet/WalletSheets'
import Icon from '../ui/Icon'
import { FONTS } from '../../lib/view/font'
import { btn } from '../../lib/view/ui'

/* Pilihan font sebagai lembar bawah di Preferensi (dulu sub-halaman sendiri).

   Tiap baris ditulis dengan fontnya sendiri supaya bisa dibandingkan tanpa
   mencoba satu per satu. Memilih langsung memasang font tapi lembar tetap
   terbuka, jadi beberapa font bisa dicoba berurutan; "Selesai" atau ketuk latar
   untuk menutup. Daftar baris menggambar pemisahnya sendiri (pola yang sama
   dengan `Row` di Controls.jsx) karena `Row` tidak menerima gaya font per baris. */
const SEP = '[&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-4 '
  + '[&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 '
  + '[&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line'

/* Satu kelompok baris font (biasa atau skrip). */
function Group({ label, fonts, value, onPick }) {
  return (
    <div>
      <h3 className="mb-2 px-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-muted">{label}</h3>
      <div className="overflow-hidden rounded-card border border-line bg-[var(--inset)]">
        {fonts.map((f) => {
          const on = value === f.key
          return (
            <button key={f.key} type="button" role="radio" aria-checked={on} onClick={() => onPick(f.key)}
                    style={{ fontFamily: f.stack }}
                    className={'relative flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left ' + SEP}>
              <span className="min-w-0 flex-1 truncate text-[17px] font-bold leading-tight">{f.label}</span>
              <span aria-hidden="true" className="shrink-0 text-[22px] font-extrabold leading-none">Aa</span>
              <span aria-hidden="true" className="grid h-5 w-5 shrink-0 place-items-center text-brand-600">
                {on && <Icon name="check" size={16} />}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default function FontSheet({ value, onPick, onClose, closing }) {
  const regular = FONTS.filter((f) => !f.script)
  const scripts = FONTS.filter((f) => f.script)
  return (
    <BottomSheet label="Pilih font" onClose={onClose} closing={closing}>
      <h2 className="m-0 mb-3 text-center text-[18px] font-bold tracking-tight">Pilih font</h2>
      <div role="radiogroup" aria-label="Font aplikasi" className="space-y-4">
        <Group label="Biasa" fonts={regular} value={value} onPick={onPick} />
        <Group label="Skrip" fonts={scripts} value={value} onPick={onPick} />
      </div>
      <button type="button" className={btn + ' mt-4 w-full'} onClick={onClose}>Selesai</button>
    </BottomSheet>
  )
}
