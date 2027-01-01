import { useState } from 'react'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import { KCARD } from '../layout/KelolaHead'

/* Alat di halaman Anggaran: empat alat favorit di halaman, sisanya di lembar "Semua alat" yang
   dikelompokkan dan bisa dicari. Favorit disimpan di perangkat (`avara:alat-favorit`).
   Pengingat notifikasi ada di Pengaturan > Notifikasi. */
const GROUPS = [
  ['Pantau', [
    ['arus', 'Arus ke depan', 'trend', 'green'],
    ['sehat', 'Cek kesehatan', 'av-check-circle', 'green'],
    ['rekap', 'Rekap siklus', 'chart', 'orange'],
    ['harga', 'Harga barang', 'receipt', 'blue'],
  ]],
  ['Rencanakan', [
    ['target', 'Target', 'trend', 'purple'],
    ['ingin', 'Daftar keinginan', 'av-tag', 'blue'],
    ['beli', 'Aman beli ini?', 'av-lightbulb', 'green'],
    ['proyeksi', 'Simulasi', 'av-calc', 'blue'],
    ['perjalanan', 'Perjalanan', 'trend', 'blue'],
  ]],
  ['Kelola', [
    ['berulang', 'Tagihan berulang', 'receipt', 'orange'],
    ['kategori', 'Kategori', 'av-shapes', 'purple'],
    ['cocok', 'Cocokkan saldo', 'av-check-circle', 'teal'],
    ['label', 'Label acara', 'tag', 'purple'],
    ['zakat', 'Zakat & sedekah', 'av-cash', 'green'],
  ]],
]
const ALL = GROUPS.flatMap(([, items]) => items)
const DEFAULT_FAV = ['arus', 'berulang', 'sehat', 'cocok']
const FAV_KEY = 'avara:alat-favorit'
const MAX_FAV = 4

const readFav = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(FAV_KEY))
    if (Array.isArray(saved)) return saved.filter((k) => ALL.some(([key]) => key === k)).slice(0, MAX_FAV)
  } catch { /* penyimpanan diblokir atau isinya rusak: pakai bawaan */ }
  return DEFAULT_FAV
}

const labelOf = (key, label, tahun) => (key === 'target' ? `Target ${tahun}` : label)

function Tile({ item, tahun, onClick, selected }) {
  const [key, label, icon, tint] = item
  return (
    <button type="button" onClick={onClick} aria-pressed={selected}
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

/* Kartu di halaman Anggaran. `onPick(key)` menjalankan alat, `onAll()` membuka lembar semua alat. */
export default function FiturRows({ onPick, onAll, tahun }) {
  const fav = readFav()
  return (
    <>
      <h2 className="mb-2 mt-5 px-2 text-[13px] font-semibold text-muted">Alat favorit</h2>
      {fav.length > 0 && (
        <div className={KCARD + ' grid grid-cols-4 gap-2 px-2 py-4'}>
          {ALL.filter(([key]) => fav.includes(key)).map((item) => (
            <Tile key={item[0]} item={item} tahun={tahun} onClick={() => onPick(item[0])} />
          ))}
        </div>
      )}
      <button type="button" onClick={onAll} data-guide="alat-semua"
              className={KCARD + ' mt-3 flex min-h-[52px] w-full cursor-pointer items-center justify-center text-[15px] font-bold text-brand-600'}>
        Semua alat ({ALL.length})
      </button>
    </>
  )
}

/* Isi lembar "Semua alat". Mode Ubah: ketuk alat untuk memasang atau melepas dari favorit. */
export function SemuaAlat({ onPick, onClose, tahun }) {
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState(false)
  const [fav, setFav] = useState(readFav)
  const toggle = (key) => {
    const next = fav.includes(key) ? fav.filter((k) => k !== key) : fav.length < MAX_FAV ? [...fav, key] : fav
    setFav(next)
    try { localStorage.setItem(FAV_KEY, JSON.stringify(next)) } catch { /* favorit hanya berlaku sementara */ }
  }
  const needle = q.trim().toLowerCase()
  const groups = GROUPS
    .map(([title, items]) => [title, items.filter(([key, label]) => labelOf(key, label, tahun).toLowerCase().includes(needle))])
    .filter(([, items]) => items.length > 0)
  return (
    <div className="pb-2">
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 text-[20px] font-extrabold">Semua alat</h2>
        <div className="flex gap-1">
          <button type="button" onClick={() => setEdit(!edit)} className="min-h-11 cursor-pointer px-3 text-[14px] font-bold text-brand-600">
            {edit ? 'Selesai' : 'Ubah favorit'}
          </button>
          <button type="button" onClick={onClose} aria-label="Tutup" className="grid h-11 w-11 cursor-pointer place-items-center text-muted">
            <Icon name="x" size={16} />
          </button>
        </div>
      </div>
      {edit && <p className="m-0 mt-1 text-[13px] text-muted">Pilih sampai {MAX_FAV} alat. Terpilih {fav.length}.</p>}
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari alat" aria-label="Cari alat"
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
      {groups.length === 0 && <p className="mt-6 text-center text-sm text-muted">Tidak ada alat yang cocok.</p>}
    </div>
  )
}
