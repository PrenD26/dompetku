import { useMemo, useState } from 'react'
import { hariIni, menganggur, pemakaian, terakhirLabel } from '../../lib/finance/kategoriPakai'
import { kelompokkan, totalBulan } from '../../lib/finance/kategoriGrup'
import { rupiah } from '../../lib/util/format'
import Collapse from '../ui/Collapse'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import { CatTile, KCARD } from '../layout/KelolaHead'
import KelolaHead from '../layout/KelolaHead'
import { useIsDesktop } from '../layout/OneHeader'
import { pillBtn2 } from '../../lib/view/ui'
import { kategoriPilihan } from '../../lib/finance/kategoriSistem'

/* Pemisah baris simetris: 16 px dari tepi kiri dan kanan kartu, sama dengan
   `Row` di Controls.jsx (menu Kelola dan Profil). `SEP_ALL` dipasang di baris yang
   pasti punya baris di atasnya (baris pertama kartu tanpa pemisah). */
const SEP_ALL = 'before:absolute before:left-4 before:right-4 before:top-0 before:h-px before:bg-line'

/* Penanda baris arsip: simetris 16 px, tidak pada baris pertama. */
const SEP_ARCH = '[&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-4 '
  + '[&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 '
  + '[&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line'

const KINDS = [
  { key: 'pengeluaran', label: 'Pengeluaran' },
  { key: 'pemasukan', label: 'Pemasukan' },
]

/* Penanda kategori: ubin squircle One UI dengan ikonnya, atau inisial bila belum
   punya ikon. Satu warna aksen untuk semua kategori, sama dengan ubin kategori di form Catat. */
export function CatMark({ name, icon, size = 40 }) {
  return <CatTile name={name} icon={icon} size={size} tint="accent" />
}

/* Keterangan pemakaian di bawah nama kategori: "12 transaksi · terakhir 2 bulan lalu". */
const pakaiLabel = (u, today) => {
  if (!u?.count) return 'Belum dipakai'
  const t = terakhirLabel(u.last, today)
  return t ? `${u.count} transaksi · terakhir ${t}` : `${u.count} transaksi`
}

/* Bagian per jenis bila jenis itu punya grup: satu kartu per grup (bisa dilipat) berisi kategori bawaan dan
   buatan sendiri bersama, lalu "Tanpa grup". Tambah kategori tetap di atas. */
