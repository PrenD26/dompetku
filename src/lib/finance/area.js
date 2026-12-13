/* Kurva area halus untuk grafik Total Kekayaan di Ringkasan (docs/redesign-ringkasan.md).

   `areaPath(values)` mengubah deret angka menjadi dua path SVG pada kotak
   `w` x `h`: `line` (garis) dan `area` (garis ditutup ke dasar kotak), plus
   titik terakhir `last`. Kurvanya monoton (Fritsch-Carlson): tidak pernah
   melampaui titik datanya, jadi garis tidak "memantul" di bawah nol atau di
   atas puncak. Kurang dari dua titik -> null; deret datar digambar di tengah. */

const r2 = (v) => Math.round(v * 100) / 100

export function areaPath(values = [], { w = 320, h = 70, top = 10, bottom = 6, left = 0, right = 8 } = {}) {
  const ys = values.map((v) => Number(v)).filter((v) => Number.isFinite(v))
  const n = ys.length
  if (n < 2) return null

  const lo = Math.min(...ys)
  const hi = Math.max(...ys)
  const span = hi - lo
  const usable = h - top - bottom
  const px = ys.map((_, i) => left + (i * (w - left - right)) / (n - 1))
  const py = ys.map((v) => (span === 0 ? top + usable / 2 : top + usable - ((v - lo) / span) * usable))

  /* Kemiringan tiap titik. Ujung pakai selisih sepihak; titik tengah rata-rata
     dua sisi, dinolkan bila arah berbalik (puncak/lembah) supaya tidak melampaui. */
  const dx = px.slice(1).map((x, i) => x - px[i])
  const sl = py.slice(1).map((y, i) => (y - py[i]) / dx[i])
  const m = ys.map((_, i) => {
    if (i === 0) return sl[0]
    if (i === n - 1) return sl[n - 2]
    return sl[i - 1] * sl[i] <= 0 ? 0 : (sl[i - 1] + sl[i]) / 2
  })
  for (let i = 0; i < n - 1; i += 1) {
    if (sl[i] === 0) { m[i] = 0; m[i + 1] = 0; continue }
    const a = m[i] / sl[i]
    const b = m[i + 1] / sl[i]
    const s = a * a + b * b
    if (s > 9) {
      const t = 3 / Math.sqrt(s)
      m[i] = t * a * sl[i]
      m[i + 1] = t * b * sl[i]
    }
  }

  let line = `M${r2(px[0])} ${r2(py[0])}`
  for (let i = 0; i < n - 1; i += 1) {
    const k = dx[i] / 3
    line += ` C${r2(px[i] + k)} ${r2(py[i] + m[i] * k)} ${r2(px[i + 1] - k)} ${r2(py[i + 1] - m[i + 1] * k)} ${r2(px[i + 1])} ${r2(py[i + 1])}`
  }
  const area = `${line} L${r2(px[n - 1])} ${h} L${r2(px[0])} ${h}Z`
  return { line, area, last: { x: r2(px[n - 1]), y: r2(py[n - 1]) }, w, h }
}
