const KEY = 'avara:sfx'
let ctx
export const sfxOn = () => localStorage.getItem(KEY) !== 'off'
export const setSfx = (on) => localStorage.setItem(KEY, on ? 'on' : 'off')

/* [frekuensi Hz, mulai detik, durasi detik, gain] — gain bawaan 0,40 hanya
   untuk notifikasi; pembuka aplikasi berbunyi jauh lebih pelan karena tidak
   ada yang memintanya. */
const NOTES = {
  success: [[660, 0, 0.09], [880, 0.09, 0.14]],
  info: [[587, 0, 0.12]],
  warning: [[494, 0, 0.1], [494, 0.14, 0.1]],
  error: [[294, 0, 0.12], [220, 0.13, 0.18]],
  boot: [[523.25, 0, 0.5, 0.16], [659.25, 0.11, 0.5, 0.13], [880, 0.23, 0.85, 0.1]],
}

export function playSfx(kind) {
  if (!sfxOn()) return
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)()
    if (ctx.state === 'suspended') ctx.resume()
    const t0 = ctx.currentTime
    for (const [f, at, dur, vol = 0.4] of NOTES[kind] ?? NOTES.info) {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.type = kind === 'error' ? 'triangle' : 'sine'
      o.frequency.value = f
      g.gain.setValueAtTime(0.0001, t0 + at)
      g.gain.exponentialRampToValueAtTime(vol, t0 + at + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur)
      o.connect(g).connect(ctx.destination)
      o.start(t0 + at)
      o.stop(t0 + at + dur + 0.02)
    }
  } catch { /* perangkat tidak mendukung audio */ }
}