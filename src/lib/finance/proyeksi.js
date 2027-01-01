/* Simulasi tujuan jangka panjang dengan imbal hasil dan inflasi. Fungsi murni, diuji lewat
   `node tests/test-proyeksi.mjs`. Semua angka adalah ASUMSI pengguna, bukan janji hasil.

   Imbal hasil dan inflasi per tahun dianggap efektif: bulanan = (1 + p)^(1/12) - 1. Setoran dicatat di akhir
   bulan. "Nilai riil" = nilai nominal dibagi (1 + inflasi)^tahun, yaitu daya beli dalam uang hari ini. */

export const TAHUN_MAKS = 50

const num = (v) => Number(v) || 0
const batas = (v, min, max) => Math.min(max, Math.max(min, num(v)))

export const tumbuhBulanan = (persenTahun) => Math.pow(1 + batas(persenTahun, -50, 100) / 100, 1 / 12) - 1

/** { baris: [{ tahun, nominal, riil, setoran, hasil }], akhir } per akhir tahun; tahun pecahan menutup daftar. */
export function proyeksi({ awal = 0, bulanan = 0, imbal = 0, inflasi = 0, tahun = 10 } = {}) {
  const lama = batas(tahun, 0, TAHUN_MAKS)
  const n = Math.round(lama * 12)
  const r = tumbuhBulanan(imbal)
  const pokok = Math.max(0, num(awal))
  const setor = Math.max(0, num(bulanan))
  const inf = batas(inflasi, -50, 100) / 100
  const baris = []
  let saldo = pokok
  for (let m = 1; m <= n; m += 1) {
    saldo = saldo * (1 + r) + setor
    if (m % 12 === 0 || m === n) {
      const setoran = pokok + setor * m
      baris.push({
        tahun: m / 12,
        nominal: Math.round(saldo),
        riil: Math.round(saldo / Math.pow(1 + inf, m / 12)),
        setoran: Math.round(setoran),
        hasil: Math.round(saldo - setoran),
      })
    }
  }
  return { baris, akhir: baris.length ? baris[baris.length - 1] : { tahun: 0, nominal: Math.round(pokok), riil: Math.round(pokok), setoran: Math.round(pokok), hasil: 0 } }
}

/** Setoran per bulan agar `target` (uang hari ini bila `sesuaiInflasi`) tercapai di akhir `tahun`. */
export function tabunganPerlu({ target = 0, awal = 0, imbal = 0, inflasi = 0, tahun = 10, sesuaiInflasi = true } = {}) {
  const lama = batas(tahun, 1 / 12, TAHUN_MAKS)
  const n = Math.round(lama * 12)
  const r = tumbuhBulanan(imbal)
  const inf = batas(inflasi, -50, 100) / 100
  const sasaran = Math.max(0, num(target)) * (sesuaiInflasi ? Math.pow(1 + inf, n / 12) : 1)
  const tumbuh = Math.max(0, num(awal)) * Math.pow(1 + r, n)
  const kurang = sasaran - tumbuh
  if (kurang <= 0) return { bulanan: 0, targetNominal: Math.round(sasaran), tercapai: true }
  const faktor = r === 0 ? n : (Math.pow(1 + r, n) - 1) / r
  return { bulanan: Math.ceil(kurang / faktor), targetNominal: Math.round(sasaran), tercapai: false }
}

/** Paling banyak `maks` baris, rata sepanjang waktu, baris terakhir selalu ikut. */
export function tonggak(baris = [], maks = 6) {
  if (baris.length <= maks) return baris
  const out = []
  for (let i = 0; i < maks; i += 1) out.push(baris[Math.round(((i + 1) * baris.length) / maks) - 1])
  return out
}
