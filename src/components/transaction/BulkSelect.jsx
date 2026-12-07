/* Mode pilih + aksi massal (duplikat, ganti kategori, hapus), dipakai Riwayat dan panel Cari. */
import { useState } from 'react'
import Icon from '../ui/Icon'
import Modal from '../ui/Modal'
import { ask } from '../../lib/view/confirm'
import { useViewLayer } from '../../lib/view/history'
import { useHeldPanel } from '../../lib/view/panel'
import { isSelectable } from '../../lib/finance/riwayat'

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
  const clear = () => { setSelecting(false); setPicked(new Set()) }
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
    toggleMode: () => (selecting ? clear() : setSelecting(true)),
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
      if (!await ask(`Hapus ${rows.length} transaksi? Kamu masih bisa mengurungkannya sebentar setelah ini.`)) return false
      return onBulkDelete(rows)
    }),
  }
}

export function BulkInfo({ bulk }) {
  if (!bulk.selecting) return null
  const { rows, selectable } = bulk
  return (
    <div className="mb-2 px-2" data-selectbar>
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

export function BulkBar({ bulk, categories, className }) {
  const sheet = useHeldPanel(bulk.catPick)
  return (
    <>
      {bulk.selecting && (
        <div className={'sticky z-10 mt-4 ' + className} data-bulkbar>
          <div className="grid grid-cols-3 gap-1 rounded-full border border-line bg-white p-1.5 pop-shadow">
            <button type="button" disabled={bulk.busy || bulk.rows.length !== 1} onClick={bulk.duplicate}
                    className={fabBtn + ' text-brand-600'}>
              <Icon name="copy" size={18} />Duplikat
            </button>
            <button type="button" disabled={bulk.busy || !bulk.canCategory} onClick={bulk.openCategory}
                    className={fabBtn + ' text-brand-600'}>
              <Icon name="tag" size={18} />Kategori
            </button>
            <button type="button" disabled={bulk.busy || bulk.rows.length === 0} onClick={bulk.remove}
                    className={fabBtn + ' text-neg'}>
              <Icon name="trash" size={18} />Hapus
            </button>
          </div>
        </div>
      )}
      {sheet.data && (
        <Modal closing={sheet.closing} onClose={bulk.closeCategory}>
          <div className="max-h-[80vh] w-full max-w-md overflow-auto rounded-card bg-white">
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
              {categories.filter((c) => c.kind === sheet.data.kind).map((c) => (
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
