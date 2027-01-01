/* Zakat dan sedekah: perkiraan hitungan dan ringkasan catatan. Fungsi murni (tanpa React/Supabase), diuji lewat
   `node tests/test-zakat.mjs`. Ini alat bantu hitung, bukan fatwa: kadar 2,5% dan nisab 85 gram emas dipakai
   sebagai patokan umum; pengguna tetap diminta memastikan ke lembaga zakat atau ustaz.

   - Zakat penghasilan: nisab bulanan = nisab tahunan / 12; bila penghasilan sebulan mencapainya, zakatnya 2,5%.
   - Zakat mal: bila harta bersih mencapai nisab tahunan (dan sudah setahun / haul), zakatnya 2,5%.
   - Harta zakat: kas + investasi + piutang - hutang. Aset fisik (rumah, kendaraan, barang) dan perhiasan
     pribadi tidak dihitung.
   - Haul disimpan di metadata akun (`avara_zakat`: { haul: 'YYYY-MM-DD' }) = tanggal harta mulai mencapai nisab. */
import { isAsetFisik } from './investasi.js'
import { debtTotals } from './networth.js'
import { hariKe, tanggalPajakBerikutnya } from './asetFisik.js'

export const NISAB_GRAM = 85
export const KADAR = 0.025

const num = (v) => Number(v) || 0

export const nisabTahunan = (hargaGram) => Math.round(NISAB_GRAM * Math.max(0, num(hargaGram)))
export const nisabBulanan = (hargaGram) => Math.round(nisabTahunan(hargaGram) / 12)

function hitung(jumlah, nisab) {
  const nilai = Math.max(0, num(jumlah))
  const siap = nisab > 0
  const wajib = siap && nilai >= nisab
  return { nilai, nisab, siap, wajib, zakat: wajib ? Math.round(nilai * KADAR) : 0 }
}

/** Penghasilan sebulan terhadap nisab bulanan. `siap` false bila harga emas belum ada. */
export const zakatPenghasilan = ({ penghasilan, hargaGram }) => hitung(penghasilan, nisabBulanan(hargaGram))

/** Harta bersih terhadap nisab tahunan. */
export const zakatMal = ({ harta, hargaGram }) => hitung(harta, nisabTahunan(hargaGram))

/** Rincian harta zakat dari data yang sudah dimuat. `kas` = uang di wallet (tanpa PayLater). */
export function hartaZakat({ kas = 0, holdings = [], debts = [] } = {}) {
  const investasi = holdings
    .filter((h) => h.qty > 0 && !isAsetFisik(h) && !(h.type === 'emas' && h.subtype === 'perhiasan'))
    .reduce((s, h) => s + num(h.value), 0)
  const { receivable, payable } = debtTotals(debts)
  const harta = Math.max(0, num(kas) + investasi + receivable - payable)
  return { kas: num(kas), investasi, piutang: receivable, hutang: payable, harta }
}

/* Kata yang menandai zakat atau sedekah, dicocokkan ke nama kategori ATAU catatan. Batas kata supaya
   nama seperti "Amalia" tidak ikut. */
const POLA_SEDEKAH = /\b(zakat|sedekah|infaq|infak|donasi|amal|sumbangan|kolekte|persembahan|derma)\b/i
const POLA_ZAKAT = /\bzakat\b/i

/** Total zakat dan sedekah yang sudah dicatat di satu tahun kalender. */
export function ringkasSedekah(txs = [], categories = [], tahun = new Date().getFullYear()) {
  const nama = Object.fromEntries(categories.map((c) => [String(c.id), c.name]))
  const perBulan = Array(12).fill(0)
  let total = 0
  let zakat = 0
  let jumlah = 0
  for (const t of txs) {
    if (t.kind !== 'pengeluaran' || !String(t.occurred_on ?? '').startsWith(`${tahun}-`)) continue
    const teks = `${nama[String(t.category_id)] ?? ''} ${t.note ?? ''}`
    if (!POLA_SEDEKAH.test(teks)) continue
    const jumlahTx = num(t.amount)
    total += jumlahTx
    jumlah += 1
    perBulan[Number(String(t.occurred_on).slice(5, 7)) - 1] += jumlahTx
    if (POLA_ZAKAT.test(teks)) zakat += jumlahTx
  }
  return { tahun, total, zakat, sedekah: total - zakat, jumlah, perBulan }
}

const ymdValid = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s ?? ''))

/* Setahun sesudah `ymd`; 29 Feb jadi 28 Feb di tahun biasa. */
function tambahSatuTahun(ymd) {
  const y = Number(ymd.slice(0, 4)) + 1
  const sisa = ymd.slice(4)
  if (sisa === '-02-29') {
    const kabisat = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
    return `${String(y).padStart(4, '0')}${kabisat ? sisa : '-02-28'}`
  }
  return `${String(y).padStart(4, '0')}${sisa}`
}

/** Haul berikutnya dari tanggal harta mulai mencapai nisab: { tanggal, hari } atau null. Berulang tiap tahun. */
export function infoHaul(haul, todayKey) {
  if (!ymdValid(haul) || !ymdValid(todayKey)) return null
  const tanggal = tanggalPajakBerikutnya(tambahSatuTahun(haul), todayKey)
  return tanggal ? { tanggal, hari: hariKe(tanggal, todayKey) } : null
}
