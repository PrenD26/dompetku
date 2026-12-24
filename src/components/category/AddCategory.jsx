import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { initialsOf } from '../../lib/util/format'
import { pillBtn } from '../../lib/view/ui'
import { findSimilar } from '../../lib/finance/kategoriMirip'
import { suggestIcons } from '../../lib/finance/kategoriIkon'
import Icon, { CATEGORY_ICONS } from '../ui/Icon'
import { emojiOf } from '../../lib/finance/kategoriEmoji'
import IconPicker from '../ui/IconPicker'
import SegTabs from '../ui/SegTabs'

/* Lembar tambah kategori (gaya One UI), bahasanya sama dengan AddWallet: satu
   layar, satu tombol lebar penuh, galat menempel di tempatnya.

   - Ikon mengikuti NAMA: mengetik "Hobi" langsung menyarankan palet, kamera,
     gamepad, musik, buku, dan yang pertama terpasang otomatis. Begitu
     pengguna memilih sendiri (ketuk saran atau lewat "Lainnya"), pilihannya
     tidak ditimpa lagi saat nama berubah.
   - "Lainnya" mengganti isi lembar dengan IconPicker; state form tetap di
     sini, jadi nama yang sudah diketik tidak hilang.
   - Ikon tetap opsional di database: nama yang tak dikenali tidak dipasangi
     ikon apa pun dan daftar jatuh ke inisial.

   `lockKind` dipakai panel Catat — di sana jenisnya sudah ditentukan panel,
   jadi pemilih jenis tidak perlu muncul. Pegangan lembar milik wadahnya. */
const KINDS = [
  { key: 'pengeluaran', label: 'Pengeluaran' },
  { key: 'pemasukan', label: 'Pemasukan' },
]

const SHOWN = 5
const LABEL = Object.fromEntries(CATEGORY_ICONS.map((it) => [it.key, it.label]))

