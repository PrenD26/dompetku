import { useEffect, useState } from 'react'
import { initialsOf, rupiah } from '../../lib/util/format'
import { btn2 } from '../../lib/view/ui'
import { today } from '../../lib/finance/investasi'
import CalendarView from './CalendarView'
import Icon, { hasIcon } from './Icon'
import { lockScroll, unlockScroll } from '../../lib/view/scrolllock'
import { useEscape } from '../../lib/util/escape'

/* Potongan panel layar-penuh yang dipakai lebih dari satu tempat:
   `PanelHead` (bilah judul + tombol kembali), `Sheet` (lembar di atas form),
   dan ubin pemilih 44 px (`SheetTile` + `Tint` + `Monogram`).

   Semuanya murni tampilan tanpa state, jadi memindahkannya ke sini tidak
   mengubah perilaku panel Catat — `AddTransaction.jsx` memakai komponen yang
   sama, dan geometrinya tetap yang sudah diukur (ubin 44 px, lembar
   `max-h-[92%]`, satu layar tanpa scroll). */

/* Sub-judul kecil di atas kelompok pilihan (KATEGORI, PRODUK, TOTAL BELI). */
export const EYEBROW = 'text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-muted'

/* Ubin pemilih: baris horizontal (monogram/ikon kiri + nama kanan, dipangkas).
   Tinggi 44 px = batas sentuh nyaman; lebar mengikuti grid 3 kolom pemakainya. */
export const TILE = 'relative flex min-h-[44px] cursor-pointer items-center gap-1.5 overflow-hidden rounded-xl border px-2 py-1.5 text-left'

/* Tint pilihan dipasang sebagai LAPISAN yang selalu ada dan hanya berubah
   `opacity`, bukan `bg-*` pada tombolnya: `button:not(:disabled)` global punya
   `transition: … background-color .15s` dan `:active { scale(.97) }`, jadi
   menukar latar tombol yang SEDANG ditekan memunculkan layer baru + crossfade
   150 ms — terbaca sebagai kedip. */
export const Tint = ({ on }) => (
  <span aria-hidden="true"
        className={'pointer-events-none absolute inset-0 rounded-xl bg-brand-100 '
          + (on ? 'opacity-100' : 'opacity-0')} />
)

export const Monogram = ({ name, on, icon, iconSize, size = 'h-[22px] w-[22px]' }) => {
  const showIcon = icon && hasIcon(icon)
  return (
    <span className={'relative grid shrink-0 place-items-center rounded-full font-extrabold ' + size + ' '
      + (on ? 'bg-white text-brand-600' : 'bg-brand-100 text-brand-600')
      + (showIcon ? '' : ' text-[9.5px]')}>
      {showIcon ? <Icon name={icon} size={iconSize ?? 13} /> : initialsOf(name)}
    </span>
  )
}

/* Satu ubin pemilih. `mono` = inisial monogram, `icon` = ikon Material Symbols,
   `dashed` = baris "tambah …" (tanpa tint), `muted` = warna saat tidak dipilih
   (baris "Tanpa …" di panel Catat). */
export function SheetTile({ onClick, on = false, label, mono, monoIcon, icon, iconSize = 14, dashed = false, muted = false }) {
  const tone = dashed
    ? 'border-dashed border-line bg-white text-brand-600'
    : on
      ? 'border-brand-500 bg-white text-brand-600'
      : 'border-line bg-white ' + (muted ? 'text-muted' : 'text-ink')
  return (
    <button type="button" onClick={onClick} aria-pressed={dashed ? undefined : on}
            className={TILE + ' ' + tone}>
      {!dashed && <Tint on={on} />}
      {mono != null ? <Monogram name={mono} on={on} icon={monoIcon} /> : <Icon name={icon} size={iconSize} className="relative" />}
      <span className="relative min-w-0 flex-1 truncate text-[11px] font-bold">{label}</span>
    </button>
  )
}

