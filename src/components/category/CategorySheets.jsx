import { useEffect, useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { pindahAturan } from '../../lib/data/kategoriAturanDb'
import { pillBtn, pillBtn2, pillDanger, input } from '../../lib/view/ui'
import { useToastFrom } from '../../lib/view/toast'
import { lockScroll, unlockScroll } from '../../lib/view/scrolllock'
import { useEscape } from '../../lib/util/escape'
import { mergeTargets } from '../../lib/finance/kategoriMirip'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import { CatMark } from './CategoryList'
import { Item } from '../wallet/WalletSheets'

const KIND_TEXT = { pengeluaran: 'Pengeluaran', pemasukan: 'Pemasukan' }

/* Jumlah transaksi yang memakai sebuah kategori: pemakaian sepanjang masa
   (dipakai tombol Hapus) plus total nominal bulan ini (statistik di lembar
   Opsi). Keduanya dihitung berdampingan supaya lembar hanya butuh satu kali. */
const monthBounds = () => {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth()
  const ymd = (d) => d.toLocaleDateString('en-CA')
  return { from: ymd(new Date(y, m, 1)), to: ymd(new Date(y, m + 1, 0)) }
}
export async function countCategoryUse(id) {
  const { from, to } = monthBounds()
  const [a, b] = await Promise.all([
    supabase.from('transactions').select('id', { count: 'exact', head: true }).eq('category_id', id),
    supabase.from('transactions').select('amount')
      .eq('category_id', id).gte('occurred_on', from).lte('occurred_on', to),
  ])
  const err = a.error || b.error
  if (err) throw err
  const total = (b.data ?? []).reduce((s, t) => s + Number(t.amount), 0)
  return { count: a.count ?? 0, monthTotal: total }
}

/* Isi lembar opsi satu kategori. Buatan sendiri: ikon, nama, gabung, arsip, hapus. Bawaan: hanya ikon dan
   sembunyikan (namanya tetap). "Lihat transaksi" membuka Riwayat terfilter kategori ini; Hapus membuka dialog
   `RemoveCategory`. `count` = jumlah transaksi sepanjang masa, `monthTotal` = total nominal bulan berjalan
   (keduanya null selagi dimuat) supaya tombol Hapus dan baris statistik sudah memberi tahu dampaknya. */
export function CategoryOptions({ category, count = null, monthTotal = null, grupNama = undefined, onGrup, onIcon, onRename, onMerge, onRemove, onArchive, onHide, onResetIcon, onOpenTransactions }) {
  const loading = count == null
  /* Kategori bawaan: nama dan keberadaannya tetap, tetapi ikon boleh diganti dan boleh disembunyikan. */
  const builtin = !category.user_id
  return (
    <div>
      <div className="flex items-center gap-4">
        <CatMark name={category.name} icon={category.icon} size={52} />
        <div className="min-w-0 flex-1">
          <h3 className="m-0 truncate text-[24px] font-extrabold leading-tight tracking-tight">{category.name}</h3>
          <p className="m-0 text-[16px] text-muted">{KIND_TEXT[category.kind]}{builtin ? ' · bawaan' : ''}</p>
        </div>
      </div>

      <div className="mt-5 overflow-hidden rounded-card bg-[var(--inset)]">
        <Item icon="av-receipt" title="Lihat transaksi"
              desc={loading ? 'Memeriksa…' : `${count} transaksi · ${rupiahShort(monthTotal)} bulan ini`}
              onClick={onOpenTransactions} />
      </div>

      <div className="mt-3 overflow-hidden rounded-card bg-[var(--inset)]">
        {onGrup && <Item icon="av-tag" title="Grup" desc={grupNama ?? 'Tanpa grup'} onClick={onGrup} />}
        <Item icon="av-palette" title="Ubah ikon" onClick={onIcon} />
        {builtin && category.icon_kustom && (
          <Item icon="rotate" title="Kembalikan ikon asli" onClick={onResetIcon} />
        )}
        {!builtin && <Item icon="av-pencil" title="Ganti nama" onClick={onRename} />}
        {!builtin && (
          <Item icon="merge" title="Gabungkan ke…"
                desc={!loading && count > 0 ? `Pindahkan ${count} transaksi ke kategori lain` : 'Pindahkan transaksi lalu hapus kategori ini'}
                onClick={onMerge} />
        )}
      </div>

      <div className="mt-3 overflow-hidden rounded-card bg-[var(--inset)]">
        {builtin
          ? <Item icon="archive" title="Sembunyikan" desc="Hilang dari pilihan, riwayat tetap tersimpan" onClick={onHide} />
          : <Item icon="archive" title="Arsipkan" desc="Disembunyikan dari pilihan, riwayat tetap tersimpan" onClick={onArchive} />}
      </div>

      {builtin ? (
        <p className="mb-0 mt-3 px-2 text-[13.5px] leading-snug text-muted">Nama kategori bawaan tidak bisa diganti atau dihapus.</p>
      ) : (
        <div className="mt-3 overflow-hidden rounded-card bg-[var(--inset)]">
          <Item icon="trash" title="Hapus" danger disabled={loading} onClick={onRemove}
                desc={loading ? 'Memeriksa…'
                  : count > 0 ? `Dipakai di ${count} transaksi · dipindah ke kategori lain`
                    : 'Belum dipakai · langsung dihapus'} />
        </div>
      )}
    </div>
  )
}
/* Angka ringkas untuk baris statistik ("Rp 0", "850 rb", "1,2 jt"). */
const rupiahShort = (n) => {
  const a = Math.abs(n)
  const fmt = (v) => v.toFixed(2).replace('.', ',').replace(/,?0+$/, '')
  return a >= 1e9 ? `Rp ${fmt(a / 1e9)} M` : a >= 1e6 ? `Rp ${fmt(a / 1e6)} jt`
    : a >= 1e3 ? `Rp ${Math.round(a / 1e3)} rb` : `Rp ${a}`
}

/* Lembar "Gabungkan ke…": memilih satu kategori sejenis sebagai tujuan, lalu
   transaksinya dipindah dan kategori asal dihapus lewat RPC yang sama dengan
   hapus kategori. Daftar memakai pola radiogroup yang sama dengan `PilihWallet`. */
export function MergeCategory({ category, categories, count = null, onDone }) {
  const options = mergeTargets(categories, category)
  const [sel, setSel] = useState('')
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)

  const run = async () => {
    if (!sel || busy) return
    setBusy(true)
    /* Aturan kategori buatan sendiri ikut pindah ke kategori tujuan; dibatalkan bila penghapusan gagal. */
    const undo = await pindahAturan(category.id, sel)
    const { error: err } = await supabase.rpc('delete_category', {
      p_old: category.id,
      p_new: sel,
    })
    if (err) await undo()
    setBusy(false)
    if (err) return setError(err.message)
    onDone()
  }

  const desc = count == null ? 'Semua transaksi kategori ini akan pindah, lalu kategori asal dihapus.'
    : count > 0 ? `${count} transaksi akan pindah ke kategori tujuan, lalu kategori asal dihapus.`
      : 'Kategori ini belum punya transaksi. Tetap dihapus setelah digabung.'

  return (
    <div>
      <h3 className="m-0 text-[22px] font-extrabold leading-tight tracking-tight">Gabungkan {category.name} ke…</h3>
      <p className="mb-0 mt-1 text-[14px] leading-snug text-muted">{desc}</p>

      {options.length === 0 ? (
        <p className="mb-0 mt-4 text-[14px] text-neg">
          Belum ada kategori {KIND_TEXT[category.kind].toLowerCase()} lain yang bisa dipilih.
        </p>
      ) : (
        <ul role="radiogroup" aria-label="Kategori tujuan"
            className="m-0 mt-4 flex max-h-[45vh] list-none flex-col gap-1.5 overflow-y-auto overscroll-contain p-0">
          {options.map((o) => {
            const on = sel === o.id
            return (
              <li key={o.id}>
                <button type="button" role="radio" aria-checked={on} onClick={() => setSel(o.id)}
                        className={'flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-2xl py-2 pl-3 pr-4 text-left '
                          + (on ? 'bg-brand-100 text-brand-600' : 'bg-[var(--inset)]')}>
                  <CatMark name={o.name} icon={o.icon} size={36} />
                  <span className="min-w-0 flex-1 truncate text-[16px] font-bold leading-tight">{o.name}</span>
                  {on && <Icon name="check" size={16} />}
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <button type="button" className={pillBtn + ' mt-5 w-full !min-h-14 !text-[17px]'} onClick={run} disabled={busy || !sel}>
        {busy ? 'Menggabungkan…' : 'Gabungkan'}
      </button>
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
  const options = mergeTargets(categories, category)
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
    const undo = await pindahAturan(category.id, used ? to : null)
    const { error } = await supabase.rpc('delete_category', {
      p_old: category.id,
      p_new: used ? to : null,
    })
    if (error) await undo()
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

/* Dialog arsipkan kategori di tengah layar (pola sama dengan `ArchiveWallet`).
   Arsip hanya untuk kategori buatan pengguna; riwayat dan anggarannya tetap
   tersimpan dan dipulihkan belakangan. Like wallet, memakai `pillBtn2`/`pillBtn`
   supaya Batal jelas terpisah dari aksi. */
export function ArchiveCategory({ category, onDone, onClose, closing = false }) {
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    lockScroll()
    return unlockScroll
  }, [])
  useEscape(onClose, { active: !busy && !closing, priority: 20 })

  const run = async () => {
    if (busy) return
    setBusy(true)
    const { error } = await supabase.from('categories').update({ archived_at: new Date().toISOString() }).eq('id', category.id)
    setBusy(false)
    if (error) return setError(error.message)
    onDone()
  }

  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="ac-t" aria-describedby="ac-m"
         className={'fixed inset-0 z-[46] flex items-center justify-center scrim-dialog p-5 ' + (closing ? 'anim-fade-out' : 'anim-fade')}>
      <button type="button" aria-label="Tutup" onClick={busy || closing ? undefined : onClose}
              className="absolute inset-0 touch-none cursor-default" />
      <div className={'surface relative w-full max-w-sm rounded-[32px] border border-line bg-white p-6 overlay-flat ' + (closing ? 'anim-sheet-out' : 'anim-sheet')}>
        <span aria-hidden="true" className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[var(--chip)] text-brand-600">
          <Icon name="archive" size={24} />
        </span>
        <h3 id="ac-t" className="m-0 mt-4 text-center text-[22px] font-extrabold tracking-tight">
          Arsipkan {category.name}?
        </h3>
        <p id="ac-m" className="mb-0 mt-2 text-center text-[15px] leading-snug text-muted">
          Kategori disembunyikan dari daftar dan pilihan. Riwayat transaksi dan anggarannya tetap tersimpan dan bisa dipulihkan kapan saja.
        </p>
        <div className="mt-6 flex gap-3">
          <button type="button" className={pillBtn2 + ' min-w-0 flex-1'} onClick={onClose} disabled={busy}>Batal</button>
          <button type="button" className={pillBtn + ' min-w-0 flex-1'} onClick={run} disabled={busy}>
            {busy ? 'Mengarsipkan…' : 'Arsipkan'}
          </button>
        </div>
      </div>
    </div>
  )
}
