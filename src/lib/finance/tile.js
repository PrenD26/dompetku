/* Hitungan murni untuk widget setengah lebar di Ringkasan (Hutang & piutang, Tujuan tabungan,
   Tabungan bersama). Komponennya hanya menggambar; semua pemilihan data ada di sini supaya bisa
   diuji di Node (`npm run test:tile`). Lihat docs/redesign-ringkasan.md, Fase 3. */

import { dueOf, isOverdue, isUncollectible, owed } from './debts.js'

const num = (v) => Number(v) || 0
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

/* Hutang & piutang yang masih berjalan. Hasil:
   - `piutang` / `hutang`: { total, count }
   - `count`: jumlah catatan berjalan, `overdue`: yang lewat jatuh tempo
   - `piutangPct`: lebar segmen piutang di bilah pembagi (0-100), null bila keduanya 0
     (widgetnya tidak tampil). Segmen hutang = 100 - piutangPct. */
export function debtSplit(debts = [], now = new Date()) {
  /* Piutang tak tertagih tidak dihitung (catatannya tetap ada di daftar). */
  const open = debts.filter((d) => (d.type === 'piutang' || d.type === 'hutang') && d.status !== 'paid' && !isUncollectible(d))
  const side = (type) => {
    const list = open.filter((d) => d.type === type)
    return { total: list.reduce((s, d) => s + owed(d, now), 0), count: list.length }
  }
  const piutang = side('piutang')
  const hutang = side('hutang')
  const sum = piutang.total + hutang.total
  return {
    piutang,
    hutang,
    count: open.length,
    overdue: open.filter((d) => isOverdue(dueOf(d), now)).length,
    piutangPct: sum > 0 ? (piutang.total / sum) * 100 : null,
  }
}

/* Panjang busur pengukur setengah lingkaran (jari-jari 48): pi * 48. */
export const GAUGE_LEN = Math.PI * 48

/* Persen 0-100 jadi `stroke-dasharray` busur: "terisi panjang". Di luar rentang dijepit. */
export const gaugeDash = (pct) => `${((clamp(num(pct), 0, 100) / 100) * GAUGE_LEN).toFixed(1)} ${GAUGE_LEN.toFixed(1)}`

/* Persen tercapai satu tujuan (0-100, dijepit). Target 0 = 0%. */
export const goalPct = (saved, target) => (num(target) > 0 ? clamp((num(saved) / num(target)) * 100, 0, 100) : 0)

/* Tujuan yang ditampilkan di widget, urut: pilihan pengguna (`pickedId`) di depan bila masih ada;
   selebihnya tujuan yang BELUM tercapai dan paling dekat selesai (persen tertinggi), baru yang sudah
   tercapai. `savedOf(goal)` memberi uang terkumpul. `pickedId` yang tujuannya sudah dihapus
   diabaikan begitu saja (kembali otomatis), tanpa menyentuh tata letak tersimpan.
   Hasil: [{ goal, saved, target, pct, done }] sebanyak-banyaknya `n`. */
export function featuredGoals(goals = [], savedOf, pickedId = null, n = 1) {
  const rows = goals.map((goal) => {
    const saved = num(savedOf(goal))
    const target = num(goal.target_amount)
    return { goal, saved, target, pct: goalPct(saved, target), done: target > 0 && saved >= target }
  })
  const rank = (a, b) => (a.done - b.done) || (b.pct - a.pct)
  const picked = rows.find((r) => r.goal.id === pickedId)
  const rest = rows.filter((r) => r !== picked).sort(rank)
  return (picked ? [picked, ...rest] : rest).slice(0, Math.max(0, n))
}

/* Lebar segmen bilah komposisi: tiap nilai > 0 jadi persen dari jumlahnya (total 100). */
export function shareSplit(values = []) {
  const v = values.map(num).filter((x) => x > 0)
  const sum = v.reduce((s, x) => s + x, 0)
  return sum > 0 ? v.map((x) => (x / sum) * 100) : []
}
