import SegTabs from '../ui/SegTabs'
import { navTransition } from '../../lib/view/vt'

/* Tab di kepala panel "Hutang & tagihan" (Kelola): Hutang & Piutang dan Transaksi
   berulang. Keduanya punya jatuh tempo dan sudah digabung di `DueCard` Ringkasan,
   di prakiraan arus kas, dan di saran "Tagihan dekat"; dulu hanya menunya yang
   terpisah.

   Sama seperti `SiklusTabs`: nilainya tetap kunci panel lama (`hutang-piutang`,
   `berulang`), jadi semua pemanggil lama jalan tanpa diubah dan pindah tab tidak
   menambah entri riwayat. Hanya dipasang di layar daftar; form dan detail
   tetap layar penuh dengan tombol kembali sendiri. */

export const TAGIHAN_KEYS = ['hutang-piutang', 'berulang']

export default function TagihanTabs({ value, onChange }) {
  const items = [
    { key: 'hutang-piutang', label: 'Hutang & Piutang' },
    { key: 'berulang', label: 'Berulang' },
  ]
  return (
    <SegTabs className="mt-4" role="tablist" label="Bagian tagihan" items={items} value={value}
             itemClass="text-[12.5px]"
             onChange={(k) => { if (k !== value) navTransition('fade', () => onChange(k)) }} />
  )
}
