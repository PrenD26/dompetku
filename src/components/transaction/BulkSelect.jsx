/* Mode pilih + aksi massal (duplikat, ganti kategori, hapus), dipakai Riwayat dan panel Cari. */
import { useState } from 'react'
import Icon from '../ui/Icon'
import Modal from '../ui/Modal'
import { ask } from '../../lib/view/confirm'
import { useViewLayer } from '../../lib/view/history'
import { navTransition } from '../../lib/view/vt'
import { useHeldPanel } from '../../lib/view/panel'
import { isSelectable } from '../../lib/finance/riwayat'
import { useGlassUi } from '../../lib/view/navStyle'
import { kategoriPilihan } from '../../lib/finance/kategoriSistem'

const fabBtn = 'flex min-h-14 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-full text-[11.5px] font-bold disabled:cursor-not-allowed disabled:opacity-40'
const chip = 'shrink-0 cursor-pointer rounded-full bg-[var(--chip2)] px-3 py-1.5 text-xs font-bold text-muted disabled:opacity-50'

/* `visible` = baris yang SEDANG terlihat: pilihan yang tersembunyi oleh filter atau
   kata kunci baru tidak ikut diubah atau terhapus diam-diam. */
export function useBulkSelect(visible, { onBulkDelete, onBulkCategory, onDuplicate }) {
  const [selecting, setSelecting] = useState(false)
  const [picked, setPicked] = useState(() => new Set())
  const [catPick, setCatPick] = useState(null) // { n, kind } saat pemilih kategori terbuka
  const [busy, setBusy] = useState(false)
  useViewLayer(!!catPick, () => setCatPick(null))

  const selectable = visible.filter(isSelectable)
  const rows = selectable.filter((x) => picked.has(x.id))
  const kinds = new Set(rows.map((x) => x.kind))
  const kind = kinds.size === 1 ? [...kinds][0] : null
  const canCategory = rows.length > 0 && (kind === 'pemasukan' || kind === 'pengeluaran')
  /* Masuk dan keluar mode pilih mengubah header, tab, dock, dan baris sekaligus: silang-pudar
     supaya tidak meloncat. */
  const clear = () => navTransition('lembut', () => { setSelecting(false); setPicked(new Set()) })
  /* Back sistem / geser kembali keluar dari mode pilih (kunci `pilih`, beda dari `view`
     milik pemilih kategori di atasnya, jadi back menutup pemilih dulu). */
  useViewLayer(selecting, clear, 'pilih')
  const run = async (fn) => {
    if (busy) return
    setBusy(true)
    try {
      if ((await fn()) !== false) clear()
    } finally {
      setBusy(false)
    }
  }
  return {
    selecting, busy, rows, selectable, canCategory, catPick,
    hidden: visible.length - selectable.length,
    toggleMode: () => (selecting ? clear() : navTransition('lembut', () => setSelecting(true))),
    toggleAll: () => setPicked(rows.length === selectable.length ? new Set() : new Set(selectable.map((x) => x.id))),
    rowSelect: (x) => (selecting ? {
      can: isSelectable(x),
      checked: picked.has(x.id),
      toggle: () => setPicked((prev) => {
        const next = new Set(prev)
        if (next.has(x.id)) next.delete(x.id); else next.add(x.id)
        return next
      }),
    } : null),
    duplicate: () => { if (rows.length === 1) onDuplicate(rows[0]) },
    openCategory: () => setCatPick({ n: rows.length, kind }),
    closeCategory: () => setCatPick(null),
    setCategory: (id) => { setCatPick(null); return run(() => onBulkCategory(rows, id)) },
    remove: () => run(async () => {
      if (!await ask(`Hapus ${rows.length} transaksi? Kamu masih bisa mengurungkannya sebentar lagi.`)) return false
      return onBulkDelete(rows)
    }),
  }
}

export function BulkInfo({ bulk }) {
  if (!bulk.selecting) return null
  const { rows, selectable } = bulk
  return (
    <div className="anim-pilih-in mb-2 px-2" data-selectbar>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-extrabold" aria-live="polite">{rows.length} dipilih</span>
        <button type="button" disabled={selectable.length === 0} onClick={bulk.toggleAll}
                className="cursor-pointer text-[12.5px] font-bold text-brand-600 disabled:opacity-40">
          {rows.length > 0 && rows.length === selectable.length ? 'Kosongkan' : `Pilih semua (${selectable.length})`}
        </button>
      </div>
      {rows.length > 0 && !bulk.canCategory && (
        <p className="m-0 mt-1 text-[11px] text-muted">
          Ganti kategori hanya untuk pilihan yang semuanya pemasukan atau semuanya pengeluaran.
        </p>
      )}
      {bulk.hidden > 0 && (
        <p className="m-0 mt-1 text-[11px] text-muted">
          Investasi, tabungan bersama, dan catatan yang belum terkirim tidak bisa dipilih.
        </p>
      )}
    </div>
  )
}

