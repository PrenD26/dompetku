import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { toast, friendlyError } from '../../lib/view/toast'
import PaydayField from '../ui/PaydayField'
import { KCARD, KLABEL } from '../layout/KelolaHead'

/* Kartu "Siklus gajian" di panel Anggaran. Tanggal gajian menentukan awal dan akhir
   siklus yang dipakai Anggaran, Arus kas, dan Saran, jadi pengaturannya tinggal di
   sini (dulu di Pengaturan → Preferensi). Memilih tanggal langsung tersimpan.
   NULL/1 di database berarti bulan kalender, jadi pilihan 1 ditulis sebagai NULL. */
export default function PaydayCard({ userId, payday = null, online = true, onChanged }) {
  const [busy, setBusy] = useState(false)

  const save = async (day) => {
    if (busy || day === (payday ?? 1)) return
    if (!online) return toast.error('Mengubah tanggal gajian butuh internet.')
    setBusy(true)
    const { error } = await supabase.from('profiles')
      .update({ payday_day: day <= 1 ? null : day }).eq('id', userId)
    setBusy(false)
    if (error) return toast.error(friendlyError(error))
    await onChanged?.()
    toast.success('Tanggal gajian disimpan', { id: 'saved', duration: 2500 })
  }

  return (
    <>
      <h2 className={KLABEL}>Siklus gajian</h2>
      <div className={KCARD + (busy ? ' opacity-60' : '')}>
        <PaydayField value={payday ?? 1} onChange={save} />
      </div>
      {!online && <p className="mb-0 mt-2 px-2 text-[12px] text-muted">Mengubah tanggal gajian butuh internet.</p>}
    </>
  )
}
