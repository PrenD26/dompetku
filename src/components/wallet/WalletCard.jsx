import { maskedRupiah, useMasked, WALLET_KIND } from '../../lib/util/format'
import { fitFontSize } from '../../lib/util/fit'
import { cleanAkhir, kartuDesain, kartuGaya, kartuTeks, kartuWarna, maskNomor } from '../../lib/finance/walletKartu'
import { amountLabel } from '../../lib/finance/paylater'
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
   - dompet    : garis anyaman diagonal, tanpa nomor, saldo di kiri bawah;
   - gelombang : pita gelap bergelombang dua nada di atas (chip + contactless + nama), saldo di bawah;
   - pita      : pita diagonal terang, nomor dan keterangan di atas saldo;
   - kaca      : panel kaca dengan garis tepi, nomor di kepala, saldo di dalam panel;
   - pesawat   : latar digelapkan, tiga garis terbang dan siluet pesawat, chip di kanan, saldo di bawah;
   - timbul    : tata letak klasik dengan nomor menonjol (bayangan terang-gelap), kilap diagonal tipis;
   - platinum  : tata letak klasik di atas logam bergores (warna wallet digelapkan);
   - obsidian  : tata letak klasik, latar hampir hitam, garis dan nama berwarna emas;
   - holo      : stiker hologram pelangi di kanan bawah, saldo di kiri (lebar dibatasi);
   - aurora    : tiga pendar warna di atas dasar gelap, saldo di bawah;
   - guilloche : lingkaran halus berpotongan seperti pengaman uang kertas, tata letak klasik;
   - titik     : pola titik memudar ke sudut, saldo di bawah;
   - blok      : lingkaran kuning dan kotak miring di kanan atas, baris nama diberi ruang.
   Desain `monogram` sudah dihapus: wallet yang masih menyimpannya memakai desain otomatis.
   `otomatis` (kosong) memilih klasik untuk bank, minimalis untuk e-wallet, dompet untuk tunai.
   Masa berlaku sengaja tidak ada (aplikasi tidak punya datanya). Warna dan teks dari
   `kartuWarna`/`kartuTeks`. `main` = wallet utama kartu (induk bila berkantong), `sub` = teks kecil di
   atas saldo. Saldo ikut mode sembunyikan angka dan dikecilkan otomatis bila panjang (`fitFontSize`).

   Semua baris teks `truncate`/`min-w-0`, dan wadah saldo selalu punya lebar pasti (blok penuh atau
   `w-*`), tidak pernah selebar isinya: `cqw` di `fitFontSize` butuh lebar wadah yang sudah final. */

