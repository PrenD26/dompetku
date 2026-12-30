/* Isi widget layar utama Android (Ringkasan, Kekayaan, Anggaran, Tujuan, Bulan ini,
   Catat cepat). Murni dan tanpa Capacitor supaya bisa diuji di Node
   (tests/test-widget-android.mjs). Teks sudah jadi karena RemoteViews di Android tidak
   menjalankan JS; plugin AvaraWidget hanya menyimpan dan menampilkannya. */

import { rupiah } from '../util/format.js'
import { ringkasRupiah } from '../util/ringkas.js'
import { goalSaved } from '../finance/goals.js'
import { featuredGoals as pilihTujuan } from '../finance/tile.js'

/* Nominal yang disembunyikan (mode samar) tidak boleh menyisakan satu digit pun. */
const SAMAR = '••••••'
const tanpaNbsp = (s) => String(s).replace(/\u00A0/g, ' ')
const angka = (v) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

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

function persenAngka(p) {
  const n = Math.abs(Number(p))
  if (!Number.isFinite(n)) return '0'
  const d = n >= 10 ? 0 : 1
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: d }).format(n)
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

  const limit = Math.max(0, angka(budgetLimit))
  const used = Math.max(0, angka(budgetUsed))
  const adaAnggaran = limit > 0
  const sisa = limit - used
  const nilai = masked ? SAMAR : nilaiTeks(angka(kekayaan), 14)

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
    const mentah = budgetPct != null ? Number(budgetPct) : NaN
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

/* Widget Kekayaan (2x2): Total Kekayaan + perubahan bulan kalender ini. */
export function payloadKekayaan({
  kosong = false,
  kekayaan = 0,
  wealthMonth = null,
  masked = false,
  gelap = true,
  waktu,
} = {}) {
  const gelapYa = gelap !== false
  if (kosong) {
    return {
      kosong: true, judul: 'Total Kekayaan', nilai: 'Buka Avara', delta: '—',
      sub: 'Buka Avara untuk menyegarkan', warna: 'netral', gelap: gelapYa, samar: false,
    }
  }
  const nilai = masked ? SAMAR : nilaiTeks(angka(kekayaan), 11)
  let delta = '—'
  let sub = 'Belum ada riwayat bulan ini'
  let warna = 'netral'
  if (masked) {
    delta = '••••'
    sub = SAMAR
  } else if (wealthMonth && Number.isFinite(Number(wealthMonth.diff))) {
    const diff = Number(wealthMonth.diff)
    const up = wealthMonth.up ?? diff >= 0
    if (diff === 0) {
      sub = 'Tidak berubah bulan ini'
    } else {
      const pct = Number(wealthMonth.pct)
      const pctAda = Number.isFinite(pct) && Math.abs(pct) >= 0.05
      const isiDelta = pctAda ? `${persenAngka(pct)}%` : nilaiTeks(Math.abs(diff), 10)
      delta = (up ? '▲ ' : '▼ ') + isiDelta
      sub = `${up ? '+' : '-'}${nilaiTeks(Math.abs(diff), 10)}`
      warna = up ? 'hijau' : 'merah'
    }
  }
  return {
    kosong: false, judul: 'Total Kekayaan', nilai, delta, sub, warna,
    gelap: gelapYa, samar: !!masked, waktu: jamTeks(waktu) ? `Diperbarui ${jamTeks(waktu)}` : '',
  }
}

/* Widget Anggaran (4x2): cincin persen terpakai, sisa anggaran, jatah harian. */
export function payloadAnggaran({
  kosong = false,
  budgetLimit = 0,
  budgetUsed = 0,
  budgetPct = 0,
  safe = null,
  masked = false,
  gelap = true,
} = {}) {
  const gelapYa = gelap !== false
  if (kosong) {
    return {
      kosong: true, ada: false, judul: 'Anggaran', label: 'Belum ada anggaran', nilai: 'Buka Avara',
      persen: -1, ringTeks: '—', ringSub: '', perHari: 'Buka Avara untuk menyegarkan', sampai: '',
      nada: 'kosong', gelap: gelapYa, samar: false,
    }
  }
  const limit = Math.max(0, angka(budgetLimit))
  const used = Math.max(0, angka(budgetUsed))
  if (!(limit > 0)) {
    return {
      kosong: false, ada: false, judul: 'Anggaran', label: 'Belum ada anggaran', nilai: '—',
      persen: -1, ringTeks: '—', ringSub: '', perHari: 'Atur di menu Anggaran', sampai: '',
      nada: 'kosong', gelap: gelapYa, samar: false,
    }
  }
  const left = safe && Number.isFinite(Number(safe.left)) ? Number(safe.left) : limit - used
  const over = left < 0 || safe?.over === true
  const mentah = budgetPct != null ? Number(budgetPct) : NaN
  const pctRaw = Number.isFinite(mentah) ? mentah : (used / limit) * 100
  const bulat = Math.max(0, Math.round(pctRaw))
  const persen = masked ? -1 : Math.max(0, Math.min(100, bulat))
  /* Mode samar tidak membocorkan tingkat pemakaian lewat warna cincin atau label. */
  const nada = masked ? 'kosong' : over ? 'lewat' : bulat >= 85 ? 'waspada' : 'aman'
  const label = masked ? 'Sisa anggaran' : over ? 'Lewat anggaran' : 'Sisa anggaran'
  const nilai = masked ? SAMAR : nilaiTeks(Math.abs(left), 12)
  const ringTeks = masked ? '••' : `${bulat}%`
  const perDay = angka(safe?.perDay)
  const perHari = over
    ? (masked ? SAMAR : 'Jatah harian habis')
    : masked ? SAMAR
      : perDay > 0 ? `${nilaiTeks(perDay, 10)} / hari` : ''
  const sampai = !over && !masked && safe?.until ? `s.d. ${safe.until}` : ''
  return {
    kosong: false, ada: true, judul: 'Anggaran', label, nilai, persen, ringTeks,
    ringSub: masked ? 'samar' : 'terpakai', perHari, sampai, nada,
    gelap: gelapYa, samar: !!masked,
  }
}

