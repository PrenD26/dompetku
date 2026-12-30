/* Siklus anggaran mengikuti tanggal gajian.

   Banyak orang menyusun anggaran dari gajian ke gajian, bukan dari tanggal 1
   ke akhir bulan. `profiles.payday_day` menyimpan tanggal itu (NULL/1 =
   bulan kalender, perilaku lama). Modul ini murni tanggal - tidak membaca
   database dan tidak memakai jam.

   Tanggal 29-31 menyesuaikan bulan yang lebih pendek lewat `occurrence()`,
   jadi gajian tanggal 31 tetap punya satu siklus di Februari. */

import { occurrence } from './recurring.js'
import { petaGrup, NO_GRUP } from './kategoriGrup.js'

const ymd = (d) => d.toLocaleDateString('en-CA')
const parse = (s) => new Date(s + 'T00:00:00')
const DAY = 86400000

/* Selisih hari kalender (b - a), aman terhadap pergantian DST karena kedua
   sisi dinormalkan ke tengah malam lokal. */
const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / DAY)

const shortDate = (s) =>
  parse(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })

function finish(start, end, now) {
  const today = ymd(now)
  const daysLeft = Math.max(1, diffDays(today, end) + 1)
  return {
    start,
    end,
    daysLeft,
    label: `${shortDate(start)} – ${shortDate(end)}`,
    endLabel: shortDate(end),
    inCycle: (day) => !!day && day >= start && day <= end,
  }
}

/* `paydayDay` NULL/1 → bulan kalender. Selain itu siklus berjalan dari
   tanggal gajian terakhir yang sudah lewat sampai sehari sebelum gajian
   berikutnya. */
export function cycleFor(paydayDay, now = new Date()) {
  const day = Math.min(31, Math.max(1, Math.round(Number(paydayDay) || 1)))
  const today = ymd(now)

  if (day === 1) {
    const start = new Date(now.getFullYear(), now.getMonth(), 1)
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0)
    return finish(ymd(start), ymd(end), now)
  }

  let start = occurrence(now.getFullYear(), now.getMonth(), day)
  if (start > today) start = occurrence(now.getFullYear(), now.getMonth() - 1, day)

  /* `start` berformat YYYY-MM-DD; bulan berikutnya = indeks bulan (1-based)
     dari string itu bila dipakai sebagai month0. */
  const [y, m] = start.split('-').map(Number)
  const next = occurrence(y, m, day)
  const end = ymd(new Date(parse(next) - DAY))
  return finish(start, end, now)
}

/* "Aman sekitar Rp X/hari sampai <tanggal>".
   `totalLimit` = jumlah anggaran kategori, `totalSpent` = pengeluaran dalam
   siklus. Tanpa anggaran (limit 0), hasilnya `null` supaya kartu tidak
   menampilkan angka yang tidak berdasar. */
export function safeToSpend(totalLimit, totalSpent, cycle) {
  const limit = Math.max(0, Number(totalLimit) || 0)
  if (!limit) return null
  const spent = Math.max(0, Number(totalSpent) || 0)
  const left = limit - spent
  const days = Math.max(1, Math.round(Number(cycle?.daysLeft) || 1))
  return {
    limit,
    spent,
    left,
    days,
    perDay: left > 0 ? Math.floor(left / days) : 0,
    over: left < 0,
    until: cycle?.endLabel ?? '',
  }
}

/** Ringkasan anggaran per grup kategori pengeluaran. `rows` = baris anggaran
    berkategori (`{ id, limit, used }`); hanya kategori yang sudah punya batas
    ikut dijumlahkan, jadi batas dan terpakai grup selalu sama dengan jumlah
    baris anggotanya. `pct` bisa lebih dari 100. Grup tanpa baris tidak muncul. */
export function budgetPerGrup(rows = [], grupGroups = [], grupMap = []) {
  const sejenis = (grupGroups ?? []).filter((g) => g.kind === 'pengeluaran')
  if (sejenis.length === 0) return []
  const peta = petaGrup(grupMap)
  const nama = new Map(sejenis.map((g) => [String(g.id), g.name]))
  const out = new Map()
  const add = (key, name, r) => {
    if (!out.has(key)) out.set(key, { key, name, limit: 0, used: 0, count: 0 })
    const x = out.get(key)
    x.limit += Number(r.limit) || 0
    x.used += Number(r.used) || 0
    x.count += 1
  }
  for (const r of rows ?? []) {
    const gid = peta.get(String(r.id))
    if (gid && nama.has(String(gid))) add(`g:${gid}`, nama.get(String(gid)), r)
    else add(NO_GRUP, 'Tanpa grup', r)
  }
  return [...out.values()]
    .map((x) => ({ ...x, pct: x.limit > 0 ? (x.used / x.limit) * 100 : 0 }))
    .sort((a, b) => b.pct - a.pct || b.used - a.used)
}

/* Anggaran bergulir (docs/peningkatan-kualitas.md, fase 5).

   `budgets.rollover_since` = awal siklus saat "Bawa sisa" dinyalakan (NULL = mati). Sisa (atau kelebihan) SATU siklus
   sebelumnya - batas dasar dikurangi belanja kategori itu di siklus tersebut - ditambahkan ke batas siklus ini, asal siklus
   sebelumnya dimulai pada atau sesudah `rollover_since`. Tidak berantai: sisa yang sudah dibawa tidak dibawa lagi. */

/** Siklus tepat sebelum `cycle` (sama-sama mengikuti tanggal gajian). */
export function prevCycle(paydayDay, cycle) {
  return cycleFor(paydayDay, new Date(parse(cycle.start) - DAY))
}

/** Batas efektif per anggaran: `amount` = batas siklus ini (dasar + bawaan), `base_amount` = batas yang diisi pengguna,
    `carry` = sisa (+) atau kelebihan (-) dari siklus lalu. Batas efektif minimal 1 supaya kelebihan besar tetap terbaca
    sebagai "lewat batas", bukan anggaran yang hilang. */
export function withCarry(budgets = [], txs = [], paydayDay = null, now = new Date()) {
  const cycle = cycleFor(paydayDay, now)
  const prev = prevCycle(paydayDay, cycle)
  const usedPrev = {}
  let scanned = false
  const scan = () => {
    scanned = true
    for (const t of txs) {
      if (t.kind === 'pengeluaran' && prev.inCycle(t.occurred_on))
        usedPrev[t.category_id] = (usedPrev[t.category_id] ?? 0) + Number(t.amount)
    }
  }
  return budgets.map((b) => {
    const base = Number(b.amount) || 0
    const since = b.rollover_since
    if (!since || !(base > 0) || prev.start < since) return { ...b, base_amount: base, carry: 0 }
    if (!scanned) scan()
    const carry = Math.round(base - (usedPrev[b.category_id] ?? 0))
    return { ...b, base_amount: base, carry, amount: Math.max(1, base + carry) }
  })
}
