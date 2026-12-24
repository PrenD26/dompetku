import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import { toast } from '../../lib/view/toast'
import { pillBtn } from '../../lib/view/ui'
import Avatar from '../ui/Avatar'
import ProgressBar from '../ui/ProgressBar'
import Icon from '../ui/Icon'
import { ask } from '../../lib/view/confirm'
import { BOX, CIRCLE, SheetHead, AmountHead, TargetDate } from './GroupFormParts'

/* Susunannya sama dengan form lain: target besar di atas, lalu nama, tanggal, dan tombol simpan.
   Kode undangan dan anggota menyusul; aksi anggota disembunyikan di balik tombol "⋯". Hapus tabungan ada
   di kepala dan hanya aktif saat saldo Rp 0. Logika simpan tidak berubah. */
const ACT = 'min-h-11 flex-1 cursor-pointer rounded-full bg-[var(--chip)] px-3 text-[13px] font-bold '

export default function GroupSettings({ group, members, profiles, invite, balance, userId, reload, onClose, onDeleted }) {
  const [name, setName] = useState(group.name)
  const [target, setTarget] = useState(group.target_amount ? String(group.target_amount) : '')
  const pname = (id) => profiles[id]?.full_name ?? 'Anggota'
  const [tdate, setTdate] = useState(group.target_date ?? '')
  const [open, setOpen] = useState(null) // anggota yang tombol aksinya sedang terbuka
  const goal = Number(target) || 0
  const pct = goal > 0 ? Math.max(0, Math.min(100, (balance / goal) * 100)) : 0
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

  const save = (e) => {
    e.preventDefault()
    if (!name.trim()) return toast.error('Nama wajib diisi')
    run(() => supabase.from('groups').update({ target_date: tdate || null, name: name.trim(), target_amount: goal || null }).eq('id', group.id), 'Tersimpan')
  }

  const remove = async () => {
    if (!await ask('Hapus tabungan ini beserta seluruh riwayatnya?')) return
    const { error } = await supabase.rpc('delete_group', { p_gid: group.id })
    if (error) return toast.error(error.message)
    onDeleted()
  }

  return (
    <div className="soft-form">
      <SheetHead title="Pengaturan" sub={group.name} onClose={onClose}>
        <button type="button" className={CIRCLE + ' text-neg'} onClick={remove} disabled={balance !== 0} aria-label="Hapus tabungan">
          <Icon name="trash" size={18} />
        </button>
      </SheetHead>

      <form onSubmit={save}>
        <AmountHead id="grp-set-target" label="Target tabungan" value={target} onChange={setTarget}>
          Target tabungan
        </AmountHead>
        {goal > 0 && (
          <div className="mt-2 px-5 text-center">
            <ProgressBar thin value={pct} />
            <p className="mb-0 mt-1.5 text-[12.5px] tabular-nums text-muted">Terkumpul {rupiah(balance)} ({Math.round(pct)}%)</p>
          </div>
        )}

        <label className={BOX + ' mt-4 block px-4 py-3'}>
          <span className="block text-[12.5px] text-muted">Nama tabungan</span>
          <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)}
                 className="w-full bg-transparent p-0 text-[16px] font-semibold text-ink focus:outline-none" />
        </label>

        <TargetDate value={tdate} onChange={setTdate} />

        <button type="submit" className={pillBtn + ' mt-4 !min-h-14 w-full !text-base'}>Simpan perubahan</button>
      </form>

      <section className={BOX + ' mt-5 flex items-center gap-2 py-3 pl-4 pr-3'}>
        <div className="min-w-0 flex-1">
          <p className="m-0 text-[12.5px] text-muted">Kode undangan</p>
          <p className="m-0 truncate text-[20px] font-extrabold tracking-[0.14em]">{invite?.code ?? '-'}</p>
        </div>
        <button type="button" aria-label="Buat ulang kode" title="Buat ulang kode"
                className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--chip)] text-brand-600"
                onClick={async () => {
                  if (await ask('Buat kode baru? Kode lama tidak bisa dipakai lagi.'))
                    run(() => supabase.rpc('regen_invite', { p_gid: group.id }), 'Kode baru dibuat')
                }}>
          <Icon name="av-repeat" size={18} />
        </button>
        <button type="button" onClick={copy}
                className="min-h-11 shrink-0 cursor-pointer rounded-full bg-brand-500 px-4 text-[13px] font-bold text-white">Salin</button>
      </section>

      <section className={BOX + ' mt-3 px-4 py-3'}>
        <div className="flex justify-between text-[14px] font-bold">
          <span>Anggota</span><span className="text-muted">{members.length} dari 5</span>
        </div>
        {members.map((m) => (
          <div key={m.user_id} className="pt-2.5">
            <div className="flex min-h-12 items-center gap-3">
              <Avatar p={profiles[m.user_id]} size={40} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold">{pname(m.user_id)}{m.user_id === userId && ' (kamu)'}</div>
                <div className="text-xs text-muted">{m.role === 'leader' ? 'Leader' : 'Anggota'}</div>
              </div>
              {m.user_id !== userId && (
                <button type="button" aria-expanded={open === m.user_id} aria-label={`Kelola ${pname(m.user_id)}`}
                        onClick={() => setOpen(open === m.user_id ? null : m.user_id)}
                        className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-xl font-extrabold text-muted">⋯</button>
              )}
            </div>
            {open === m.user_id && (
              <div className="flex gap-2 pl-[52px] pt-1.5">
                <button type="button" className={ACT + 'text-brand-600'} onClick={async () => {
                  if (await ask(`Jadikan ${pname(m.user_id)} leader? Kamu akan menjadi anggota biasa.`))
                    run(() => supabase.rpc('transfer_leader', { p_gid: group.id, p_uid: m.user_id }), 'Leader dialihkan')
                }}>Jadikan leader</button>
                <button type="button" className={ACT + 'text-neg'} onClick={async () => {
                  if (await ask(`Keluarkan ${pname(m.user_id)}? Setoran bersihnya akan ditarik setelah 24 jam.`))
                    run(() => supabase.rpc('kick_member', { p_gid: group.id, p_uid: m.user_id }), 'Anggota dikeluarkan')
                }}>Keluarkan</button>
              </div>
            )}
          </div>
        ))}
      </section>

      <p className="mb-0 mt-3 text-center text-xs text-muted">
        Tabungan bisa dihapus kalau saldonya Rp 0 (sekarang {rupiah(balance)}).
      </p>
    </div>
  )
}
