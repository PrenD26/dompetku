/* Saran Ringkasan: mesin aturan, bukan model bahasa.

   Setiap saran harus bisa dijawab "kenapa ini muncul" dengan angka nyata dari
   data yang sudah dimuat Dashboard, jadi hasilnya deterministik dan bisa diuji
   tanpa browser. `now` selalu disuntikkan supaya tes tidak bergantung jam.

   Semua saran bersifat sementara: `hidden` menyimpan id yang disembunyikan
   BESERTA awal siklus saat disembunyikan, jadi bulan depan saran yang sama
   muncul lagi tanpa perlu dibersihkan manual.

   Nada bicara sengaja netral - tidak ada "boros" atau "gagal". Saran menyebut
   angka dan pilihan, bukan menghakimi. */

import { cycleFor } from './budget.js'
import { rupiah } from '../util/format.js'
import { ringkasRupiah } from '../util/ringkas.js'
import { merchantKey } from './rules.js'
import { goalSaved } from './goals.js'
import { cadenceLabel, cadenceOf, hargaNaik } from './recurring.js'
import { detectJadwal, detectSalary } from './gaji.js'
import { lonjakanPengeluaran, transaksiMiripHariIni } from './janggal.js'

const DAY = 86400000
const ymd = (d) => d.toLocaleDateString('en-CA')
const parse = (s) => new Date(s + 'T00:00:00')
const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / DAY)
const num = (v) => Number(v) || 0
const clamp = (s, n) => {
  const t = String(s ?? '').trim()
  return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t
}

function median(values) {
  const list = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b)
  if (list.length === 0) return 0
  const mid = Math.floor(list.length / 2)
  return list.length % 2 ? list[mid] : (list[mid - 1] + list[mid]) / 2
}

/* Pengeluaran satu siklus. Siklus dari `cycleFor` sudah membawa `inCycle()`,
   jadi tidak ada perbandingan tanggal yang ditulis ulang di sini. */
function spentIn(txs, cycle) {
  let total = 0
  for (const t of txs) {
    if (t.kind === 'pengeluaran' && cycle.inCycle(t.occurred_on)) total += num(t.amount)
  }
  return total
}

function spentByCategory(txs, cycle) {
  const map = {}
  for (const t of txs) {
    if (t.kind !== 'pengeluaran' || !cycle.inCycle(t.occurred_on)) continue
    map[t.category_id ?? ''] = num(map[t.category_id ?? '']) + num(t.amount)
  }
  return map
}

/* Siklus-siklus sebelumnya, terbaru dulu. Dipakai untuk membandingkan
   kebiasaan tanpa menyentuh tabel baru: cukup memutar `cycleFor` ke tanggal
   sehari sebelum awal siklus berjalan. */
function cyclesBefore(cycle, paydayDay, count) {
  const out = []
  let cursor = parse(cycle.start)
  for (let i = 0; i < count; i++) {
    const prevDay = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1)
    const c = cycleFor(paydayDay, prevDay)
    out.push(c)
    cursor = parse(c.start)
  }
  return out
}

const dayOf = (t) => t.occurred_on ?? ''

