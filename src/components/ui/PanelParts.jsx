import { useLayoutEffect, useRef, useState } from 'react'
import { initialsOf, rupiah } from '../../lib/util/format'
import { btn2 } from '../../lib/view/ui'
import { today } from '../../lib/finance/investasi'
import { clock } from '../../lib/util/dates'
import CalendarView from './CalendarView'
import TimeWheel from './TimeWheel'
import Icon, { hasIcon } from './Icon'
import CatArt from './CatArt'
import { hasSeni } from '../../lib/finance/kategoriSeni'
import WalletMark from '../wallet/WalletMark'
import { lockScroll, unlockScroll } from '../../lib/view/scrolllock'
import { useEscape } from '../../lib/util/escape'
import { useExitAnim, useExitRef } from '../../lib/view/panel'
import { useEdgeBounce } from '../../lib/view/edgeBounce'
import { useSheetMotion } from '../../lib/view/useSheetMotion'
import { APP_HEIGHT, liftStyle, useLembarKeyboard } from '../../lib/view/lembarKeyboard'
import { orderByInduk, walletLabel } from '../../lib/finance/walletInduk'

/* Potongan panel layar-penuh yang dipakai lebih dari satu tempat:
   `PanelHead` (bilah judul + tombol kembali), `Sheet` (lembar di atas form),
   dan penanda pilihan (`Tint` + `Monogram`).

   Semuanya murni tampilan tanpa state, jadi memindahkannya ke sini tidak
   mengubah perilaku panel Catat — `AddTransaction.jsx` memakai komponen yang
   sama, dan geometrinya tetap yang sudah diukur (ubin 44 px, lembar
   `max-h-[92%]`, satu layar tanpa scroll). */

