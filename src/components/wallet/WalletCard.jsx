import { maskedRupiah, useMasked, WALLET_KIND } from '../../lib/util/format'
import { fitFontSize } from '../../lib/util/fit'
import { cleanAkhir, kartuGaya, kartuTeks, kartuWarna, maskNomor } from '../../lib/finance/walletKartu'
import WalletMark from './WalletMark'

/* Wajah depan kartu wallet bergaya kartu debit (docs/kartu-wallet.md, fase 2). Dipasang di dalam sisi depan
   `WalletStack` (yang memberi latar warna, sudut bulat, dan `overflow-hidden`).

   Tiga gaya menurut jenis wallet (`kartuGaya`):
   - bank    : logo + nama, label DEBIT, chip emas dan ikon contactless, nomor tersamarkan bila 4 digit terakhir
               diisi, lalu saldo di kiri bawah;
   - ewallet : kartu digital polos: logo besar + nama, nomor (4 digit HP) bila diisi, tanpa chip;
   - tunai   : kartu dompet: garis-garis halus sebagai pengganti pendar, tanpa nomor.
   Masa berlaku sengaja tidak ada (aplikasi tidak punya datanya). Warna dan teks dari `kartuWarna`/`kartuTeks`.
   `main` = wallet utama kartu (induk bila berkantong), `sub` = teks kecil di atas saldo. Saldo ikut mode
   sembunyikan angka dan dikecilkan otomatis bila panjang (`fitFontSize`). */

/** Warna latar kartu sebuah wallet (#RRGGBB); dipakai `WalletCards` sebagai `tone` kartu. */
export const kartuTone = (main) => kartuWarna(main).hex

function Chip() {
  return (
    <span aria-hidden="true" className="relative block h-8 w-[42px] shrink-0 overflow-hidden rounded-[7px]"
          style={{ background: 'linear-gradient(135deg,#f2d98a,#c9a24a)' }}>
      <span className="absolute inset-x-0 top-1/2 h-px bg-black/25" />
      <span className="absolute inset-y-0 left-[40%] w-px bg-black/25" />
    </span>
  )
}

function Contactless() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M8 7c2 3 2 7 0 10" /><path d="M12 5c3 4.5 3 9.5 0 14" /><path d="M16 3c4 6 4 12 0 18" />
    </svg>
  )
}

export default function WalletCard({ main, name, amount, sub }) {
  const masked = useMasked()
  const gaya = kartuGaya(main)
  const color = kartuTeks(kartuWarna(main).hex)
  const nomor = maskNomor(main)
  const text = maskedRupiah(amount)
  const kind = main.kind
  return (
    <>
      {gaya === 'tunai' ? (
        <span aria-hidden="true" className="pointer-events-none absolute -inset-5"
              style={{ background: 'repeating-linear-gradient(135deg, rgba(255,255,255,.07) 0 2px, transparent 2px 14px)' }} />
      ) : (
        <>
          <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-white/10" />
          <span aria-hidden="true" className="pointer-events-none absolute -bottom-32 -right-6 h-60 w-60 rounded-full bg-white/[.07]" />
        </>
      )}
      <div className="relative flex min-h-0 flex-1 flex-col" style={{ color }} data-masked={masked || undefined}>
        <div className="flex items-center gap-2.5">
          <span className="rounded-xl bg-white p-0.5"><WalletMark name={main.name} kind={kind} size={gaya === 'ewallet' ? 40 : 36} /></span>
          <span className="min-w-0 flex-1 truncate text-[15px] font-extrabold uppercase tracking-wide">{name}</span>
          {gaya === 'bank' && <span className="shrink-0 text-[11px] font-bold italic tracking-[.2em] opacity-90">DEBIT</span>}
        </div>
        {gaya === 'bank' && (
          <div className="mt-3 flex items-center gap-3"><Chip /><Contactless /></div>
        )}
        {nomor && (
          <div className="mt-3 truncate text-[18px] font-semibold tabular-nums tracking-[.14em]"
               aria-label={`4 digit terakhir ${cleanAkhir(main.kartu_akhir)}`}>{nomor}</div>
        )}
        <div className="mt-auto min-w-0 [container-type:inline-size]">
          <span className="block truncate text-[12.5px] font-semibold opacity-85">{sub || WALLET_KIND[kind]}</span>
          <span className="mt-0.5 block whitespace-nowrap font-extrabold leading-tight tracking-tight tabular-nums"
                style={{ fontSize: fitFontSize(text, { max: '28px', min: 16 }) }}>{text}</span>
        </div>
      </div>
    </>
  )
}