/* Mode pilih di Riwayat, LAPTOP saja: bilah atas menggantikan header halaman (✕ selesai, jumlah + total
   terpilih, pilih semua). Di HP semua itu dipindah ke One Header oleh Dashboard (lihat `onSelecting`). */
export function BulkTop({ bulk, total, totalTone }) {
  if (!bulk.selecting) return null
  const { rows, selectable } = bulk
  const all = rows.length > 0 && rows.length === selectable.length
  return (
    <div className="anim-pilih-in hidden lg:static lg:mx-0 lg:block lg:bg-transparent lg:px-0 lg:pb-2 lg:pt-0" data-selectbar>
      <div className="flex items-center gap-2">
        <button type="button" aria-label="Selesai memilih" data-select-toggle onClick={bulk.toggleMode}
                className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-white text-ink">
          <Icon name="x" size={20} />
        </button>
        <div className="min-w-0 flex-1 pl-1">
          <div className="text-[20px] font-extrabold leading-tight" aria-live="polite">{rows.length} dipilih</div>
          {rows.length > 0 && <div className={'truncate text-[12.5px] font-bold tabular-nums ' + (totalTone || 'text-muted')}>{total}</div>}
        </div>
        <button type="button" disabled={selectable.length === 0} onClick={bulk.toggleAll}
                className="h-11 shrink-0 cursor-pointer whitespace-nowrap rounded-full bg-[var(--chip)] px-4 text-[13.5px] font-extrabold text-brand-600 disabled:opacity-40">
          {all ? 'Kosongkan' : `Pilih semua (${selectable.length})`}
        </button>
      </div>
    </div>
  )
}

/* Catatan singkat satu pil di bawah baris filter: apa yang tidak bisa dipilih / dilakukan. */
export function BulkNote({ bulk }) {
  if (!bulk.selecting) return null
  const notes = []
  if (bulk.hidden > 0) notes.push('Investasi, tabungan bersama, dan catatan yang belum terkirim tidak bisa dipilih.')
  if (bulk.rows.length > 0 && !bulk.canCategory) notes.push('Ganti kategori hanya untuk pilihan yang semuanya pemasukan atau semuanya pengeluaran.')
  if (notes.length === 0) return null
  return (
    <div className="anim-pilih-in mt-2 flex items-start gap-2 rounded-2xl bg-[var(--chip2)] px-3 py-2 text-[12px] leading-snug text-muted">
      <span className="mt-px shrink-0"><Icon name="info" size={16} /></span>
      <span>{notes.join(' ')}</span>
    </div>
  )
}

export function BulkBar({ bulk, categories, className }) {
  const sheet = useHeldPanel(bulk.catPick)
  /* Mengikuti Dock kaca (hanya bila gaya Navigasi = Dock), sama seperti kapsul dock. */
  const glass = useGlassUi()
  return (
    <>
      {bulk.selecting && (
        <div className={'anim-pilih-in sticky z-10 mt-4 ' + className} data-bulkbar>
          <div className={'grid grid-cols-3 gap-1 rounded-full border p-1.5 '
            + (glass ? 'bulk-glass dock-glass relative' : 'border-line bg-white pop-shadow')}>
            <button type="button" disabled={bulk.busy || bulk.rows.length !== 1} onClick={bulk.duplicate}
                    className={fabBtn + ' text-brand-600'}>
              <Icon name="copy" size={18} />Duplikat
            </button>
            <button type="button" disabled={bulk.busy || !bulk.canCategory} onClick={bulk.openCategory}
                    className={fabBtn + ' text-brand-600'}>
              <Icon name="av-tag" size={18} />Kategori
            </button>
            <button type="button" disabled={bulk.busy || bulk.rows.length === 0} onClick={bulk.remove}
                    className={fabBtn + ' text-neg'}>
              <Icon name="trash" size={18} />Hapus
            </button>
          </div>
        </div>
      )}
      {sheet.data && (
        <Modal closing={sheet.closing} wide onClose={bulk.closeCategory}>
          <div className="max-h-[80vh] w-full max-w-md overflow-auto rounded-card bg-white lg:max-w-none">
            <div className="flex items-start justify-between gap-3 p-4 pb-2">
              <div className="min-w-0">
                <div className="truncate text-[20px] font-extrabold leading-tight">{'Ubah kategori · ' + sheet.data.n + ' transaksi'}</div>
                <div className="mt-0.5 text-[12.5px] text-muted">{sheet.data.kind === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'}</div>
              </div>
              <button type="button" aria-label="Tutup" onClick={bulk.closeCategory}
                      className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--chip2)] text-muted">
                <Icon name="x" size={16} />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 p-4" data-catpick>
              {kategoriPilihan(categories, sheet.data.kind).map((c) => (
                <button key={c.id} type="button" className={chip} disabled={bulk.busy} onClick={() => bulk.setCategory(c.id)}>{c.name}</button>
              ))}
              <button type="button" className={chip} disabled={bulk.busy} onClick={() => bulk.setCategory(null)}>Tanpa kategori</button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
