/* Insight keuangan di layar pembuka (BootScreen).

   Saat aplikasi dibuka, data server belum masuk, jadi insight TIDAK dihitung saat itu. Dashboard
   menyimpan ringkasan kecil di perangkat setiap kali data dimuat atau berubah (`computeBootFacts` →
   `saveBootInsight`), dan layar pembuka berikutnya membacanya (`readBootInsight`) lalu menyusun
   kalimatnya (`renderBootInsights`). Semua dihitung di HP: tanpa internet, tanpa token AI.

   Yang disimpan hanya FAKTA mentah (kategori, persen, sisa, tanggal), bukan kalimat, supaya hitung
   mundur ("9 hari lagi", "gajian 6 hari lagi") selalu dihitung dari hari ini. Fakta tren dan anggaran
   dibuang bila ringkasannya lebih tua dari 3 hari atau siklusnya sudah berganti; hanya hitung mundur
   gajian yang tetap berlaku. Tanpa ringkasan (pengguna baru, belum ada data) hasilnya kosong, dan
   layar pembuka tidak menampilkan blok insight sama sekali; tidak pernah ada angka karangan.

   Murni kecuali pembaca/penulis localStorage. Diuji lewat `node tests/test-boot-insight.mjs`. */

import { cycleFor } from '../finance/budget.js'

const KEY = (uid) => `avara:boot-insight:${uid}`
const MAX_AGE_DAYS = 3 // tren/anggaran lebih tua dari ini tidak ditampilkan
const MIN_ELAPSED = 5 // tren butuh minimal 5 hari berjalan di siklus ini
const MIN_PREV = 100_000 // pengeluaran periode lalu minimal ini, supaya persen tidak menyesatkan
const MIN_SHIFT = 0.15 // perubahan minimal 15%
const MIN_USED = 0.5 // anggaran baru disebut bila sudah terpakai ≥ 50%
const MAX_PAYDAY_WAIT = 10 // hitung mundur gajian hanya bila ≤ 10 hari
const MAX_ITEMS = 3

const DAY = 86400000
const ymd = (d) => d.toLocaleDateString('en-CA')
const parse = (s) => new Date(s + 'T00:00:00')
const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / DAY)
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d) }
const num = (v) => Number(v) || 0
const isDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)

/* Tanggal gajian berikutnya (YYYY-MM-DD) = sehari setelah siklus berjalan berakhir. */
const nextPayday = (paydayDay, now) => addDays(cycleFor(paydayDay, now).end, 1)

/** Fakta ringkasan dari data yang sedang dimuat. Selalu mengembalikan objek; `facts` bisa kosong. */
export function computeBootFacts({ txs = [], budgets = [], categories = [], paydayDay = null } = {}, now = new Date()) {
  const today = ymd(now)
  const cycle = cycleFor(paydayDay, now)
  const calendar = !(Number(paydayDay) > 1)
  const name = Object.fromEntries((categories ?? []).map((c) => [c.id, String(c.name ?? '').trim()]))
  const elapsed = diffDays(cycle.start, today)

  /* Periode pembanding: siklus sebelumnya, dipotong selama jumlah hari yang sudah berjalan. */
  const prevCycle = cycleFor(paydayDay, parse(addDays(cycle.start, -1)))
  const prevTo = addDays(prevCycle.start, elapsed)
  const prevLast = prevTo < prevCycle.end ? prevTo : prevCycle.end

  const cur = {}
  const prev = {}
  for (const t of txs ?? []) {
    if (t?.kind !== 'pengeluaran' || !t.category_id) continue
    const d = t.occurred_on
    if (!isDay(d)) continue
    if (d >= cycle.start && d <= today) cur[t.category_id] = (cur[t.category_id] ?? 0) + num(t.amount)
    else if (d >= prevCycle.start && d <= prevLast) prev[t.category_id] = (prev[t.category_id] ?? 0) + num(t.amount)
  }

  const facts = []

  /* 1. Tren: kategori dengan selisih terbesar terhadap periode lalu. */
  if (elapsed >= MIN_ELAPSED) {
    let best = null
    for (const [id, before] of Object.entries(prev)) {
      if (!name[id] || before < MIN_PREV) continue
      const spentNow = cur[id] ?? 0
      const shift = (spentNow - before) / before
      if (Math.abs(shift) < MIN_SHIFT) continue
      if (!best || Math.abs(spentNow - before) > best.gap) best = { id, gap: Math.abs(spentNow - before), shift }
    }
    if (best) {
      facts.push({
        k: 'trend', cat: name[best.id], pct: Math.round(Math.abs(best.shift) * 100),
        dir: best.shift < 0 ? 'turun' : 'naik', vs: calendar ? 'bulan lalu' : 'siklus lalu',
      })
    }
  }

  /* 2. Anggaran: yang paling terpakai tetapi belum habis. */
  let hot = null
  for (const b of budgets ?? []) {
    const limit = num(b?.amount)
    const used = num(cur[b?.category_id])
    if (limit <= 0 || !name[b.category_id] || used >= limit || used / limit < MIN_USED) continue
    if (!hot || used / limit > hot.ratio) hot = { id: b.category_id, ratio: used / limit, left: limit - used }
  }
  if (hot) facts.push({ k: 'budget', cat: name[hot.id], left: Math.round(hot.left) })

  /* 3. Hitung mundur gajian (hanya bila tanggal gajian diatur). */
  if (Number(paydayDay) > 1) facts.push({ k: 'payday' })

  return { at: today, start: cycle.start, end: cycle.end, payday: Number(paydayDay) > 1 ? Number(paydayDay) : null, facts }
}

