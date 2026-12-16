import { useState } from 'react'
import Collapse from '../ui/Collapse'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import { CatTile, KCARD, useEmbedded } from '../layout/KelolaHead'
import { useIsDesktop } from '../layout/OneHeader'

/* Pemisah baris simetris: 16 px dari tepi kiri dan kanan kartu, sama dengan
   `Row` di Controls.jsx (menu Kelola dan Profil). `SEP_ALL` dipasang di baris yang
   pasti punya baris di atasnya (baris pertama kartu tanpa pemisah). */
const SEP_ALL = 'before:absolute before:left-4 before:right-4 before:top-0 before:h-px before:bg-line'

const KINDS = [
  { key: 'pengeluaran', label: 'Pengeluaran' },
  { key: 'pemasukan', label: 'Pemasukan' },
]

/* Penanda kategori: ubin squircle One UI dengan ikonnya, atau inisial bila belum
   punya ikon. Warnanya tetap per nama kategori (sama dengan `CatTile`). */
export function CatMark({ name, icon, size = 40 }) {
  return <CatTile name={name} icon={icon} size={size} />
}

/* Satu bagian per jenis: kategori buatan pengguna (ketuk baris = lembar opsi),
   baris "Tambah kategori", lalu "Kategori bawaan" yang membuka daftar baca-saja
   ke bawah di tempat (tanpa pindah layar). */
function Section({ kind, label, categories, onOpen, onAdd, flush = false }) {
  const [open, setOpen] = useState(false)
  const ofKind = categories.filter((c) => c.kind === kind)
  const mine = ofKind.filter((c) => c.user_id)
  const builtin = ofKind.filter((c) => !c.user_id)
  const panel = `kategori-bawaan-${kind}`

  return (
    <section>
      <div className={'mb-2 flex items-baseline justify-between gap-3 px-2' + (flush ? ' lg:mt-0' : ' mt-6')}>
        <h4 className="m-0 text-[15px] font-semibold text-muted">{label}</h4>
        <span className="text-[14px] text-muted">{mine.length} buatan · {builtin.length} bawaan</span>
      </div>

      <div className={KCARD}>
        <button type="button" data-guide="kategori-tambah" onClick={() => onAdd(kind)}
                className="relative flex min-h-[61px] w-full cursor-pointer items-center gap-3.5 px-4 py-2.5 text-left">
          <IconTile icon="plus" tint="accent" soft size={40} />
          <span className="min-w-0 flex-1 truncate text-[17px] font-bold leading-tight text-brand-600">Tambah kategori</span>
        </button>

        {mine.map((c) => (
          <button key={c.id} type="button" onClick={() => onOpen(c)} aria-label={`Opsi ${c.name}`}
                  className={'relative flex min-h-[61px] w-full cursor-pointer items-center gap-3.5 px-4 py-2.5 text-left ' + SEP_ALL}>
            <CatMark name={c.name} icon={c.icon} />
            <span className="min-w-0 flex-1 truncate text-[17px] font-bold leading-tight">{c.name}</span>
          </button>
        ))}

        {mine.length === 0 && (
          <p className="m-0 px-4 pb-3 pt-1 text-[14.5px] leading-snug text-muted">Belum ada {kind} buatanmu.</p>
        )}

        {builtin.length > 0 && (
          <>
            <button type="button" aria-expanded={open} aria-controls={panel} onClick={() => setOpen((v) => !v)}
                    className={'relative flex min-h-[64px] w-full cursor-pointer items-center gap-3.5 px-4 py-2.5 text-left ' + SEP_ALL}>
              <IconTile icon="lock" tint="slate" size={40} />
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-bold leading-tight">Kategori bawaan</span>
                <span className="block text-[14.5px] text-muted">{builtin.length} kategori · tidak bisa diubah</span>
              </span>
              <Icon name="chevron-down" size={16}
                    className={'shrink-0 text-muted opacity-70 transition-transform duration-300 motion-reduce:transition-none ' + (open ? 'rotate-180' : '')} />
            </button>
            {/* Tinggi 0 → auto lewat `Collapse` (Motion), sama dengan kantong wallet dan
                rincian aset. Isi yang tertutup dilepas dari DOM, jadi tidak bisa difokus. */}
            <Collapse open={open} id={panel}>
              {builtin.map((c) => (
                <div key={c.id} className={'relative flex min-h-[54px] items-center gap-3.5 px-4 py-2 ' + SEP_ALL}>
                  <CatMark name={c.name} icon={c.icon} size={34} />
                  <span className="min-w-0 flex-1 truncate text-[16px] font-semibold leading-tight">{c.name}</span>
                </div>
              ))}
            </Collapse>
          </>
        )}
      </div>
    </section>
  )
}

/* Tab Kategori di Kekayaan: satu halaman berisi bagian Pengeluaran lalu Pemasukan,
   tanpa pemilih jenis. `onAdd(kind)` membuka lembar tambah dengan jenis sudah terkunci. */
export default function CategoryList({ categories, onOpen, onAdd }) {
  const embedded = useEmbedded()
  const isDesktop = useIsDesktop()
  /* Di desktop tertanam (menu Kekayaan): Pengeluaran dan Pemasukan berdampingan dua kolom.
     Panel Kelola biasa tetap satu kolom sampai tata letak panelnya ikut dirapikan. */
  if (embedded && isDesktop) {
    return (
      <div className="mt-4 grid grid-cols-2 items-start gap-5">
        {KINDS.map((k) => (
          <Section key={k.key} kind={k.key} label={k.label} categories={categories} onOpen={onOpen} onAdd={onAdd} flush />
        ))}
      </div>
    )
  }
  return (
    <div className="-mt-2">
      {KINDS.map((k) => (
        <Section key={k.key} kind={k.key} label={k.label} categories={categories} onOpen={onOpen} onAdd={onAdd} />
      ))}
    </div>
  )
}