function GroupedSection({ kind, label, categories, usage, today, grup, totals, onOpen, onAdd, flush = false }) {
  const [shut, setShut] = useState(() => new Set())
  const jumlah = (c) => usage.get(String(c.id))?.count ?? 0
  const list = kategoriPilihan(categories, kind).filter((c) => !c.archived_at)
    .sort((a, b) => jumlah(b) - jumlah(a) || a.name.localeCompare(b.name, 'id'))
  const blocks = kelompokkan({ categories: list, groups: grup.groups, map: grup.map, kind })
  const toggle = (k) => setShut((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n })
  return (
    <section>
      <div className={'mb-2 flex items-baseline justify-between gap-3 px-2' + (flush ? ' lg:mt-0' : ' mt-6')}>
        <h4 className="m-0 text-[15px] font-semibold text-muted">{label}</h4>
        <span className="text-[14px] text-muted">{list.length} kategori</span>
      </div>
      <div className={KCARD}>
        <button type="button" data-guide="kategori-tambah" onClick={() => onAdd(kind)}
                className="relative flex min-h-[61px] w-full cursor-pointer items-center gap-3.5 px-4 py-2.5 text-left">
          <IconTile icon="plus" tint="accent" soft size={40} />
          <span className="min-w-0 flex-1 truncate text-[17px] font-bold leading-tight text-brand-600">Tambah kategori</span>
        </button>
      </div>
      {blocks.map(({ group, items }) => {
        const key = group ? String(group.id) : 'none'
        const closed = shut.has(key)
        const sum = items.reduce((t, c) => t + (totals.get(String(c.id)) ?? 0), 0)
        const panel = `grup-${kind}-${key}`
        return (
          <div key={key} className={KCARD + ' mt-3'}>
            <button type="button" aria-expanded={!closed} aria-controls={panel} onClick={() => toggle(key)}
                    className="relative flex min-h-[64px] w-full cursor-pointer items-center gap-3.5 px-4 py-2.5 text-left">
              <IconTile icon="av-tag" tint={group ? 'accent' : 'slate'} soft={Boolean(group)} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] font-bold leading-tight">{group ? group.name : 'Tanpa grup'}</span>
                <span className="block truncate text-[13.5px] text-muted">
                  {items.length} kategori{sum > 0 ? ` · ${rupiah(sum)} bulan ini` : ''}
                </span>
              </span>
              <Icon name="chevron-down" size={16}
                    className={'shrink-0 text-muted opacity-70 transition-transform duration-300 motion-reduce:transition-none ' + (closed ? '' : 'rotate-180')} />
            </button>
            <Collapse open={!closed} id={panel}>
              {items.length === 0 && (
                <p className={'relative m-0 px-4 py-3 text-[14px] leading-snug text-muted ' + SEP_ALL}>
                  Belum ada kategori. Buka Opsi sebuah kategori lalu pilih Grup.
                </p>
              )}
              {!group && items.length > 0 && (
                <p className={'relative m-0 px-4 py-3 text-[13.5px] leading-snug text-muted ' + SEP_ALL}>
                  Ketuk kategori lalu pilih Grup untuk memasukkannya ke grup.
                </p>
              )}
              {items.map((c) => (
                <button key={c.id} type="button" onClick={() => onOpen(c)} aria-label={`Opsi ${c.name}`}
                        className={'relative flex min-h-[58px] w-full cursor-pointer items-center gap-3.5 px-4 py-2 text-left ' + SEP_ALL}>
                  <CatMark name={c.name} icon={c.icon} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-bold leading-tight">{c.name}</span>
                    <span className="block truncate text-[13px] text-muted">{pakaiLabel(usage.get(String(c.id)), today)}{c.user_id ? '' : ' · bawaan'}</span>
                  </span>
                  <Icon name="chevron-right" size={14} className="shrink-0 text-muted opacity-70" />
                </button>
              ))}
            </Collapse>
          </div>
        )
      })}
    </section>
  )
}

/* Satu bagian per jenis: kategori buatan pengguna (ketuk baris = lembar opsi),
   baris "Tambah kategori", lalu "Kategori bawaan" yang membuka daftar baca-saja
   ke bawah di tempat (tanpa pindah layar). */
