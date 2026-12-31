/* Isi struk: daftar barang hasil Pindai Struk yang disimpan di `transactions.isi_struk` (jsonb).
   Bentuk satu baris: { nama, qty, harga, jumlah } (harga = satuan atau null, jumlah = nilai baris). */
export const MAKS_BARANG = 80
const MAKS_NAMA = 60

const angka = (v) => {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? Math.round(n) : null
}

/** Rapikan daftar dari hasil scan (`name/price/amount`) atau dari kolom (`nama/harga/jumlah`). Null bila kosong. */
export function rapikanIsi(items) {
  if (!Array.isArray(items)) return null
  const out = []
  for (const it of items) {
    const nama = String(it?.nama ?? it?.name ?? '').replace(/\s+/g, ' ').trim().slice(0, MAKS_NAMA)
    const jumlah = angka(it?.jumlah ?? it?.amount)
    if (!nama || jumlah == null || jumlah < 0) continue
    const harga = angka(it?.harga ?? it?.price)
    out.push({ nama, qty: Math.max(1, angka(it?.qty) ?? 1), harga: harga != null && harga >= 0 ? harga : null, jumlah })
    if (out.length >= MAKS_BARANG) break
  }
  return out.length ? out : null
}

export const jumlahBarang = (isi) => (Array.isArray(isi) ? isi.length : 0)
export const jumlahPcs = (isi) => (Array.isArray(isi) ? isi.reduce((s, i) => s + (Number(i.qty) || 1), 0) : 0)
export const totalIsi = (isi) => (Array.isArray(isi) ? isi.reduce((s, i) => s + (Number(i.jumlah) || 0), 0) : 0)
export const namaBarang = (isi) => (Array.isArray(isi) ? isi.map((i) => i.nama).join(' ') : '')

/** Keterangan pendek: "Indomaret · 14 barang" (satu barang: "Indomaret · Kopi"). Maks 120 huruf. */
export function ringkasNote(merchant, items, max = 120) {
  const head = String(merchant ?? '').trim()
  const isi = rapikanIsi(items) ?? []
  let teks = head
  if (isi.length === 1) teks = [head, isi[0].nama].filter(Boolean).join(' · ')
  else if (isi.length > 1) teks = `${head ? head + ' · ' : ''}${isi.length} barang`
  return teks.slice(0, max)
}

/** Barang pertama yang namanya memuat semua kata pencarian, atau null. */
export function cariBarang(isi, kata) {
  if (!Array.isArray(isi) || !isi.length) return null
  const kt = String(kata ?? '').toLowerCase().split(/\s+/).filter((w) => w.length >= 2)
  if (!kt.length) return null
  return isi.find((i) => kt.every((w) => String(i.nama).toLowerCase().includes(w))) ?? null
}
