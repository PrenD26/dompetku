import { maskedRupiah, useMasked } from '../../lib/util/format'
import { fitFontSize } from '../../lib/util/fit'
import { cleanAkhir, kartuGaya, kartuTeks, kartuWarna } from '../../lib/finance/walletKartu'
import WalletMark from './WalletMark'

/* Wajah kartu mini untuk grid "Tampilkan semua" (docs/kartu-wallet.md, fase 4). Dipasang di dalam tombol
   `WalletGrid` (yang memberi latar warna, sudut bulat, dan `overflow-hidden`).

   Bukan kartu biasa yang diperkecil (nama 15 px jadi sekitar 7 px dan tidak terbaca): tata letaknya sendiri.
   Kiri atas logo kecil + nama; nomor tersamarkan pendek bila 4 digit terakhir diisi; kiri bawah saldo
   (ikut mode sembunyikan angka, dikecilkan otomatis lewat `fitFontSize`). Wallet berkantong: tulisan kecil
   "N kantong" di atas saldo. Tanpa chip dan label DEBIT (terlalu ramai di ukuran ini). */

export default function WalletCardMini({ main, name, amount, kantong = 0 }) {
  const masked = useMasked()
  const gaya = kartuGaya(main)
  const color = kartuTeks(kartuWarna(main).hex)
  const akhir = gaya === 'tunai' ? '' : cleanAkhir(main.kartu_akhir)
  const text = maskedRupiah(amount)
  return (
    <>
      {gaya === 'tunai' ? (
        <span aria-hidden="true" className="pointer-events-none absolute -inset-3"
              style={{ background: 'repeating-linear-gradient(135deg, rgba(255,255,255,.07) 0 2px, transparent 2px 10px)' }} />
      ) : (
        <span aria-hidden="true" className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-white/10" />
      )}
      <div className="relative flex h-full min-h-0 flex-col" style={{ color }} data-masked={masked || undefined}>
        <div className="flex items-center gap-1.5">
          <span className="shrink-0 rounded-lg bg-white p-px"><WalletMark name={main.name} kind={main.kind} size={24} /></span>
          <span className="min-w-0 flex-1 truncate text-[11px] font-extrabold uppercase tracking-wide">{name}</span>
        </div>
        {akhir && (
          <div aria-hidden="true" className="mt-1.5 truncate text-[10.5px] font-semibold tabular-nums tracking-[.12em] opacity-85">
            {'\u2022\u2022\u2022\u2022'} {akhir}
          </div>
        )}
        <div className="mt-auto min-w-0 [container-type:inline-size]">
          {kantong > 0 && <span className="block truncate text-[10px] font-semibold opacity-85">{kantong} kantong</span>}
          <span className="block whitespace-nowrap font-extrabold leading-tight tracking-tight tabular-nums"
                style={{ fontSize: fitFontSize(text, { max: '15px', min: 10 }) }}>{text}</span>
        </div>
      </div>
    </>
  )
}
