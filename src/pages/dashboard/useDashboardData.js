/* Data turunan untuk halaman Ringkasan (dan tab lain di Dashboard): wallet, transaksi,
   siklus anggaran, kekayaan, anggaran, saran, arus kas, dan semua angka widget.
   Dipindah dari `Dashboard.jsx` tanpa mengubah perilaku — isinya hanya `useMemo`
   dan satu efek penyimpanan ringkasan layar pembuka. */
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { maskedRingkas, maskedRupiah, rupiah } from '../../lib/util/format'
import { usePending, project } from '../../lib/data/offline'
import { buildHoldings, totalOf } from '../../lib/finance/investasi'
import { groupShares } from '../../lib/data/local'
import { kelompokMap, walletLabels } from '../../lib/finance/walletInduk'
import { cycleFor, safeToSpend, withCarry } from '../../lib/finance/budget'
import { keepCurrent, pendingAlerts } from '../../lib/finance/anggaranAlert'
import { notifyAnggaran } from '../../lib/view/anggaranNotif'
import { netWorth, monthChange } from '../../lib/finance/networth'
import { cekKesehatan } from '../../lib/finance/kesehatan'
import { cashTotal, paylaterBill, paylaterDue } from '../../lib/finance/paylater'
import { learnRules } from '../../lib/finance/rules'
import { gabungAturan } from '../../lib/finance/kategoriAturan'
import { newestFirst } from '../../lib/util/dates'
import { idSistem } from '../../lib/finance/kategoriSistem'
import { computeBootFacts, saveBootInsight } from '../../lib/view/bootInsight'
import { aiOn } from '../../lib/view/avaraAi'
import { buildInsights, buildStatus, urgentToday } from '../../lib/finance/insights'
import { askSaran } from '../../lib/finance/statusAi'
import { withGoalProgress } from '../../lib/finance/goals'
import { forecast } from '../../lib/finance/cashflow'
import { uangAman } from '../../lib/finance/uangAman'
import { spendByDay, cycleFlow, nextCycleStart } from '../../lib/finance/harian'
import {
  dailyAllowance, investTrend, monthSpend, noteStreak, quickEntries,
  savingsRate, subscriptions, topCategories, upcomingBills, weekBars, weekdaySpend,
} from '../../lib/finance/widgetData'
import { debtSplit } from '../../lib/finance/tile'
import { dueOf, isUncollectible } from '../../lib/finance/debts'
import { writeSaranAi } from './data'
import { payloadWidgets } from '../../lib/view/widgetPayload'
import { sinkronWidget } from '../../lib/view/widgetAndroid'

