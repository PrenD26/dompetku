import Icon from '../ui/Icon'
import PaydayCard from './PaydayCard'
import { AlertCard } from './BudgetForm'

/* Lembar dari ikon gir di tab Rencana (HP): pengaturan yang mempengaruhi seluruh menu, bukan isi halaman.
   Tanggal gajian menentukan siklus Anggaran, Arus kas, dan Saran; pengingat anggaran meminta izin notifikasi
   (kartunya hilang setelah izin diberikan atau ditolak). Di laptop kedua kartu ini tetap ada di lembar
   Semua kategori. */
export default function PengaturanRencana({ userId, payday, online, onChanged, onClose }) {
  return (
    <div className="pb-2">
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 text-[20px] font-extrabold">Pengaturan Rencana</h2>
        <button type="button" onClick={onClose} aria-label="Tutup" className="grid h-11 w-11 cursor-pointer place-items-center text-muted">
          <Icon name="x" size={16} />
        </button>
      </div>
      <PaydayCard userId={userId} payday={payday} online={online} onChanged={onChanged} />
      <AlertCard />
    </div>
  )
}
