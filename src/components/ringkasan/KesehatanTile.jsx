import { RuasSehat } from '../kesehatan/CekKesehatan'

/* Widget Ringkasan "Cek kesehatan": skor singkat dan satu hal yang paling perlu dilihat. */
export default function KesehatanTile({ data, onOpen }) {
  const { darurat, menabung, cicilan, naik, sehat, jumlah } = data
  const perlu = darurat && !darurat.sehat ? 'Dana darurat masih kurang'
    : cicilan && !cicilan.sehat ? 'Porsi cicilan terlalu besar'
      : menabung && !menabung.sehat ? 'Rasio menabung masih kurang'
        : naik && !naik.sehat ? 'Total kekayaan turun' : 'Semua pemeriksaan sehat'
  return (
    <button type="button" onClick={onOpen} aria-label={`Cek kesehatan: ${sehat} dari ${jumlah} sehat. ${perlu}`}
            className="wgt flex w-full min-w-0 cursor-pointer flex-col gap-2.5 text-left">
      <span className="text-[13px] font-semibold leading-[18px] text-muted">Cek kesehatan</span>
      <span className="text-[24px] font-extrabold leading-tight">{sehat} dari {jumlah} sehat</span>
      <RuasSehat sehat={sehat} jumlah={jumlah} />
      <span className="truncate text-[12.5px] font-medium text-muted">{perlu}</span>
    </button>
  )
}