/* Sub-judul kecil di atas kelompok pilihan (KATEGORI, PRODUK, TOTAL BELI). */
export const EYEBROW = 'text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-muted'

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
      {hasSeni(icon) ? <CatArt name={icon} size={(iconSize ?? 13) + 2} /> : showIcon ? <Icon name={icon} size={iconSize ?? 13} /> : initialsOf(name)}
    </span>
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
export function Sheet({ title, onClose, children, centered = false, dialog = false, fill = false, above = false, float = false, exitRef = null }) {
  useLayoutEffect(() => {
    lockScroll()
    return unlockScroll
  }, [])
  const panel = useRef(null)
  const scrim = useRef(null)
  const [closing, exit] = useExitAnim(onClose, dialog ? 160 : 300)
  useExitRef(exitRef, exit)
  useEdgeBounce(panel)
  /* Lembar `float`: buka-tutup WAAPI dan tarik pegangan, sama dengan `Modal` (`SheetModal`). */
  const drag = useSheetMotion(panel, scrim, {
    active: float,
    closing,
    onClose: onClose && !closing ? () => exit() : undefined,
  })
  /* `dialog` kartu kecil di tengah: tetap mengikuti area di atas keyboard (`--vv-*`), tidak memakai aturan lembar. */
  const still = useRef(null)
  const room = useRef(null)
  const pin = useLembarKeyboard(dialog ? still : panel, room)
  /* Prioritas 10: lembar pemilih selalu di atas panel yang membukanya, jadi satu
     tekanan Escape menutup lembar ini saja.

   Gerak: backdrop memudar masuk (`anim-fade`) dan lembar naik dari bawah
   (`anim-swipe`, kelas yang sama dengan Modal). Menutup juga beranimasi:
   `useExitAnim` menahan dialog ±300 ms lalu memanggil `onClose`, jadi latar
   memudar dan lembar turun sebelum pemanggil melepasnya.

   `centered` = gaya One UI: pegangan, judul di tengah 18 px, latar `--base`
   (kartu putih di dalamnya), sudut atas 32 px, tanpa tombol X.
   `dialog` = kartu kecil di TENGAH layar, seperti dialog konfirmasi.
   `above` = di atas `Modal` (z 50), untuk pemilih yang dibuka dari dalam modal.
   `fill` = tinggi 94% layar (maks 680 px) + isi flex tanpa gulir. Dipakai lembar
   Tanggal & waktu supaya kalender dan tombol Selesai muat satu layar.

   `float` = gaya lembar Anggaran/Tujuan (termasuk gerak buka-tutup dan tarik untuk menutup): melayang dengan jarak dari tepi, semua sudut
   32 px, latar putih, judul besar di kiri + tombol X. Tingginya tetap saat keyboard
   naik (lihat `lib/view/lembarKeyboard.js`).

   `children` boleh berupa fungsi `(close) => ...`: tombol di dalam lembar memanggil
   `close()` (atau `close(fn)` untuk menjalankan `fn` SETELAH lembar selesai turun)
   supaya pilihan tidak melepas lembar seketika dan animasi tutupnya terpotong. */
  useEscape(exit, { active: !!onClose && !closing, priority: 10 })
  /* `dialog`: kartu di TENGAH layar seperti dialog konfirmasi (bukan lembar
     yang naik dari bawah). `--vv-top`/`--vv-bottom` menjaga kartu tetap di atas
     keyboard saat kolom isian di dalamnya difokus. */
  return (
    <div role="dialog" aria-modal="true" aria-label={title || 'Pilihan'}
         className={'fixed inset-x-0 flex justify-center ' + (above ? 'z-[55] ' : 'z-[45] ')
           + (dialog ? 'items-center scrim-dialog p-5' : 'inset-0 items-end sm:items-center' + (float ? '' : ' scrim-sheet')) + (float ? ' px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]' : '')
           + (closing ? ' pointer-events-none' : '') + (float ? '' : closing ? ' anim-fade-out' : ' anim-fade')}
         style={dialog ? { top: 'var(--vv-top, 0px)', bottom: 'var(--vv-bottom, 0px)' } : { ...APP_HEIGHT, paddingTop: pin?.paddingTop ?? 'calc(max(var(--safe-area-inset-top, env(safe-area-inset-top, 0px)), 24px) + 8px)', ...(pin && { paddingBottom: pin.paddingBottom }) }}>
      {/* Latar gelap lembar `float` memudar di lapisannya sendiri, jadi lembarnya tetap utuh selagi turun. */}
      {float && (
        <>
          <div aria-hidden="true" data-out={closing ? '' : undefined} className="sheet-blur" />
          <div ref={scrim} aria-hidden="true" className="scrim-sheet scrim-split absolute inset-0" />
        </>
      )}
      <button type="button" aria-label="Tutup" onClick={closing ? undefined : () => exit()}
              className="absolute inset-0 touch-none cursor-default" />
      <div ref={panel} style={dialog ? undefined : { ...(float ? { transformOrigin: '50% 100%' } : null), ...liftStyle(pin) }} data-susul-modal={float && !dialog ? '' : undefined}
           className={'relative w-full touch-auto overscroll-contain overlay-flat '
        + (fill ? 'flex h-[94%] max-h-[680px] min-h-0 flex-col overflow-hidden ' : 'overflow-y-auto ')
        + (dialog
          ? (closing ? 'anim-sheet-out ' : 'anim-sheet ')
            + 'surface max-h-full rounded-card border border-line bg-white p-5 sm:max-w-sm'
          : (float ? '' : (closing ? 'anim-swipe-out ' : 'anim-swipe '))
            + 'sm:max-w-md sm:rounded-card '
            + (fill ? '' : float ? 'max-h-full ' : 'max-h-[92%] ')
            + (float
              ? 'hide-scroll surface rounded-[32px] border border-line bg-white px-5 pb-5 pt-2.5'
              : centered
              ? 'hide-scroll rounded-t-[32px] bg-[var(--base)] px-5 pb-[max(1.25rem,calc(env(safe-area-inset-bottom)+0.5rem))] pt-2.5'
              : 'surface rounded-t-3xl border border-line bg-white p-4 pb-[max(1rem,calc(env(safe-area-inset-bottom)+0.5rem))]'))}>
        {float && (
          <>
            <div aria-hidden="true" {...drag}
                 className="relative z-10 -mx-5 -mb-3 -mt-2.5 flex shrink-0 cursor-grab touch-none justify-center pb-3 pt-2.5">
              <span className="h-1.5 w-12 rounded-full bg-muted/40" />
            </div>
            {title && (
              <div className="flex shrink-0 items-center gap-2 pb-3 pt-2">
                <h2 className="m-0 min-w-0 flex-1 truncate text-[22px] font-extrabold">{title}</h2>
                <button type="button" onClick={closing ? undefined : () => exit()} aria-label="Tutup"
                        className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--inset)] text-ink">
                  <Icon name="x" size={16} />
                </button>
              </div>
            )}
          </>
        )}
        {dialog && title && <h2 className="m-0 text-lg font-extrabold">{title}</h2>}
        {!dialog && !float && centered && (
          <>
            <div aria-hidden="true" className="mx-auto h-1 w-9 shrink-0 rounded-full bg-muted/30" />
            {title && <h2 className={'m-0 flex shrink-0 items-center justify-center text-[18px] font-semibold '
              + (fill ? 'h-12' : 'h-14')}>{title}</h2>}
          </>
        )}
        {!dialog && !float && !centered && title && (
          <div className="mb-2 flex items-center justify-between">
            <span className={EYEBROW}>{title}</span>
            <button type="button" onClick={closing ? undefined : () => exit()} aria-label="Tutup"
                    className="grid h-8 w-8 cursor-pointer place-items-center rounded-xl text-muted">
              <Icon name="x" size={14} />
            </button>
          </div>
        )}
        {typeof children === 'function' ? children(exit) : children}
        {!dialog && !fill && <div ref={room} aria-hidden="true" />}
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
   baris membuka lembarnya; bentuknya kolom isian, bukan ubin pilihan. `lead` (opsional) menggantikan
   ikon di ujung kanan, mis. logo wallet. */
