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

export default function FontSheet({ value, onPick, onClose, closing }) {
  return (
    <BottomSheet label="Pilih font" onClose={onClose} closing={closing}>
      <h2 className="m-0 mb-3 text-center text-[18px] font-bold tracking-tight">Pilih font</h2>
      <div role="radiogroup" aria-label="Font aplikasi"
           className="overflow-hidden rounded-card border border-line bg-[var(--inset)]">
        {FONTS.map((f) => {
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
      <button type="button" className={btn + ' mt-4 w-full'} onClick={onClose}>Selesai</button>
    </BottomSheet>
  )
}

/* Pratinjau di bawah kedua kontrol geser. Memakai font, ukuran, dan ketebalan yang
   SEDANG aktif (mewarisi dari <html>), jadi langsung terlihat saat digeser. */
export function FontPreview() {
  return (
    <div aria-label="Pratinjau"
         className="relative px-4 pb-4 pt-3 [&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-4 [&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 [&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line">
      <p className="m-0 text-[11px] font-extrabold uppercase tracking-[0.09em] text-muted">Pratinjau</p>
      <p className="mb-0 mt-2 text-[13px] text-muted">Saldo bulan ini</p>
      <p className="m-0 text-[28px] font-extrabold leading-tight tracking-[-0.02em] tabular-nums">Rp 12.450.000</p>
      <p className="mb-0 mt-2 text-[15px] leading-snug">
        Makan siang di warung <span className="font-bold tabular-nums">Rp 38.500</span>.
        Catat sekarang, rapikan nanti.
      </p>
    </div>
  )
}
