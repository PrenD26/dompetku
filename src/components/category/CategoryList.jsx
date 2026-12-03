import { pillBtn2 } from '../../lib/view/ui'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import KelolaHead, { CatTile, KCARD } from '../layout/KelolaHead'

/* Pemisah baris simetris: 16 px dari tepi kiri dan kanan kartu, sama dengan
   `Row` di Controls.jsx (menu Kelola dan Profil). */
const SEP = '[&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-4 '
  + '[&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 '
  + '[&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line'

const KINDS = [
  { key: 'pengeluaran', label: 'Pengeluaran' },
  { key: 'pemasukan', label: 'Pemasukan' },
]

/* Penanda kategori: ubin squircle One UI dengan ikonnya, atau inisial bila belum
   punya ikon. Warnanya tetap per nama kategori (sama dengan `CatTile`). */
export function CatMark({ name, icon, size = 40 }) {
  return <CatTile name={name} icon={icon} size={size} />
}

/* Tab Kategori di Kelola: chip jenis (Pengeluaran/Pemasukan), satu kartu
   "Buatan saya" (ketuk baris = lembar opsi), dan baris "Kategori bawaan" yang
   membuka daftar baca-saja. */
export default function CategoryList({ categories, kind, onKind, onOpen, onOpenDefaults, onAdd }) {
  const ofKind = categories.filter((c) => c.kind === kind)
  const mine = ofKind.filter((c) => c.user_id)
  const builtin = ofKind.filter((c) => !c.user_id)

  return (
    <div>
      <div role="group" aria-label="Jenis kategori" className="flex flex-wrap gap-2">
        {KINDS.map((k) => {
          const on = kind === k.key
          return (
            <button key={k.key} type="button" aria-pressed={on} onClick={() => onKind(k.key)}
                    className={'inline-flex min-h-10 cursor-pointer items-center rounded-full px-4 text-[15px] font-bold '
                      + (on ? 'bg-[var(--chip)] text-brand-600' : 'bg-white text-ink')}>
              {k.label}
            </button>
          )
        })}
      </div>

      <div className="mb-2 mt-5 flex items-baseline justify-between gap-3 px-2">
        <h4 className="m-0 text-[15px] font-semibold text-muted">Buatan saya</h4>
        <span className="text-[15px] text-muted">{mine.length} kategori</span>
      </div>

      {mine.length > 0 ? (
        <section className={KCARD}>
          {mine.map((c) => (
            <button key={c.id} type="button" onClick={() => onOpen(c)} aria-label={`Opsi ${c.name}`}
                    className={'relative flex min-h-[61px] w-full cursor-pointer items-center gap-3.5 px-4 py-2.5 text-left ' + SEP}>
              <CatMark name={c.name} icon={c.icon} />
              <span className="min-w-0 flex-1 truncate text-[17px] font-bold leading-tight">{c.name}</span>
            </button>
          ))}
        </section>
      ) : (
        <section className={KCARD + ' px-5 py-7 text-center'}>
          <p className="m-0 text-[15px] leading-snug text-muted">
            Belum ada kategori {kind} buatanmu. Tambahkan yang sesuai kebiasaanmu.
          </p>
          <button type="button" onClick={onAdd} className={pillBtn2 + ' mt-4'}>
            <Icon name="plus" size={14} />Tambah kategori
          </button>
        </section>
      )}

      {builtin.length > 0 && (
        <button type="button" onClick={onOpenDefaults}
                className={KCARD + ' mt-3 flex min-h-[64px] w-full cursor-pointer items-center gap-3.5 px-4 py-3 text-left'}>
          <IconTile icon="lock" tint="slate" size={42} />
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-bold leading-tight">Kategori bawaan</span>
            <span className="block text-[14.5px] text-muted">{builtin.length} kategori · tidak bisa diubah</span>
          </span>
          <Icon name="chevron-right" size={16} className="shrink-0 text-muted opacity-70" />
        </button>
      )}
    </div>
  )
}

/* Layar kedua: kategori bawaan untuk jenis yang sedang dipilih. Hanya untuk
   dilihat; semua pengguna memakai daftar yang sama. */
export function DefaultCategories({ categories, kind, onBack }) {
  const list = categories.filter((c) => c.kind === kind && !c.user_id)
  return (
    <div>
      <KelolaHead title="Kategori bawaan" onBack={onBack} />
      <p className="mb-0 mt-2 px-2 text-[14px] leading-snug text-muted">
        {kind === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'} · tersedia untuk semua pengguna dan tidak bisa diubah.
      </p>
      <section className={KCARD + ' mt-4'}>
        {list.map((c) => (
          <div key={c.id} className={'relative flex min-h-[61px] items-center gap-3.5 px-4 py-2.5 ' + SEP}>
            <CatMark name={c.name} icon={c.icon} />
            <span className="min-w-0 flex-1 truncate text-[17px] font-bold leading-tight">{c.name}</span>
          </div>
        ))}
      </section>
    </div>
  )
}