export function PanelHead({ title, onBack, backLabel = 'Tutup' }) {
  return (
    <header className="flex items-center gap-2 bg-[var(--base)] px-4 pb-2 pt-[max(0.6rem,env(safe-area-inset-top))]">
      <button type="button" onClick={onBack} aria-label={backLabel}
              className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-2xl border border-line bg-[var(--surface)] text-brand-600">
        <Icon name="chevron-left" size={17} />
      </button>
      <h1 className="m-0 flex-1 truncate text-center text-[16px] font-extrabold tracking-tight">{title}</h1>
      <span aria-hidden="true" className="h-9 w-9 shrink-0" />
    </header>
  )
}

/* Lembar di ATAS form - form tidak pernah di-unmount, jadi nominal, pilihan,
   dan posisi geser tetap apa adanya saat lembar ditutup. Lembar boleh
   menggulir (`max-h-[92%]`); halaman di belakangnya tidak.

   z-[45] menempatkan lembar di atas dock (z-40) tapi di bawah panel penuh
   (z-50). Tanpa itu, saat kartu grafik dirender di alur halaman biasa, dock
   menutupi baris terakhir lembar. Backdrop-nya `touch-none` supaya gestur yang
   mulai di area gelap tidak pernah menggulir halaman, dan `lockScroll`
   (`src/lib/view/scrolllock.js`) menahan roda mouse/scrollbar, termasuk sentuhan di
   iOS yang tidak terpengaruh `overflow: hidden` saja. */
