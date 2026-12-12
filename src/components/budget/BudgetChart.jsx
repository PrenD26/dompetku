import { maskedRupiah } from '../../lib/util/format'
import Ring from './BudgetRing'

/* Kartu Ringkasan: cincin pemakaian anggaran dan sisa anggaran, tanpa daftar
   kategori. Karena isinya ringkas, kartunya tetap kotak kecil — ia bisa
   berdiri sendiri di luar tumpukan kartu Siklus ini. Ketuk untuk membuka
   halaman Anggaran. */
export default function BudgetChart({ pct, left = 0, onOpen }) {
  const over = left < 0
  return (
    <button type="button" onClick={onOpen}
            aria-label={`Anggaran terpakai ${Math.round(pct)} persen, ${over ? 'lewat' : 'sisa'} ${maskedRupiah(Math.abs(left))}. Buka halaman Anggaran`}
            className="flex aspect-square w-full max-w-[240px] cursor-pointer flex-col items-center justify-center gap-1 rounded-card border border-line bg-white p-2 text-center">
      <span className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-muted">Anggaran</span>
      <span className="aspect-square w-[54%] max-w-[104px]">
        <Ring pct={pct} size={96} caption="terpakai" className="h-full w-full" />
      </span>
      <span className="flex flex-col items-center leading-tight">
        <span className="text-[10px] font-semibold text-muted">{over ? 'Lewat anggaran' : 'Sisa anggaran'}</span>
        <span className={'text-[14px] font-extrabold tabular-nums ' + (over ? 'text-neg' : '')}>
          {maskedRupiah(Math.abs(left))}
        </span>
      </span>
    </button>
  )
}