function Section({ kind, label, categories, usage, today, grup, totals, onOpen, onAdd, flush = false }) {
  const [open, setOpen] = useState(false)
  const ofKind = kategoriPilihan(categories, kind)
  /* Yang paling sering dipakai di atas; seri menurut abjad. */
  const jumlah = (c) => usage.get(String(c.id))?.count ?? 0
  const byUse = (a, b) => jumlah(b) - jumlah(a) || a.name.localeCompare(b.name, 'id')
  const mine = ofKind.filter((c) => c.user_id && !c.archived_at).sort(byUse)
  const builtin = ofKind.filter((c) => !c.user_id && !c.archived_at).sort(byUse)
  const panel = `kategori-bawaan-${kind}`

  if (grup?.ok && grup.groups.some((g) => g.kind === kind)) {
    return <GroupedSection kind={kind} label={label} categories={categories} usage={usage} today={today} grup={grup}
                           totals={totals} onOpen={onOpen} onAdd={onAdd} flush={flush} />
  }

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
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[17px] font-bold leading-tight">{c.name}</span>
              <span className="block truncate text-[13.5px] text-muted">{pakaiLabel(usage.get(String(c.id)), today)}</span>
            </span>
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
                <span className="block text-[14.5px] text-muted">{builtin.length} kategori · ikon bisa diganti</span>
              </span>
              <Icon name="chevron-down" size={16}
                    className={'shrink-0 text-muted opacity-70 transition-transform duration-300 motion-reduce:transition-none ' + (open ? 'rotate-180' : '')} />
            </button>
            {/* Tinggi 0 → auto lewat `Collapse` (Motion), sama dengan kantong wallet dan
                rincian aset. Isi yang tertutup dilepas dari DOM, jadi tidak bisa difokus. */}
            <Collapse open={open} id={panel}>
              {builtin.map((c) => (
                <button key={c.id} type="button" onClick={() => onOpen(c)} aria-label={`Opsi ${c.name}`}
                        className={'relative flex min-h-[54px] w-full cursor-pointer items-center gap-3.5 px-4 py-2 text-left ' + SEP_ALL}>
                  <CatMark name={c.name} icon={c.icon} size={34} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-semibold leading-tight">{c.name}</span>
                    <span className="block truncate text-[13px] text-muted">{pakaiLabel(usage.get(String(c.id)), today)}</span>
                  </span>
                  <Icon name="chevron-right" size={14} className="shrink-0 text-muted opacity-70" />
                </button>
              ))}
            </Collapse>
          </>
        )}
      </div>
    </section>
  )
}

/* Tab Kategori di Kekayaan: satu halaman berisi bagian Pengeluaran lalu Pemasukan,
   tanpa pemilih jenis. `onAdd(kind)` membuka lembar tambah dengan jenis sudah terkunci.
   Kategori yang diarsipkan dipisah dari setiap bagian dan dijumlah di bawah, dengan
   baris "Diarsipkan" yang membuka `ArchivedCategories`. */
