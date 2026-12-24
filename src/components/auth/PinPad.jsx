import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import Icon from '../ui/Icon'
import { SHAKE, SPRING_POP } from '../../lib/view/motion'

const TOMBOL =
  'h-[clamp(3.25rem,8vh,4rem)] w-full cursor-pointer select-none rounded-3xl border border-line bg-white '
  + 'text-[22px] font-bold text-ink transition-transform active:scale-95 '
  + 'disabled:cursor-not-allowed disabled:opacity-40'

/* Papan angka bersama untuk membuat dan membuka PIN.
   Tombolnya sengaja besar dan berjarak cukup supaya tidak salah tekan.
   Induk mengosongkan angka lewat prop `key` (remount), jadi tidak ada efek
   yang menyetel state saat render. */
export default function PinPad({ length = 4, onComplete, disabled = false, error = '', nada = 'biasa' }) {
  const [value, setValue] = useState('')

  const press = (d) => {
    if (disabled || value.length >= length) return
    const next = value + d
    setValue(next)
    if (next.length === length) onComplete?.(next)
  }

  const isi = error && !value.length ? 'bg-[#C4453C]' : nada === 'buka' ? 'bg-[#168A57]' : nada === 'buat' ? 'bg-[#6B4FD0]' : 'bg-brand-500'

  const del = () => {
    if (disabled || !value) return
    setValue((v) => v.slice(0, -1))
  }

  // Dukungan papan ketik untuk desktop
  useEffect(() => {
    const onKey = (e) => {
      if (disabled || e.metaKey || e.ctrlKey || e.altKey) return
      if (/^[0-9]$/.test(e.key)) { e.preventDefault(); press(e.key) }
      else if (e.key === 'Backspace') { e.preventDefault(); del() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div>
      <motion.div role="status" aria-live="polite" animate={error ? SHAKE : { x: 0 }}
                  className="flex min-h-5 items-center justify-center gap-[18px]">
        {Array.from({ length }).map((_, i) => (
          <motion.span key={i} aria-hidden="true" animate={{ scale: i < value.length ? 1.3 : 1 }}
                       transition={SPRING_POP}
                       className={'h-3.5 w-3.5 rounded-full '
                         /* Setelah salah, papan dipasang ulang: titik kosong ikut merah sampai angka diketik. */
                         + (i < value.length ? isi : error && !value.length ? isi : 'bg-brand-100')} />
        ))}
        <span className="sr-only">{value.length} dari {length} angka terisi</span>
      </motion.div>

      <p className={'mb-0 mt-2 min-h-[18px] text-center text-[12px] font-semibold text-neg '
        + (error ? '' : 'invisible')}
         aria-live="assertive" role="alert">
        {error || ' '}
      </p>

      <div className="mt-3 grid grid-cols-3 gap-2.5">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} type="button" onClick={() => press(d)} disabled={disabled} className={TOMBOL}>
            {d}
          </button>
        ))}
        <span aria-hidden="true" />
        <button type="button" onClick={() => press('0')} disabled={disabled} className={TOMBOL}>
          0
        </button>
        <button type="button" onClick={del} disabled={disabled || !value.length} aria-label="Hapus satu angka"
                className="grid h-14 w-full cursor-pointer select-none place-items-center rounded-2xl text-muted transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-40">
          <Icon name="av-backspace" size={24} />
        </button>
      </div>
    </div>
  )
}
