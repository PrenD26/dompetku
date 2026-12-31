/* Data Avara Wrapped: kilas balik satu tahun. Murni (tanpa React/DOM), dites `npm run test:wrapped`.
   Bentuk transaksi mengikuti database: `occurred_on`, `kind`, `amount`, `category_id`.
   Transfer dan kategori sistem (penyesuaian saldo) tidak dihitung. */
import { idSistem } from './kategoriSistem.js'

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

export function tglIndo(key) {
  if (!key || key.length < 10) return '-'
  const [y, m, d] = key.slice(0, 10).split('-')
  return `${Number(d)} ${BULAN[Number(m) - 1]} ${y}`
}

export function computeWrappedStats({
  txs = [], categories = [], snapshots = [], wealthNow = 0, groupNow = 0, year = new Date().getFullYear(),
} = {}) {
  const sistem = idSistem(categories)
  const nama = new Map(categories.map((c) => [String(c.id), c.name]))
  const days = new Set()
  const perDay = new Map()
  const perCat = new Map()
  const months = BULAN.map((label) => ({ label, income: 0, expense: 0 }))
  let totalTx = 0
  let income = 0
  let expense = 0
  let expenseTx = 0

  for (const t of txs) {
    const day = String(t.occurred_on ?? '')
    if (!day.startsWith(`${year}-`)) continue
    if (t.kind !== 'pemasukan' && t.kind !== 'pengeluaran') continue
    if (sistem.has(String(t.category_id))) continue
    const amount = Math.abs(Number(t.amount) || 0)
    const month = months[Number(day.slice(5, 7)) - 1]
    totalTx += 1
    days.add(day.slice(0, 10))
    if (t.kind === 'pemasukan') {
      income += amount
      month.income += amount
      continue
    }
    expense += amount
    expenseTx += 1
    month.expense += amount
    perDay.set(day.slice(0, 10), (perDay.get(day.slice(0, 10)) ?? 0) + amount)
    const name = nama.get(String(t.category_id)) ?? 'Tanpa kategori'
    const cat = perCat.get(name) ?? { name, count: 0, total: 0 }
    cat.count += 1
    cat.total += amount
    perCat.set(name, cat)
  }

  const topCategories = [...perCat.values()]
    .sort((a, b) => b.count - a.count || b.total - a.total)
    .slice(0, 5)
    .map((c) => ({ ...c, pct: Math.round((c.count / expenseTx) * 100) }))

  let biggestDay = null
  for (const [date, amount] of perDay) {
    if (!biggestDay || amount > biggestDay.amount) biggestDay = { date, amount, label: tglIndo(date) }
  }

  /* Bulan terhemat hanya dari bulan yang ada pemasukannya dan masih bersisa. */
  let bestMonth = null
  for (const m of months) {
    const surplus = m.income - m.expense
    if (m.income > 0 && surplus > 0 && (!bestMonth || surplus > bestMonth.surplus)) {
      bestMonth = { label: m.label, surplus, pct: Math.round((surplus / m.income) * 100) }
    }
  }

  /* Pertumbuhan dari foto kekayaan harian yang benar-benar tersimpan, bukan taksiran. */
  const first = snapshots
    .filter((s) => String(s.day ?? '').startsWith(`${year}-`))
    .sort((a, b) => a.day.localeCompare(b.day))[0]
  let growth = null
  if (first) {
    const start = Number(first.saldo || 0) + Number(first.investasi || 0) + groupNow
    if (start > 0) {
      growth = { since: tglIndo(first.day), start, end: wealthNow, pct: Math.round(((wealthNow - start) / start) * 1000) / 10 }
    }
  }

  return { year, totalTx, activeDays: days.size, income, expense, net: income - expense, topCategories, biggestDay, bestMonth, months, growth }
}

const nf = new Intl.NumberFormat('id-ID')

