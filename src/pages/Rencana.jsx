import { Section, Row } from '../components/ui/Controls'

/* Menu Rencana (mode navigasi Dock): pintu satu ketukan ke anggaran dan tabungan, yang di mode
   Klasik tersembunyi di Pengaturan → Kelola keuangan. Tiap baris membuka panel yang sama dengan
   baris Kelola (`onOpen(kunciPanel, elemenAsal)`), jadi tombol back dan animasinya tidak berubah. */
export default function Rencana({ onOpen, budgetCount = 0, goalCount = 0, groupCount = 0 }) {
  const open = (key) => (e) => onOpen(key, e.currentTarget)
  return (
    <div className="pb-2">
      <Section label="Anggaran">
        <Row icon="chart" tint="blue" title="Anggaran dan arus kas"
             desc="Batas belanja per kategori, transaksi berulang, prakiraan arus kas, dan saran."
             value={budgetCount ? `${budgetCount} anggaran` : null} onClick={open('anggaran')} />
      </Section>
      <Section label="Tabungan">
        <Row icon="piggy-bank" tint="green" title="Tujuan tabungan"
             desc="Target yang ingin dicapai dan progresnya."
             value={goalCount ? `${goalCount} tujuan` : null} onClick={open('tujuan')} />
        <Row icon="users" tint="purple" title="Tabungan bersama"
             desc="Menabung bareng orang lain dalam satu kelompok."
             value={groupCount ? `${groupCount} kelompok` : null} onClick={open('bersama')} />
      </Section>
    </div>
  )
}
