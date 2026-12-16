import OneHeader from './OneHeader'
import KelolaHead, { useEmbedded } from './KelolaHead'

/* Bingkai halaman penuh untuk menu Kelola dan semua sub-halamannya, supaya
   tampilannya sama dengan Profil: panel layar penuh berlatar `--base`, kartu
   putih rata (tanpa gradasi, lihat `[data-flat]` di index.css), lebar maksimum
   md di HP dan lebih lega di komputer, serta jarak aman di bawah layar (jarak
   aman atas dipegang bilah `OneHeader`).

   Bingkainya sendiri yang memberi `px-3` (margin samping One UI) dan jarak aman. Isi sub-halaman
   (KelolaHead, kartu, formulir) cukup menaruh kontennya apa adanya. Bila `on`
   salah, anak dikembalikan tanpa pembungkus sehingga panel lain (Cari, Catat,
   dst.) tidak terpengaruh. */
export default function KelolaFrame({ on = true, children }) {
  if (!on) return <>{children}</>
  return (
    <div data-flat="" className="mx-auto w-full max-w-md px-3 pb-[max(1.75rem,env(safe-area-inset-bottom))] lg:max-w-5xl lg:px-6 xl:max-w-6xl">
      {children}
    </div>
  )
}

/* Judul besar menu Kelola, meniru kepala halaman Profil: judul 32 px di kiri dan tombol
   tutup bulat di kanan, satu baris dan sama-sama rata tengah vertikal. */
export function KelolaTitle({ title, onClose }) {
  /* Tertanam di menu Rencana/Kekayaan: kepala diurus `KelolaHead` (tanpa OneHeader kedua). */
  if (useEmbedded()) return <KelolaHead title={title} onBack={onClose} />
  return <OneHeader title={title} onBack={onClose} backLabel="Kembali" />
}
