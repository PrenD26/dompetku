import SegTabs from '../ui/SegTabs'
import { navTransition } from '../../lib/view/vt'

/* Tab di kepala panel "Anggaran, arus kas & saran" (Kelola). Ketiganya dulu tiga
   baris menu dan tiga panel terpisah; sekarang satu pintu dengan tab, sama seperti
   kartu "Siklus ini" di Ringkasan (`CycleCard`).

   Nilainya sengaja tetap kunci panel lama (`anggaran`, `arus-kas`, `saran`), jadi
   semua pemanggil lama — saran yang membuka Anggaran, kartu Ringkasan, perintah
   suara "buka saran" — tetap jalan tanpa diubah. Pindah tab = `setPanel` biasa;
   entri riwayat tidak bertambah, jadi back tetap satu langkah. */

export const SIKLUS_KEYS = ['anggaran', 'arus-kas', 'saran']

export default function SiklusTabs({ value, onChange, insightCount = 0 }) {
  const items = [
    { key: 'anggaran', label: 'Anggaran' },
    { key: 'arus-kas', label: 'Arus kas' },
    { key: 'saran', label: insightCount > 0 ? `Saran · ${insightCount}` : 'Saran' },
  ]
  return (
    <SegTabs className="mt-4" role="tablist" label="Bagian siklus" items={items} value={value}
             itemClass="text-[12.5px]"
             onChange={(k) => { if (k !== value) navTransition('fade', () => onChange(k)) }} />
  )
}