/* Hiasan latar ada di `WalletDecor` (dipakai juga oleh sisi grafis dan kartu mini). */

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
  const desain = kartuDesain(main)
  const color = kartuTeks(kartuWarna(main).hex)
  const nomor = maskNomor(main)
  const text = maskedRupiah(amount)
  const kind = main.kind
  /* "Tagihan" untuk paylater, "Saldo" untuk lainnya; angkanya sudah disiapkan pemanggil (`shownAmount`). */
  const amountText = amountLabel(main)

  const logo = (size) => (
    <span className="shrink-0 rounded-xl bg-white p-0.5"><WalletMark name={main.name} kind={kind} size={size} /></span>
  )
  const nameText = (
    <span className="min-w-0 flex-1 truncate text-[15px] font-extrabold uppercase tracking-wide"
          style={desain === 'obsidian' ? { color: '#F2D98A' } : undefined}>{name}</span>
  )
  const subText = sub || WALLET_KIND[kind]
  const balance = (max) => (
    <span className="block whitespace-nowrap font-extrabold leading-tight tracking-tight tabular-nums"
          style={{ fontSize: fitFontSize(text, { max, min: 13 }) }}>{text}</span>
  )
  const smallRow = (left, right) => (
    <div className="flex min-w-0 items-center justify-between gap-2 text-[11px] font-semibold opacity-80">
      <span className="min-w-0 flex-1 truncate">{left}</span>
      {right && <span className="shrink-0 tabular-nums tracking-[.12em]">{right}</span>}
    </div>
  )

  let body
  if (desain === 'minimalis') {
    body = (
      <>
        <div className="flex shrink-0 items-center gap-2">{logo(32)}{nameText}</div>
        <div className="mt-auto min-w-0 [container-type:inline-size]">
          <span className="block text-[10.5px] font-bold uppercase tracking-[.16em] opacity-70">{amountText}</span>
          {balance('30px')}
          <div className="mt-1">{smallRow(subText, nomor)}</div>
        </div>
      </>
    )
  } else if (desain === 'geometris') {
    body = (
      <>
        <div className="flex shrink-0 items-center gap-2.5">{logo(34)}{nameText}
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-[.14em] opacity-75">Kartu</span>
        </div>
        <div className="mt-auto flex min-w-0 items-end justify-between gap-3">
          <div className="min-w-0 flex-1">
            <span className="block truncate text-[12px] font-semibold opacity-85">{subText}</span>
            {nomor && <span className="block truncate text-[12px] tabular-nums tracking-[.14em] opacity-80">{nomor}</span>}
          </div>
          {/* Lebar pasti: `cqw` tidak boleh bergantung pada lebar saldo itu sendiri. */}
          <div className="w-[58%] shrink-0 text-right [container-type:inline-size]">
            <span className="block text-[10px] font-bold uppercase tracking-[.16em] opacity-70">{amountText}</span>
            {balance('26px')}
          </div>
        </div>
      </>
    )
  } else if (desain === 'mewah') {
    body = (
      <>
        <div className="flex shrink-0 flex-col items-center pt-1 text-center">
          {logo(34)}
          <span className="mt-1.5 max-w-full truncate text-[13px] font-extrabold uppercase tracking-[.18em]">{name}</span>
          {nomor && <span className="mt-0.5 max-w-full truncate text-[11px] font-semibold tracking-[.18em] opacity-80">{nomor}</span>}
        </div>
        <div className="mt-auto min-w-0 text-center [container-type:inline-size]">
          <span className="block text-[10px] font-bold uppercase tracking-[.16em] opacity-70">{amountText}</span>
          {balance('26px')}
          <span className="mt-0.5 block truncate text-[11px] font-semibold opacity-80">{subText}</span>
        </div>
      </>
    )
  } else if (desain === 'dompet') {
    body = (
      <>
        <div className="flex shrink-0 items-center gap-2.5">{logo(34)}{nameText}</div>
        <div className="mt-auto min-w-0 [container-type:inline-size]">
          <span className="block truncate text-[12.5px] font-semibold opacity-85">{subText}</span>
          <span className="mt-0.5 block">{balance('28px')}</span>
        </div>
      </>
    )
  } else if (desain === 'gelombang') {
    body = (
      <>
        <div className="flex shrink-0 items-center gap-2.5">
          {gaya === 'bank' ? <><Chip /><Contactless /></> : <Contactless />}
          <span className="ml-auto min-w-0 flex-1 truncate text-right text-[13px] font-bold lowercase tracking-wide opacity-95">{name}</span>
        </div>
        <div className="mt-auto min-w-0 [container-type:inline-size]">
          <span className="block text-[10px] font-bold uppercase tracking-[.18em] opacity-80">{amountText}</span>
          {balance('28px')}
          <div className="mt-0.5">{smallRow(subText, nomor)}</div>
        </div>
      </>
    )
  } else if (desain === 'holo' || desain === 'aurora' || desain === 'titik' || desain === 'blok') {
    body = (
      <>
        <div className={'flex shrink-0 items-center gap-2.5' + (desain === 'blok' ? ' pr-[88px]' : '')}>{logo(34)}{nameText}</div>
        <div className={'mt-auto min-w-0 [container-type:inline-size]' + (desain === 'holo' ? ' w-[72%]' : '')}>
          <span className="block text-[10px] font-bold uppercase tracking-[.18em] opacity-80">{amountText}</span>
          {balance('28px')}
          <div className="mt-0.5">{smallRow(subText, nomor)}</div>
        </div>
      </>
    )
  } else if (desain === 'pesawat') {
    body = (
      <>
        <div className="flex shrink-0 items-center gap-2.5">{logo(34)}{nameText}</div>
        {gaya === 'bank' && <div className="mt-3 flex shrink-0 items-center justify-end gap-3"><Chip /><Contactless /></div>}
        <div className="mt-auto min-w-0 [container-type:inline-size]">
          <span className="block text-[10px] font-bold uppercase tracking-[.18em] opacity-80">{amountText}</span>
          {balance('28px')}
          <div className="mt-0.5">{smallRow(subText, nomor)}</div>
        </div>
      </>
    )
  } else if (desain === 'pita') {
    body = (
      <>
        <div className="flex shrink-0 items-center gap-2.5">{logo(34)}{nameText}</div>
        <div className="mt-auto min-w-0 [container-type:inline-size]">
          {nomor && <span className="block truncate text-[11px] font-semibold tabular-nums tracking-[.16em] opacity-80">{nomor}</span>}
          <span className="mt-1 block truncate text-[10.5px] font-bold uppercase tracking-[.18em] opacity-80">{subText}</span>
          <span className="mt-0.5 block">{balance('26px')}</span>
        </div>
      </>
    )
  } else if (desain === 'kaca') {
    body = (
      <>
        <div className="flex shrink-0 items-center gap-2.5">
          {logo(32)}
          {nameText}
          {nomor && <span className="shrink-0 text-[10.5px] font-semibold tabular-nums tracking-[.12em] opacity-80">{nomor}</span>}
        </div>
        <div className="mt-auto min-w-0 [container-type:inline-size]">
          <div className="rounded-2xl bg-white/15 px-3 py-2">
            <span className="block truncate text-[10px] font-bold uppercase tracking-[.16em] opacity-75">{subText}</span>
            {balance('24px')}
          </div>
        </div>
      </>
    )
  } else {
    body = (
      <>
        <div className="flex shrink-0 items-center gap-2.5">
          {logo(gaya === 'ewallet' ? 40 : 36)}
          {nameText}
          {gaya === 'bank' && <span className="shrink-0 text-[11px] font-bold italic tracking-[.2em] opacity-90">DEBIT</span>}
        </div>
        {gaya === 'bank' && <div className="mt-3 flex shrink-0 items-center gap-3"><Chip /><Contactless /></div>}
        {nomor && <div className="mt-3 truncate text-[18px] font-semibold tabular-nums tracking-[.14em]"
                        style={desain === 'timbul' ? { textShadow: '0 1px 0 rgba(255,255,255,.4), 0 -1px 0 rgba(0,0,0,.45)' } : undefined}
                        aria-label={`4 digit terakhir ${cleanAkhir(main.kartu_akhir)}`}>{nomor}</div>}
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