/** Kalimat yang layak ditampilkan hari ini dari ringkasan tersimpan; maksimal 3, bisa kosong.
 *  `fmt` = pemformat rupiah (di aplikasi: `maskedRupiah`, jadi mengikuti "sembunyikan angka"). */
export function renderBootInsights(snap, now = new Date(), fmt = (n) => `Rp ${n}`) {
  if (!snap || typeof snap !== 'object' || !Array.isArray(snap.facts) || !isDay(snap.at)) return []
  const today = ymd(now)
  const age = diffDays(snap.at, today)
  if (age < 0) return [] // jam perangkat mundur: jangan percaya
  const live = age <= MAX_AGE_DAYS && cycleFor(snap.payday, now).start === snap.start

  const out = []
  for (const f of snap.facts) {
    if (out.length >= MAX_ITEMS) break
    if (f?.k === 'trend' && live && f.cat && f.pct > 0) {
      out.push(`Pengeluaran ${f.cat} ${f.dir === 'turun' ? 'turun' : 'naik'} ${f.pct}% dibanding ${f.vs === 'siklus lalu' ? 'siklus lalu' : 'bulan lalu'}.`)
    } else if (f?.k === 'budget' && live && f.cat && f.left > 0) {
      const days = diffDays(today, snap.end) + 1
      if (days >= 1) out.push(`Sisa anggaran ${f.cat} ${fmt(f.left)} untuk ${days} hari lagi.`)
    } else if (f?.k === 'payday' && snap.payday) {
      const n = diffDays(today, nextPayday(snap.payday, now))
      if (n === 0) out.push('Hari ini gajian.')
      else if (n === 1) out.push('Gajian besok.')
      else if (n > 1 && n <= MAX_PAYDAY_WAIT) out.push(`Gajian ${n} hari lagi.`)
    }
  }
  return out
}

/* ---------- penyimpanan perangkat ---------- */

export function readBootInsight(uid) {
  if (!uid) return null
  try {
    const v = JSON.parse(localStorage.getItem(KEY(uid)) || 'null')
    return v && typeof v === 'object' && Array.isArray(v.facts) ? v : null
  } catch {
    return null
  }
}

export function saveBootInsight(uid, snap) {
  if (!uid || !snap) return
  try { localStorage.setItem(KEY(uid), JSON.stringify(snap)) } catch { /* mode privat */ }
}

export function forgetBootInsight(uid) {
  try { localStorage.removeItem(KEY(uid)) } catch { /* mode privat */ }
}
