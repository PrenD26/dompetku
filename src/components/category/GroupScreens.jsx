import { useState } from 'react'
import { pillBtn } from '../../lib/view/ui'
import { validasiGrup } from '../../lib/finance/kategoriGrup'
import { deleteGroup, grupError, insertGroup, renameGroup, setCategoryGroup } from '../../lib/data/kategoriGrupDb'
import { useToastFrom } from '../../lib/view/toast'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import KelolaHead, { KCARD, KLABEL } from '../layout/KelolaHead'

/* Grup kategori: layar Kelola grup, lembar memilih grup untuk satu kategori, dan form tambah/ubah grup.
   Grup hanya pengelompokan; transaksi dan anggaran tetap per kategori (lihat `kategoriGrup.js`). */
const KINDS = [
  { key: 'pengeluaran', label: 'Pengeluaran' },
  { key: 'pemasukan', label: 'Pemasukan' },
]
const SEP_ALL = 'before:absolute before:left-4 before:right-4 before:top-0 before:h-px before:bg-line'

/* Jumlah kategori per grup, dari peta kategori → grup. */
const hitung = (map) => {
  const m = new Map()
  for (const r of map) m.set(String(r.group_id), (m.get(String(r.group_id)) ?? 0) + 1)
  return m
}

export function GrupKelola({ groups, map, onBack, onAdd, onOpen }) {
  const n = hitung(map)
  return (
    <div>
      <KelolaHead title="Grup kategori" onBack={onBack} onAdd={() => onAdd(null)} addLabel="Tambah grup" />
      <p className="mb-0 mt-2 px-2 text-[14px] leading-snug text-muted">
        Grup mengelompokkan kategori di daftar dan di Statistik. Transaksi dan anggaran tetap per kategori.
        Pindahkan kategori ke grup lewat Opsi kategori.
      </p>
      {KINDS.map((k) => {
        const list = groups.filter((g) => g.kind === k.key)
        if (!list.length) return null
        return (
          <section key={k.key}>
            <h4 className={KLABEL + ' !mb-2'}>{k.label}</h4>
            <div className={KCARD}>
              {list.map((g) => (
                <button key={g.id} type="button" onClick={() => onOpen(g)} aria-label={`Ubah grup ${g.name}`}
                        className={'relative flex min-h-[61px] w-full cursor-pointer items-center gap-3.5 px-4 py-2.5 text-left ' + SEP_ALL}>
                  <IconTile icon="av-tag" tint="accent" soft size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[17px] font-bold leading-tight">{g.name}</span>
                    <span className="block text-[13.5px] text-muted">{n.get(String(g.id)) ?? 0} kategori</span>
                  </span>
                  <Icon name="chevron-right" size={14} className="shrink-0 text-muted opacity-70" />
                </button>
              ))}
            </div>
          </section>
        )
      })}
      {groups.length === 0 && (
        <div className="mt-6 px-2 text-center">
          <p className="m-0 text-[14px] leading-snug text-muted">Belum ada grup. Contoh: Kebutuhan, Keinginan.</p>
          <button type="button" onClick={() => onAdd(null)} className={pillBtn + ' mt-4'}>Tambah grup</button>
        </div>
      )}
    </div>
  )
}

/* Lembar memilih grup untuk satu kategori: ketuk pilihan = langsung tersimpan. */
export function GroupPick({ category, groups, map, busy = false, onPick, onNew }) {
  const sejenis = groups.filter((g) => g.kind === category.kind)
  const now = map.find((m) => String(m.category_id) === String(category.id))?.group_id
  /* Fungsi biasa (bukan komponen) supaya tidak di-remount tiap render. */
  const baris = (id, label, sub) => {
    const on = id == null ? now == null : String(now) === String(id)
    return (
      <button key={id ?? 'none'} type="button" disabled={busy} onClick={() => onPick(id)} aria-pressed={on}
              className={'mb-2 flex min-h-[56px] w-full cursor-pointer items-center gap-3 rounded-2xl px-4 text-left disabled:opacity-60 ' + (on ? 'bg-[var(--chip)]' : 'bg-[var(--inset)]')}>
        <span aria-hidden="true" className={'h-[22px] w-[22px] shrink-0 rounded-full box-border ' + (on ? 'border-[6px] border-brand-500' : 'border-2 border-muted/60')} />
        <span className="min-w-0 flex-1 truncate text-[17px] font-bold">{label}</span>
        {sub && <span className="shrink-0 text-[13.5px] text-muted">{sub}</span>}
      </button>
    )
  }
  const n = hitung(map)
  return (
    <div>
      <h3 className="m-0 text-[22px] font-extrabold tracking-tight">Grup untuk {category.name}</h3>
      <p className="mb-3 mt-1 text-[13.5px] leading-snug text-muted">Grup hanya pengelompokan. Transaksi dan anggaran tetap per kategori.</p>
      {sejenis.map((g) => baris(g.id, g.name, `${n.get(String(g.id)) ?? 0} kategori`))}
      {baris(null, 'Tanpa grup')}
      <button type="button" disabled={busy} onClick={onNew}
              className="mt-1 flex min-h-[56px] w-full cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed border-brand-500/40 px-4 text-left text-[17px] font-bold text-brand-600 disabled:opacity-60">
        <Icon name="plus" size={18} /> Grup baru
      </button>
    </div>
  )
}

