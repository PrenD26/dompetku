import SegTabs from '../ui/SegTabs'
import { navTransition } from '../../lib/view/vt'
import { DESK_SEG } from '../layout/Desktop'

/* Tab di kepala panel "Tabungan" (Kelola): Tujuan tabungan pribadi dan Tabungan
   bersama. Dulu dua baris menu dan dua panel terpisah; sekarang satu pintu dengan
   tab, sama seperti `SiklusTabs`.

   Nilainya sengaja tetap kunci panel lama (`tujuan`, `bersama`), jadi semua
   pemanggil lama — kartu Ringkasan, saran "Buat tujuan", perintah suara
   "buka tabungan bersama" — tetap jalan tanpa diubah. Pindah tab = `setPanel`
   biasa; entri riwayat tidak bertambah, jadi back tetap satu langkah. Hanya
   dipasang di layar daftar; form dan detail tetap layar penuh dengan tombol
   kembali sendiri. */

export default function TabunganTabs({ value, onChange }) {
  const items = [
    { key: 'tujuan', label: 'Tujuan' },
    { key: 'bersama', label: 'Bersama' },
  ]
  return (
    <SegTabs className={'mt-4 ' + DESK_SEG} role="tablist" label="Bagian tabungan" items={items} value={value}
             itemClass="text-[12.5px]"
             onChange={(k) => { if (k !== value) navTransition('fade', () => onChange(k)) }} />
  )
}
