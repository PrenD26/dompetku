import { useState } from 'react'
import { MoreList } from './PlanHome'
import { pengingatAktif, pengingatTersedia, setPengingat } from '../../lib/view/pengingat'
import { toast } from '../../lib/view/toast'

/* Pintu masuk tiga fitur di bawah halaman Anggaran. Pengingat hanya ada di APK. */
export default function FiturRows({ userId, onBeli, onRekap }) {
  const [on, setOn] = useState(() => pengingatAktif(userId))
  const toggle = async () => {
    try {
      if (!(await setPengingat(userId, !on))) return toast.error('Izinkan notifikasi Avara di pengaturan HP.')
      setOn(!on)
      /* Jadwal disusun ulang oleh usePengingat. */
      window.dispatchEvent(new Event('avara:pengingat'))
      toast.success(on ? 'Pengingat dimatikan' : 'Pengingat dinyalakan', { id: 'saved' })
    } catch { toast.error('Pengingat belum bisa diatur.') }
  }
  const items = [
    { key: 'beli', label: 'Aman gak kalau beli ini?', icon: 'trend', tint: 'green', onClick: onBeli },
    { key: 'rekap', label: 'Rekap siklus lalu', icon: 'trend', tint: 'orange', onClick: onRekap },
  ]
  if (pengingatTersedia()) items.push({ key: 'ingat', label: `Pengingat jatuh tempo: ${on ? 'Nyala' : 'Mati'}`, icon: 'trend', tint: 'pink', onClick: toggle })
  return <MoreList items={items} />
}
