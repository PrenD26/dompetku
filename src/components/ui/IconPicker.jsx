import { useEffect, useMemo, useRef, useState } from 'react'
import { pillBtn } from '../../lib/view/ui'
import { GROUP_ALL, ICON_CHIPS, pickIcons } from '../../lib/finance/kategoriIkon'
import Icon, { CATEGORY_ICONS } from './Icon'
import { emojiOf } from '../../lib/finance/kategoriEmoji'

/* Isi lembar "Pilih ikon" (gaya One UI): kolom cari, chip grup yang bisa digeser,
   kisi 6 kolom, dan satu tombol lebar penuh di kaki.

   Hanya ISI; wadahnya (BottomSheet di Kelola, atau form AddCategory sendiri)
   yang memberi pegangan dan latar. `onConfirm(key)` boleh async: tombol
   menampilkan "Menyimpan…" sampai selesai, jadi pemanggil yang menyimpan ke
   database (ubah ikon kategori) tidak perlu mengurus state sibuk.

   Tinggi kisi dikunci supaya lembar tidak naik-turun saat hasil pencarian
   berubah jumlahnya. */
const GRID_H = 'h-[232px]'

export default function IconPicker({ value = null, onConfirm, confirmLabel = 'Pilih ikon' }) {
  const [sel, setSel] = useState(value)
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState(GROUP_ALL)
  const [busy, setBusy] = useState(false)
  const gridRef = useRef(null)

  const icons = useMemo(() => pickIcons(CATEGORY_ICONS, { group, query }), [group, query])
  const searching = query.trim() !== ''

  /* Ikon terpilih yang jauh di bawah (mis. kategori lama berikon "Gudang")
     digulir ke tengah kisi sekali saat dibuka. Dihitung sendiri, bukan
     `scrollIntoView`, supaya lembar/halaman di belakangnya tidak ikut bergeser. */
  useEffect(() => {
    const box = gridRef.current
    const on = box?.querySelector('[aria-checked="true"]')
    if (box && on) box.scrollTop = Math.max(0, on.offsetTop - box.clientHeight / 2 + on.offsetHeight / 2)
  }, [])

  const confirm = async () => {
    if (!sel || busy) return
    setBusy(true)
    try { await onConfirm?.(sel) } finally { setBusy(false) }
  }

  return (
    <div>
      <h3 className="m-0 text-[22px] font-extrabold tracking-tight">Pilih ikon</h3>

      <label className="mt-4 flex min-h-12 items-center gap-3 rounded-full bg-[var(--inset)] px-4">
        <Icon name="search" size={16} className="shrink-0 text-muted" />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
               placeholder="Cari ikon" aria-label="Cari ikon" autoComplete="off" enterKeyHint="search"
               className="min-w-0 flex-1 appearance-none bg-transparent p-0 text-[16px] font-semibold text-ink placeholder:font-medium placeholder:text-muted focus:outline-none" />
      </label>

      {/* Chip grup. Saat mencari, pencarian meliputi semua ikon, jadi tak ada
          chip yang ditandai aktif. */}
      <div role="group" aria-label="Kelompok ikon"
           className="mt-3 flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {ICON_CHIPS.map((c) => {
          const on = !searching && group === c.key
          return (
            <button key={c.key} type="button" aria-pressed={on}
                    onClick={() => { setGroup(c.key); setQuery('') }}
                    className={'inline-flex min-h-10 shrink-0 cursor-pointer items-center rounded-full px-4 text-[15px] font-bold '
                      + (on ? 'bg-[var(--chip)] text-brand-600' : 'bg-[var(--inset)] text-ink')}>
              {c.label}
            </button>
          )
        })}
      </div>

      <div key={group + '|' + query} ref={gridRef}
           className={'relative -mx-1 mt-3 overflow-y-auto overscroll-contain p-1 ' + GRID_H}>
        {icons.length === 0 ? (
          <p className="m-0 px-4 pt-10 text-center text-[15px] text-muted">
            Tidak ada ikon untuk “{query.trim()}”.
          </p>
        ) : (
          <div role="radiogroup" aria-label="Pilih ikon kategori" className="grid grid-cols-6 gap-2">
            {icons.map((it) => {
              const on = sel === it.key
              return (
                <button key={it.key} type="button" role="radio" aria-checked={on}
                        onClick={() => setSel(it.key)} aria-label={it.label} title={it.label}
                        className={'grid h-12 cursor-pointer place-items-center rounded-2xl border-2 '
                          + (on ? 'border-brand-500 bg-[var(--chip)] text-brand-600' : 'border-transparent bg-[var(--inset)] text-ink')}>
                  {emojiOf(it.key) ? <span className="oui-emoji text-[22px]">{emojiOf(it.key)}</span> : <Icon name={it.key} size={20} />}
                </button>
              )
            })}
          </div>
        )}
      </div>

      <button type="button" onClick={confirm} disabled={!sel || busy}
              className={pillBtn + ' mt-4 w-full !min-h-[52px] !text-[17px]'}>
        {busy ? 'Menyimpan…' : confirmLabel}
      </button>
    </div>
  )
}
