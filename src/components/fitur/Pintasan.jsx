import { KCARD } from '../layout/KelolaHead'
import { ALL } from './fiturData'
import { useFavorit } from './useFavorit'
import { Tile } from './FiturSheet'

/* Kartu Pintasan di Ringkasan: sampai empat fitur favorit dan tombol ke lembar Semua fitur. Favoritnya
   diganti di lembar itu (Ubah favorit). */
export default function Pintasan({ onPick, onAll, tahun }) {
  const [fav] = useFavorit()
  const items = ALL.filter(([key]) => fav.includes(key))
  return (
    <section aria-label="Pintasan" className="mt-4">
      <h2 className="mb-2 mt-0 px-2 text-[13px] font-semibold text-muted">Pintasan</h2>
      {items.length > 0 && (
        <div className={KCARD + ' grid grid-cols-4 gap-2 px-2 py-4'}>
          {items.map((item) => <Tile key={item[0]} item={item} tahun={tahun} onClick={() => onPick(item[0])} />)}
        </div>
      )}
      <button type="button" onClick={onAll}
              className={KCARD + ' mt-3 flex min-h-[52px] w-full cursor-pointer items-center justify-center text-[15px] font-bold text-brand-600'}>
        Semua fitur ({ALL.length})
      </button>
    </section>
  )
}