export function buildInsights(input = {}, now = new Date(), opts = {}) {
  const fmt = opts.fmt ?? rupiah
  const hidden = opts.hidden ?? {}
  const {
    txs = [], budgets = [], categories = [], spent = {}, cycle = null,
    safe = null, recurring = [], goals = [], balances = {},
    paydayDay = null, today: todayArg = null, paylaterDue = [],
  } = input
  if (!cycle?.start) return []

  const today = todayArg ?? ymd(now)
  const catName = Object.fromEntries(categories.map((c) => [c.id, c.name]))
  const out = []
  const push = (item) => out.push(item)

  /* 1. Anggaran hampir habis. Ambang 80% dan sisa minimal 3 hari: di bawah itu
     sarannya hanya mengulang kartu Anggaran. */
  const near = budgets
    .map((b) => {
      const limit = num(b.amount)
      const used = num(spent[b.category_id])
      return limit > 0 && used > 0 && used < limit ? { id: b.category_id, limit, used, ratio: used / limit } : null
    })
    .filter(Boolean)
    .filter((r) => r.ratio >= 0.8 && cycle.daysLeft >= 3)
    .sort((a, b) => b.ratio - a.ratio)[0]

  if (near) {
    push({
      id: `anggaran-hampir:${near.id}`,
      tone: near.ratio >= 0.95 ? 'urgent' : 'warn',
      title: `Anggaran ${catName[near.id] ?? 'kategori'} hampir habis`,
      body: `${Math.round(near.ratio * 100)}% terpakai · sisa ${fmt(near.limit - near.used)}`,
      amount: near.limit - near.used,
      priority: 60 + near.ratio * 10,
      action: { kind: 'panel', panel: 'anggaran', label: 'Atur' },
    })
  }

  /* 2. Laju belanja lebih cepat dari umur siklus. Butuh minimal 3 hari berjalan
     supaya satu transaksi besar di hari pertama tidak langsung jadi saran. */
  const totalLimit = budgets.reduce((s, b) => s + num(b.amount), 0)
  const totalUsed = budgets.reduce((s, b) => s + num(spent[b.category_id]), 0)
  const cycleDays = Math.max(1, diffDays(cycle.start, cycle.end) + 1)
  const elapsed = Math.max(1, cycleDays - cycle.daysLeft + 1)
  if (totalLimit > 0 && elapsed >= 3 && totalUsed < totalLimit) {
    const progress = elapsed / cycleDays
    const ratio = totalUsed / totalLimit
    if (ratio - progress > 0.15 && ratio >= 0.35) {
      push({
        id: 'laju-belanja',
        tone: 'warn',
        title: 'Belanja lebih cepat dari siklus',
        body: `${Math.round(ratio * 100)}% terpakai · siklus baru ${Math.round(progress * 100)}%`,
        amount: totalUsed,
        priority: 55 + (ratio - progress) * 20,
        action: { kind: 'panel', panel: 'anggaran', label: 'Lihat' },
      })
    }
  }

  /* 3. Kategori melonjak dibanding median siklus sebelumnya. Minimal dua siklus
     berisi data dan kenaikan harus berarti (≥30% DAN ≥Rp100rb) supaya kategori
     kecil tidak lolos hanya karena persentasenya besar. */
  const before = cyclesBefore(cycle, paydayDay, 3)
  const dataCycles = before.filter((c) => spentIn(txs, c) > 0)
  if (dataCycles.length >= 2) {
    const nowByCat = Object.keys(spent).length ? spent : spentByCategory(txs, cycle)
    let top = null
    for (const [catId, raw] of Object.entries(nowByCat)) {
      if (!catId || catId === 'null') continue
      const cur = num(raw)
      if (cur < 100000) continue
      const base = median(dataCycles.map((c) => spentByCategory(txs, c)[catId] ?? 0))
      if (base <= 0) continue
      const ratio = cur / base
      if (ratio < 1.3) continue
      if (!top || ratio > top.ratio) top = { catId, cur, base, ratio }
    }
    if (top) {
      push({
        id: `kategori-melonjak:${top.catId}`,
        tone: 'info',
        title: `${catName[top.catId] ?? 'Kategori'} naik ${Math.round((top.ratio - 1) * 100)}%`,
        body: `${fmt(top.cur)} · biasanya ${fmt(top.base)}`,
        amount: top.cur - top.base,
        priority: 50 + Math.min(top.ratio, 3) * 5,
        action: { kind: 'search', query: catName[top.catId] ?? '', label: 'Lihat' },
      })
    }
  }

  /* 3b. Pengeluaran janggal: satu transaksi dalam sepekan terakhir jauh di atas
     kebiasaan kelompoknya (minimal 2x median dan selisih Rp50rb). */
  const sistem = new Set(categories.filter((c) => c.sistem).map((c) => String(c.id)))
  const lonjak = lonjakanPengeluaran(txs, { categories, today, skip: sistem })
  if (lonjak) {
    const kali = Math.round(lonjak.ratio * 10) / 10
    push({
      id: `janggal-lonjakan:${lonjak.tx.id ?? `${lonjak.tx.occurred_on}:${lonjak.amount}:${lonjak.key}`}`,
      tone: 'warn',
      title: `${clamp(lonjak.label, 24)} ${String(kali).replace('.', ',')}× biasanya`,
      body: `${fmt(lonjak.amount)} — biasanya ${fmt(lonjak.base)}`,
      amount: lonjak.amount - lonjak.base,
      priority: 62,
      action: { kind: 'search', query: lonjak.label, label: 'Lihat' },
    })
  }

  /* 3c. Dua pengeluaran mirip di hari yang sama (nominal, kategori, waktu berdekatan). */
  const mirip = transaksiMiripHariIni(txs, today, now instanceof Date ? now.getTime() : now)[0]
  if (mirip) {
    const first = mirip[0]
    const label = first.note ? clamp(first.note, 28) : (catName[first.category_id] ?? 'Pengeluaran')
    const jumlah = mirip.reduce((s, t) => s + num(t.amount), 0)
    push({
      id: `janggal-mirip:${today}:${mirip.map((t) => t.id ?? `${t.occurred_time ?? ''}:${t.amount}`).join(':')}`,
      tone: 'urgent',
      title: `Ada ${mirip.length} transaksi mirip hari ini`,
      body: `${label} ${fmt(first.amount)} × ${mirip.length}`,
      amount: jumlah,
      priority: 82,
      action: { kind: 'search', query: first.note || catName[first.category_id] || '', label: 'Periksa' },
    })
  }

  /* 4. Tagihan berulang yang jatuh tempo dalam 3 hari. Melewati tanggal jatuh
     tempo dianggap lebih mendesak, bukan disembunyikan. */
  const due = recurring
    .filter((r) => r.kind === 'pengeluaran' && r.next_due)
    .map((r) => ({ r, days: diffDays(today, r.next_due) }))
    .filter((x) => x.days <= 3)
    .sort((a, b) => a.days - b.days)[0]

  if (due) {
    const label = due.r.note || catName[due.r.category_id] || 'Tagihan'
    push({
      id: `tagihan-dekat:${due.r.id}`,
      tone: due.days <= 0 ? 'urgent' : 'warn',
      title: `Tagihan ${clamp(label, 28)}`,
      body: due.days < 0
        ? `Terlewat ${-due.days} hari · ${fmt(due.r.amount)}`
        : due.days === 0
          ? `Jatuh tempo hari ini · ${fmt(due.r.amount)}`
          : `${due.days} hari lagi · ${fmt(due.r.amount)}`,
      amount: num(due.r.amount),
      priority: 90 - due.days,
      action: { kind: 'due', item: due.r, label: 'Catat' },
    })
  }

  /* 4b. Tagihan paylater yang jatuh tempo dalam 3 hari (`paylaterDue` dari paylater.js; hanya wallet yang tanggal
     jatuh temponya diisi). Satu saran, yang paling dekat. */
  const plDue = paylaterDue
    .filter((p) => num(p.amount) > 0 && p.date)
    .map((p) => ({ p, days: diffDays(today, p.date) }))
    .filter((x) => x.days <= 3)
    .sort((a, b) => a.days - b.days)[0]

  if (plDue) {
    push({
      id: `paylater-tempo:${plDue.p.id}`,
      tone: plDue.days <= 0 ? 'urgent' : 'warn',
      title: `Tagihan ${clamp(plDue.p.name, 28)}`,
      body: plDue.days <= 0
        ? `Jatuh tempo hari ini · ${fmt(plDue.p.amount)}`
        : `${plDue.days} hari lagi · ${fmt(plDue.p.amount)}`,
      amount: num(plDue.p.amount),
      priority: 89 - Math.max(0, plDue.days),
      action: { kind: 'panel', panel: 'kekayaan', label: 'Lihat' },
    })
  }

  /* 5. Dua jadwal berulang yang mirip: nama merchant sama, nominal dalam 10%,
     tanggal dalam 2 hari. Kemungkinan besar langganan ganda. */
  const groups = new Map()
  for (const r of recurring) {
    if (!r.note || !(num(r.amount) > 0)) continue
    const key = merchantKey(r.note)
    if (!key) continue
    groups.set(key, [...(groups.get(key) ?? []), r])
  }
  let twin = null
  for (const list of groups.values()) {
    for (let i = 0; i < list.length && !twin; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i]
        const b = list[j]
        const diffAmount = Math.abs(num(a.amount) - num(b.amount)) / Math.max(num(a.amount), num(b.amount))
        const diffDay = Math.abs(num(a.day_of_month) - num(b.day_of_month))
        /* Frekuensi berbeda (mis. mingguan dan bulanan) bukan langganan ganda. */
        const ca = cadenceOf(a)
        const cb = cadenceOf(b)
        const sameCadence = ca.freq === cb.freq && ca.interval === cb.interval
        if (sameCadence && diffAmount <= 0.1 && diffDay <= 2) { twin = { a, b }; break }
      }
    }
    if (twin) break
  }
  if (twin) {
    push({
      id: `langganan-mirip:${twin.a.id}:${twin.b.id}`,
      tone: 'info',
      title: 'Dua jadwal mirip',
      body: `"${clamp(twin.a.note, 18)}" dan "${clamp(twin.b.note, 18)}" sama-sama ${fmt(twin.a.amount)}`,
      amount: num(twin.a.amount),
      priority: 40,
      action: { kind: 'panel', panel: 'berulang', label: 'Periksa' },
    })
  }

  /* 5b. Gaji yang jelas berulang di riwayat tetapi belum punya jadwal. Prakiraan arus kas tidak mengarang
     pemasukan, jadi tanpa jadwal ini ia hanya melihat pengeluaran. Hanya muncul bila prakiraan memang
     kekurangan pemasukan (tidak ada jadwal pemasukan sebanding). */
  const salary = detectSalary({ txs, recurring }, now)
  if (salary) {
    push({
      id: `jadwal-gaji:${salary.key}`,
      tone: 'info',
      title: 'Jadwalkan gaji',
      body: `${clamp(salary.note || 'Pemasukan', 22)} ${fmt(salary.amount)} · ${cadenceLabel(salary).toLowerCase()}`,
      amount: salary.amount,
      priority: 55,
      action: { kind: 'jadwal', draft: salary, label: 'Buat' },
    })
  }

  /* 5c. Tagihan yang jelas berulang di riwayat tetapi belum punya jadwal. Aturannya sama ketat
     dengan tawaran gaji; yang dipilih yang setara per bulan terbesar yang belum dijadwalkan. */
  const bill = detectJadwal({ txs, recurring, kind: 'pengeluaran' }, now)
  if (bill) {
    const label = bill.note || catName[bill.category_id] || 'Tagihan'
    push({
      id: `jadwal-tagihan:${bill.key}`,
      tone: 'info',
      title: `Jadwalkan ${clamp(label, 22)}`,
      body: `${fmt(bill.amount)} - ${cadenceLabel(bill).toLowerCase()}`,
      amount: bill.amount,
      priority: 52,
      action: { kind: 'jadwal', draft: bill, label: 'Buat' },
    })
  }

  /* 5d. Langganan yang tagihannya naik dibanding dua tagihan sebelumnya. Satu saran, kenaikan
     nominal terbesar. */
  const naik = hargaNaik({ txs, recurring, categories }, now)[0]
  if (naik) {
    push({
      id: `langganan-naik:${naik.id}`,
      tone: 'warn',
      title: `${clamp(naik.label, 24)} naik harga`,
      body: `${fmt(naik.from)} jadi ${fmt(naik.to)} (${naik.pct}%)`,
      amount: naik.diff,
      priority: 53,
      action: { kind: 'panel', panel: 'berulang', label: 'Periksa' },
    })
  }

  /* 6. Merchant yang sering dicatat tanpa kategori. Ini yang membuat aturan
     kategori otomatis tidak pernah terbentuk, jadi angkanya layak ditampilkan. */
  const since = ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 90))
  const loose = txs.filter(
    (t) => t.kind === 'pengeluaran' && !t.category_id && t.note && dayOf(t) >= since && dayOf(t) <= today
  )
  const looseByKey = new Map()
  for (const t of loose) {
    const key = merchantKey(t.note)
    if (!key) continue
    const entry = looseByKey.get(key) ?? { note: t.note, count: 0 }
    entry.count += 1
    looseByKey.set(key, entry)
  }
  const looseTop = [...looseByKey.values()].sort((a, b) => b.count - a.count)[0]
  if (looseTop && looseTop.count >= 3) {
    push({
      id: `tanpa-kategori:${merchantKey(looseTop.note)}`,
      tone: 'info',
      title: 'Transaksi tanpa kategori',
      body: `"${clamp(looseTop.note, 24)}" ${looseTop.count}× belum punya kategori`,
      amount: looseTop.count,
      priority: 45,
      action: { kind: 'search', query: looseTop.note, label: 'Beri kategori' },
    })
  }

  /* 7. Tujuan tabungan yang tidak bertambah. Tujuan alokasi dibaca dari tanggal
     setoran terakhirnya (`lastDeposit`); tujuan lama yang masih memakai satu
     wallet dibaca dari transfer masuk ke wallet itu. */
  const stale = goals
    .map((g) => {
      const balance = goalSaved(g, balances)
      const target = num(g.target_amount)
      if (!(target > 0) || balance >= target) return null
      let last = g.lastDeposit ?? null
      if (g.account_id) {
        const lastIn = txs
          .filter((t) => t.kind === 'transfer' && t.to_account_id === g.account_id)
          .sort((a, b) => dayOf(b).localeCompare(dayOf(a)))[0]
        last = lastIn ? dayOf(lastIn) : null
      }
      const days = last ? diffDays(last, today) : 999
      return days >= 21 ? { g, balance, target, days } : null
    })
    .filter(Boolean)
    .sort((a, b) => b.days - a.days)[0]

  if (stale) {
    push({
      id: `tujuan-tertinggal:${stale.g.id}`,
      tone: 'warn',
      title: `Tujuan ${clamp(stale.g.name, 22)} belum bertambah`,
      body: stale.days >= 999
        ? `Belum ada setoran · sisa ${fmt(stale.target - stale.balance)}`
        : `Setoran terakhir ${stale.days} hari lalu · sisa ${fmt(stale.target - stale.balance)}`,
      amount: stale.target - stale.balance,
      priority: 35,
      action: { kind: 'allocate', goal: stale.g, label: 'Sisihkan' },
    })
  }

  /* 8. Dana darurat: saldo seluruh wallet dibanding 3x median pengeluaran
     bulanan. Hanya muncul kalau sudah ada tiga siklus berisi data dan belum ada
     tujuan yang jelas-jelas untuk dana darurat. */
  if (dataCycles.length >= 3) {
    const monthly = median(dataCycles.map((c) => spentIn(txs, c)))
    const pillow = monthly * 3
    const cash = Object.values(balances).reduce((s, v) => s + num(v), 0)
    const hasFund = goals.some((g) => /darurat|emergency/i.test(String(g.name ?? '')))
    if (monthly >= 50000 && !hasFund && cash < pillow) {
      push({
        id: 'dana-darurat',
        tone: 'info',
        title: 'Dana darurat belum cukup',
        body: `Saldo ${fmt(cash)} dari target ${fmt(pillow)}`,
        amount: pillow - cash,
        priority: 30,
        action: { kind: 'panel', panel: 'tujuan', label: 'Buat tujuan' },
      })
    }
  }

  /* 9. Anggaran siklus sudah lewat. Ini yang paling mendesak karena "aman
     sampai gajian" tidak lagi punya sisa. */
  if (safe?.over) {
    push({
      id: 'aman-minus',
      tone: 'urgent',
      title: 'Anggaran siklus lewat',
      body: `Lewat ${fmt(-safe.left)} · sisa ${safe.days} hari`,
      amount: -safe.left,
      priority: 95,
      action: { kind: 'panel', panel: 'anggaran', label: 'Lihat' },
    })
  }

  return out
    .filter((item) => hidden[item.id] !== cycle.start)
    .sort((a, b) => b.priority - a.priority)
}

