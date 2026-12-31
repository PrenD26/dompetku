/* Animasi khas tiap ikon menu saat tabnya baru dipilih. Bagian yang bergerak ditandai `data-a`
   di components/ui/navIcons.jsx; tiap penanda punya satu rumus `transform` SVG untuk t = 0..1.
   Ditulis sebagai atribut lewat requestAnimationFrame, dan dihapus di akhir. */
const clamp = (v) => Math.max(0, Math.min(1, v))
const back = (t) => { const x = t - 1; return 1 + 2.7 * x * x * x + 1.7 * x * x }
const scale = (x, y, cx, cy) => `translate(${cx} ${cy}) scale(${x} ${y}) translate(${-cx} ${-cy})`
const wave = (t) => Math.sin(t * Math.PI * 2) * (1 - t)
const grow = (t, delay, cx) => scale(1, 0.15 + 0.85 * back(clamp((t - delay) / 0.6)), cx, 20.5)

/* Sama dengan tempo pil penanda (GESER_MS di jelly.js) supaya ikon dan pil
   mendarat bersamaan. */
export const NAV_ANIM_MS = 380

export const NAV_FRAMES = {
  /* Ringkasan: rumah memantul, garis pintu melebar. */
  hop: (t) => `translate(0 ${-5 * Math.max(0, wave(t))}) ` + scale(1 - 0.12 * wave(t), 1 + 0.14 * wave(t), 12, 20),
  door: (t) => scale(Math.max(0.01, back(clamp((t - 0.3) / 0.7))), 1, 12, 16.5),
  /* Riwayat: struk terangkat, dua baris tertulis bergantian. */
  lift: (t) => `translate(0 ${-3 * Math.sin(Math.PI * t)})`,
  w1: (t) => scale(Math.max(0.01, clamp(t / 0.45)), 1, 9, 8.5),
  w2: (t) => scale(Math.max(0.01, clamp((t - 0.45) / 0.45)), 1, 9, 12.5),
  /* Rencana: lingkaran menyempit ke sasaran, titik tengah meletup. */
  ring: (t) => { const s = t < 0.5 ? 1.9 - 3 * t : 0.4 + 0.6 * back(clamp((t - 0.5) / 0.5)); return scale(s, s, 12, 12) },
  dot: (t) => { const s = t < 0.45 ? 0 : 1 + 2 * Math.sin(Math.PI * clamp((t - 0.45) / 0.55)); return scale(s, s, 12, 12) },
  /* Kekayaan: tutup dompet terbuka lalu menutup. */
  squash: (t) => scale(1 + 0.1 * wave(t), 1 - 0.1 * wave(t), 12, 20),
  flap: (t) => `rotate(${-30 * Math.sin(Math.PI * clamp(t / 0.8))} 6 6.5)`,
  /* Investasi: tiga batang tumbuh bergantian. */
  b1: (t) => grow(t, 0, 5.3),
  b2: (t) => grow(t, 0.18, 12),
  b3: (t) => grow(t, 0.36, 18.7),
  /* Keuangan: uang bergoyang. Aset: permata meletup. */
  sway: (t) => `rotate(${5 * wave(t)} 12 12)`,
  spark: (t) => { const s = 1 + 0.2 * Math.sin(Math.PI * t); return scale(s, s, 12, 12) },
}
