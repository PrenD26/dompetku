import SegTabs from '../ui/SegTabs'
import { navTransition } from '../../lib/view/vt'
import { DESK_SEG } from '../layout/Desktop'

/* Tab di kepala panel siklus (Kelola): Anggaran, Berulang, Arus kas.
   Saran tidak ikut di sini — ketuk kartu Saran membuka modal isi saran saja,
   bukan bergabung ke empat tab. Berulang tetap di sini karena jadwalnya dipakai
   prakiraan Arus kas.

   Kunci panel tetap `anggaran`, `berulang`, `arus-kas` supaya pemanggil lama
   (kartu Ringkasan, perintah suara) tidak berubah. Pindah tab = setPanel;
   riwayat tidak bertambah, back tetap satu langkah. */

export const SIKLUS_KEYS = ['anggaran', 'berulang', 'arus-kas']

export default function SiklusTabs({ value, onChange }) {
  const items = [
    { key: 'anggaran', label: 'Anggaran' },
    { key: 'berulang', label: 'Berulang' },
    { key: 'arus-kas', label: 'Arus kas' },
  ]
  return (
    <SegTabs className={'mt-4 ' + DESK_SEG} role="tablist" label="Bagian siklus" items={items} value={value}
             itemClass="text-[12.5px]"
             onChange={(k) => { if (k !== value) navTransition('fade', () => onChange(k)) }} />
  )
}
