import { rupiah } from '../../lib/util/format'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import { KCARD, KROW } from '../layout/KelolaHead'

/* Kartu "Harga naik" di halaman Anggaran: langganan aktif yang tagihannya naik dibanding dua
   tagihan sebelumnya (`hargaNaik`). Ketuk membuka jadwalnya di modal Transaksi berulang. */
export default function NaikHarga({ items = [], onOpen }) {
  if (items.length === 0) return null
  return (
    <>
      <div className="mb-2 mt-5 px-2 text-[13px] font-semibold text-muted">Harga naik</div>
      <div className={KCARD}>
        {items.map((it) => (
          <button key={it.id} type="button" onClick={() => onOpen?.(it.id)} className={KROW + ' cursor-pointer'}>
            <IconTile soft tint="orange" icon="av-repeat" size={40} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15.5px] font-semibold">{it.label}</span>
              <span className="mt-0.5 block truncate text-[12.5px] text-muted">{rupiah(it.from)} jadi {rupiah(it.to)}</span>
            </span>
            <b className="shrink-0 text-[14px] tabular-nums text-neg">+{it.pct}%</b>
            <Icon name="chevron-right" size={16} className="shrink-0 text-muted" />
          </button>
        ))}
      </div>
    </>
  )
}
