import { AnimatePresence, motion } from 'motion/react'
import { COLLAPSE } from '../../lib/view/motion'
import { useGerak } from '../../lib/view/smooth'

/* Buka-tutup tinggi untuk daftar yang dilipat: kategori bawaan, kantong
   wallet, rincian aset, dan detail opsional. Satu gerak untuk semuanya —
   Motion, bukan transisi CSS `grid-template-rows`, supaya tinggi `auto` dan
   pembatalan saat diketuk lagi tetap mulus.

   `mati` (Preferensi → Animasi) = tinggi langsung berubah, tanpa gerak. */
export default function Collapse({ open, id, className = '', children }) {
  const settle = useGerak() === 'mati'
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div id={id} key="body"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={settle ? { duration: 0 } : COLLAPSE}
                    className={'overflow-hidden ' + className}>
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