export default function AddCategory({ categories, defaultKind = 'pengeluaran', lockKind = false, defaultName = '', onSaved, onUse }) {
  const [kind, setKind] = useState(defaultKind)
  const [name, setName] = useState(defaultName)
  const [picked, setPicked] = useState(null)
  const [picking, setPicking] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const n = name.trim()
  const { keys: suggested, matched } = suggestIcons(n, kind, SHOWN)
  const icon = picked ?? (matched ? suggested[0] : null)
  /* Urutan saran tidak digeser saat salah satunya diketuk. Ikon yang dipilih
     dari luar saran (lewat "Lainnya") dipasang di depan menggantikan yang terakhir. */
  const tiles = !icon || suggested.includes(icon) ? suggested : [icon, ...suggested.slice(0, SHOWN - 1)]

  const hit = findSimilar(categories, kind, n)

  const hint = n === '' ? 'Populer' : matched ? `Disarankan untuk “${n}”` : `Pilih ikon untuk “${n}”`

  const submit = async (e) => {
    e?.preventDefault?.()
    if (!n) return setError('Nama kategori wajib diisi')
    if (hit?.level === 'sama') return setError(`Sudah ada kategori “${hit.category.name}”`)
    setBusy(true)
    const { data, error } = await supabase
      .from('categories')
      .insert({ kind, name: n, ...(icon ? { icon } : {}) })
      .select('id')
      .single()
    setBusy(false)
    if (error) return setError(error.message)
    onSaved(data.id)
  }

  if (picking)
    return (
      <IconPicker value={icon}
                  onConfirm={(key) => { setPicked(key); setPicking(false) }} />
    )

  return (
    <form onSubmit={submit}>
      <h3 className="m-0 text-[22px] font-extrabold tracking-tight">Tambah kategori</h3>

      {lockKind ? (
        <p className="mb-0 mt-2 text-[14px] text-muted">
          Kategori {KINDS.find((k) => k.key === kind)?.label.toLowerCase()} baru.
        </p>
      ) : (
        <SegTabs className="mt-4" items={KINDS} value={kind}
                 onChange={(k) => { setKind(k); setError('') }}
                 label="Jenis kategori" itemClass="min-h-10 text-[16px]" />
      )}

      <div className="mt-4 flex items-center gap-3">
        <button type="button" onClick={() => setPicking(true)} aria-label="Pilih ikon"
                className="oui-tone oui-accent oui-soft grid h-[60px] w-[60px] shrink-0 cursor-pointer place-items-center rounded-full">
          {icon
            ? (emojiOf(icon) ? <span className="oui-emoji text-[28px]">{emojiOf(icon)}</span> : <Icon name={icon} size={24} />)
            : n
              ? <span aria-hidden="true" className="text-[18px] font-extrabold">{initialsOf(n)}</span>
              : <Icon name="av-tag" size={22} className="text-muted" />}
        </button>
        <label data-guide="kategori-nama" className="flex min-h-[60px] min-w-0 flex-1 flex-col justify-center rounded-2xl border-2 border-brand-500 bg-[var(--inset)] px-4 py-1.5">
          <span className="block text-[13px] font-medium leading-tight text-muted">Nama kategori</span>
          <input value={name} onChange={(e) => { setName(e.target.value); setError('') }}
                 autoComplete="off" enterKeyHint="done" placeholder="misal: Hobi"
                 className="block w-full bg-transparent p-0 text-[18px] font-bold leading-snug text-ink placeholder:font-semibold placeholder:text-muted focus:outline-none" />
        </label>
      </div>

      <div className="mb-2 mt-5 truncate px-1 text-[14px] font-semibold text-muted">{hint}</div>
      <div role="radiogroup" aria-label="Ikon kategori"
           className="grid grid-cols-[repeat(5,minmax(0,1fr))_auto] gap-2">
        {tiles.map((key) => {
          const on = icon === key
          return (
            <button key={key} type="button" role="radio" aria-checked={on} aria-label={LABEL[key] ?? key} title={LABEL[key]}
                    onClick={() => { setPicked(key); setError('') }}
                    className={'grid h-12 cursor-pointer place-items-center rounded-2xl border-2 '
                      + (on ? 'border-brand-500 bg-[var(--chip)] text-brand-600' : 'border-transparent bg-[var(--inset)] text-ink')}>
              {emojiOf(key) ? <span className="oui-emoji text-[22px]">{emojiOf(key)}</span> : <Icon name={key} size={20} />}
            </button>
          )
        })}
        <button type="button" onClick={() => setPicking(true)}
                className="grid h-12 cursor-pointer place-items-center rounded-2xl border-2 border-dashed border-muted/40 px-3 text-[14px] font-bold text-brand-600">
          Lainnya
        </button>
      </div>

      {hit && (
        <div role="status" className="mt-3 flex items-center gap-3 rounded-2xl bg-[var(--inset)] px-4 py-2.5">
          <p className="m-0 min-w-0 flex-1 text-[13px] font-semibold text-ink">
            {hit.level === 'sama' ? 'Sudah ada' : 'Mirip dengan'} “{hit.category.name}”
          </p>
          {onUse && (
            <button type="button" onClick={() => onUse(hit.category.id)}
                    className="min-h-10 shrink-0 cursor-pointer rounded-full bg-[var(--chip)] px-4 text-[13px] font-bold text-brand-600">
              Pakai itu
            </button>
          )}
        </div>
      )}

      {error && <p role="alert" className="mb-0 mt-3 text-[13px] font-semibold text-neg">{error}</p>}
      <button data-guide="kategori-simpan" className={pillBtn + ' mt-5 w-full !min-h-[52px] !text-[17px]'} disabled={busy || n === '' || hit?.level === 'sama'}>
        {busy ? 'Menyimpan…' : hit?.level === 'mirip' ? 'Tetap buat baru' : 'Simpan kategori'}
      </button>
    </form>
  )
}
