import { useEffect, useState } from 'react'

export default function ProgressBar({ value, tone = '', thin = false, onHero = false }) {
  const [w, setW] = useState(0)
  useEffect(() => {
    const id = requestAnimationFrame(() => setW(Math.max(0, Math.min(100, value || 0))))
    return () => cancelAnimationFrame(id)
  }, [value])
  return (
    <div className={'pbar ' + (onHero ? 'pbar-hero ' : '') + (thin ? '!h-1.5' : '')}
         role="progressbar" aria-valuenow={Math.round(value || 0)} aria-valuemin={0} aria-valuemax={100}>
      <div className={'pfill ' + tone} style={{ width: w + '%' }} />
    </div>
  )
}