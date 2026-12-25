/* Menambah screenshot membaca ulang daftar. Baris yang sudah ada dipakai apa adanya (centang, editan, keputusan
   pencocokan), hanya baris yang benar-benar baru yang berasal dari bacaan baru. */

/* Identitas baris saat pertama dibaca, sebelum diubah pengguna atau Avara AI. */
export const asalBaris = (r) => ({ d: r.date, a: Math.round(Number(r.amount)), n: r.note || '' })
const persis = (a, b) => a.d === b.d && a.a === b.a && a.n === b.n
/* Cadangan: keterangan bisa jadi lebih lengkap karena baris yang terpotong kini utuh. */
const mirip = (a, b) => a.d === b.d && a.a === b.a

export function gabungEdit(lama, baru) {
  const dipakai = new Set()
  const pasangan = new Array(baru.length).fill(null)
  for (const sama of [persis, mirip]) {
    baru.forEach((r, i) => {
      if (pasangan[i] || !r.asal) return
      const j = lama.findIndex((o, k) => !dipakai.has(k) && o.asal && sama(o.asal, r.asal))
      if (j >= 0) { dipakai.add(j); pasangan[i] = lama[j] }
    })
  }
  const fresh = []
  const rows = baru.map((r, i) => {
    const o = pasangan[i]
    if (!o) { fresh.push(i); return r }
    /* Pasangan antarbaris memakai nomor urut, jadi yang itu mengikuti bacaan baru. */
    const terikat = [r, o].some((x) => x.pairedInto != null || x.pair?.partnerIndex != null)
    return terikat ? { ...r, ...o.diubah, diubah: o.diubah } : { ...o, _k: r._k }
  })
  return { rows, fresh }
}