export function Sheet({ title, onClose, children, centered = false }) {
  useEffect(() => {
    lockScroll()
    return unlockScroll
  }, [])
  /* Prioritas 10: lembar pemilih selalu di atas panel yang membukanya, jadi satu
     tekanan Escape menutup lembar ini saja.

   Gerak: backdrop memudar masuk (`anim-fade`) dan lembar naik dari bawah
   (`anim-swipe`, kelas yang sama dengan Modal) — dulu lembar muncul seketika.
   Menutup masih seketika; animasi tutup perlu kerja sama pemanggilnya.

   `centered` = gaya One UI: pegangan, judul di tengah 18 px, latar `--base`
   (kartu putih di dalamnya), sudut atas 32 px, tanpa tombol X. */
  useEscape(onClose, { active: !!onClose, priority: 10 })
  return (
    <div role="dialog" aria-modal="true" aria-label={title || 'Pilihan'}
         className="anim-fade fixed inset-0 z-[45] flex items-end justify-center scrim-sheet sm:items-center">
      <button type="button" aria-label="Tutup" onClick={onClose}
              className="absolute inset-0 touch-none cursor-default" />
      <div className={'anim-swipe relative max-h-[92%] w-full touch-auto overflow-y-auto overscroll-contain overlay-flat sm:max-w-md sm:rounded-card '
        + (centered
          ? 'hide-scroll rounded-t-[32px] bg-[var(--base)] px-5 pb-[max(1.25rem,calc(env(safe-area-inset-bottom)+0.5rem))] pt-2.5'
          : 'surface rounded-t-3xl border border-line bg-white p-4 pb-[max(1rem,calc(env(safe-area-inset-bottom)+0.5rem))]')}>
        {centered && (
          <>
            <div aria-hidden="true" className="mx-auto h-1 w-9 rounded-full bg-muted/30" />
            {title && <h2 className="m-0 flex h-14 items-center justify-center text-[18px] font-semibold">{title}</h2>}
          </>
        )}
        {!centered && title && (
          <div className="mb-2 flex items-center justify-between">
            <span className={EYEBROW}>{title}</span>
            <button type="button" onClick={onClose} aria-label="Tutup"
                    className="grid h-8 w-8 cursor-pointer place-items-center rounded-xl text-muted">
              <Icon name="x" size={14} />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  )
}

/* Label kolom isian panel investasi. `FL` dipakai setelah kolom lain (jarak
   atas), `FL1` untuk kolom pertama di bawah judul bagian (judulnya sudah
   memberi jarak). Dipakai panel tambah/ubah aset dan panel ubah catatan. */
export const FL = 'mb-1.5 mt-4 block text-[13px] font-semibold text-muted'
export const FL1 = 'mb-1.5 block text-[13px] font-semibold text-muted'

/* Format tanggal pendek untuk baris ringkas ("12 Nov 2026"). */
export const dateLabel = (d) =>
  new Date(d + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })

/* Baris ringkas berisi nilai yang sedang dipakai (wallet / tanggal). Mengetuk
   baris membuka lembarnya; bentuknya kolom isian, bukan ubin pilihan. */
export function RowField({ label, value, icon, onClick }) {
  return (
    <button type="button" onClick={onClick}
            className="flex min-h-[44px] min-w-0 cursor-pointer items-center gap-1.5 rounded-2xl border border-line bg-white px-3 py-2 text-left">
      <span className="min-w-0 flex-1">
        <span className={EYEBROW + ' block'}>{label}</span>
        <span className="block truncate text-[13px] font-bold text-ink">{value}</span>
      </span>
      <Icon name={icon} size={13} className="shrink-0 text-brand-600" />
    </button>
  )
}

/* Lembar pemilih wallet. `wallets` boleh saldo yang sudah disesuaikan pemanggil
   (panel ubah catatan mengembalikan efek catatan lama dulu supaya saldo yang
   ditampilkan adalah saldo setelah catatan ini dibatalkan). */
export function WalletSheet({ title = 'Pembayaran', wallets, value, onPick, onClose }) {
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
        {wallets.map((w) => {
          const on = value === w.id
          return (
            <button type="button" key={w.id} aria-pressed={on}
                    onClick={() => onPick(w.id)}
                    className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-2.5 text-left">
              <Monogram name={w.name} on={on} size="h-[26px] w-[26px]" />
              <span className="min-w-0 flex-1">
                <span className={'block truncate text-[13px] font-bold ' + (on ? 'text-brand-600' : 'text-ink')}>{w.name}</span>
                <span className="block text-[10.5px] text-muted">{rupiah(w.balance)}</span>
              </span>
              {on && <Icon name="check" size={14} className="shrink-0 text-brand-600" />}
            </button>
          )
        })}
        <button type="button" aria-pressed={value === 'none'}
                onClick={() => onPick('none')}
                className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-2.5 text-left">
          <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full bg-brand-100 text-brand-600">
            <Icon name="question" size={13} />
          </span>
          <span className="min-w-0 flex-1 text-[13px] font-bold text-ink">Tanpa wallet</span>
          {value === 'none' && <Icon name="check" size={14} className="shrink-0 text-brand-600" />}
        </button>
      </div>
    </Sheet>
  )
}

/* Lembar kalender. Bulan yang ditampilkan (`cur`) disimpan DI SINI, bukan di
   form pemanggil — dulu form harus memegang state itu padahal hanya dipakai
   kalender. */
export function DateSheet({ title = 'Tanggal', value, onPick, onClose }) {
  const [cur, setCur] = useState((value || today()).slice(0, 7) + '-01')
  return (
    <Sheet title={title} onClose={onClose}>
      <CalendarView cur={cur} setCur={setCur} selected={value} onPick={onPick} />
      <div className="mt-2 flex gap-2">
        <button type="button" className={btn2 + ' min-w-0 flex-1 !text-[13px]'}
                onClick={() => onPick(today())}>
          Hari ini
        </button>
        <button type="button" className={btn2 + ' min-w-0 flex-1 !text-[13px]'}
                onClick={() => onPick(new Date(Date.now() - 86400000).toLocaleDateString('en-CA'))}>
          Kemarin
        </button>
      </div>
    </Sheet>
  )
}
