import { effectiveGerak } from './gerak'

/* Perayaan singkat saat tujuan tercapai atau hutang lunas: centang membesar + percikan.
   Tidak menghalangi ketukan. Halus: centang saja. Mati: tidak ada. */
export function rayakan() {
  const level = effectiveGerak()
  if (level === 'mati' || typeof document === 'undefined' || !document.body.animate) return
  const box = document.createElement('div')
  box.setAttribute('aria-hidden', 'true')
  box.style.cssText = 'position:fixed;inset:0;z-index:90;display:grid;place-items:center;pointer-events:none'
  const dot = document.createElement('div')
  dot.textContent = '\u2713'
  dot.style.cssText = 'grid-area:1/1;width:96px;height:96px;border-radius:48px;display:grid;place-items:center;background:var(--a500);color:#fff;font-size:52px;font-weight:800'
  box.append(dot)
  dot.animate([
    { transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: 0.25 },
    { transform: 'scale(1)', opacity: 1, offset: 0.4 }, { transform: 'scale(1)', opacity: 1, offset: 0.8 },
    { transform: 'scale(.9)', opacity: 0 },
  ], { duration: 1300, fill: 'forwards' })
  const warna = ['var(--a500)', '#F5B524', '#22A06B', '#E5484D']
  for (let i = 0; level === 'penuh' && i < 18; i++) {
    const p = document.createElement('i')
    const sudut = (i / 18) * Math.PI * 2
    const jauh = 90 + (i % 3) * 34
    p.style.cssText = `grid-area:1/1;width:10px;height:10px;border-radius:3px;background:${warna[i % warna.length]}`
    box.append(p)
    p.animate([
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
      { transform: `translate(${Math.cos(sudut) * jauh}px, ${Math.sin(sudut) * jauh + 40}px) rotate(220deg) scale(.4)`, opacity: 0 },
    ], { duration: 900, delay: 180, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'both' })
  }
  document.body.append(box)
  setTimeout(() => box.remove(), 1400)
}