export function RowField({ label, value, icon, lead = null, onClick }) {
  return (
    <button type="button" onClick={onClick}
            className="flex min-h-[44px] min-w-0 cursor-pointer items-center gap-1.5 rounded-2xl border border-line bg-white px-3 py-2 text-left">
      <span className="min-w-0 flex-1">
        <span className={EYEBROW + ' block'}>{label}</span>
        <span className="block truncate text-[13px] font-bold text-ink">{value}</span>
      </span>
      {lead ?? <Icon name={icon} size={13} className="shrink-0 text-brand-600" />}
    </button>
  )
}

/* Lembar pemilih wallet. `wallets` boleh saldo yang sudah disesuaikan pemanggil
   (panel ubah catatan mengembalikan efek catatan lama dulu supaya saldo yang
   ditampilkan adalah saldo setelah catatan ini dibatalkan). */
export function WalletSheet({ title = 'Pembayaran', wallets, value, onPick, onClose, exitRef = null }) {
  return (
    <Sheet float title={title} onClose={onClose} exitRef={exitRef}>
      {(close) => (
        <div className="divide-y divide-line overflow-hidden rounded-card bg-[var(--inset)]">
          {orderByInduk(wallets).map((w) => {
            const on = value === w.id
            return (
              <button type="button" key={w.id} aria-pressed={on}
                      onClick={() => { onPick(w.id); close() }}
                      className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left">
                <WalletMark name={w.name} kind={w.kind} size={30} />
                <span className="min-w-0 flex-1">
                  <span className={'block truncate text-[15px] font-semibold ' + (on ? 'text-brand-600' : 'text-ink')}>{walletLabel(w, wallets)}</span>
                  <span className="block text-[12.5px] text-muted">{rupiah(w.balance)}</span>
                </span>
                {on && <Icon name="av-check-circle" size={18} className="shrink-0 text-brand-600" />}
              </button>
            )
          })}
          <button type="button" aria-pressed={value === 'none'}
                  onClick={() => { onPick('none'); close() }}
                  className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left">
            <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full bg-brand-100 text-brand-600">
              <Icon name="av-question" size={13} />
            </span>
            <span className="min-w-0 flex-1 text-[15px] font-semibold text-ink">Tanpa wallet</span>
            {value === 'none' && <Icon name="av-check-circle" size={18} className="shrink-0 text-brand-600" />}
          </button>
        </div>
      )}
    </Sheet>
  )
}

/* Lembar kalender. Bulan yang ditampilkan (`cur`) disimpan DI SINI, bukan di
   form pemanggil — dulu form harus memegang state itu padahal hanya dipakai
   kalender. */
export function DateSheet({ title = 'Tanggal', value, onPick, onClose, exitRef = null }) {
  const [cur, setCur] = useState((value || today()).slice(0, 7) + '-01')
  return (
    <Sheet float title={title} onClose={onClose} exitRef={exitRef}>
      {(close) => (
        <>
          <CalendarView cur={cur} setCur={setCur} selected={value} onPick={(d) => { onPick(d); close() }} />
          <div className="mt-2 flex gap-2">
            <button type="button" className={btn2 + ' min-w-0 flex-1 !text-[13px]'}
                    onClick={() => { onPick(today()); close() }}>
              Hari ini
            </button>
            <button type="button" className={btn2 + ' min-w-0 flex-1 !text-[13px]'}
                    onClick={() => { onPick(new Date(Date.now() - 86400000).toLocaleDateString('en-CA')); close() }}>
              Kemarin
            </button>
          </div>
        </>
      )}
    </Sheet>
  )
}

/* Lembar jam. Beda dari `DateSheet` yang langsung menutup saat tanggal
   diketuk, roda jam melapor terus selama digeser. Jadi nilainya ditahan di sini
   dan baru dikirim saat "Selesai"; "Kosongkan" mengirim string kosong untuk
   catatan yang jamnya memang tidak diisi. */
export function TimeSheet({ title = 'Jam', value, onPick, onClose, exitRef = null }) {
  const [v, setV] = useState(value || clock())
  return (
    <Sheet float title={title} onClose={onClose} exitRef={exitRef}>
      {(close) => (
        <>
          <div className="flex justify-end">
            <button type="button" onClick={() => setV(clock())} className="min-h-9 cursor-pointer text-[13px] font-semibold text-brand-600">Sekarang</button>
          </div>
          <TimeWheel compact value={v} onChange={setV} />
          <div className="mt-2 flex gap-2">
            <button type="button" className={btn2 + ' min-w-0 flex-1 !text-[13px]'}
                    onClick={() => { onPick(''); close() }}>
              Kosongkan
            </button>
            <button type="button" className={btn2 + ' min-w-0 flex-1 !text-[13px]'}
                    onClick={() => { onPick(v); close() }}>
              Selesai
            </button>
          </div>
        </>
      )}
    </Sheet>
  )
}

