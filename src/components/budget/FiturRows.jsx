import { MoreList } from './PlanHome'

/* Pintu masuk fitur di bawah halaman Anggaran. Pengingat notifikasi ada di Pengaturan > Notifikasi. */
export default function FiturRows({ onBeli, onRekap }) {
  const items = [
    { key: 'beli', label: 'Aman gak kalau beli ini?', icon: 'trend', tint: 'green', onClick: onBeli },
    { key: 'rekap', label: 'Rekap siklus lalu', icon: 'trend', tint: 'orange', onClick: onRekap },
  ]
  return <MoreList items={items} />
}
