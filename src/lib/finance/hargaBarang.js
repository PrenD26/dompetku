/* Riwayat harga barang dari isi struk (`transactions.isi_struk`). Fungsi murni.

   Nama di struk beda tiap toko, jadi pengguna bisa menggabungkannya. Gabungan disimpan sebagai
   alias `{ [kunci nama struk]: nama barang }` di metadata akun (`avara_barang`); isi struk asli
   tidak pernah diubah. */

export const kunciNama = (nama) => String(nama ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/* Toko diambil dari keterangan hasil pindai: "Indomaret · 14 barang" atau "Indomaret · Kopi". */
export function tokoDari(tx) {
  const note = String(tx?.note ?? '').trim()
  const i = note.indexOf(' · ')
  if (i > 0) return note.slice(0, i).trim()
  if (!note || /^\d+ barang$/i.test(note)) return ''
  const isi = tx?.isi_struk ?? []
  return isi.some((x) => kunciNama(x.nama) === kunciNama(note)) ? '' : note
}

const hargaSatuan = (b) => {
  const h = Number(b?.harga) > 0 ? Number(b.harga) : Number(b?.jumlah) / Math.max(1, Number(b?.qty) || 1)
  return h > 0 ? Math.round(h) : null
}

const urutLama = (a, b) => a.tanggal.localeCompare(b.tanggal) || a.jam.localeCompare(b.jam)

/* Satu barang: { kunci, nama, asal: [{kunci, nama, toko}], riwayat (lama → baru), akhir, awal,
   selisih, persen, toko: [{toko, harga, tanggal}] (termurah dulu) }. Barang terbaru dibeli tampil dulu. */
export function daftarBarang(txs = [], alias = {}) {
  const peta = new Map()
  for (const tx of txs) {
    if (tx.kind !== 'pengeluaran' || !Array.isArray(tx.isi_struk)) continue
    const toko = tokoDari(tx)
    for (const b of tx.isi_struk) {
      const mentah = kunciNama(b?.nama)
      const harga = hargaSatuan(b)
      if (!mentah || harga == null) continue
      const nama = alias?.[mentah] || String(b.nama).trim()
      const kunci = kunciNama(nama)
      let g = peta.get(kunci)
      if (!g) { g = { kunci, nama, asal: new Map(), beli: new Map() }; peta.set(kunci, g) }
      if (!g.asal.has(mentah)) g.asal.set(mentah, { kunci: mentah, nama: String(b.nama).trim(), toko })
      /* Baris kembar dalam satu struk dihitung sebagai satu pembelian. */
      const qty = Math.max(1, Number(b.qty) || 1)
      const lama = g.beli.get(tx.id)
      if (lama) lama.qty += qty
      else g.beli.set(tx.id, { txId: tx.id, tanggal: String(tx.occurred_on ?? ''), jam: String(tx.occurred_time ?? ''), toko, qty, harga })
    }
  }
  return [...peta.values()].map((g) => {
    const riwayat = [...g.beli.values()].sort(urutLama)
    const awal = riwayat[0]
    const akhir = riwayat[riwayat.length - 1]
    const selisih = riwayat.length > 1 ? akhir.harga - awal.harga : null
    const perToko = new Map()
    for (const r of riwayat) if (r.toko) perToko.set(r.toko.toLowerCase(), { toko: r.toko, harga: r.harga, tanggal: r.tanggal })
    return {
      kunci: g.kunci,
      nama: g.nama,
      asal: [...g.asal.values()],
      riwayat,
      awal,
      akhir,
      selisih,
      persen: selisih == null ? null : Math.round((selisih / awal.harga) * 100),
      toko: [...perToko.values()].sort((a, b) => a.harga - b.harga),
    }
  }).sort((a, b) => urutLama(b.akhir, a.akhir))
}

export const arah = (b) => (b.selisih == null ? 'baru' : b.selisih > 0 ? 'naik' : b.selisih < 0 ? 'turun' : 'tetap')

/* Calon untuk digabung: yang katanya paling banyak sama tampil di atas. */
export function urutMirip(daftar, b) {
  const kata = new Set(b.kunci.split(' '))
  const skor = (x) => x.kunci.split(' ').filter((w) => kata.has(w)).length
  return daftar.filter((x) => x.kunci !== b.kunci).sort((x, y) => skor(y) - skor(x))
}

/* Alias baru setelah menggabungkan beberapa barang menjadi satu nama. */
export function gabungkan(alias, barang, nama) {
  const out = { ...(alias || {}) }
  const bersih = String(nama).trim().slice(0, 60)
  if (!kunciNama(bersih)) return out
  for (const b of barang) for (const a of b.asal) out[a.kunci] = bersih
  return out
}

/* Lepaskan semua gabungan milik satu barang: nama struk aslinya kembali. */
export function pisahkan(alias, barang) {
  const out = { ...(alias || {}) }
  for (const a of barang.asal) delete out[a.kunci]
  return out
}
