import { useEffect } from 'react'
import { motion, useSpring, useTransform } from 'motion/react'
import { rupiah } from '../../lib/util/format'
import { reduced } from '../../lib/view/smooth'
import { SPRING_COUNT } from '../../lib/view/motion'

/* Nominal uang yang bergerak ke nilai barunya, bukan melompat. Dipakai di angka besar yang
   berubah setelah simpan/muat ulang (total saldo, total kekayaan, nilai investasi).

   Teks bergerak diperbarui lewat MotionValue, jadi tidak ada render React tiap frame. Teks itu
   `aria-hidden`; pembaca layar membaca satu nilai akhir yang diam, supaya angka perantara tidak
   diumumkan berulang kali bila komponen ini berada di dalam wilayah live.

   Gerak dikurangi (`prefers-reduced-motion`) langsung melompat ke nilai akhir. Nilai akhir selalu
   angka asli: pembulatan hanya untuk teks, lalu spring berhenti tepat di target.

   Saat angkanya disamarkan, pemanggil menampilkan teks samar sendiri — jangan animasikan, karena
   panjang teksnya tidak lagi mewakili nominal. */
export default function AnimatedRupiah({ value, format = rupiah, ...rest }) {
  const target = Math.round(Number(value) || 0)
  const spring = useSpring(target, SPRING_COUNT)
  const text = useTransform(spring, (v) => format(Math.round(v)))

  useEffect(() => {
    if (reduced()) spring.jump(target)
    else spring.set(target)
  }, [spring, target])

  return (
    <span {...rest}>
      <motion.span aria-hidden="true">{text}</motion.span>
      <span className="sr-only">{format(target)}</span>
    </span>
  )
}
