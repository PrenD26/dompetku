import { MotionConfig } from 'motion/react'
import { useGerak } from '../../lib/view/smooth'

/* Satu kebijakan gerak untuk semua animasi Motion. Level efektif sudah
   memperhitungkan `prefers-reduced-motion` dari OS (lib/view/gerak.js).

   `always` = transform dan layout dimatikan. Hanya Mati; Halus dan Penuh memakai `never`
   (semua animasi Motion jalan), bedanya Halus lebih singkat (preset di lib/view/motion.js). */
export default function MotionPolicy({ children }) {
  const level = useGerak()
  const calm = level === 'mati'
  return <MotionConfig reducedMotion={calm ? 'always' : 'never'}>{children}</MotionConfig>
}
