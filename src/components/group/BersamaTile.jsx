import { initialsOf, maskedRingkas, maskedRupiah, useMasked } from '../../lib/util/format'
import { shareSplit } from '../../lib/finance/tile'
import WidgetArt from '../ringkasan/WidgetArt'

/* Widget Tabungan bersama di Ringkasan (gaya One UI, docs/redesign-ringkasan.md).

   Ringkasan hanya memuat transaksi tabungan bersama milik pengguna (tanpa nama atau foto anggota),
   dan fase ini tidak menambah query. Jadi avatarnya: inisial pengguna sendiri, ditambah satu
   lingkaran "+n" bila ia ikut lebih dari satu tabungan. Foto dan anggota lain menyusul lewat
   pembaruan menu Bersama.

   `parts` = bagian pengguna per tabungan (sudah disaring > 0). Bilah tipis = komposisi bagian itu per
   tabungan, jadi hanya digambar bila ada dua tabungan atau lebih (satu segmen penuh tidak berarti apa-apa).

   Setengah baris: avatar di atas, jumlah di bawah. Setengah yang sendirian tampil selebar baris:
   avatar di kiri, jumlah di kanan (container query). */
const AV = 'grid h-10 w-10 shrink-0 place-items-center rounded-full border-[3px] border-[var(--surface)] text-[14px] font-bold'
const OPACITY = [1, 0.6, 0.35, 0.2]

export default function BersamaTile({ total, parts = [], name = '', onOpen }) {
  useMasked()
  const n = parts.length
  const segs = n >= 2 ? shareSplit(parts) : []
  const initial = initialsOf(name).slice(0, 1) || '?'
  return (
    <button type="button" onClick={onOpen}
            aria-label={`Tabungan bersama: bagianmu ${maskedRupiah(total)} di ${n} tabungan. Buka tabungan bersama`}
            className="wgt @container relative flex h-[184px] w-full min-w-0 cursor-pointer flex-col text-left">
      <WidgetArt name="bersama" size={50} className="absolute right-3 top-9 @min-[17rem]:hidden" />
      <span className="text-[13px] font-semibold text-muted">Tabungan bersama</span>
      <span className="mt-3.5 flex flex-1 flex-col @min-[17rem]:flex-row @min-[17rem]:items-center @min-[17rem]:justify-between @min-[17rem]:gap-4">
        <span aria-hidden="true" className="flex">
          <span className={AV + ' z-[1] bg-[var(--wgt-tint)] text-[var(--wgt-ink)]'}>{initial}</span>
          {n > 1 && <span className={AV + ' -ml-3 bg-[var(--chip)] text-muted'}>+{n - 1}</span>}
        </span>
        <span className="mt-auto min-w-0 @min-[17rem]:mt-0 @min-[17rem]:text-right">
          <span className="block truncate text-[12px] font-semibold text-muted">Bagianmu di {n} tabungan</span>
          <span className="block truncate text-[20px] font-extrabold tabular-nums">{maskedRingkas(total)}</span>
        </span>
      </span>
      {segs.length > 0 && (
        <span aria-hidden="true" className="mt-2 flex h-2 gap-[3px] overflow-hidden rounded-full">
          {segs.map((pct, i) => (
            <span key={i} className="rounded-full bg-[var(--wgt-bar-on)]" style={{ flexGrow: pct, flexBasis: 0, opacity: OPACITY[i % OPACITY.length], minWidth: 6 }} />
          ))}
        </span>
      )}
    </button>
  )
}