/* Widget Tujuan (4x2): satu tujuan yang paling dekat selesai (atau dipilih). */
export function payloadTujuan({ kosong = false, goals = [], masked = false, gelap = true } = {}) {
  const gelapYa = gelap !== false
  if (kosong) {
    return {
      kosong: true, ada: false, judul: 'Tujuan', nama: 'Buka Avara', sub: 'Buka Avara untuk menyegarkan',
      persen: -1, persenTeks: '—', selesai: false, warna: 'netral', gelap: gelapYa, samar: false,
    }
  }
  let row = null
  try {
    const daftar = Array.isArray(goals) ? goals : []
    row = pilihTujuan(daftar, (g) => goalSaved(g), null, 1)[0] ?? null
  } catch {
    row = null
  }
  if (!row) {
    return {
      kosong: false, ada: false, judul: 'Tujuan', nama: 'Belum ada tujuan', sub: 'Tambahkan di menu Rencana',
      persen: -1, persenTeks: '—', selesai: false, warna: 'netral', gelap: gelapYa, samar: false,
    }
  }
  const selesai = !!row.done
  const pct = selesai ? 100 : Math.round(Math.max(0, Math.min(100, angka(row.pct))))
  const persen = masked ? -1 : pct
  const persenTeks = masked ? '••' : `${pct}%`
  const sub = masked ? SAMAR : `${nilaiTeks(angka(row.saved), 11)} dari ${nilaiTeks(angka(row.target), 11)}`
  const nilai = masked ? SAMAR : nilaiTeks(angka(row.saved), 11)
  const dari = masked ? '' : selesai ? 'Target tercapai!' : `dari ${nilaiTeks(angka(row.target), 11)}`
  return {
    kosong: false, ada: true, judul: 'Tujuan', nama: String(row.goal?.name || 'Tujuan'), sub, nilai, dari,
    persen, persenTeks, selesai, warna: masked ? 'netral' : selesai ? 'hijau' : 'ungu',
    gelap: gelapYa, samar: !!masked,
  }
}

/* Widget Bulan ini (2x2): pengeluaran bulan kalender ini + pembanding bulan lalu. */
export function payloadBulan({
  kosong = false,
  bulanIni = null,
  masked = false,
  gelap = true,
  waktu,
} = {}) {
  const gelapYa = gelap !== false
  if (kosong || !bulanIni) {
    return {
      kosong: true, judul: 'Bulan ini', nilai: 'Buka Avara', delta: '—',
      sub: 'Buka Avara untuk menyegarkan', warna: 'netral', gelap: gelapYa, samar: false,
    }
  }
  const nilai = masked ? SAMAR : nilaiTeks(angka(bulanIni.now), 11)
  let delta = '—'
  let sub = 'Belum ada pembanding'
  let warna = 'netral'
  if (masked) {
    delta = '••••'
    sub = SAMAR
  } else if (bulanIni.pct != null && Number.isFinite(Number(bulanIni.pct))) {
    const pct = Number(bulanIni.pct)
    if (pct > 0) {
      delta = `▲ ${persenAngka(pct)}%`
      sub = 'dari bulan lalu'
      warna = 'merah'
    } else if (pct < 0) {
      delta = `▼ ${persenAngka(pct)}%`
      sub = 'dari bulan lalu'
      warna = 'hijau'
    } else {
      sub = 'Sama dengan bulan lalu'
    }
  }
  return {
    kosong: false, judul: 'Bulan ini', nilai, delta, sub, warna,
    gelap: gelapYa, samar: !!masked, waktu: jamTeks(waktu) ? `Diperbarui ${jamTeks(waktu)}` : '',
  }
}

/* Semua widget sekaligus dalam satu panggilan native. `cepat` hanya butuh tema. */
export function payloadWidgets(data = {}) {
  return {
    ringkasan: payloadWidget(data),
    kekayaan: payloadKekayaan(data),
    anggaran: payloadAnggaran(data),
    tujuan: payloadTujuan(data),
    bulan: payloadBulan(data),
    cepat: { gelap: data.gelap !== false },
  }
}