export function useDashboardData({ userId, base, loaded, masked, hiddenInsights, saranAi, setSaranAi, posLinks }) {
  /* Antrean catatan yang belum terkirim ikut dihitung sebagai data. */
  const queue = usePending(userId)
  /* Dinaikkan saat tema berganti supaya widget beranda ikut terang/gelap tanpa menunggu data berubah. */
  const [temaWidget, setTemaWidget] = useState(0)
  useEffect(() => {
    const ganti = () => setTemaWidget((n) => n + 1)
    window.addEventListener('avara:tema', ganti)
    return () => window.removeEventListener('avara:tema', ganti)
  }, [])
  /* Data server + catatan yang masih menunggu dikirim */
  const view = useMemo(() => project(base, queue), [base, queue])

  const sortedAccounts = useMemo(
    () => [...view.accounts].sort(
      (x, y) => (x.kind === 'tunai' ? -1 : 0) - (y.kind === 'tunai' ? -1 : 0) || x.name.localeCompare(y.name)
    ),
    [view.accounts]
  )
  const accounts = sortedAccounts.filter((x) => !x.archived_at)
  const archived = sortedAccounts.filter((x) => x.archived_at)
  /* Daftar wallet stabil: Riwayat tetap ter-mount saat tab lain aktif, jadi props
     yang identitasnya berubah tiap render membuat daftar panjangnya ikut di-render. */
  const everyWallet = useMemo(() => [...accounts, ...archived], [sortedAccounts])

  const sortedTxs = useMemo(() => [...view.txs].sort(newestFirst), [view.txs])
  /* Id kategori sistem (mis. Penyesuaian saldo): transaksinya di luar anggaran dan bukan saran catat cepat. */
  const sistemIds = useMemo(() => idSistem(base.categories), [base.categories])
  const txsHarian = useMemo(() => (
    sistemIds.size ? view.txs.filter((t) => !sistemIds.has(String(t.category_id))) : view.txs
  ), [view.txs, sistemIds])

  /* Siklus anggaran mengikuti tanggal gajian (`profiles.payday_day`).
     NULL/1 = bulan kalender, jadi pengguna lama tidak berubah perilaku.
     Dihitung tiap render supaya pergantian hari ikut terbaca. */
  const cycle = cycleFor(base.profile?.payday_day)
  const spent = useMemo(() => {
    const m = {}
    /* Transaksi berkategori sistem (mis. Penyesuaian saldo) di luar anggaran. */
    for (const t of view.txs) {
      if (t.kind === 'pengeluaran' && cycle.inCycle(t.occurred_on) && !sistemIds.has(String(t.category_id)))
        m[t.category_id] = (m[t.category_id] ?? 0) + Number(t.amount)
    }
    return m
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.txs, sistemIds, cycle.start, cycle.end])

  /* Anggaran dengan sisa siklus lalu (fase 5): `amount` = batas efektif siklus ini, `base_amount` = yang diisi pengguna.
     Semua angka turunan di bawah memakai ini; lembar ubah batas memakai `base_amount`. */
  const budgets = useMemo(
    () => withCarry(base.budgets, view.txs, base.profile?.payday_day),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [base.budgets, view.txs, base.profile?.payday_day, cycle.start],
  )

  /* Peringatan 80% dan 100%: sekali per tingkat per kategori per siklus, diingat di perangkat. */
  useEffect(() => {
    if (!loaded || budgets.length === 0) return
    const key = `avara:anggaran-alert:${userId}`
    let seen = []
    try { seen = JSON.parse(localStorage.getItem(key)) ?? [] } catch { seen = [] }
    const { alerts, keys } = pendingAlerts({ budgets, spent, categories: base.categories, cycle, seen })
    if (keys.length === 0) return
    try { localStorage.setItem(key, JSON.stringify([...keepCurrent(seen, cycle.start), ...keys])) } catch { /* penyimpanan penuh */ }
    notifyAnggaran(alerts)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, userId, budgets, spent, base.categories, cycle.start])

  /* Ringkasan untuk insight di layar pembuka berikutnya (lib/view/bootInsight.js). Disimpan di perangkat
     setelah data dimuat dan tiap berubah; ditunda supaya rentetan perubahan hanya menulis sekali. */
  useEffect(() => {
    if (!loaded) return
    const id = setTimeout(() => {
      saveBootInsight(userId, computeBootFacts({
        txs: view.txs, budgets: budgets, categories: base.categories, paydayDay: base.profile?.payday_day,
      }))
    }, 1500)
    return () => clearTimeout(id)
  }, [loaded, userId, view.txs, budgets, base.categories, base.profile?.payday_day])

  /* `total` = uang yang dipegang: tagihan paylater (saldo minus wallet paylater) tidak ikut, karena belanja
     paylater belum mengeluarkan uang. Tagihan itu baru dikurangkan di Total Kekayaan di bawah. */
  const total = cashTotal(accounts)
  const tagihanPaylater = paylaterBill(accounts)

  const holdings = buildHoldings(view.investments, view.trades)
  const investTotal = totalOf(holdings)
  /* Bagian per grup dipakai dua kali: totalnya masuk Total Kekayaan, jumlahnya
     jadi keterangan "Bagianmu di N tabungan" di rincian. Grup yang sudah cair
     seluruhnya (nilai ≤ 0) tidak dihitung — sama dengan aturan `groupShare`. */
  const groupParts = Object.values(groupShares(base.gtx || [])).filter((v) => v > 0)
  const groupNow = groupParts.reduce((s, v) => s + v, 0)

  /* Dikurangi tagihan paylater: angkanya sama dengan dulu (saldo minus ikut terjumlah), jadi grafik harian
     dari database (jumlah semua saldo) tetap sejalan dan Kekayaan Bersih tidak berubah. */
  const wealthTotal = total + investTotal + groupNow - tagihanPaylater
  /* Kekayaan bersih = aset bruto + piutang berjalan - sisa hutang. Tetap
     ditampilkan sebagai baris kedua: grafik `wealth_snapshots` hanya menyimpan
     saldo + investasi, jadi riwayat bersih belum bisa digambar jujur. */
  const wealthNet = netWorth(wealthTotal, view.debts || [])
  const wealthSeries = useMemo(() => {
    const todayKey = new Date().toLocaleDateString('en-CA')
    const rows = (base.snapshots || [])
      .filter((s) => s.day)
      .map((s) => ({ day: s.day, val: Number(s.saldo || 0) + Number(s.investasi || 0) + groupNow }))
    /* Titik hari ini selalu memakai angka hidup. Snapshot harian dibuat oleh job
       database (biasanya lewat tengah malam), jadi transaksi yang baru dicatat
       tidak akan terlihat di grafik sampai besok — dulu garisnya seperti "stuck"
       walau Total Kekayaan di atasnya sudah berubah. Kalau snapshot hari ini ada,
       nilainya diganti, bukan ditambah, supaya tidak ada dua titik tanggal sama. */
    const at = rows.findIndex((r) => r.day === todayKey)
    if (at >= 0) rows[at] = { day: todayKey, val: wealthTotal }
    else rows.push({ day: todayKey, val: wealthTotal })
    return rows.sort((a, b) => a.day.localeCompare(b.day)).slice(-8)
  }, [base.snapshots, groupNow, wealthTotal])

  /* Pil "bulan ini" di kartu Total Kekayaan: butuh semua snapshot (bukan 8 titik grafik)
     supaya akhir bulan lalu ikut terbaca. Titik hari ini memakai angka hidup. */
  const wealthMonth = useMemo(() => {
    const rows = (base.snapshots || [])
      .filter((s) => s.day)
      .map((s) => ({ day: s.day, val: Number(s.saldo || 0) + Number(s.investasi || 0) + groupNow }))
    return monthChange(rows, wealthTotal, new Date().toLocaleDateString('en-CA'))
  }, [base.snapshots, groupNow, wealthTotal])

  const budgetMap = Object.fromEntries(
    budgets.map((b) => [b.category_id, { limit: Number(b.amount), spent: spent[b.category_id] ?? 0 }])
  )
  /* Angka total dipakai dua tempat: cincin anggaran di Ringkasan dan "Aman
     sampai gajian". Anggaran bernilai 0 tidak dihitung, sama dengan daftar
     per kategori. */
  const budgetLimit = budgets.reduce((s, b) => s + Math.max(0, Number(b.amount || 0)), 0)
  const budgetUsed = budgets.reduce((s, b) => s + (Number(b.amount || 0) > 0 ? (spent[b.category_id] ?? 0) : 0), 0)
  const budgetPct = budgetLimit ? (budgetUsed / budgetLimit) * 100 : 0
  /* "Aman sampai gajian" hanya masuk akal kalau ada anggaran. Pengeluaran
     yang dihitung adalah yang punya baris anggaran, sama dengan total cincin. */
  const safe = safeToSpend(budgetLimit, budgetUsed, cycle)

  const today = new Date().toLocaleDateString('en-CA')
  const due = base.recurring.filter((r) => r.active && r.next_due <= today)
  const debtDue = (view.debts || []).filter((d) => {
    if (d.status === 'paid' || isUncollectible(d)) return false
    const when = dueOf(d)
    return !!when && when <= today
  }).sort((a, b) => dueOf(a).localeCompare(dueOf(b)))

  /* Label wallet "Induk · Kantong" (docs/kantong.md fase 2); `kelompok` mengenali transfer "Pindah kantong". */
  const accName = walletLabels(everyWallet)
  const kelompok = kelompokMap(everyWallet)
  const catName = Object.fromEntries(base.categories.map((c) => [c.id, c.name]))
  const catIcon = Object.fromEntries(base.categories.map((c) => [c.id, c.icon]))
  const invName = Object.fromEntries(base.investments.map((i) => [i.id, i.name]))
  /* Saldo per wallet untuk progres tujuan tabungan (sumber angka yang sama
     dengan Total Saldo). */
  const balances = Object.fromEntries(accounts.map((a) => [a.id, Number(a.balance) || 0]))
  /* Tujuan tabungan + dana yang dialokasikan (`saved`, `byWallet`, `lastDeposit`).
     Alokasi hanya label di atas saldo wallet, jadi `balances` tidak berubah. */
  const goals = useMemo(
    () => withGoalProgress(base.goals, base.goalEntries, balances),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [base.goals, base.goalEntries, accounts],
  )
  /* Aturan merchant untuk catat cepat. 300 transaksi terakhir cukup dan
     menjaga perhitungan tetap murah di HP. */
  const rules = useMemo(
    () => gabungAturan(learnRules(sortedTxs.slice(0, 300)), base.categoryRules, base.categories),
    [sortedTxs, base.categoryRules, base.categories],
  )

  /* Saran dan perkiraan arus kas dihitung dari data yang sudah dimuat — tanpa
     query atau tabel baru. Keduanya fungsi murni, jadi hasilnya sama untuk data
     yang sama dan bisa diuji di `tests/test-insights.mjs` / `test-cashflow.mjs`. */
  const todayKey = new Date().toLocaleDateString('en-CA')
  /* Tagihan paylater yang tanggal bayarnya diisi (Kelola → wallet → Tagihan & limit): masuk prakiraan dan saran. */
  const paylaterTagihan = useMemo(
    () => paylaterDue(accounts, view.txs, todayKey),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [view.accounts, view.txs, todayKey],
  )
  const { insights, status } = useMemo(() => {
    const input = {
      txs: view.txs,
      budgets: budgets,
      categories: base.categories,
      spent,
      cycle,
      safe,
      recurring: base.recurring,
      debts: view.debts || [],
      goals,
      balances,
      paydayDay: base.profile?.payday_day ?? null,
      today: todayKey,
      paylaterDue: paylaterTagihan,
    }
    const fmt = masked ? maskedRupiah : rupiah
    return {
      insights: buildInsights(input, new Date(), { fmt, hidden: hiddenInsights }),
      status: buildStatus(input, new Date(), { fmt, short: masked ? maskedRingkas : undefined }),
    }
  },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [view.txs, budgets, base.categories, base.recurring, view.debts, goals,
    balances, cycle.start, cycle.end, cycle.daysLeft, safe?.left, masked, hiddenInsights, spent, todayKey, paylaterTagihan])

  const cashflow = useMemo(() => forecast({
    balance: total,
    recurring: base.recurring,
    debts: view.debts || [],
    budgets: budgets,
    spent,
    txs: view.txs,
    cycle,
    paydayDay: base.profile?.payday_day ?? null,
    paylater: paylaterTagihan,
  }, new Date()),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [total, base.recurring, view.debts, budgets, spent, view.txs, cycle.start, cycle.end, todayKey, paylaterTagihan])

  /* Uang aman memakai saldo wallet aktif, alokasi tabungan, dan prakiraan
     yang sama dengan Arus ke depan. Tidak menyentuh saldo atau database. */
  const spendingPlan = useMemo(() => uangAman({
    accounts, goals: base.goals, goalEntries: base.goalEntries, posLinks,
    recurring: base.recurring, debts: view.debts || [], budgets, spent,
    txs: view.txs, cycle, paydayDay: base.profile?.payday_day ?? null, paylater: paylaterTagihan,
  }, new Date()), [accounts, base.goals, base.goalEntries, posLinks, base.recurring, base.profile?.payday_day,
    view.debts, view.txs, budgets, spent, cycle.start, cycle.end, todayKey, paylaterTagihan])

  /* Layar "Arus ke depan": perkiraan yang sama, dipanjangkan minimal 30 hari dan sampai seminggu
     sesudah siklus berganti. Kartu dan widget tetap memakai `cashflow` sampai akhir siklus. */
  const arusDepan = useMemo(() => {
    const lewat = (iso, n) => {
      const d = new Date(iso + 'T00:00:00')
      d.setDate(d.getDate() + n)
      return d.toLocaleDateString('en-CA')
    }
    const sebulan = lewat(todayKey, 30)
    const sesudahGajian = lewat(cycle.end, 7)
    return forecast({
      balance: total,
      recurring: base.recurring,
      debts: view.debts || [],
      budgets: budgets,
      spent,
      txs: view.txs,
      cycle,
      paydayDay: base.profile?.payday_day ?? null,
      paylater: paylaterTagihan,
      horizon: sebulan > sesudahGajian ? sebulan : sesudahGajian,
    }, new Date())
  },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [total, base.recurring, view.debts, budgets, spent, view.txs, cycle.start, cycle.end, todayKey, paylaterTagihan])

  /* Isi tab Arus kas di kartu Siklus ini: strip pengeluaran 12 hari terakhir, total masuk/keluar
     siklus, dan tanggal gajian berikutnya. Semuanya dari transaksi yang sudah dimuat. */
  const cycleDays = useMemo(() => spendByDay(view.txs, new Date(), 12),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [view.txs, todayKey])
  const cycleTotals = useMemo(() => cycleFlow(view.txs, cycle),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [view.txs, cycle.start, cycle.end])
  const cycleNext = nextCycleStart(cycle)

  /* Data enam widget One UI tambahan (lib/finance/widgetData.js). Semua dari data yang sudah dimuat. */
  const tagihan = useMemo(() => upcomingBills({ recurring: base.recurring, debts: view.debts || [], catName, today: todayKey }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [base.recurring, view.debts, base.categories, todayKey])
  const kategoriTop = useMemo(() => topCategories(view.txs, todayKey, catName),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [view.txs, base.categories, todayKey])
  const bulanIni = useMemo(() => monthSpend(view.txs, todayKey), [view.txs, todayKey])
  const mingguIni = useMemo(() => weekBars(view.txs, todayKey), [view.txs, todayKey])
  const rajin = useMemo(() => noteStreak(view.txs, todayKey), [view.txs, todayKey])
  const investTren = useMemo(() => investTrend(base.snapshots, investTotal, todayKey),
    [base.snapshots, investTotal, todayKey])

  /* Lima widget dari mockup "widget usulan": Jatah harian, Catat cepat, Rasio menabung, Langganan bulanan,
     Hari paling boros. Juga dari data yang sudah dimuat, tanpa query baru. */
  const jatah = dailyAllowance(safe, cycle)
  const cepat = useMemo(() => quickEntries(txsHarian, todayKey, catName),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [txsHarian, base.categories, todayKey])
  const kesehatan = useMemo(() => cekKesehatan({
    txs: view.txs, categories: base.categories, saldo: total, debts: view.debts || [],
    snapshots: base.snapshots || [], kekayaan: wealthTotal, groupNow, today: todayKey,
  }), [view.txs, base.categories, total, view.debts, base.snapshots, wealthTotal, groupNow, todayKey])
  const rasio = useMemo(() => {
    const before = new Date(cycle.start + 'T00:00:00')
    before.setDate(before.getDate() - 1)
    return savingsRate(view.txs, cycle, cycleFor(base.profile?.payday_day, before))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.txs, cycle.start, cycle.end, base.profile?.payday_day])
  const langganan = useMemo(() => subscriptions(base.recurring, catName),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [base.recurring, base.categories])
  const boros = useMemo(() => weekdaySpend(view.txs, todayKey), [view.txs, todayKey])

  /* Pembagian tiga zona Ringkasan. Saran `urgent` naik ke zona "Hari ini"
     karena itu yang perlu ditindak sekarang; sisanya masuk widget "Saran".
     Dengan begitu tidak ada saran yang tampil dua kali. */
  const urgentInsights = urgentToday(insights, due)
  const cycleInsights = insights.filter((i) => i.tone !== 'urgent')
  /* Anggaran dan Saran punya kartu sendiri, jadi "Siklus ini" hanya ada bila arus kas punya isi. */
  const hasCycle = cashflow.enough
  const hasSaran = !!status || cycleInsights.length > 0

  /* Narasi AI hanya untuk angka yang sedang tampil. Saat mode privasi menyala,
     kalimat AI disembunyikan juga — teks bebas tidak bisa disamarkan per digit. */
  const saranKey = status && !masked
    ? [cycle.start, todayKey, status.tone, status.facts.pengeluaran, status.facts.pemasukan, status.facts.hariTersisa].join('|')
    : ''
  const saranNarasi = saranKey && saranAi?.key === saranKey ? saranAi.text : ''

  useEffect(() => {
    if (!saranKey || !status || saranAi?.key === saranKey) return
    if (!aiOn() || !navigator.onLine) return
    let alive = true
    const invoke = (body) =>
      supabase.functions.invoke('paham', { body }).then(({ data, error }) => {
        if (error) throw error
        return data
      })
    askSaran(status, invoke).then((text) => {
      if (!alive || !text) return
      const next = { key: saranKey, text }
      setSaranAi(next)
      writeSaranAi(userId, next)
    })
    return () => { alive = false }
  }, [saranKey, status, userId, saranAi, setSaranAi])

  /* Ringkasan kecil di kartu profil: jumlah catatan dan sejak kapan mencatat */
  const profileSummary = useMemo(() => {
    const oldest = sortedTxs[sortedTxs.length - 1]?.occurred_on
    return {
      txs: view.txs.length,
      wallets: accounts.length,
      since: oldest ? new Date(oldest + 'T00:00:00').toLocaleDateString('id-ID', { month: 'short', year: 'numeric' }) : null,
    }
  }, [sortedTxs, view.txs, accounts])

  /* Kartu Hutang: hanya muncul bila ada sisa hutang/piutang. */
  const debtTile = debtSplit(view.debts || [])

  /* Semua widget layar utama APK (Ringkasan, Kekayaan, Anggaran, Tujuan, Bulan ini,
     Catat cepat): salinan terakhir dikirim tiap angka, mode samar, atau tema berubah.
     Di web panggilan ini tidak melakukan apa pun. */
  useEffect(() => {
    if (!loaded) return
    const root = document.documentElement
    const gelap = root.classList.contains('dark') || root.classList.contains('amoled')
    sinkronWidget(payloadWidgets({
      kekayaan: wealthTotal, wealthMonth, budgetLimit, budgetUsed, budgetPct, safe,
      goals, bulanIni, masked, gelap, waktu: Date.now(),
    }))
  }, [loaded, wealthTotal, wealthMonth, budgetLimit, budgetUsed, budgetPct, safe, goals, bulanIni, masked, temaWidget])

  return {
    queue, view, sortedAccounts, accounts, archived, everyWallet, sortedTxs,
    cycle, spent, total, holdings, investTotal, groupParts, groupNow,
    wealthTotal, wealthNet, wealthSeries, wealthMonth,
    budgets, budgetMap, budgetLimit, budgetUsed, budgetPct, safe,
    today, todayKey, due, debtDue, debtTile,
    accName, kelompok, catName, catIcon, invName, balances, goals, rules,
    insights, status, cashflow, spendingPlan, arusDepan, cycleDays, cycleTotals, cycleNext,
    tagihan, kategoriTop, bulanIni, mingguIni, rajin, investTren,
    jatah, cepat, rasio, langganan, boros, kesehatan,
    urgentInsights, cycleInsights, hasCycle, hasSaran,
    saranNarasi, profileSummary,
  }
}
