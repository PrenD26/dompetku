/* Patungan (split bill): hitungan bagian tiap orang dan teks tagihan. Murni (tanpa React/Supabase):
   `npm run test:patungan`. Indeks orang: 0 = saya, 1..n = teman sesuai urutan `nama`. */

/** Bagi rata termasuk saya. Sisa pembulatan ditanggung saya. */
export function bagiRata(total, jumlahTeman) {
  const n = Math.max(0, jumlahTeman)
  const satu = Math.floor(total / (n + 1))
  return { saya: total - satu * n, teman: Array(n).fill(satu) }
}

/** Bagi per barang. `pilih[i]` = indeks orang yang ikut barang ke-i (kosong = saya).
    Selisih total dengan jumlah barang (pajak, servis, diskon) dibagi sebanding belanja tiap orang. */
export function bagiBarang(total, isi, pilih, jumlahTeman) {
  const pakai = Array(jumlahTeman + 1).fill(0)
  isi.forEach((it, i) => {
    const ikut = (pilih[i] ?? []).filter((p) => p <= jumlahTeman)
    const orang = ikut.length ? ikut : [0]
    for (const p of orang) pakai[p] += (Number(it.jumlah) || 0) / orang.length
  })
  const jumlahIsi = pakai.reduce((s, v) => s + v, 0)
  if (!jumlahIsi) return bagiRata(total, jumlahTeman)
  const teman = pakai.slice(1).map((v) => Math.floor((v / jumlahIsi) * total))
  return { saya: total - teman.reduce((s, v) => s + v, 0), teman }
}

const rp = (n) => 'Rp ' + Math.round(n).toLocaleString('id-ID')

export function teksTagihan({ nama, jumlah, total, judul, tanggal }) {
  const tgl = tanggal ? new Date(tanggal + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long' }) : ''
  const acara = [judul, tgl].filter(Boolean).join(', ')
  return `Hai ${nama}, ini patungan${acara ? ` ${acara}` : ''}.\nTotal ${rp(total)}, bagian kamu ${rp(jumlah)}.\nMakasih!`
}

export const tautanWa = (teks) => `https://wa.me/?text=${encodeURIComponent(teks)}`
