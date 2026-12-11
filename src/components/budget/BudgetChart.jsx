import Ring from './BudgetRing'

/* Kartu Ringkasan: hanya cincin pemakaian anggaran, tanpa daftar kategori di
   bawahnya. Karena isinya cuma satu chart, kartunya dibuat kotak kecil — ia
   bisa berdiri sendiri di luar tumpukan kartu Siklus ini. Ketuk untuk membuka
   halaman Anggaran. */
export default function BudgetChart({ pct, onOpen }) {
  return (
    <button type="button" onClick={onOpen}
            aria-label={`Anggaran terpakai ${Math.round(pct)} persen. Buka halaman Anggaran`}
            className="flex aspect-square w-full max-w-[240px] cursor-pointer flex-col items-center justify-center gap-2 rounded-card border border-line bg-white p-3 text-center">
      <span className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Anggaran</span>
      <Ring pct={pct} size={88} caption="terpakai" />
    </button>
  )
}
