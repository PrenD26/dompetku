/* Tiga pilihan membuat tabungan: tujuan pribadi, tabungan bersama, gabung pakai kode. Dipakai di lembar
   tombol + dan di kartu kosong halaman Tabungan. Pilihan bersama dan gabung hanya tampil bila callback-nya
   ada (butuh internet). `guide` memasang penanda tur Guide di pilihan pertama. */
const OPT = 'flex min-h-[60px] w-full cursor-pointer flex-col items-start justify-center gap-0.5 rounded-box bg-[var(--chip)] px-4 py-3 text-left'

export default function SavingsOptions({ onPersonal, onShared, onJoin, guide = false }) {
  return (
    <div className="space-y-2.5">
      <button type="button" className={OPT} onClick={onPersonal} data-guide={guide ? 'tujuan-tambah' : undefined}>
        <span className="text-[15px] font-bold">Tujuan pribadi</span>
        <span className="text-[13px] text-muted">Hanya kamu yang melihat</span>
      </button>
      {onShared && (
        <button type="button" className={OPT} onClick={onShared}>
          <span className="text-[15px] font-bold">Tabungan bersama</span>
          <span className="text-[13px] text-muted">Menabung bareng pasangan atau teman</span>
        </button>
      )}
      {onJoin && (
        <button type="button" className={OPT} onClick={onJoin}>
          <span className="text-[15px] font-bold">Gabung pakai kode</span>
          <span className="text-[13px] text-muted">Masuk ke tabungan yang sudah ada</span>
        </button>
      )}
    </div>
  )
}
