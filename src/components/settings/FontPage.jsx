import { FONTS } from '../../lib/view/font'
import { Section } from '../ui/Controls'
import Icon from '../ui/Icon'

/* Sub-halaman Profil → Preferensi → Font.

   Kartu pratinjau memakai font yang SEDANG aktif (mewarisi dari <html>), jadi
   langsung terlihat bagaimana saldo dan catatan tampil setelah memilih. Tiap
   baris pilihan justru ditulis dengan fontnya sendiri, supaya bisa dibandingkan
   tanpa harus mencoba satu per satu. Daftar baris menggambar pemisahnya sendiri
   (pola yang sama dengan `Row` di Controls.jsx) karena `Row` tidak menerima gaya
   font per baris. */
const SEP = '[&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-4 '
  + '[&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 '
  + '[&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line'

export default function FontPage({ value, onPick }) {
  return (
    <>
      <section aria-label="Pratinjau" className="mt-3 rounded-card border border-line bg-white p-5">
        <p className="m-0 text-[11px] font-extrabold uppercase tracking-[0.09em] text-muted">Pratinjau</p>
        <p className="mb-0 mt-3 text-[13px] text-muted">Saldo bulan ini</p>
        <p className="m-0 text-[32px] font-extrabold leading-tight tracking-[-0.02em] tabular-nums">Rp 12.450.000</p>
        <p className="mb-0 mt-3 text-[15px] leading-snug">
          Makan siang di warung <span className="font-bold tabular-nums">Rp 38.500</span>.
          Catat sekarang, rapikan nanti.
        </p>
      </section>

      <Section label="Pilih font">
        <div role="radiogroup" aria-label="Font aplikasi">
          {FONTS.map((f) => {
            const on = value === f.key
            return (
              <button key={f.key} type="button" role="radio" aria-checked={on} onClick={() => onPick(f.key)}
                      style={{ fontFamily: f.stack }}
                      className={'relative flex min-h-16 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left ' + SEP}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px] font-bold leading-tight">{f.label}</span>
                  <span className="mt-px block text-[13px] leading-snug text-muted">{f.desc}</span>
                </span>
                <span aria-hidden="true" className="shrink-0 text-[22px] font-extrabold leading-none">Aa</span>
                <span aria-hidden="true" className="grid h-5 w-5 shrink-0 place-items-center text-brand-600">
                  {on && <Icon name="check" size={16} />}
                </span>
              </button>
            )
          })}
        </div>
      </Section>

      <p className="mb-0 mt-3 px-2 text-[12px] leading-snug text-muted">
        Font diunduh saat halaman ini dibuka lalu tersimpan untuk dipakai offline.
        “Sistem” tidak mengunduh apa pun dan mengikuti font bawaan HP.
      </p>
    </>
  )
}