/* Form tambah/ubah grup. `assign` = kategori yang langsung dimasukkan ke grup baru (dibuka dari lembar pilih grup). */
export function GroupForm({ group = null, kind = 'pengeluaran', groups, assign = null, count = 0, onSaved }) {
  const edit = Boolean(group)
  const [name, setName] = useState(group?.name ?? '')
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)
  const [sure, setSure] = useState(false)
  const k = group?.kind ?? kind

  const submit = async (e) => {
    e?.preventDefault?.()
    if (busy) return
    const err = validasiGrup(name, k, groups, { ignoreId: group?.id ?? null })
    if (err) return setError(err)
    setBusy(true)
    const nama = name.replace(/\s+/g, ' ').trim()
    let res
    if (edit) res = await renameGroup(group.id, nama)
    else {
      const position = groups.filter((g) => g.kind === k).reduce((m, g) => Math.max(m, g.position ?? 0), -1) + 1
      res = await insertGroup({ kind: k, name: nama, position })
      if (!res.error && assign) res = await setCategoryGroup(assign.id, res.data.id)
    }
    setBusy(false)
    if (res.error) return setError(grupError(res.error))
    onSaved(edit ? 'Grup diperbarui' : 'Grup ditambahkan')
  }

  const remove = async () => {
    if (!sure) return setSure(true)
    setBusy(true)
    const { error: dbErr } = await deleteGroup(group.id)
    setBusy(false)
    if (dbErr) return setError(grupError(dbErr))
    onSaved('Grup dihapus')
  }

  return (
    <form onSubmit={submit}>
      <h3 className="m-0 text-[22px] font-extrabold tracking-tight">{edit ? 'Ubah grup' : 'Grup baru'}</h3>
      <p className="mb-0 mt-1 text-[14px] text-muted">{KINDS.find((x) => x.key === k)?.label}</p>
      <label className="mt-4 flex min-h-[60px] flex-col justify-center rounded-2xl border-2 border-brand-500 bg-[var(--inset)] px-4 py-1.5">
        <span className="block text-[13px] font-medium leading-tight text-muted">Nama grup</span>
        <input value={name} onChange={(e) => { setName(e.target.value); setError('') }} autoFocus maxLength={30}
               autoComplete="off" placeholder="misal: Kebutuhan"
               className="block w-full bg-transparent p-0 text-[18px] font-bold leading-snug text-ink placeholder:font-semibold placeholder:text-muted focus:outline-none" />
      </label>
      <button className={pillBtn + ' mt-5 w-full !min-h-[52px] !text-[17px]'} disabled={busy}>
        {busy ? 'Menyimpan…' : edit ? 'Simpan perubahan' : assign ? 'Buat dan masukkan' : 'Simpan grup'}
      </button>
      {edit && (
        <>
          <button type="button" onClick={remove} disabled={busy}
                  className="mt-2 min-h-[48px] w-full cursor-pointer rounded-full text-[16px] font-bold text-neg disabled:opacity-50">
            {sure ? 'Ketuk lagi untuk menghapus' : 'Hapus grup'}
          </button>
          <p className="m-0 px-2 text-center text-[13px] leading-snug text-muted">
            {count > 0 ? `${count} kategori di dalamnya jadi Tanpa grup.` : 'Kategori tidak ikut terhapus.'} Transaksi tidak berubah.
          </p>
        </>
      )}
    </form>
  )
}
