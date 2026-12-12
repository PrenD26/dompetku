import { createContext, useContext } from 'react'
import Icon, { hasIcon } from '../ui/Icon'
import { initialsOf } from '../../lib/util/format'
import IconTile, { glyphSize } from '../ui/IconTile'
import OneHeader from './OneHeader'

/* Kepala halaman Kelola: tombol kembali bulat di kiri, tombol "+" bulat di
   kanan (opsional), judul besar di bawahnya. Dipakai semua sub-halaman Kelola
   supaya bentuknya seragam. */
const circle = 'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-[var(--surface)] text-ink'

/* `addTone="chip"`: tombol "+" berlatar aksen lembut dengan ikon beraksen (gaya
   One UI di Wallet & kategori). Bawaannya tetap bulat putih seperti tombol kembali. */
const ADD_TONE = {
  plain: circle,
  chip: 'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border border-transparent bg-[var(--chip)] text-brand-600',
}

/* Penanda "tertanam": halaman Kelola (anggaran, tabungan, wallet, hutang, dst.) yang dipasang LANGSUNG
   di dalam menu Rencana / Kekayaan (HP), bukan di panel layar penuh. Header halaman
   sudah dipegang OneHeader milik Dashboard, jadi `KelolaHead` tidak boleh memasang OneHeader kedua. */
export const EmbedContext = createContext(false)
export const useEmbedded = () => useContext(EmbedContext)

/* Judul yang SEDANG tampil di OneHeader Dashboard. Halaman tertanam yang
   judulnya sama tidak perlu menuliskannya lagi di baris kecil di bawah header;
   judul yang berbeda (mis. form "Ubah tujuan" di dalam "Semua tujuan") tetap
   ditampilkan supaya pengguna tahu lapisan mana yang terbuka. */
export const HeaderTitleContext = createContext(null)

export default function KelolaHead({ title, onBack, onAdd, addLabel = 'Tambah', addTone = 'plain' }) {
  const embedded = useEmbedded()
  const headerTitle = useContext(HeaderTitleContext)
  const add = onAdd
    ? (
      <button type="button" className={ADD_TONE[addTone] ?? circle} onClick={onAdd} aria-label={addLabel}>
        <Icon name="plus" size={16} />
      </button>
    )
    : null
  if (embedded) {
    /* Tertanam: di halaman utama (tanpa `onBack`) judul sudah ada di header, jadi hanya tombol tambah yang
       tersisa, rata kanan. Di layar kedua (form, detail; `onBack` ada) tampil baris kecil: kembali + judul. */
    if (!onBack && !add) return null
    return (
      <div className="mt-4 flex items-center gap-3">
        {onBack && (
          <button type="button" className={circle} onClick={onBack} aria-label="Kembali">
            <Icon name="chevron-left" size={18} />
          </button>
        )}
        <h2 className="m-0 min-w-0 flex-1 truncate text-[20px] font-bold">{onBack && title !== headerTitle ? title : ''}</h2>
        {add}
      </div>
    )
  }
  return <OneHeader title={title} onBack={onBack} right={add} />
}

/* Kartu putih membulat besar + label kecil kapital di atasnya. */
export const KCARD = 'overflow-hidden rounded-card border border-line bg-white'
export const KLABEL = 'mb-2 mt-5 px-2 text-[13px] font-semibold text-muted'

/* Baris dalam kartu One UI: pemisah hairline 16 px dari kiri dan kanan, sama
   dengan `Row` di Controls.jsx. Baris pertama tanpa pemisah. */
const KSEP = '[&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-4 [&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 [&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line'
export const KROW = 'relative flex min-h-[60px] w-full items-center gap-3.5 px-[18px] py-2.5 text-left ' + KSEP

/* Ubin ikon squircle 42 px berwarna tetap (kunci `TINTS`), simbol putih.
   `soft` = tonal, untuk baris data yang berulang (mis. daftar transaksi berulang). */
export function KTile({ icon, tint = 'slate', size = 42, soft = false }) {
  return <IconTile icon={icon} tint={tint} soft={soft} size={size} />
}

/* Ikon kategori gaya One UI: ubin squircle TONAL (latar tint tipis + simbol
   berwarna), bukan solid seperti ikon menu, karena kategori muncul berulang di
   banyak daftar. Warna dipilih dari nama kategori, jadi kategori yang sama
   selalu berwarna sama di semua halaman. Tanpa ikon, tampil inisial. Hijau
   dicadangkan untuk pemasukan. */
const CAT_TINTS = ['orange', 'blue', 'purple', 'teal', 'pink', 'slate']
const catTint = (key = '') => {
  let h = 0
  for (const ch of String(key)) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return CAT_TINTS[h % CAT_TINTS.length]
}
/* `size` = sisi ubin dalam px; `iconSize` (opsional) = ukuran simbol, bawaannya 60% ubin. */
export function CatTile({ name, icon, tint, size = 42, iconSize }) {
  const show = icon && hasIcon(icon)
  return (
    <IconTile soft tint={tint ?? catTint(name)} size={size}
              style={show ? undefined : { fontSize: Math.round(size * 0.31), fontWeight: 800 }}>
      {show ? <Icon name={icon} size={iconSize ?? glyphSize(size)} /> : initialsOf(name)}
    </IconTile>
  )
}
