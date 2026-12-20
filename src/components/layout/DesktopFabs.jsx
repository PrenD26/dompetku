import { useRef } from 'react'
import Icon from '../ui/Icon'
import { LogoMark } from '../ui/Logo'

/* Tombol melayang desktop (lg ke atas), kanan bawah: asisten AI (lingkaran, tint aksen) di kiri
   tombol Catat (pil aksen penuh). Ketuk AI membuka pil tanya (`onAsk` menerima tombolnya sebagai asal
   animasi pil); AI disembunyikan selama pil tampil (`aiOn`), sama seperti di Dock HP. Catat membuka
   form Catat. Tombol HP ada di Dock.jsx; keduanya tidak pernah tampil bersamaan. */
export default function DesktopFabs({ onAdd, onAsk, disabled = false, aiOn = false, enter = false }) {
  const aiBtn = useRef(null)
  return (
    <div className={'pointer-events-none fixed bottom-7 right-5 z-40 hidden items-center gap-2.5 lg:flex' + (enter ? ' app-rise app-rise-late' : '')}>
      {onAsk && !aiOn && (
        <button type="button" ref={aiBtn} disabled={disabled} onClick={() => onAsk(aiBtn.current)}
                aria-label="Asisten AI Avara"
                className="ai-fab pop-shadow pointer-events-auto grid h-14 w-14 shrink-0 cursor-pointer place-items-center rounded-full disabled:cursor-not-allowed disabled:opacity-60">
          <LogoMark size={28} />
        </button>
      )}
      <button type="button" disabled={disabled} onClick={onAdd} aria-label="Catat transaksi"
              className="pop-shadow pointer-events-auto flex h-14 shrink-0 cursor-pointer items-center gap-2.5 rounded-[20px] bg-brand-500 pl-5 pr-6 text-[17px] font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-60">
        <Icon name="plus" size={22} />
        Catat
      </button>
    </div>
  )
}
