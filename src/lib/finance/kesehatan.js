/* Cek kesehatan keuangan dan target tahunan. Murni (tanpa React/Supabase): `npm run test:kesehatan`.
   Yang dihitung: pemasukan dan pengeluaran selain kategori sistem (penyesuaian saldo); transfer tidak ikut. */
import { idSistem } from './kategoriSistem.js'
import { installmentOn } from './debts.js'

export const SEHAT = { darurat: 3, menabung: 20, cicilan: 30 }
const CICIL_DARURAT = 8
const num = (v) => Number(v) || 0
const pad = (n) => String(n).padStart(2, '0')
const ym = (y, m0) => { const d = new Date(y, m0, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}` }

/* Jumlah masuk dan keluar per bulan: { 'YYYY-MM': { masuk, keluar } }. */
export function perBulan(txs = [], categories = []) {
  const sistem = idSistem(categories)
  const out = {}
  for (const t of txs) {
    if ((t?.kind !== 'pemasukan' && t?.kind !== 'pengeluaran') || !t.occurred_on || sistem.has(String(t.category_id))) continue
    const b = (out[t.occurred_on.slice(0, 7)] ??= { masuk: 0, keluar: 0 })
    b[t.kind === 'pemasukan' ? 'masuk' : 'keluar'] += num(t.amount)
  }
  return out
}

/* Rata-rata 3 bulan kalender penuh terakhir. Bulan sebelum catatan pertama tidak ikut dibagi. */
export function rataTiga(bulan, today) {
  const [y, m] = today.split('-').map(Number)
  const awal = Object.keys(bulan).sort()[0]
  const pakai = [3, 2, 1].map((k) => ym(y, m - 1 - k)).filter((k) => awal && k >= awal)
  const jumlah = (f) => pakai.reduce((s, k) => s + (bulan[k]?.[f] ?? 0), 0)
  const n = pakai.length
  return { n, masuk: n ? jumlah('masuk') / n : 0, keluar: n ? jumlah('keluar') / n : 0 }
}

/* Total kekayaan sekarang dibanding ±3 bulan lalu. Snapshot harian hanya menyimpan saldo dan investasi, jadi
   hutang-piutang tidak ikut (riwayatnya tidak ada). Catatan yang lebih muda dari 30 hari belum dibandingkan. */
export function ubahKekayaan(snapshots = [], sekarang, groupNow, today) {
  const [y, m, d] = today.split('-').map(Number)
  const geser = (dt) => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`
  const tigaBulan = geser(new Date(y, m - 4, d))
  const sebulan = geser(new Date(y, m - 1, d - 30))
  const rows = snapshots.filter((s) => s.day).sort((a, b) => a.day.localeCompare(b.day))
  const lama = rows.filter((s) => s.day <= tigaBulan).pop() ?? (rows[0]?.day <= sebulan ? rows[0] : null)
  if (!lama) return null
  const dulu = num(lama.saldo) + num(lama.investasi) + num(groupNow)
  if (dulu <= 0) return null
  return { pct: Math.round(((sekarang - dulu) / dulu) * 100), sejak: lama.day, tigaBulan: lama.day <= tigaBulan }
}

/* Empat pemeriksaan. Nilai yang datanya belum cukup = null dan tidak ikut dihitung di "x dari y sehat". */
export function cekKesehatan({ txs = [], categories = [], saldo = 0, debts = [], snapshots = [], kekayaan = 0, groupNow = 0, today }) {
  const rata = rataTiga(perBulan(txs, categories), today)
  const items = []

  let darurat = null
  if (rata.keluar > 0) {
    const bulan = Math.max(0, saldo) / rata.keluar
    const target = Math.round(rata.keluar * SEHAT.darurat)
    const kurang = Math.max(0, target - saldo)
    darurat = {
      bulan, target, sehat: kurang === 0,
      perBulan: kurang ? Math.ceil(kurang / CICIL_DARURAT / 50000) * 50000 : 0, lamanya: CICIL_DARURAT,
    }
    items.push(darurat)
  }

  let menabung = null
  if (rata.masuk > 0) {
    const pct = Math.round(((rata.masuk - rata.keluar) / rata.masuk) * 100)
    menabung = { pct, sehat: pct >= SEHAT.menabung }
    items.push(menabung)
  }

  const angsuran = debts.filter((d) => d.type === 'hutang' && installmentOn(d))
    .reduce((s, d) => s + num(d.installment_amount), 0)
  let cicilan = null
  if (rata.masuk > 0) {
    const pct = Math.round((angsuran / rata.masuk) * 100)
    cicilan = { pct, total: angsuran, sehat: pct <= SEHAT.cicilan }
    items.push(cicilan)
  }

  const ubah = ubahKekayaan(snapshots, kekayaan, groupNow, today)
  const naik = ubah ? { ...ubah, sehat: ubah.pct >= 0 } : null
  if (naik) items.push(naik)

  return { darurat, menabung, cicilan, naik, jumlah: items.length, sehat: items.filter((x) => x.sehat).length, bulanData: rata.n }
}

