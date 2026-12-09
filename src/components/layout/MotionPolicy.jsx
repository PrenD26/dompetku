import { MotionConfig } from 'motion/react'
import { useGerak } from '../../lib/view/smooth'

/* Satu kebijakan gerak untuk semua animasi Motion. Level efektif sudah
   memperhitungkan `prefers-reduced-motion` dari OS (lib/view/gerak.js).

   `always` = transform dan layout dimatikan, opacity tetap. Dipakai Mati/Halus;
   `never` = semua animasi Motion jalan (Sedang/Penuh). */
export default function MotionPolicy({ children }) {
  const level = useGerak()
  const calm = level === 'mati' || level === 'halus'
  return <MotionConfig reducedMotion={calm ? 'always' : 'never'}>{children}</MotionConfig>
}
