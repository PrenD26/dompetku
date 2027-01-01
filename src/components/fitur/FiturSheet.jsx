import { useState } from 'react'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import { ALL, GROUPS, MAX_FAV, labelOf } from './fiturData'
import { useFavorit } from './useFavorit'

/* Tile Kategori membawa penanda Guide `data-guide="fitur-kategori"` (topik "Membuat kategori"). */
export function Tile({ item, tahun, onClick, selected }) {
  const [key, label, icon, tint] = item
  return (
    <button type="button" onClick={onClick} aria-pressed={selected} data-guide={key === 'kategori' ? 'fitur-kategori' : undefined}
            className="relative flex min-h-[88px] min-w-0 cursor-pointer flex-col items-center gap-1.5 text-center">
      <IconTile soft tint={tint} icon={icon} size={52} />
      {selected && (
        <span className="absolute right-1 top-0 grid h-5 w-5 place-items-center rounded-full bg-brand-500 text-white">
          <Icon name="check" size={11} />
        </span>
      )}
      <span className="text-[12px] font-semibold leading-tight">{labelOf(key, label, tahun)}</span>
    </button>
  )
}

/* Isi lembar "Semua fitur" (dibuka dari tombol kotak-kotak di kolom Cari, kartu Pintasan, atau sidebar laptop).
   Dikelompokkan dan bisa dicari. Mode Ubah: ketuk fitur untuk memasang atau melepas dari Pintasan. */
export default function FiturSheet({ onPick, onClose, tahun }) {
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState(false)
  const [fav, saveFav] = useFavorit()
  const toggle = (key) => {
    saveFav(fav.includes(key) ? fav.filter((k) => k !== key) : fav.length < MAX_FAV ? [...fav, key] : fav)
  }
  const needle = q.trim().toLowerCase()
  const groups = GROUPS
    .map(([title, items]) => [title, items.filter(([key, label]) => labelOf(key, label, tahun).toLowerCase().includes(needle))])
    .filter(([, items]) => items.length > 0)
  return (
    <div className="pb-2">
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 text-[20px] font-extrabold">Semua fitur</h2>
        <div className="flex gap-1">
          <button type="button" onClick={() => setEdit(!edit)} className="min-h-11 cursor-pointer px-3 text-[14px] font-bold text-brand-600">
            {edit ? 'Selesai' : 'Ubah favorit'}
          </button>
          <button type="button" onClick={onClose} aria-label="Tutup" className="grid h-11 w-11 cursor-pointer place-items-center text-muted">
            <Icon name="x" size={16} />
          </button>
        </div>
      </div>
      {edit && <p className="m-0 mt-1 text-[13px] text-muted">Pilih sampai {MAX_FAV} fitur untuk Pintasan. Terpilih {fav.length}.</p>}
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari fitur" aria-label="Cari fitur"
             className="mt-3 h-12 w-full rounded-full border border-line bg-[var(--field)] px-4 text-[15px]" />
      {groups.map(([title, items]) => (
        <section key={title}>
          <h3 className="mb-3 mt-5 text-[13px] font-semibold text-muted">{title}</h3>
          <div className="grid grid-cols-4 gap-x-2 gap-y-3">
            {items.map((item) => (
              <Tile key={item[0]} item={item} tahun={tahun} selected={edit ? fav.includes(item[0]) : undefined}
                    onClick={() => (edit ? toggle(item[0]) : onPick(item[0]))} />
            ))}
          </div>
        </section>
      ))}
      {groups.length === 0 && <p className="mt-6 text-center text-sm text-muted">Tidak ada fitur yang cocok.</p>}
      <p className="sr-only">{ALL.length} fitur</p>
    </div>
  )
}
