import { maskedRingkas, maskedRupiah, useMasked } from '../../lib/util/format'
import WidgetArt from '../ringkasan/WidgetArt'

/* Widget Hutang & piutang di Ringkasan (gaya One UI, docs/redesign-ringkasan.md): dua angka
   (piutang hijau, hutang merah) dan bilah pembagi sebanding nilainya. `split` dari `debtSplit`
   (lib/finance/tile.js); pemanggil tidak menggambar widget ini bila `split.piutangPct` null.

   Setengah baris: dua angka bertumpuk. Widget setengah yang sendirian tampil selebar baris, jadi
   tata letak mengikuti lebar kartunya (container query): lebar = dua angka sejajar.
   Tingginya tetap 184 px (sama dengan Anggaran), jadi pasangan sebaris selalu sama tinggi; isi sengaja
   dipadatkan (garis tinggi eksplisit) supaya muat tanpa memanjangkan kartu. */
function Amount({ label, value, tone }) {
  return (
    <span className="min-w-0">
      <span className="block text-[12px] font-semibold leading-4 text-muted">{label}</span>
      <span className={'block truncate text-[20px] font-extrabold leading-6 tabular-nums ' + tone}>{maskedRingkas(value)}</span>
    </span>
  )
}

export default function DebtTile({ split, onOpen }) {
  useMasked()
  const { piutang, hutang, count, overdue, piutangPct } = split
  const segs = [
    { key: 'piutang', grow: piutangPct, cls: 'bg-pos' },
    { key: 'hutang', grow: 100 - piutangPct, cls: 'bg-neg' },
  ].filter((s) => s.grow > 0)
  const note = overdue > 0 ? `${overdue} jatuh tempo` : `${count} catatan berjalan`
  return (
    <button type="button" onClick={onOpen}
            aria-label={`Hutang dan piutang: piutang ${maskedRupiah(piutang.total)}, hutang ${maskedRupiah(hutang.total)}, ${count} catatan berjalan${overdue > 0 ? `, ${overdue} jatuh tempo` : ''}. Buka hutang dan piutang`}
            className="wgt @container relative flex h-[184px] w-full min-w-0 cursor-pointer flex-col overflow-hidden text-left">
      <WidgetArt name="hutang" size={48} className="absolute right-2.5 top-10 @min-[17rem]:hidden" />
      <span className="text-[13px] font-semibold leading-[18px] text-muted">Hutang &amp; piutang</span>
      <span className="mt-2.5 grid grid-cols-1 gap-1.5 @min-[17rem]:grid-cols-2 @min-[17rem]:gap-4">
        <Amount label="Piutang" value={piutang.total} tone="text-pos" />
        <Amount label="Hutang" value={hutang.total} tone="text-neg" />
      </span>
      <span aria-hidden="true" className="mt-auto flex h-2.5 gap-[3px] overflow-hidden rounded-full">
        {segs.map((s) => (
          <span key={s.key} className={'min-w-[8px] rounded-full ' + s.cls} style={{ flexGrow: s.grow, flexBasis: 0 }} />
        ))}
      </span>
      <span className={'mt-1.5 truncate text-[12.5px] font-medium leading-[18px] ' + (overdue > 0 ? 'font-bold text-neg' : 'text-muted')}>{note}</span>
    </button>
  )
}
