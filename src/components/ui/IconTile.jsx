import Icon from './Icon'
import { TINTS } from '../../lib/view/tints'
import { SQUIRCLE_CLIP } from '../../lib/view/squircle'

/* Ubin ikon gaya One UI: bentuk squircle, warna kalem. Bentuk, garis tepi, dan
   warna diatur kelas `oui-*` di index.css; komponen ini hanya menentukan ukuran.

   Dua gaya:
   - solid (bawaan): latar warna flat + simbol putih. Untuk ikon menu/fitur.
   - `soft`: latar tint tipis + simbol berwarna (tonal). Untuk ikon yang muncul
     berulang dalam daftar (riwayat transaksi, kategori) supaya tidak ramai.

   Simbol memenuhi ~60% sisi ubin (kotak ikon Material punya ruang kosong, jadi
   goresan yang tampak ~50%, sama dengan contoh One UI).
   `tint` = kunci `TINTS`, atau `null` untuk ubin netral (isi warnanya lewat className).
   `children` menggantikan ikon (mis. inisial). `emoji` menggantikan ikon dengan
   emoji (ikon kategori); ukurannya ~52% sisi ubin, tetap di dalam wadah berwarna. */
export const glyphSize = (size) => Math.round(size * 0.6)

export default function IconTile({ icon, tint = 'slate', soft = false, size = 42, glyph, emoji, className = '', style, children, ...rest }) {
  return (
    <span aria-hidden="true" {...rest}
          className={'oui-tile ' + (tint === null ? '' : (TINTS[tint] ?? TINTS.slate)) + (soft ? ' oui-soft' : '') + (className ? ' ' + className : '')}
          style={{ width: size, height: size, ...style }}>
      {children ?? (emoji
        ? <span className="oui-emoji" style={{ fontSize: Math.round(size * 0.52) }}>{emoji}</span>
        : <Icon name={icon} size={glyph ?? glyphSize(size)} />)}
    </span>
  )
}

/* Dipasang SEKALI di main.jsx. `clip-path: url(#oui-squircle)` di index.css
   merujuk ke sini; tanpa ini ubin tampil sebagai persegi biasa. Lebar/tinggi 0
   (bukan display:none) karena Chrome mengabaikan clipPath di SVG yang tak
   dirender. */
export function SquircleDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false"
         style={{ position: 'absolute', pointerEvents: 'none' }}>
      <defs>
        <clipPath id="oui-squircle" clipPathUnits="objectBoundingBox">
          <path d={SQUIRCLE_CLIP} />
        </clipPath>
      </defs>
    </svg>
  )
}