/* ---- Target tahunan ---- */

export const TAHUN_AWAL = 2027
export const tahunTarget = (today) => Math.max(TAHUN_AWAL, Number(today.slice(0, 4)))

/* Rata-rata pengeluaran per bulan di tahun sebelumnya, untuk petunjuk saat mengisi batas. */
export function rataTahunLalu(txs, categories, tahun) {
  const bulan = perBulan(txs, categories)
  const keys = Object.keys(bulan).filter((k) => k.startsWith(`${tahun - 1}-`))
  return keys.length ? Math.round(keys.reduce((s, k) => s + bulan[k].keluar, 0) / keys.length) : 0
}

/* Kemajuan target. `posisi` = bagian tahun yang sudah lewat (0..1), tempat garis "seharusnya sampai sini".
   Selama Januari statusnya "awal": gaji belum tentu masuk, jadi belum adil dinilai. */
export function kemajuanTarget({ target = {}, txs = [], categories = [], bersih = 0, today, tahun }) {
  const [y, m, d] = today.split('-').map(Number)
  const mulai = Date.UTC(tahun, 0, 1)
  const posisi = Math.min(1, Math.max(0, (Date.UTC(y, m - 1, d) - mulai) / (Date.UTC(tahun + 1, 0, 1) - mulai)))
  const awalTahun = y < tahun || (y === tahun && m === 1)
  const bulanKe = y < tahun ? 0 : y > tahun ? 12 : m
  const bulan = perBulan(txs, categories)
  const deret = Array.from({ length: bulanKe }, (_, i) => {
    const b = bulan[ym(tahun, i)] ?? { masuk: 0, keluar: 0 }
    return { ...b, sisa: b.masuk - b.keluar }
  })
  const terkumpul = deret.reduce((s, b) => s + b.sisa, 0)
  const terpakai = deret.reduce((s, b) => s + b.keluar, 0)

  let tabungan = null
  if (num(target.tabungan) > 0) {
    const t = num(target.tabungan)
    const status = terkumpul >= t ? 'tercapai' : awalTahun ? 'awal' : terkumpul >= t * posisi ? 'sesuai' : 'tertinggal'
    tabungan = { target: t, nilai: terkumpul, porsi: Math.min(1, Math.max(0, terkumpul / t)), status, deret: deret.map((b) => b.sisa) }
  }

  let batas = null
  if (num(target.batas) > 0) {
    const t = num(target.batas)
    const status = terpakai > t ? 'lewat' : awalTahun ? 'awal' : terpakai <= t * posisi ? 'sesuai' : 'boros'
    const sisaBulan = 12 - Math.max(0, bulanKe - 1)
    batas = { target: t, nilai: terpakai, porsi: Math.min(1, terpakai / t), status, jatah: Math.max(0, Math.round((t - terpakai) / sisaBulan)) }
  }

  let kekayaan = null
  if (num(target.kekayaan) > 0) {
    const t = num(target.kekayaan)
    const awal = Number.isFinite(target.awal) ? target.awal : bersih
    const seharusnya = awal + (t - awal) * posisi
    const status = bersih >= t ? 'tercapai' : awalTahun ? 'awal' : bersih >= seharusnya ? 'sesuai' : 'tertinggal'
    const porsi = t > awal ? Math.min(1, Math.max(0, (bersih - awal) / (t - awal))) : (bersih >= t ? 1 : 0)
    kekayaan = { target: t, nilai: bersih, awal, sejak: target.sejak ?? null, naik: bersih - awal, porsi, status }
  }

  return { posisi, tabungan, batas, kekayaan }
}