/* ---- Status siklus: jawaban "aku boros nggak?" ----

   Bukan skor. Vonis selalu disertai angka yang membuatnya bisa diperiksa, dan
   `facts` adalah satu-satunya sumber angka untuk narasi AI (lihat
   `src/lib/finance/statusAi.js`). Tanpa data sama sekali hasilnya null, supaya
   aplikasi baru tidak langsung divonis. */
export function buildStatus(input = {}, now = new Date(), opts = {}) {
  const fmt = opts.fmt ?? rupiah
  const short = opts.short ?? ringkasRupiah
  const {
    txs = [], budgets = [], categories = [], spent = {}, cycle = null,
    safe = null, balances = {}, paydayDay = null,
  } = input
  if (!cycle?.start) return null

  const expense = spentIn(txs, cycle)
  const income = txs
    .filter((t) => t.kind === 'pemasukan' && cycle.inCycle(t.occurred_on))
    .reduce((s, t) => s + num(t.amount), 0)
  /* Tanpa pemasukan dan tanpa anggaran tidak ada pembanding: jangan memvonis. */
  if (!income && budgets.length === 0) return null

  /* `spent` dari Dashboard sudah dihitung; pemanggil lain (pertanyaan suara)
     tidak mengirimnya, jadi hitung sekali di sini. */
  const byCat = Object.keys(spent).length ? spent : spentByCategory(txs, cycle)
  const top = Object.entries(byCat)
    .filter(([id]) => id && id !== 'null')
    .sort((a, b) => num(b[1]) - num(a[1]))[0]
  const catName = top ? categories.find((c) => c.id === top[0])?.name ?? 'Tanpa kategori' : null
  const topAmount = top ? num(top[1]) : 0
  const topShare = expense > 0 ? topAmount / expense : 0

  const totalLimit = budgets.reduce((s, b) => s + num(b.amount), 0)
  const totalUsed = budgets.reduce((s, b) => s + num(byCat[b.category_id]), 0)
  const cycleDays = Math.max(1, diffDays(cycle.start, cycle.end) + 1)
  const elapsed = Math.max(1, cycleDays - cycle.daysLeft + 1)
  const progress = elapsed / cycleDays
  const budgetRatio = totalLimit > 0 ? totalUsed / totalLimit : null
  const pace = budgetRatio == null ? null : budgetRatio - progress
  const incomeRatio = income > 0 ? expense / income : null

  const past = cyclesBefore(cycle, paydayDay, 3).filter((c) => spentIn(txs, c) > 0)
  const monthly = past.length ? median(past.map((c) => spentIn(txs, c))) : 0
  const cash = Object.values(balances).reduce((s, v) => s + num(v), 0)
  const pillow = monthly > 0 ? cash / monthly : null

  /* Urutan diperiksa dari yang paling berat. Ambang sengaja kasar: yang dicari
     vonis yang bisa dijelaskan, bukan presisi statistik. */
  const overIncome = income > 0 && expense > income
  const thinIncome = incomeRatio != null && incomeRatio >= 0.9
  const overBudget = !!safe?.over
  const fastPace = pace != null && pace > 0.2
  const tone = overIncome || thinIncome || overBudget || fastPace
    ? 'boros'
    : incomeRatio != null && incomeRatio >= 0.75
      || (pace != null && pace > 0.1)
      || (topShare >= 0.4 && topAmount >= 300000)
      || (pillow != null && pillow < 1)
      ? 'waspada'
      : 'sehat'

  const pct = (v) => Math.round(v * 100)
  const reasons = []
  if (overIncome) reasons.push(`pengeluaran ${fmt(expense)} lebih besar dari pemasukan ${fmt(income)}`)
  if (thinIncome) reasons.push(`pengeluaran sudah ${pct(incomeRatio)}% dari pemasukan`)
  if (overBudget) reasons.push(`anggaran siklus lewat ${fmt(-safe.left)}`)
  if (fastPace) reasons.push(`anggaran terpakai ${pct(budgetRatio)}%, padahal siklus baru ${pct(progress)}%`)
  /* Yang membuat waspada ikut disebut, supaya vonisnya bisa diperiksa. */
  if (!reasons.length && pace != null && pace > 0.1) {
    reasons.push(`anggaran terpakai ${pct(budgetRatio)}%, padahal siklus baru ${pct(progress)}%`)
  }
  if (!reasons.length && topShare >= 0.4 && topAmount >= 300000) {
    reasons.push(`${catName} menyerap ${pct(topShare)}% pengeluaran`)
  }
  if (!reasons.length && pillow != null && pillow < 1) {
    reasons.push(`dana darurat baru ${pillow.toFixed(1).replace('.', ',')} bulan pengeluaran`)
  }
  if (!reasons.length && incomeRatio != null) reasons.push(`pengeluaran ${pct(incomeRatio)}% dari pemasukan`)
  if (!reasons.length && budgetRatio != null) reasons.push(`anggaran terpakai ${pct(budgetRatio)}%`)
  if (!reasons.length) reasons.push('belanja masih sejalan dengan pemasukan')

  const title = tone === 'boros' ? 'Bulan ini boros' : tone === 'waspada' ? 'Mulai perlu dijaga' : 'Masih sehat'
  const reason = reasons[0]
  const body = !expense && income
    ? `Belum ada pengeluaran, pemasukan ${fmt(income)} masih utuh.`
    : tone === 'waspada'
      ? `Masih terkendali, tapi ${reason}.`
      : `${reason[0].toUpperCase()}${reason.slice(1)}.`
  const detail = [
    catName && topShare >= 0.25 && !reason.startsWith(catName) ? `${catName} menyerap ${pct(topShare)}% pengeluaran` : null,
    `${cycle.daysLeft} hari lagi sampai gajian`,
    pillow != null && pillow < 3 && !reason.includes('dana darurat')
      ? `dana darurat ${pillow.toFixed(1).replace('.', ',')} bulan`
      : null,
  ].filter(Boolean).join(' · ')

  /* Langkah hari ini: satu kalimat tetap (bukan AI), dipilih dari vonis dan kategori terbesar. */
  const heavy = catName && topShare >= 0.25 ? catName : null
  const step = tone === 'boros'
    ? (heavy ? `Kurangi ${heavy} dulu, porsinya ${pct(topShare)}% dari pengeluaran.` : 'Tahan belanja yang tidak mendesak sampai gajian.')
    : tone === 'waspada'
      ? (heavy ? `Pantau ${heavy}, porsinya ${pct(topShare)}% dari pengeluaran.` : 'Cek sisa anggaran sebelum belanja lagi.')
      : 'Pertahankan, dan sisihkan sebagian sisa ke tabungan.'

  /* Tampilan ringkas (widget dan halaman Saran): lencana, SATU kalimat berangka satu, dua chip, langkah pendek.
     Semuanya template tetap (bukan AI) dan angkanya lewat `short`, jadi ikut mode sembunyikan saldo. */
  const sisa = Math.max(0, income - expense)
  const perDay = safe && !safe.over && safe.perDay > 0 ? safe.perDay : 0
  const badge = overBudget ? 'Lewat batas' : tone === 'boros' ? 'Boros' : tone === 'waspada' ? 'Waspada' : 'Sehat'
  const headline = overBudget
    ? `Anggaran habis. ${cycle.daysLeft} hari lagi sampai gajian.`
    : overIncome ? 'Pengeluaran melebihi pemasukan.'
      : tone === 'boros' ? (thinIncome ? 'Pengeluaran hampir sebesar pemasukan.' : 'Belanja lebih cepat dari waktu.')
        : tone === 'waspada' ? (perDay ? `Hati-hati. Jatah harian ${short(perDay)}.` : 'Mulai perlu dijaga.')
          : income > 0 ? `Aman. Sisa ${short(sisa)} sampai gajian.`
            : perDay ? `Aman. Jatah ${short(perDay)} per hari.` : 'Aman. Belanja masih sejalan.'
  const sub = overBudget ? `Lewat ${short(-safe.left)} dari batas.`
    : income > 0 && tone === 'sehat' ? `Sisa ${short(sisa)} untuk ${cycle.daysLeft} hari.`
      : `${cycle.daysLeft} hari lagi sampai gajian.`
  const chips = [
    budgetRatio != null ? `Anggaran ${pct(budgetRatio)}%` : incomeRatio != null ? `Pengeluaran ${pct(incomeRatio)}% dari pemasukan` : null,
    overBudget ? `Lebih ${short(-safe.left)}` : tone === 'sehat' && perDay ? `Jatah ${short(perDay)}/hari` : `Gajian ${cycle.daysLeft} hari lagi`,
  ].filter(Boolean)
  const act = tone === 'boros'
    ? (heavy ? `Kurangi ${heavy} dulu` : 'Batasi ke kebutuhan pokok')
    : tone === 'waspada'
      ? (heavy ? `Pantau ${heavy}` : 'Cek sisa anggaran dulu')
      : 'Sisihkan sebagian sisa ke tabungan'

  return {
    tone,
    title,
    body,
    step,
    detail,
    badge,
    headline,
    sub,
    chips,
    act,
    facts: {
      pengeluaran: expense,
      pemasukan: income,
      sisa: Math.max(0, income - expense),
      hariTersisa: cycle.daysLeft,
      kategoriUtama: catName,
      kategoriNominal: topAmount,
      kategoriPersen: pct(topShare),
      anggaranPersen: budgetRatio == null ? null : pct(budgetRatio),
      siklusPersen: pct(progress),
      danaDaruratBulan: pillow == null ? null : Math.round(pillow * 10) / 10,
      periode: cycle.label,
    },
  }
}

/* Saran mendesak untuk zona "Hari ini". Tagihan berulang yang sudah punya pita Catat/Lewati (`DueCard`)
   tidak ditampilkan lagi sebagai saran, supaya satu tagihan tidak muncul dua kali. */
export function urgentToday(insights, due = [], max = 2) {
  const shown = new Set(due.map((r) => r.id))
  return insights
    .filter((i) => i.tone === 'urgent' && !(i.action?.kind === 'due' && shown.has(i.action.item?.id)))
    .slice(0, max)
}