export default function CategoryList({ categories, txs = [], grup = null, onOpen, onAdd, onOpenArchived, onOpenRules, onOpenGroups }) {
  const isDesktop = useIsDesktop()
  /* Jumlah transaksi dan tanggal terakhir per kategori, dari riwayat yang sudah dimuat. */
  const usage = useMemo(() => pemakaian(txs), [txs])
  const today = useMemo(() => hariIni(), [])
  const totals = useMemo(() => totalBulan(txs, today.slice(0, 7)), [txs, today])
  const idle = useMemo(() => menganggur(categories, usage, today), [categories, usage, today])
  const idleNote = idle.length > 0 && (
    <p className="m-0 mb-1 mt-2 rounded-[18px] bg-[var(--chip)] px-4 py-3 text-[14px] leading-snug text-muted">
      <b className="text-ink">{idle.length} kategori buatanmu</b> tidak dipakai 3 bulan terakhir:{' '}
      {idle.slice(0, 3).map((c) => c.name).join(', ')}{idle.length > 3 ? ` dan ${idle.length - 3} lainnya` : ''}.
      {' '}Ketuk salah satunya lalu pilih Arsipkan kalau sudah tidak perlu.
    </p>
  )
  const archivedCats = categories.filter((c) => c.archived_at && !c.sistem)
  const archRow = archivedCats.length > 0 && (
    <button type="button" onClick={onOpenArchived}
            className={KCARD + ' mt-3 flex min-h-[64px] w-full cursor-pointer items-center gap-3 px-4 py-3 text-left'}>
      <IconTile icon="archive" tint="slate" size={44} />
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-bold leading-tight">Diarsipkan</span>
        <span className="block text-[13.5px] text-muted">{archivedCats.length} kategori · bisa dipulihkan</span>
      </span>
      <Icon name="chevron-right" size={16} className="shrink-0 text-muted opacity-70" />
    </button>
  )
  const groupsRow = onOpenGroups && grup?.ok && (
    <button type="button" onClick={onOpenGroups}
            className={KCARD + ' mt-3 flex min-h-[64px] w-full cursor-pointer items-center gap-3 px-4 py-3 text-left'}>
      <IconTile icon="av-tag" tint="accent" soft size={44} />
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-bold leading-tight">Grup kategori</span>
        <span className="block text-[13.5px] text-muted">{grup.groups.length > 0 ? `${grup.groups.length} grup · kelompokkan kategori` : 'Kelompokkan kategori, mis. Kebutuhan dan Keinginan'}</span>
      </span>
      <Icon name="chevron-right" size={16} className="shrink-0 text-muted opacity-70" />
    </button>
  )
  const rulesRow = onOpenRules && (
    <button type="button" onClick={onOpenRules}
            className={KCARD + ' mt-3 flex min-h-[64px] w-full cursor-pointer items-center gap-3 px-4 py-3 text-left'}>
      <IconTile icon="av-tag" tint="slate" size={44} />
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-bold leading-tight">Aturan kategori</span>
        <span className="block text-[13.5px] text-muted">Kata di catatan → kategori otomatis</span>
      </span>
      <Icon name="chevron-right" size={16} className="shrink-0 text-muted opacity-70" />
    </button>
  )
  if (isDesktop) {
    return (
      /* Mulai xl: daftar di kolom utama, Grup / Aturan / Diarsipkan di kolom kanan (seperti Ringkasan). */
      <div className="mt-4 xl:grid xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start xl:gap-5">
        <div className="grid min-w-0 grid-cols-2 items-start gap-5">
          {idleNote && <div className="col-span-2 -mb-2">{idleNote}</div>}
          {KINDS.map((k) => (
            <Section key={k.key} kind={k.key} label={k.label} categories={categories} usage={usage} today={today} grup={grup} totals={totals} onOpen={onOpen} onAdd={onAdd} flush />
          ))}
        </div>
        <div className="min-w-0 xl:[&>*:first-child]:mt-0">{groupsRow}{rulesRow}{archRow}</div>
      </div>
    )
  }
  return (
    <div className="-mt-2">
      {idleNote}
      {KINDS.map((k) => (
        <Section key={k.key} kind={k.key} label={k.label} categories={categories} usage={usage} today={today} grup={grup} totals={totals} onOpen={onOpen} onAdd={onAdd} />
      ))}
      {groupsRow}
      {rulesRow}
      {archRow}
    </div>
  )
}

/* Layar kedua: daftar kategori arsip. Riwayat transaksinya tetap ada, jadi
   kategori bisa dipulihkan atau diganti namanya (mis. bentrok dengan nama aktif). */
export function ArchivedCategories({ archived, onBack, onRename, onRestore }) {
  return (
    <div>
      <KelolaHead title="Diarsipkan" onBack={onBack} />
      <p className="mb-0 mt-2 px-2 text-[14px] leading-snug text-muted">
        Disembunyikan dari daftar dan pilihan; riwayat transaksinya tetap tersimpan.
      </p>
      {archived.length === 0 ? (
        <p className="mt-6 px-2 text-center text-[14px] text-muted">Tidak ada kategori yang diarsipkan.</p>
      ) : (
        <div className={KCARD + ' mt-4'}>
          {archived.map((c) => (
            <div key={c.id} className={'relative flex min-h-[72px] items-center gap-3 px-4 py-3 ' + SEP_ARCH}>
              <CatMark name={c.name} icon={c.icon} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-bold leading-tight">{c.name}</span>
                <span className="block text-[13px] text-muted">{c.user_id ? '' : 'Bawaan · '}{KINDS.find((k) => k.key === c.kind)?.label}</span>
              </span>
              {c.user_id && (
                <button type="button" onClick={() => onRename(c)} aria-label={`Ganti nama ${c.name}`}
                        className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--inset)] text-muted">
                  <Icon name="av-pencil" size={14} />
                </button>
              )}
              <button type="button" onClick={() => onRestore(c)} className={pillBtn2 + ' !min-h-10 !px-4 !text-[13px]'}>
                Pulihkan
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
