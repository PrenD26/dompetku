/* Laporan bulanan: rekap siap baca satu bulan kalender, dibanding bulan sebelumnya.
   Murni (tanpa React/DOM) supaya bisa diuji lewat Node (`npm run test:laporan`).

   Aturan data sama dengan ringkasan bulanan di Riwayat: transfer antar wallet
   tidak dihitung; beli/jual investasi hanya ikut bila `includeInv` (bawaan
   laporan: tidak ikut). Kategori arsip tetap dihitung karena namanya diambil
   dari seluruh daftar kategori. */

import { categorySummary } from '../data/local.js'
import { isAllocGoal } from './goals.js'
import { petaGrup, NO_GRUP } from './kategoriGrup.js'
import { segments, withChange } from './kategori.js'

const num = (v) => Number(v) || 0
const nf = new Intl.NumberFormat('id-ID')
const rp = (n) => 'Rp ' + nf.format(Math.round(num(n)))
const pad2 = (n) => String(n).padStart(2, '0')
const ymd = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
const monthStart = (m) => String(m ?? '').slice(0, 7) + '-01'
const NAMA_INV = { __inv_beli: 'Investasi (beli)', __inv_jual: 'Investasi (jual)' }
const namaKategori = (id, catName) => {
  if (id === '__inv_beli' || id === '__inv_jual') return NAMA_INV[id]
  if (id == null || id === '') return 'Tanpa kategori'
  return catName[String(id)] ?? 'Tanpa kategori'
}
const totalOf = (cats, kind) => cats.filter((c) => c.kind === kind).reduce((s, c) => s + num(c.total), 0)
const addDays = (date, n) => {
  const [y, m, d] = String(date ?? '').split('-').map(Number)
  return ymd(new Date(y, (m || 1) - 1, (d || 1) + n))
}

