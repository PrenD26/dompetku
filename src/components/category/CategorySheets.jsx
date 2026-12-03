import { useEffect, useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { pillBtn2, pillDanger, input } from '../../lib/view/ui'
import { useToastFrom } from '../../lib/view/toast'
import { lockScroll, unlockScroll } from '../../lib/view/scrolllock'
import { useEscape } from '../../lib/util/escape'
import IconTile from '../ui/IconTile'
import { CatMark } from './CategoryList'
import { Item } from '../wallet/WalletSheets'

const KIND_TEXT = { pengeluaran: 'Pengeluaran', pemasukan: 'Pemasukan' }

/* Jumlah transaksi yang memakai sebuah kategori. */
export async function countCategoryUse(id) {
  const { count, error } = await supabase
    .from('transactions').select('id', { count: 'exact', head: true }).eq('category_id', id)
  if (error) throw error
  return count ?? 0
}

/* Isi lembar opsi satu kategori buatan sendiri (kategori bawaan tidak punya
   lembar ini). Ganti nama dan Ubah ikon membuka lembar bertingkat; Hapus
   membuka dialog `RemoveCategory`. `count` = jumlah transaksi kategori ini
   (null selagi dimuat) supaya tombol Hapus sudah memberi tahu dampaknya. */
export function CategoryOptions({ category, count = null, onIcon, onRename, onRemove }) {
  const loading = count == null
  return (
    <div>
      <div className="flex items-center gap-4">
        <CatMark name={category.name} icon={category.icon} size={52} />
        <div className="min-w-0 flex-1">
          <h3 className="m-0 truncate text-[24px] font-extrabold leading-tight tracking-tight">{category.name}</h3>
          <p className="m-0 text-[16px] text-muted">{KIND_TEXT[category.kind]}</p>
        </div>
      </div>

      <div className="mt-5 overflow-hidden rounded-card bg-[var(--inset)]">
        <Item icon="palette" title="Ubah ikon" onClick={onIcon} />
        <Item icon="pencil" title="Ganti nama" onClick={onRename} />
      </div>

      <div className="mt-3 overflow-hidden rounded-card bg-[var(--inset)]">
        <Item icon="trash" title="Hapus" danger disabled={loading} onClick={onRemove}
              desc={loading ? 'Memeriksa…'
                : count > 0 ? `Dipakai di ${count} transaksi · dipindah ke kategori lain`
                  : 'Belum dipakai · langsung dihapus'} />
      </div>
    </div>
  )
}

/* Dialog hapus di tengah layar (pola yang sama dengan ArchiveWallet). Aturan
   tidak berubah dari layar lama: kategori yang belum dipakai langsung
   dihapus; yang sudah dipakai harus memindahkan transaksinya ke kategori lain
   sejenis lebih dulu (`delete_category`). Pengganti sengaja TIDAK diisi
   otomatis supaya transaksi tidak pindah ke kategori yang tak disengaja.
   `count` sudah dimuat sebelum dialog dibuka, jadi ukurannya tidak berubah. */
export function RemoveCategory({ category, categories, count, onDone, onClose, closing = false }) {
  const [to, setTo] = useState('')
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)
  const options = categories.filter((c) => c.kind === category.kind && c.id !== category.id)
  const used = count > 0

  useEffect(() => {
    lockScroll()
    return unlockScroll
  }, [])
  useEscape(onClose, { active: !busy && !closing, priority: 20 })

  const ready = !used || !!to

  const run = async () => {
    if (used && !to) return setError('Pilih kategori pengganti')
    setBusy(true)
    const { error } = await supabase.rpc('delete_category', {
      p_old: category.id,
      p_new: used ? to : null,
    })
    setBusy(false)
    if (error) return setError(error.message)
    onDone()
  }

  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="rc-t" aria-describedby="rc-m"
         className={'fixed inset-0 z-[46] flex items-center justify-center scrim-dialog p-5 ' + (closing ? 'anim-fade-out' : 'anim-fade')}>
      <button type="button" aria-label="Tutup" onClick={busy || closing ? undefined : onClose}
              className="absolute inset-0 touch-none cursor-default" />
      <div className={'surface relative w-full max-w-sm rounded-[32px] border border-line bg-white p-6 overlay-flat ' + (closing ? 'anim-sheet-out' : 'anim-sheet')}>
        <IconTile icon="trash" tint="red" size={56} className="mx-auto" />
        <h3 id="rc-t" className="m-0 mt-4 text-center text-[22px] font-extrabold tracking-tight">
          Hapus {category.name}?
        </h3>
        <p id="rc-m" className="mb-0 mt-2 text-center text-[15px] leading-snug text-muted">
          {used
            ? `Kategori ini dipakai di ${count} transaksi. Pindahkan semuanya ke kategori lain dulu.`
            : 'Kategori ini belum dipakai, jadi langsung dihapus.'}
        </p>

        {used && (
          <div className="mt-5">
            <label htmlFor="rc-to" className="mb-2 block text-[14px] font-bold text-muted">
              Pindahkan transaksi ke
            </label>
            {options.length > 0 ? (
              <div className="soft-form">
                <select id="rc-to" className={input + ' !min-h-12 font-bold'} value={to} onChange={(e) => setTo(e.target.value)}>
                  <option value="">Pilih kategori pengganti</option>
                  {options.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            ) : (
              <p className="m-0 text-[14px] text-neg">Belum ada kategori lain untuk menampung transaksi ini.</p>
            )}
          </div>
        )}

        <div className="mt-6 flex gap-3">
          <button type="button" className={pillBtn2 + ' min-w-0 flex-1'} onClick={onClose} disabled={busy}>Batal</button>
          <button type="button" className={pillDanger + ' min-w-0 flex-1'} onClick={run} disabled={busy || !ready}>
            {busy ? 'Memproses…' : 'Hapus'}
          </button>
        </div>
      </div>
    </div>
  )
}
