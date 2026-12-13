/* Data murni untuk widget "Siklus ini" di Ringkasan (docs/redesign-ringkasan.md, Fase 2).

   Tiga hal, semuanya tanpa database dan tanpa jam sendiri (tanggal dari pemanggil):
   - spendByDay : pengeluaran per hari untuk strip batang;
   - barHeights : tinggi batang dalam piksel;
   - cycleFlow  : total masuk, keluar, dan sisa dalam satu siklus;
   - nextCycleStart : tanggal siklus berikutnya (gajian) dan sisa harinya.

   Hanya `pengeluaran` yang masuk strip dan "keluar". Transfer antar wallet hanya
   memindahkan uang, jadi tidak dihitung (sama dengan lib/finance/cashflow.js). */

const ymd = (d) => d.toLocaleDateString('en-CA')
const parse = (s) => new Date(s + 'T00:00:00')
const num = (v) => Number(v) || 0

/* `n` hari terakhir sampai `endDate` (ikut dihitung), urut dari yang terlama.
   Hari tanpa pengeluaran tetap ada dengan total 0, supaya strip selalu `n` batang.
   `endDate` boleh Date atau 'YYYY-MM-DD'. */
export function spendByDay(txs = [], endDate = new Date(), n = 12) {
  const end = typeof endDate === 'string' ? parse(endDate) : endDate
  const count = Math.max(1, Math.floor(Number(n)) || 1)
  const days = []
  for (let i = count - 1; i >= 0; i -= 1) {
    days.push({ date: ymd(new Date(end.getFullYear(), end.getMonth(), end.getDate() - i)), total: 0 })
  }
  const at = new Map(days.map((d, i) => [d.date, i]))
  for (const t of txs) {
    if (t?.kind !== 'pengeluaran') continue
    const i = at.get(t.occurred_on)
    if (i != null) days[i].total += num(t.amount)
  }
  return days
}

/* Tinggi batang = total / terbesar * `max`. Hari berpengeluaran minimal `min` px
   supaya tidak hilang di samping batang tinggi; hari kosong 0 (komponen yang
   memutuskan apakah ia tetap menggambar nub tipis). */
export function barHeights(days = [], { max = 56, min = 4 } = {}) {
  const top = days.reduce((m, d) => Math.max(m, num(d.total)), 0)
  return days.map((d) => {
    const v = num(d.total)
    if (v <= 0 || top <= 0) return 0
    return Math.min(max, Math.max(min, Math.round((v / top) * max)))
  })
}

/* Masuk, keluar, dan sisa (masuk - keluar) pada siklus `cycle` (hasil cycleFor). */
export function cycleFlow(txs = [], cycle) {
  let masuk = 0
  let keluar = 0
  for (const t of txs) {
    if (!cycle?.inCycle?.(t?.occurred_on)) continue
    if (t.kind === 'pemasukan') masuk += num(t.amount)
    else if (t.kind === 'pengeluaran') keluar += num(t.amount)
  }
  return { masuk, keluar, sisa: masuk - keluar }
}

/* Awal siklus berikutnya = sehari setelah `cycle.end`. `daysLeft` dari cycleFor
   sudah menghitung hari ini, jadi sama dengan jarak hari ke tanggal itu. */
export function nextCycleStart(cycle) {
  if (!cycle?.end) return null
  const end = parse(cycle.end)
  const next = new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1)
  return {
    date: ymd(next),
    label: next.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
    daysLeft: Math.max(1, Number(cycle.daysLeft) || 1),
  }
}