/** Geser bulan sejauh `n` dari `month` (YYYY-MM-01 atau YYYY-MM). Hasil YYYY-MM-01. */
export function geserBulan(month, n) {
  const [y, m] = monthStart(month).split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-01`
}

/** Tanggal Senin dari minggu yang memuat `date` (YYYY-MM-DD). Minggu = Senin–Minggu. */
export function awalMinggu(date) {
  const [y, m, d] = String(date ?? '').split('-').map(Number)
  const dt = new Date(y, (m || 1) - 1, d || 1)
  return addDays(ymd(dt), -((dt.getDay() + 6) % 7))
}

/** Geser minggu sejauh `n` dari `week` (tanggal apa pun di minggu itu). Hasil YYYY-MM-DD (Senin). */
export function geserMinggu(week, n) {
  return addDays(awalMinggu(week), n * 7)
}

/* Ringkasan kategori untuk rentang tanggal [from, to) — minggu bisa melintasi dua bulan. */
function katRentang(txs, trades, from, to, includeInv) {
  const map = {}
  for (const t of txs) {
    if (!t.occurred_on || t.occurred_on < from || t.occurred_on >= to) continue
    if (t.kind !== 'pemasukan' && t.kind !== 'pengeluaran') continue
    const k = `${t.kind}|${t.category_id ?? ''}`
    map[k] ??= { category_id: t.category_id ?? null, kind: t.kind, total: 0 }
    map[k].total += num(t.amount)
  }
  if (includeInv) {
    for (const t of trades) {
      if (!t.account_id || !t.occurred_on || t.occurred_on < from || t.occurred_on >= to) continue
      const buy = t.kind === 'beli'
      const key = buy ? '__inv_beli' : '__inv_jual'
      map[key] ??= { category_id: key, kind: buy ? 'pengeluaran' : 'pemasukan', total: 0 }
      map[key].total += buy ? num(t.amount) + num(t.fee) : num(t.amount) - num(t.fee)
    }
  }
  return Object.values(map)
}

function rincian(cats, kind, prevCats, catName) {
  const rows = cats
    .filter((c) => c.kind === kind && num(c.total) > 0)
    .map((c) => ({
      key: String(c.category_id ?? ''),
      category_id: c.category_id ?? null,
      kind,
      name: namaKategori(c.category_id, catName),
      total: num(c.total),
    }))
    .sort((a, b) => b.total - a.total)
  const total = rows.reduce((s, r) => s + r.total, 0)
  const prevRows = prevCats.filter((c) => c.kind === kind && num(c.total) > 0)
  const prevTotal = prevRows.reduce((s, c) => s + num(c.total), 0)
  const prevMap = Object.fromEntries(prevRows.map((c) => [String(c.category_id ?? ''), num(c.total)]))
  return withChange(rows, prevMap, prevTotal).map((r) => ({
    ...r,
    pct: total > 0 ? Math.round((r.total / total) * 100) : 0,
    bisaBuka: !String(r.category_id ?? '').startsWith('__inv_'),
  }))
}

function rincianGrup(cats, kind, groups, map) {
  const sejenis = (groups ?? []).filter((g) => g.kind === kind)
  if (sejenis.length === 0) return null
  const peta = petaGrup(map ?? [])
  const nama = Object.fromEntries(sejenis.map((g) => [`g:${g.id}`, g.name]))
  const out = new Map()
  const add = (key, name, total) => {
    if (!out.has(key)) out.set(key, { key, category_id: key, name, total: 0 })
    out.get(key).total += total
  }
  for (const c of cats) {
    if (c.kind !== kind || !(num(c.total) > 0)) continue
    const id = c.category_id
    if (id === '__inv_beli' || id === '__inv_jual') {
      add(`inv:${id}`, NAMA_INV[id], num(c.total))
      continue
    }
    const gid = id == null ? null : peta.get(String(id))
    const gkey = gid ? `g:${gid}` : ''
    if (gkey && nama[gkey]) add(gkey, nama[gkey], num(c.total))
    else add(NO_GRUP, 'Tanpa grup', num(c.total))
  }
  const rows = [...out.values()].sort((a, b) => b.total - a.total)
  const total = rows.reduce((s, r) => s + r.total, 0)
  return rows.map((r) => ({ ...r, pct: total > 0 ? Math.round((r.total / total) * 100) : 0 }))
}

function sorotanBulanan({ month, now, cats, katKeluar, budgets, spent, categories, goals, goalEntries, paydayDay }) {
  const catName = Object.fromEntries((categories ?? []).map((c) => [String(c.id), c.name]))
  const out = []
  const currentMonth = ymd(now).slice(0, 7)
  const selected = month.slice(0, 7)

  /* Anggaran hanya bermakna bila siklusnya sama dengan bulan kalender yang
     sedang berjalan: batas anggaran mengikuti siklus gajian, bukan riwayat. */
  const day = Math.max(1, Math.round(Number(paydayDay) || 1))
  if (day === 1 && selected === currentMonth && (budgets ?? []).length) {
    const spentByCat = new Map()
    if (spent && typeof spent === 'object') {
      for (const [id, v] of Object.entries(spent)) spentByCat.set(String(id), num(v))
    } else {
      for (const c of cats) {
        if (c.kind === 'pengeluaran') spentByCat.set(String(c.category_id ?? ''), num(c.total))
      }
    }
    let near = null
    for (const b of budgets) {
      const limit = num(b.amount)
      if (!(limit > 0)) continue
      const used = spentByCat.get(String(b.category_id ?? '')) ?? 0
      if (!(used > 0)) continue
      const ratio = used / limit
      if (ratio < 0.8) continue
      if (!near || ratio > near.ratio) near = { id: b.category_id, limit, spent: used, ratio }
    }
    if (near) {
      const name = catName[String(near.id)] ?? 'kategori'
      const pct = Math.round(near.ratio * 100)
      out.push(near.spent >= near.limit
        ? {
            id: `anggaran-lewat:${near.id}`, tone: 'warn', icon: 'report',
            title: `Anggaran ${name} terlampaui`,
            body: `${pct}% terpakai, lebih ${rp(near.spent - near.limit)}`,
          }
        : {
            id: `anggaran-hampir:${near.id}`, tone: 'warn', icon: 'report',
            title: `Anggaran ${name} hampir habis`,
            body: `${pct}% terpakai, sisa ${rp(near.limit - near.spent)}`,
          })
    }
  }

  /* Tujuan alokasi yang baru mencapai target di bulan ini. Tujuan lama
     (berbasis saldo wallet) tidak punya riwayat per bulan, jadi dilewati. */
  const byGoal = new Map()
  for (const e of goalEntries ?? []) {
    if (!e || !e.goal_id || !e.entry_date) continue
    const k = String(e.goal_id)
    if (!byGoal.has(k)) byGoal.set(k, [])
    byGoal.get(k).push(e)
  }
  const next = geserBulan(month, 1)
  const selesai = []
  for (const g of goals ?? []) {
    if (!isAllocGoal(g)) continue
    const target = num(g.target_amount)
    if (!(target > 0)) continue
    const list = byGoal.get(String(g.id)) ?? []
    if (list.length === 0) continue
    let before = 0
    let after = 0
    for (const e of list) {
      const d = String(e.entry_date).slice(0, 10)
      if (!d) continue
      if (d < month) before += num(e.amount)
      if (d < next) after += num(e.amount)
    }
    if (before < target && after >= target) selesai.push(g)
  }
  if (selesai.length === 1) {
    out.push({
      id: `tujuan:${selesai[0].id}`, tone: 'good', icon: 'av-check-circle',
      title: `Tujuan ${selesai[0].name} selesai bulan ini`,
      body: `Target ${rp(selesai[0].target_amount)} tercapai`,
    })
  } else if (selesai.length > 1) {
    out.push({
      id: `tujuan:${selesai.map((g) => g.id).join('-')}`, tone: 'good', icon: 'av-check-circle',
      title: `${selesai.length} tujuan selesai bulan ini`,
      body: selesai.slice(0, 2).map((g) => g.name).join(', '),
    })
  }

  const top = katKeluar[0]
  if (top) {
    out.push({
      id: 'terbesar', tone: 'info', icon: 'report',
      title: `Pengeluaran terbesar: ${top.name}`,
      body: `${rp(top.total)}, ${top.pct}% dari pengeluaran`,
    })
  }

  const naik = katKeluar
    .filter((r) => r.change?.type === 'up' && r.change.diff > 0)
    .sort((a, b) => b.change.diff - a.change.diff)[0]
  if (naik) {
    const prev = naik.total - naik.change.diff
    out.push({
      id: `naik:${naik.key}`, tone: 'warn', icon: 'trend-up',
      title: `${naik.name} naik ${naik.change.pct}% dari bulan lalu`,
      body: `${rp(prev)} menjadi ${rp(naik.total)}`,
    })
  }
  return out.slice(0, 3)
}

function banding(cur, prevVal) {
  if (!(prevVal > 0)) return null
  const diff = cur - prevVal
  return {
    diff,
    pct: Math.round((Math.abs(diff) / prevVal) * 100),
    type: diff === 0 ? 'same' : diff > 0 ? 'up' : 'down',
  }
}

/* Kategori setahun penuh: jumlahkan ringkasan tiap bulan. Kunci sama dengan
   categorySummary (`kind|category_id`) supaya totalnya identik dengan jumlah
   kedua belas laporan bulanan. */
function katSetahun(txs, trades, year, includeInv, last = 12) {
  const map = new Map()
  for (let m = 1; m <= last; m++) {
    for (const c of categorySummary(txs, `${year}-${pad2(m)}-01`, trades, includeInv)) {
      const k = `${c.kind}|${c.category_id ?? ''}`
      if (!map.has(k)) map.set(k, { category_id: c.category_id ?? null, kind: c.kind, total: 0 })
      map.get(k).total += num(c.total)
    }
  }
  return [...map.values()]
}

const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

function sorotanTahunan({ months, katKeluar, year }) {
  const out = []
  const total = months.reduce((s, m) => s + m.expense, 0)
  const top = katKeluar[0]
  if (top) {
    out.push({
      id: 'terbesar', tone: 'info', icon: 'report',
      title: `Pengeluaran terbesar: ${top.name}`,
      body: `${rp(top.total)}, ${top.pct}% dari pengeluaran ${year}`,
    })
  }
  const boros = months.filter((m) => m.expense > 0).sort((a, b) => b.expense - a.expense)[0]
  if (boros) {
    out.push({
      id: `boros:${boros.month}`, tone: 'warn', icon: 'trend-up',
      title: `Bulan paling boros: ${NAMA_BULAN[Number(boros.month.slice(5, 7)) - 1]}`,
      body: `${rp(boros.expense)}, ${total > 0 ? Math.round((boros.expense / total) * 100) : 0}% dari setahun`,
    })
  }
  const naik = katKeluar
    .filter((r) => r.change?.type === 'up' && r.change.diff > 0)
    .sort((a, b) => b.change.diff - a.change.diff)[0]
  if (naik) {
    out.push({
      id: `naik:${naik.key}`, tone: 'warn', icon: 'trend-up',
      title: `${naik.name} naik ${naik.change.pct}% dari tahun lalu`,
      body: `${rp(naik.total - naik.change.diff)} menjadi ${rp(naik.total)}`,
    })
  }
  return out.slice(0, 3)
}

const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

function sorotanMingguan({ txs, from, to, katKeluar }) {
  const out = []
  const top = katKeluar[0]
  if (top) {
    out.push({
      id: 'terbesar', tone: 'info', icon: 'report',
      title: `Pengeluaran terbesar: ${top.name}`,
      body: `${rp(top.total)}, ${top.pct}% dari pengeluaran`,
    })
  }
  const naik = katKeluar
    .filter((r) => r.change?.type === 'up' && r.change.diff > 0)
    .sort((a, b) => b.change.diff - a.change.diff)[0]
  if (naik) {
    const prev = naik.total - naik.change.diff
    out.push({
      id: `naik:${naik.key}`, tone: 'warn', icon: 'trend-up',
      title: `${naik.name} naik ${naik.change.pct}% dari minggu lalu`,
      body: `${rp(prev)} menjadi ${rp(naik.total)}`,
    })
  }
  const perDay = new Map()
  for (const t of txs) {
    if (t.kind !== 'pengeluaran') continue
    const d = String(t.occurred_on ?? '').slice(0, 10)
    if (!d || d < from || d >= to) continue
    perDay.set(d, (perDay.get(d) ?? 0) + num(t.amount))
  }
  const boros = [...perDay.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])[0]
  if (boros) {
    const [y, m, d] = boros[0].split('-').map(Number)
    const dt = new Date(y, m - 1, d)
    out.push({
      id: `hari:${boros[0]}`, tone: 'warn', icon: 'report',
      title: `Hari paling boros: ${NAMA_HARI[dt.getDay()]}, ${d} ${NAMA_BULAN[m - 1]}`,
      body: `${rp(boros[1])} keluar di hari itu`,
    })
  }
  return out.slice(0, 3)
}

/** Laporan satu minggu (Senin–Minggu), dibanding minggu sebelumnya. `week` = tanggal
    apa pun di minggu itu; `now` membatasi minggu berjalan (minggu depan tidak dihitung). */
export function laporanMingguan({
  txs = [], trades = [], categories = [], grupGroups = [], grupMap = [],
  week, now = new Date(), includeInv = false,
} = {}) {
  const nowWeek = awalMinggu(ymd(now))
  const diminta = awalMinggu(week ?? ymd(now))
  const w = diminta > nowWeek ? nowWeek : diminta
  const end = addDays(w, 7)
  const prev = addDays(w, -7)
  const catName = Object.fromEntries((categories ?? []).map((c) => [String(c.id), c.name]))

  const curCats = katRentang(txs, trades, w, end, includeInv)
  const prevCats = katRentang(txs, trades, prev, w, includeInv)
  const income = totalOf(curCats, 'pemasukan')
  const expense = totalOf(curCats, 'pengeluaran')
  const prevIncome = totalOf(prevCats, 'pemasukan')
  const prevExpense = totalOf(prevCats, 'pengeluaran')
  const net = income - expense
  const empty = income === 0 && expense === 0

  const katKeluar = rincian(curCats, 'pengeluaran', prevCats, catName)
  const katMasuk = rincian(curCats, 'pemasukan', prevCats, catName)
  const grupKeluar = rincianGrup(curCats, 'pengeluaran', grupGroups, grupMap)
  const pakaiGrup = grupKeluar != null
  const kelompok = {
    pakaiGrup,
    total: expense,
    rows: segments(pakaiGrup ? grupKeluar : katKeluar, expense),
  }

  return {
    week: w,
    end,
    prevWeek: prev,
    empty,
    income,
    expense,
    net,
    prevIncome,
    prevExpense,
    prevNet: prevIncome - prevExpense,
    savingPct: income > 0 ? Math.round((net / income) * 100) : null,
    bandingKeluar: banding(expense, prevExpense),
    bandingMasuk: banding(income, prevIncome),
    katKeluar,
    katMasuk,
    kelompok,
    teratas: katKeluar.slice(0, 3),
    sorotan: empty ? [] : sorotanMingguan({ txs, from: w, to: end, katKeluar }),
  }
}

/** Laporan satu tahun kalender, dibanding tahun sebelumnya. Bulan setelah
    bulan berjalan tidak diikutkan bila `year` = tahun sekarang. */
export function laporanTahunan({
  txs = [], trades = [], categories = [], grupGroups = [], grupMap = [],
  year, now = new Date(), includeInv = false,
} = {}) {
  const nowYear = now.getFullYear()
  const y = Math.min(Number(year) || nowYear, nowYear)
  const prevYear = y - 1
  const catName = Object.fromEntries((categories ?? []).map((c) => [String(c.id), c.name]))
  const last = y === nowYear ? now.getMonth() + 1 : 12

  const months = []
  for (let m = 1; m <= last; m++) {
    const mm = `${y}-${pad2(m)}-01`
    const cats = categorySummary(txs, mm, trades, includeInv)
    const income = totalOf(cats, 'pemasukan')
    const expense = totalOf(cats, 'pengeluaran')
    months.push({ month: mm, income, expense, net: income - expense })
  }

  const curCats = katSetahun(txs, trades, y, includeInv, last)
  const prevCats = katSetahun(txs, trades, prevYear, includeInv)
  const income = totalOf(curCats, 'pemasukan')
  const expense = totalOf(curCats, 'pengeluaran')
  const prevIncome = totalOf(prevCats, 'pemasukan')
  const prevExpense = totalOf(prevCats, 'pengeluaran')
  const net = income - expense
  const empty = income === 0 && expense === 0

  const katKeluar = rincian(curCats, 'pengeluaran', prevCats, catName)
  const katMasuk = rincian(curCats, 'pemasukan', prevCats, catName)
  const grupKeluar = rincianGrup(curCats, 'pengeluaran', grupGroups, grupMap)
  const pakaiGrup = grupKeluar != null
  const kelompok = {
    pakaiGrup,
    total: expense,
    rows: segments(pakaiGrup ? grupKeluar : katKeluar, expense),
  }

  return {
    year: y,
    prevYear,
    empty,
    income,
    expense,
    net,
    prevIncome,
    prevExpense,
    prevNet: prevIncome - prevExpense,
    savingPct: income > 0 ? Math.round((net / income) * 100) : null,
    bandingKeluar: banding(expense, prevExpense),
    bandingMasuk: banding(income, prevIncome),
    months,
    katKeluar,
    katMasuk,
    kelompok,
    teratas: katKeluar.slice(0, 3),
    sorotan: empty ? [] : sorotanTahunan({ months, katKeluar, year: y }),
  }
}

export function laporanBulanan({
  txs = [], trades = [], categories = [], grupGroups = [], grupMap = [],
  budgets = [], spent = null, goals = [], goalEntries = [], month, now = new Date(),
  includeInv = false, paydayDay = null,
} = {}) {
  const m = monthStart(month ?? ymd(now))
  const prev = geserBulan(m, -1)
  const catName = Object.fromEntries((categories ?? []).map((c) => [String(c.id), c.name]))

  const curCats = categorySummary(txs, m, trades, includeInv)
  const prevCats = categorySummary(txs, prev, trades, includeInv)
  const income = totalOf(curCats, 'pemasukan')
  const expense = totalOf(curCats, 'pengeluaran')
  const prevIncome = totalOf(prevCats, 'pemasukan')
  const prevExpense = totalOf(prevCats, 'pengeluaran')
  const net = income - expense
  const prevNet = prevIncome - prevExpense
  const empty = income === 0 && expense === 0

  const katKeluar = rincian(curCats, 'pengeluaran', prevCats, catName)
  const katMasuk = rincian(curCats, 'pemasukan', prevCats, catName)
  const grupKeluar = rincianGrup(curCats, 'pengeluaran', grupGroups, grupMap)
  const pakaiGrup = grupKeluar != null
  const kelompok = {
    pakaiGrup,
    total: expense,
    rows: segments(pakaiGrup ? grupKeluar : katKeluar, expense),
  }

  return {
    month: m,
    prevMonth: prev,
    empty,
    income,
    expense,
    net,
    prevIncome,
    prevExpense,
    prevNet,
    savingPct: income > 0 ? Math.round((net / income) * 100) : null,
    bandingKeluar: banding(expense, prevExpense),
    bandingMasuk: banding(income, prevIncome),
    katKeluar,
    katMasuk,
    kelompok,
    teratas: katKeluar.slice(0, 3),
    sorotan: empty ? [] : sorotanBulanan({
      month: m, now, cats: curCats, katKeluar, budgets, spent, categories, goals, goalEntries, paydayDay,
    }),
  }
}
