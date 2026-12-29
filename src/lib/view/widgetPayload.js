/* Isi widget layar utama Android (Total Kekayaan + sisa anggaran). Murni dan tanpa Capacitor
   supaya bisa diuji di Node (tests/test-widget-android.mjs). Teks sudah jadi karena RemoteViews
   di Android tidak menjalankan JS; plugin AvaraWidget hanya menyimpan dan menampilkannya. */

import { rupiah } from '../util/format.js'
import { ringkasRupiah } from '../util/ringkas.js'

/* Nominal yang disembunyikan (mode samar) tidak boleh menyisakan satu digit pun. */
const SAMAR = '••••••'
const tanpaNbsp = (s) => String(s).replace(/\u00A0/g, ' ')

/* Rupiah penuh bila muat di ruang widget; angka sangat panjang diringkas ("Rp 1,23 M"). */
function nilaiTeks(n, maks) {
  const penuh = tanpaNbsp(rupiah(n))
  return penuh.length > maks ? tanpaNbsp(ringkasRupiah(n)) : penuh
}

function jamTeks(waktu) {
  const d = waktu instanceof Date ? waktu : new Date(waktu ?? Date.now())
  if (Number.isNaN(d.getTime())) return ''
  return `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`
}

/* -> { kosong, judul, nilai, label2, nilai2, persen, lewat, waktu, gelap, samar }
   `persen` -1 = bilah progres tidak ditampilkan (tidak ada anggaran atau mode samar). */
export function payloadWidget({
  kosong = false,
  kekayaan = 0,
  budgetLimit = 0,
  budgetUsed = 0,
  budgetPct = 0,
  masked = false,
  gelap = true,
  waktu,
} = {}) {
  const gelapYa = gelap !== false
  if (kosong) {
    return {
      kosong: true,
      judul: 'Ringkasan belum tersedia',
      nilai: 'Buka Avara',
      label2: '',
      nilai2: '',
      persen: -1,
      lewat: false,
      waktu: '',
      gelap: gelapYa,
      samar: false,
    }
  }

  const limit = Math.max(0, Number(budgetLimit) || 0)
  const used = Math.max(0, Number(budgetUsed) || 0)
  const adaAnggaran = limit > 0
  const sisa = limit - used
  const nilai = masked ? SAMAR : nilaiTeks(Number(kekayaan) || 0, 14)

  let label2 = 'Sisa anggaran'
  let nilai2
  let lewat = false
  let persen = -1
  if (!adaAnggaran) nilai2 = 'Belum ada anggaran'
  else if (masked) nilai2 = SAMAR
  else if (sisa < 0) {
    lewat = true
    nilai2 = 'Lewat ' + nilaiTeks(Math.abs(sisa), 16)
  } else nilai2 = nilaiTeks(sisa, 16)

  if (adaAnggaran && !masked) {
    const mentah = Number(budgetPct)
    const pct = Number.isFinite(mentah) ? mentah : (used / limit) * 100
    persen = Math.max(0, Math.min(100, Math.round(pct)))
  }

  const jam = jamTeks(waktu)
  return {
    kosong: false,
    judul: 'Total Kekayaan',
    nilai,
    label2,
    nilai2,
    persen,
    lewat,
    waktu: jam ? `Diperbarui ${jam}` : '',
    gelap: gelapYa,
    samar: !!masked,
  }
}
