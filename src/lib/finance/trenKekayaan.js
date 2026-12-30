/* Tren Total Kekayaan untuk rincian Total Kekayaan (3 bulan, 6 bulan, 1 tahun).

   Sumbernya snapshot harian `wealth_snapshots` (saldo + investasi), sama dengan grafik di kartu Ringkasan, jadi
   tidak butuh tabel baru. Bagian tabungan bersama memakai nilai SEKARANG di semua titik (snapshot tidak
   menyimpannya), jadi ia tidak ikut menyumbang perubahan. Piutang dan hutang juga tidak ada di snapshot, maka
   yang digambar Total Kekayaan (aset), bukan kekayaan bersih.

   Titik hari ini selalu memakai angka hidup. Pembandingnya snapshot terakhir pada atau sebelum tanggal awal
   rentang; bila riwayat belum sepanjang rentang, pembandingnya snapshot paling awal dan hasilnya membawa
   `terbatas` + `sejak` supaya layar bisa mengatakannya, bukan berpura-pura rentangnya penuh. Murni angka. */

export const RENTANG = [
  { months: 3, label: '3B', nama: '3 bulan' },
  { months: 6, label: '6B', nama: '6 bulan' },
  { months: 12, label: '1T', nama: '1 tahun' },
]

const ymd = (d) => d.toLocaleDateString('en-CA')
const num = (v) => Number(v) || 0

/* Tanggal yang `months` bulan sebelum `todayKey`; hari dijepit ke panjang bulan itu (31 Mar - 1 bulan = 28 Feb). */
export function mulaiRentang(todayKey, months) {
  const [y, m, d] = todayKey.split('-').map(Number)
  const last = new Date(y, m - 1 - months + 1, 0).getDate()
  return ymd(new Date(y, m - 1 - months, Math.min(d, last)))
}

/* Paling banyak `max` titik, titik pertama dan terakhir selalu ikut. */
function ringkasTitik(points, max) {
  if (points.length <= max) return points
  const step = (points.length - 1) / (max - 1)
  return Array.from({ length: max }, (_, i) => points[Math.round(i * step)])
}

export function trenKekayaan({ snapshots = [], total = 0, investasi = 0, groupNow = 0, months = 6, todayKey, maxPoints = 60 } = {}) {
  const none = { enough: false, months }
  if (!todayKey) return none
  const group = num(groupNow)
  const point = (day, saldo, inv) => ({ day, saldo, investasi: inv, val: saldo + inv + group })

  const rows = snapshots
    .filter((s) => s?.day && s.day < todayKey && Number.isFinite(Number(s.saldo)) && Number.isFinite(Number(s.investasi)))
    .sort((a, b) => a.day.localeCompare(b.day))
    .map((s) => point(s.day, num(s.saldo), num(s.investasi)))
  if (!rows.length) return none

  const start = mulaiRentang(todayKey, months)
  const before = rows.filter((r) => r.day <= start)
  const inside = rows.filter((r) => r.day > start)
  const points = [...(before.length ? [before[before.length - 1]] : []), ...inside]
  /* Saldo hidup = total hidup tanpa investasi dan tabungan bersama (paylater sudah terkurang di `total`). */
  points.push(point(todayKey, num(total) - num(investasi) - group, num(investasi)))
  if (points.length < 2) return none

  const first = points[0]
  const last = points[points.length - 1]
  const diff = last.val - first.val
  const high = points.reduce((a, p) => (p.val > a.val ? p : a), first)
  return {
    enough: true,
    months,
    start,
    terbatas: before.length === 0,
    sejak: first.day,
    points,
    chart: ringkasTitik(points, maxPoints),
    first,
    last,
    diff,
    pct: first.val ? (diff / Math.abs(first.val)) * 100 : null,
    up: diff >= 0,
    high,
    parts: [
      { key: 'saldo', label: 'Saldo wallet', diff: last.saldo - first.saldo },
      { key: 'investasi', label: 'Investasi', diff: last.investasi - first.investasi },
    ],
  }
}
