import { useRef } from 'react'

/* Foto profil di kanan baris aksi OneHeader (mode navigasi Dock). Ketuk = buka Pengaturan.
   Lingkaran fotonya (`disc`) diteruskan ke `onOpen` sebagai asal animasi panel, sama seperti
   tombol Pengaturan di Dock klasik. Tanpa foto, inisial nama di atas latar aksen lembut. */
export default function ProfileButton({ avatar, name, onOpen, disabled = false }) {
  const disc = useRef(null)
  return (
    <button type="button" disabled={disabled} onClick={() => onOpen(disc.current)} aria-haspopup="dialog" aria-label="Pengaturan"
            className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full disabled:cursor-not-allowed disabled:opacity-60">
      {avatar ? (
        <img ref={disc} src={avatar} alt="" referrerPolicy="no-referrer" className="h-9 w-9 rounded-full object-cover" />
      ) : (
        <span ref={disc} className="grid h-9 w-9 place-items-center rounded-full bg-brand-100 text-[14px] font-bold text-brand-600">
          {name?.[0]?.toUpperCase()}
        </span>
      )}
    </button>
  )
}
