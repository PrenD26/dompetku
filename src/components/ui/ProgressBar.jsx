import { useEffect, useState } from 'react'

/* Bilah progres: kapsul lurus, dipakai di daftar dan kartu. Lebar meluncur
   dari 0 ke nilai saat pertama tampil, lalu mengikuti perubahan data. */
const clamp = (v) => Math.max(0, Math.min(100, Number(v) || 0))

export default function ProgressBar({ value, tone = '', thin = false }) {
  const [w, setW] = useState(0)
  useEffect(() => {
    const id = requestAnimationFrame(() => setW(clamp(value)))
    return () => cancelAnimationFrame(id)
  }, [value])
  return (
    <div className={'pbar ' + (thin ? '!h-1.5' : '')}
         role="progressbar" aria-valuenow={Math.round(value || 0)} aria-valuemin={0} aria-valuemax={100}>
      <div className={'pfill ' + tone} style={{ width: w + '%' }} />
    </div>
  )
}