/* Isi tiap kartu. Layar dan gambar yang dibagikan membaca daftar yang sama, jadi angkanya selalu cocok. */
export function wrappedSlides(s, { masked = false } = {}) {
  const rp = (n) => (masked ? 'Rp ••••••' : `${n < 0 ? '-' : ''}Rp ${nf.format(Math.round(Math.abs(n)))}`)
  const slides = [{
    id: 'buka', title: 'Setahun uangmu, dirangkum', big: String(s.year), count: null,
    note: `${nf.format(s.totalTx)} transaksi kamu catat. Ayo lihat ceritanya.`,
  }, {
    id: 'arus', title: 'Tahun ini kamu membelanjakan', big: rp(s.expense),
    rows: [['Pemasukan', rp(s.income)], [s.net >= 0 ? 'Masih tersisa' : 'Kurang', rp(Math.abs(s.net))]],
  }]
  if (s.topCategories.length) {
    const [top] = s.topCategories
    slides.push({
      id: 'kategori', title: 'Paling sering kamu datangi', big: top.name,
      note: `${nf.format(top.count)} kali, total ${rp(top.total)}`,
      rank: s.topCategories.map((c) => ({ name: c.name, value: `${c.pct}%`, ratio: c.count / top.count })),
    })
  }
  const max = Math.max(...s.months.map((m) => m.expense), 1)
  slides.push({
    id: 'rajin', title: 'Kamu rajin mencatat selama', big: `${s.activeDays} hari`, count: s.activeDays, suffix: ' hari',
    note: 'Pengeluaranmu dari bulan ke bulan', bars: s.months.map((m) => ({ label: m.label[0], ratio: m.expense / max })),
  })
  if (s.biggestDay) {
    slides.push({
      id: 'royal', title: 'Hari paling royal', big: s.biggestDay.label, note: `${rp(s.biggestDay.amount)} keluar dalam sehari`,
      rows: s.bestMonth
        ? [['Bulan terhemat', s.bestMonth.label], [`Sisa ${s.bestMonth.pct}% pemasukan`, rp(s.bestMonth.surplus)]]
        : [],
    })
  }
  if (s.growth) {
    const up = s.growth.pct >= 0
    slides.push({
      id: 'tumbuh', title: up ? 'Kekayaanmu tumbuh' : 'Kekayaanmu menyusut',
      big: `${up ? '+' : ''}${nf.format(s.growth.pct)}%`, note: `Sejak ${s.growth.since}`,
      rows: [['Dulu', rp(s.growth.start)], ['Sekarang', rp(s.growth.end)]],
    })
  }
  slides.push({
    id: 'rekap', title: `Rekap ${s.year}-mu`, big: rp(s.expense), note: 'total pengeluaran',
    rows: [
      ['Kategori teratas', s.topCategories[0]?.name ?? '-'],
      ['Hari mencatat', `${s.activeDays} hari`],
      ['Transaksi', nf.format(s.totalTx)],
      ['Bulan terhemat', s.bestMonth?.label ?? '-'],
    ],
  })
  return slides
}

/* Warna per kartu: latar pekat + tiga pendar. */
export const TEMA = {
  buka: ['#1a0536', '#b517ff', '#ff2e93', '#3a5bff'],
  arus: ['#03201f', '#00e0a4', '#0a84ff', '#b6ff3c'],
  kategori: ['#2b0613', '#ff3d5a', '#ff9f1c', '#c2189b'],
  rajin: ['#07113a', '#2f7bff', '#00d4ff', '#8a4dff'],
  royal: ['#2a1202', '#ff7a00', '#ffd000', '#ff2e63'],
  tumbuh: ['#02200f', '#19e66b', '#00c2b8', '#d8ff3e'],
  rekap: ['#14062e', '#ff2e93', '#6a3dff', '#00d4ff'],
  /* Rekap perjalanan */
  tbuka: ['#031a2e', '#00a8ff', '#2de2c6', '#ffb703'],
  tbiaya: ['#03201f', '#00e0a4', '#0a84ff', '#b6ff3c'],
  tkategori: ['#2b0613', '#ff3d5a', '#ff9f1c', '#c2189b'],
  thari: ['#2a1202', '#ff7a00', '#ffd000', '#ff2e63'],
  tbudget: ['#02200f', '#19e66b', '#00c2b8', '#d8ff3e'],
  tlebih: ['#2e0508', '#ff2e43', '#ff8a00', '#8a1cff'],
  trekap: ['#041a33', '#2f7bff', '#00d4ff', '#ffb703'],
}
