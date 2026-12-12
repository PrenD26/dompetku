import { maskedRupiah, useMasked, WALLET_KIND } from '../../lib/util/format'
import { fitFontSize } from '../../lib/util/fit'
import { cleanAkhir, kartuDesain, kartuGaya, kartuTeks, kartuWarna, maskNomor } from '../../lib/finance/walletKartu'
import WalletMark from './WalletMark'
import WalletDecor from './WalletDecor'

/* Wajah depan kartu wallet (docs/kartu-wallet.md, fase 2). Dipasang di dalam sisi depan `WalletStack`
   (yang memberi latar warna, sudut bulat, dan `overflow-hidden`).

   Desain dipilih per wallet (`kartuDesain`), bukan per warna:
   - klasik    : kartu debit: logo + nama, label DEBIT, chip emas dan contactless, nomor tersamarkan
                 bila 4 digit terakhir diisi, lalu saldo di kiri bawah;
   - minimalis : tanpa chip, satu pendar lembut, saldo besar dan nomor kecil di bawah;
   - geometris : bentuk tebal (lingkaran + kotak miring), saldo rata kanan;
   - mewah     : garis tepi ganda, isi rata tengah, saldo di tengah bawah;
   - dompet    : garis anyaman diagonal, tanpa nomor, saldo di kiri bawah.
   `otomatis` (kosong) memilih klasik untuk bank, minimalis untuk e-wallet, dompet untuk tunai.
   Masa berlaku sengaja tidak ada (aplikasi tidak punya datanya). Warna dan teks dari
   `kartuWarna`/`kartuTeks`. `main` = wallet utama kartu (induk bila berkantong), `sub` = teks kecil di
   atas saldo. Saldo ikut mode sembunyikan angka dan dikecilkan otomatis bila panjang (`fitFontSize`). */

/* Hiasan latar ada di `WalletDecor` (dipakai juga oleh sisi grafik dan kartu mini). */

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

/* Hiasan latar ada di `WalletDecor` (dipakai juga oleh sisi grafik dan kartu mini). */

export default function WalletCard({ main, name, amount, sub }) {
  const masked = useMasked()
  const gaya = kartuGaya(main)
  const desain = kartuDesain(main)
  const color = kartuTeks(kartuWarna(main).hex)
  const nomor = maskNomor(main)
  const text = maskedRupiah(amount)
  const kind = main.kind

  const logo = (size) => (
    <span className="shrink-0 rounded-xl bg-white p-0.5"><WalletMark name={main.name} kind={kind} size={size} /></span>
  )
  const nameText = (
    <span className="min-w-0 flex-1 truncate text-[15px] font-extrabold uppercase tracking-wide">{name}</span>
  )
  const number = (className) => (
    <div className={className} aria-label={`4 digit terakhir ${cleanAkhir(main.kartu_akhir)}`}>{nomor}</div>
  )
  const subText = sub || WALLET_KIND[kind]
  const balance = (max) => (
    <span className="block whitespace-nowrap font-extrabold leading-tight tracking-tight tabular-nums"
          style={{ fontSize: fitFontSize(text, { max, min: 16 }) }}>{text}</span>
  )

  let body
  if (desain === 'minimalis') {
    body = (
      <>
        <div className="flex items-center gap-2">{logo(32)}{nameText}</div>
        <div className="mt-auto min-w-0 [container-type:inline-size]">
          <span className="block text-[10.5px] font-bold uppercase tracking-[.16em] opacity-70">Saldo</span>
          {balance('30px')}
          <div className="mt-1 flex items-center justify-between gap-2 text-[11.5px] font-semibold opacity-80">
            <span className="truncate">{subText}</span>
            {nomor && <span className="shrink-0 tabular-nums tracking-[.12em]">{nomor}</span>}
          </div>
        </div>
      </>
    )
  } else if (desain === 'geometris') {
    body = (
      <>
        <div className="flex items-center gap-2.5">{logo(34)}{nameText}
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-[.14em] opacity-75">Kartu</span>
        </div>
        <div className="mt-auto flex min-w-0 items-end justify-between gap-3">
          <div className="min-w-0">
            <span className="block truncate text-[12px] font-semibold opacity-85">{subText}</span>
            {nomor && <span className="block truncate text-[12px] tabular-nums tracking-[.14em] opacity-80">{nomor}</span>}
          </div>
          <div className="shrink-0 text-right [container-type:inline-size]">
            <span className="block text-[10px] font-bold uppercase tracking-[.16em] opacity-70">Saldo</span>
            {balance('26px')}
          </div>
        </div>
      </>
    )
  } else if (desain === 'mewah') {
    body = (
      <>
        <div className="flex flex-col items-center pt-1 text-center">
          {logo(34)}
          <span className="mt-1.5 max-w-full truncate text-[13px] font-extrabold uppercase tracking-[.18em]">{name}</span>
          {nomor && <span className="mt-0.5 text-[11px] font-semibold tracking-[.18em] opacity-80">{nomor}</span>}
        </div>
        <div className="mt-auto text-center [container-type:inline-size]">
          <span className="block text-[10px] font-bold uppercase tracking-[.16em] opacity-70">Saldo</span>
          {balance('26px')}
          <span className="mt-0.5 block truncate text-[11px] font-semibold opacity-80">{subText}</span>
        </div>
      </>
    )
  } else if (desain === 'dompet') {
    body = (
      <>
        <div className="flex items-center gap-2.5">{logo(34)}{nameText}</div>
        <div className="mt-auto min-w-0 [container-type:inline-size]">
          <span className="block truncate text-[12.5px] font-semibold opacity-85">{subText}</span>
          <span className="mt-0.5 block">{balance('28px')}</span>
        </div>
      </>
    )
  } else {
    body = (
      <>
        <div className="flex items-center gap-2.5">
          {logo(gaya === 'ewallet' ? 40 : 36)}
          {nameText}
          {gaya === 'bank' && <span className="shrink-0 text-[11px] font-bold italic tracking-[.2em] opacity-90">DEBIT</span>}
        </div>
        {gaya === 'bank' && <div className="mt-3 flex items-center gap-3"><Chip /><Contactless /></div>}
        {nomor && number('mt-3 truncate text-[18px] font-semibold tabular-nums tracking-[.14em]')}
        <div className="mt-auto min-w-0 [container-type:inline-size]">
          <span className="block truncate text-[12.5px] font-semibold opacity-85">{subText}</span>
          <span className="mt-0.5 block">{balance('28px')}</span>
        </div>
      </>
    )
  }

  return (
    <>
      <WalletDecor desain={desain} gaya={gaya} />
      <div className="relative flex min-h-0 flex-1 flex-col" style={{ color }} data-masked={masked || undefined}>
        {body}
      </div>
    </>
  )
}
