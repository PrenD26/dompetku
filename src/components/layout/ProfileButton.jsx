import { useRef } from 'react'

/* Foto profil di kanan baris aksi OneHeader di HP (kedua gaya bilah). Ketuk = buka Pengaturan.
   Lingkaran fotonya (`disc`) diteruskan ke `onOpen` sebagai asal animasi panel. Tanpa foto, inisial nama di atas latar aksen lembut. */
export default function ProfileButton({ avatar, name, onOpen, disabled = false }) {
  const disc = useRef(null)
  return (
    <button type="button" disabled={disabled} onClick={() => onOpen(disc.current)} aria-haspopup="dialog" aria-label="Pengaturan"
            className="-mr-0.5 grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full disabled:cursor-not-allowed disabled:opacity-60">
      {avatar ? (
        <img ref={disc} src={avatar} alt="" referrerPolicy="no-referrer" className="h-[42px] w-[42px] rounded-full object-cover" />
      ) : (
        <span ref={disc} className="grid h-[42px] w-[42px] place-items-center rounded-full bg-brand-100 text-[16px] font-bold text-brand-600">
          {name?.[0]?.toUpperCase()}
        </span>
      )}
    </button>
  )
}
