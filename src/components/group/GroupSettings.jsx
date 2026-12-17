import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import { DEFAULT_CATS } from '../../lib/data/groups'
import { toast } from '../../lib/view/toast'
import { pillBtn, pillBtn2, input, label } from '../../lib/view/ui'
import MoneyInput from '../ui/MoneyInput'
import Avatar from '../ui/Avatar'
import DateField from '../ui/DateField'
import Icon from '../ui/Icon'
import { ask } from '../../lib/view/confirm'

/* Redesain "clean": label bagian di luar kartu, kartu rata tanpa garis tepi, baris anggota tanpa
   garis pemisah, dan "Hapus tabungan" dipisah di zona berbahaya. Logika simpan tidak berubah. */
const box = 'rounded-card bg-[var(--inset)] p-4'
const pill = 'cursor-pointer rounded-full bg-[var(--chip)] px-3 py-1.5 text-[12.5px] font-bold text-brand-600'
const head = 'mb-2 mt-5 px-1 text-xs font-bold text-muted'

export default function GroupSettings({ group, members, profiles, invite, customCats, balance, userId, reload, onClose, onDeleted }) {
  const [name, setName] = useState(group.name)
  const [target, setTarget] = useState(group.target_amount ? String(group.target_amount) : '')
  const catKind = 'pengeluaran'
  const [catName, setCatName] = useState('')
  const pname = (id) => profiles[id]?.full_name ?? 'Anggota'
  const [tdate, setTdate] = useState(group.target_date ?? '')
  const run = async (fn, ok) => {
    const { error } = await fn()
    if (error) return toast.error(error.message)
    if (ok) toast.success(ok)
    await reload()
  }

  const copy = async () => {
    try { await navigator.clipboard.writeText(invite?.code ?? ''); toast.success('Kode disalin') }
    catch { toast.error('Tidak bisa menyalin, salin manual.') }
  }

  const addCat = async () => {
    const n = catName.trim()
    if (!n) return toast.error('Nama kategori wajib diisi')
    const exists = [...DEFAULT_CATS[catKind], ...customCats.filter((c) => c.kind === catKind).map((c) => c.name)]
      .some((c) => c.toLowerCase() === n.toLowerCase())
    if (exists) return toast.error('Kategori itu sudah ada')
    setCatName('')
    await run(() => supabase.from('group_categories').insert({ group_id: group.id, kind: catKind, name: n }))
  }

  return (
    <div className="soft-form">
      <div className="flex items-center justify-between">
        <h3 className="m-0 text-xl font-extrabold">Pengaturan</h3>
        <button className={pillBtn2 + ' !min-h-10 !px-4 !py-1.5'} onClick={onClose}>Selesai</button>
      </div>

      <h4 className={head}>Kode undangan</h4>
      <section className={box}>
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1 truncate rounded-2xl bg-brand-100 px-3 py-3 text-center text-[19px] font-extrabold tracking-[0.16em] text-brand-600">
            {invite?.code ?? '-'}
          </div>
          <button className={pillBtn2 + ' !px-3.5'} onClick={copy} aria-label="Salin kode"><Icon name="copy" size={18} /></button>
        </div>
        <div className="mt-2.5 flex items-center justify-between gap-3">
          <p className="m-0 text-xs text-muted">Kode lama tidak berlaku setelah dibuat ulang.</p>
          <button className={pill + ' shrink-0'} onClick={async () => {
            if (await ask('Buat kode baru? Kode lama tidak bisa dipakai lagi.'))
              run(() => supabase.rpc('regen_invite', { p_gid: group.id }), 'Kode baru dibuat')
          }}>Buat ulang</button>
        </div>
      </section>

      <h4 className={head}>Info tabungan</h4>
      <section className={box + ' relative z-10'}>
        <label className={label + ' !mt-0'}>Nama</label>
        <input className={input} value={name} onChange={(e) => setName(e.target.value)} />
        <label className={label}>Target (kosongkan kalau tidak ada)</label>
        <MoneyInput value={target} onChange={setTarget} />
        <label className={label}>Target tanggal (opsional)</label>
        <DateField value={tdate} onChange={setTdate} onClear={() => setTdate('')} />
        <button className={pillBtn + ' mt-4 w-full'} onClick={() => {
          if (!name.trim()) return toast.error('Nama wajib diisi')
          run(() => supabase.from('groups').update({ target_date: tdate || null, name: name.trim(), target_amount: Number(target) || null }).eq('id', group.id), 'Tersimpan')
        }}>Simpan</button>
      </section>

      <h4 className={head}>Kategori pengeluaran</h4>
      <section className={box}>
        {customCats.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-2">
            {customCats.map((c) => (
              <span key={c.id} className="inline-flex items-center gap-1.5 rounded-full bg-brand-100 py-1 pl-3 pr-1.5 text-[13px] font-bold text-brand-600">
                {c.name}
                <button aria-label={`Hapus ${c.name}`} className="cursor-pointer rounded-full p-1"
                        onClick={() => run(() => supabase.from('group_categories').delete().eq('id', c.id))}>
                  <Icon name="x" size={13} />
                </button>
              </span>
            ))}
          </div>
        )}
        <div className="flex gap-2">
          <input className={input} aria-label="Nama kategori" value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="misal: Hotel" />
          <button className={pillBtn + ' shrink-0'} onClick={addCat}>Tambah</button>
        </div>
      </section>

      <h4 className={head}>Anggota · {members.length} dari 5</h4>
      <section className={box + ' !py-1'}>
        {members.map((m) => (
          <div key={m.user_id} className="flex min-h-16 items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar p={profiles[m.user_id]} size={40} />
              <div className="min-w-0">
                <div className="truncate text-sm font-bold">{pname(m.user_id)}{m.user_id === userId && ' (kamu)'}</div>
                <div className="text-xs text-muted">{m.role === 'leader' ? 'Leader' : 'Anggota'}</div>
              </div>
            </div>
            {m.user_id !== userId && (
              <div className="flex shrink-0 gap-1.5">
                <button className={pill} onClick={async () => {
                  if (await ask(`Jadikan ${pname(m.user_id)} leader? Kamu akan menjadi anggota biasa.`))
                    run(() => supabase.rpc('transfer_leader', { p_gid: group.id, p_uid: m.user_id }), 'Leader dialihkan')
                }}>Leader</button>
                <button className={pill + ' !text-neg'} onClick={async () => {
                  if (await ask(`Keluarkan ${pname(m.user_id)}? Setoran bersihnya akan ditarik setelah 24 jam.`))
                    run(() => supabase.rpc('kick_member', { p_gid: group.id, p_uid: m.user_id }), 'Anggota dikeluarkan')
                }}>Keluarkan</button>
              </div>
            )}
          </div>
        ))}
      </section>

      <h4 className={head}>Zona berbahaya</h4>
      <section className={box}>
        <button className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--alert-bg)] px-4 py-3 text-sm font-bold text-neg disabled:cursor-not-allowed disabled:opacity-50"
                disabled={balance !== 0}
                onClick={async () => {
                  if (!await ask('Hapus tabungan ini beserta seluruh riwayatnya?')) return
                  const { error } = await supabase.rpc('delete_group', { p_gid: group.id })
                  if (error) return toast.error(error.message)
                  onDeleted()
                }}>
          <Icon name="trash" size={18} />
          Hapus tabungan
        </button>
        <p className="mb-0 mt-2 text-xs text-muted">
          Hanya bisa kalau saldo Rp 0 (sekarang {rupiah(balance)}).
        </p>
      </section>
    </div>
  )
}
