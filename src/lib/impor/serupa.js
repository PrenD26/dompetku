/* Baris "serupa" di layar periksa impor: keterangan sama (angka dan tanda baca diabaikan) dan arah sama. */
const nama = (r) => String(r?.note || '').toLowerCase().replace(/[^\p{L}]+/gu, '')
const bisa = (r) => !!r && r.include && !r.imported && !r.pair && r.pairedInto == null

/* Indeks baris lain yang serupa dengan baris `i` tetapi kategorinya masih berbeda. */
export function cariSerupa(rows, i) {
  const asal = rows[i]
  const k = nama(asal)
  if (!asal?.category_id || !k || asal.pair) return []
  return rows.flatMap((r, j) => (j !== i && bisa(r) && r.kind === asal.kind && nama(r) === k
    && r.category_id !== asal.category_id ? [j] : []))
}

export const pakaiKategori = (rows, pilih, categoryId) => {
  const set = new Set(pilih)
  return rows.map((r, j) => (set.has(j)
    ? { ...r, category_id: categoryId, categoryPicked: true, categoryGuessed: false, categoryAi: false }
    : r))
}
