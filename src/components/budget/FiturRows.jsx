import { MoreList } from './PlanHome'

/* Pintu masuk fitur di bawah halaman Anggaran. Pengingat notifikasi ada di Pengaturan > Notifikasi. */
export default function FiturRows({ onBeli, onRekap, onTrip, onIngin, onHarga }) {
  const items = [
    { key: 'beli', label: 'Aman gak kalau beli ini?', icon: 'trend', tint: 'green', onClick: onBeli },
    { key: 'ingin', label: 'Daftar keinginan', icon: 'trend', tint: 'blue', onClick: onIngin },
    { key: 'harga', label: 'Harga barang', icon: 'receipt', tint: 'blue', onClick: onHarga },
    { key: 'perjalanan', label: 'Mode perjalanan', icon: 'trend', tint: 'blue', onClick: onTrip },
    { key: 'rekap', label: 'Rekap siklus lalu', icon: 'trend', tint: 'orange', onClick: onRekap },
  ]
  return <MoreList items={items} />
}
