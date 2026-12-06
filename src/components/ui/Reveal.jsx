import { useLayoutEffect, useRef } from 'react'
import { watchReveal } from '../../lib/view/reveal'

/* Pembungkus: isinya naik dan muncul saat pertama kali digulir ke layar (lihat lib/view/reveal.js).
   Yang sudah terlihat saat dipasang tidak dianimasikan. `as` mengganti tag (bawaan div). */
export default function Reveal({ as: Tag = 'div', className = '', children, ...rest }) {
  const ref = useRef(null)
  useLayoutEffect(() => watchReveal(ref.current), [])
  return <Tag ref={ref} className={className} {...rest}>{children}</Tag>
}
