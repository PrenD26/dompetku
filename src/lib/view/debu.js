/* Efek "snap jadi debu" untuk toast yang ditimpa toast lain: salinan kartu lama tersapu dari kiri ke
   kanan sambil pecah jadi butiran yang terbang ke kanan atas. Panggil SEBELUM React mengganti isinya. */
export function snapDebu(card) {
  const root = document.documentElement
  if (!card || root.dataset.gerak === 'mati') return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  const r = card.getBoundingClientRect()
  if (!r.width) return false

  const ghost = card.cloneNode(true)
  ghost.removeAttribute('data-toast-key')
  ghost.removeAttribute('role')
  ghost.setAttribute('aria-hidden', 'true')
  ghost.classList.remove('anim-toast', 'pointer-events-auto')
  ghost.classList.add('snack-ghost')
  Object.assign(ghost.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` })

  const PAD = 70
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const canvas = document.createElement('canvas')
  canvas.className = 'snack-dust'
  canvas.setAttribute('aria-hidden', 'true')
  const w = r.width + PAD * 2
  const h = r.height + PAD * 2
  canvas.width = w * dpr
  canvas.height = h * dpr
  Object.assign(canvas.style, { left: `${r.left - PAD}px`, top: `${r.top - PAD}px`, width: `${w}px`, height: `${h}px` })

  const css = getComputedStyle(card)
  const bg = css.getPropertyValue('--snack-bg').trim() || '#2B303D'
  const ink = css.color
  const tone = css.getPropertyValue('--tone').trim() || ink

  /* Butiran hanya di dalam bentuk pil; warnanya mayoritas latar, sisanya nada dan teks. */
  const radius = r.height / 2
  const bits = []
  for (let x = 2; x < r.width; x += 4) {
    for (let y = 2; y < r.height; y += 4) {
      const cx = Math.min(Math.max(x, radius), r.width - radius)
      if (Math.hypot(x - cx, y - radius) > radius) continue
      const k = Math.random()
      bits.push({
        x: x + PAD, y: y + PAD,
        born: (x / r.width) * 0.5 + Math.random() * 0.08,
        vx: 12 + Math.random() * 46, vy: -6 - Math.random() * 48,
        size: 1.6 + Math.random() * 2,
        color: k < 0.3 ? bg : k < 0.75 ? tone : ink,
      })
    }
  }

  document.body.append(ghost, canvas)
  const ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr)
  const dur = root.dataset.gerak === 'halus' ? 520 : 900
  let start = 0
  const frame = (now) => {
    start ||= now
    const p = Math.min(1, (now - start) / dur)
    const front = (p / 0.55) * 112 - 12
    const mask = `linear-gradient(90deg, transparent ${front}%, #000 ${front + 12}%)`
    ghost.style.webkitMaskImage = mask
    ghost.style.maskImage = mask
    ctx.clearRect(0, 0, w, h)
    for (const b of bits) {
      const age = (p - b.born) / 0.42
      if (age <= 0 || age >= 1) continue
      ctx.globalAlpha = 1 - age * age
      ctx.fillStyle = b.color
      const s = b.size * (1 - age * 0.6)
      ctx.fillRect(b.x + b.vx * age + Math.sin(age * 7 + b.y) * 3, b.y + b.vy * age * age, s, s)
    }
    if (p < 1) requestAnimationFrame(frame)
    else { ghost.remove(); canvas.remove() }
  }
  requestAnimationFrame(frame)
  return true
}
