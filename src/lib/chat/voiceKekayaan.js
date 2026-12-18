/* Pertanyaan suara: kekayaan bersih, hutang/piutang, target tabungan, dan tagihan berulang. */

import { groupShares } from '../data/local.js'
import { buildHoldings, totalOf, TYPE_LABEL } from '../finance/investasi.js'
import { netWorth } from '../finance/networth.js'
import { dueOf, isUncollectible, owed } from '../finance/debts.js'
import { perMonth } from '../finance/recurring.js'
import { dayLabel, rp, say, words } from './voiceDasar.js'

/* ---- kekayaan & investasi ---- */
export const WORD_ASSET = /(^| )(investasi|saham|emas|deposito|reksadana|reksa dana|crypto|kripto)( |$)/
export function wealthAnswer(n, data) {
  const holdings = buildHoldings(data.investments, data.trades)
  if (WORD_ASSET.test(n)) {
    const type = /(^| )emas( |$)/.test(n) ? 'emas'
      : /(^| )saham( |$)/.test(n) ? 'saham'
        : /(^| )deposito( |$)/.test(n) ? 'deposito'
          : /reksa ?dana/.test(n) ? 'reksadana'
            : /(^| )(crypto|kripto)( |$)/.test(n) ? 'crypto' : null
    const list = holdings.filter((h) => h.qty > 0 && (!type || h.type === type))
    const label = type ? TYPE_LABEL[type] : 'Investasi'
    if (!list.length) {
      return {
        title: `Nilai ${label.toLowerCase()}`,
        value: 'Belum ada',
        detail: 'Belum ada aset investasi.',
        speak: `Belum ada ${label.toLowerCase()}`,
      }
    }
    const value = totalOf(holdings, type)
    const cost = list.reduce((s, h) => s + Number(h.cost || 0), 0)
    const gain = list.reduce((s, h) => s + Number(h.gain || 0), 0)
    if (/(untung|rugi|profit|gain|hasil)/.test(n)) {
      const word = gain >= 0 ? 'Untung' : 'Rugi'
      return {
        title: `Investasi ${word.toLowerCase()}`,
        value: rp(Math.abs(gain)),
        detail: `${list.length} aset · modal ${rp(cost)} · nilai ${rp(value)}`,
        speak: `${word} investasi ${say(Math.abs(gain))}`,
      }
    }
    return {
      title: `Nilai ${label.toLowerCase()}`,
      value: rp(value),
      detail: `${list.length} aset · modal ${rp(cost)}`,
      speak: `Nilai ${label.toLowerCase()} ${say(value)}`,
    }
  }

  const saldo = data.accounts.reduce((s, a) => s + Number(a.balance || 0), 0)
  const invest = totalOf(holdings)
  const group = Object.values(groupShares(data.gtx)).reduce((s, v) => s + Math.max(0, v), 0)
  const w = netWorth(saldo + invest + group, data.debts)
  if (/(bersih|net|networth|aset|utang|hutang)/.test(n)) {
    return {
      title: 'Kekayaan bersih',
      value: rp(w.net),
      detail: `Aset ${rp(w.gross)} · piutang ${rp(w.receivable)} · hutang ${rp(w.payable)}`,
      speak: `Kekayaan bersih ${say(w.net)}`,
    }
  }
  return {
    title: 'Total kekayaan',
    value: rp(w.gross),
    detail: `Saldo ${rp(saldo)} · investasi ${rp(invest)}${group ? ` · bersama ${rp(group)}` : ''}`,
    speak: `Total kekayaan ${say(w.gross)}`,
  }
}
/* ---- hutang & piutang ---- */
const debtTitle = (d) => (d.type === 'piutang' ? 'Piutang' : 'Hutang')
function debtFor(d) {
  const left = owed(d)
  const due = dueOf(d) ? ` · ${dayLabel(dueOf(d))}` : ''
  return {
    title: `${debtTitle(d)}${d.contact_name ? ` ${d.contact_name}` : ''}`,
    value: rp(left),
    detail: `${d.description || 'Sisa berjalan'}${due}`,
    speak: `${debtTitle(d)}${d.contact_name ? ` ${d.contact_name}` : ''} ${say(left)}`,
  }
}
const WORD_HUTANG = /(^| )hutang( |$)/
const WORD_UTANG = /(^| )utang( |$)/
const WORD_PIUTANG = /(^| )piutang( |$)/
export function debtAnswer(raw, n, data, today) {
  if (/(catat|tambah|bayar|lunasi|pindah|transfer)/.test(n)) return null
  const piutang = WORD_PIUTANG.test(n)
  const hutang = WORD_HUTANG.test(n) || WORD_UTANG.test(n)
  if (!hutang && !piutang) return null
  const open = data.debts.filter((d) => d.status !== 'paid' && !isUncollectible(d) && owed(d) > 0)
  const wantPiutang = piutang && !hutang
  const wantHutang = hutang && !piutang
  const list = wantPiutang ? open.filter((d) => d.type === 'piutang') : wantHutang ? open.filter((d) => d.type === 'hutang') : open

  const tw = words(raw)
  const named = list.filter((d) => {
    const cw = words(d.contact_name)
    return cw.length > 0 && cw.every((w) => tw.includes(w))
  })
  if (named.length === 1) return debtFor(named[0])
  if (named.length > 1) {
    return {
      title: 'Hutang & piutang',
      value: 'Maksudmu?',
      detail: named.slice(0, 3).map((d) => d.contact_name).join(' · '),
      speak: 'Maksudnya yang mana?',
    }
  }

  if (/(jatuh tempo|tempo|terdekat|telat|terlambat|lewat)/.test(n)) {
    const due = list.filter((d) => dueOf(d)).sort((a, b) => String(dueOf(a)).localeCompare(String(dueOf(b))))
    if (!due.length) {
      return { title: 'Jatuh tempo', value: 'Tidak ada', detail: 'Tidak ada tenggat tercatat.', speak: 'Tidak ada jatuh tempo' }
    }
    const d = due[0]
    const late = String(dueOf(d)) < today
    return {
      title: `${debtTitle(d)} ${late ? 'telat' : 'terdekat'}`,
      value: rp(owed(d)),
      detail: `${d.contact_name || 'Tanpa nama'} · ${dayLabel(dueOf(d))}${late ? ' · lewat' : ''}`,
      speak: `${debtTitle(d)} ${d.contact_name || ''} ${late ? 'sudah lewat' : 'jatuh tempo'} ${say(owed(d))}`,
    }
  }

  if (!list.length) {
    return {
      title: wantPiutang ? 'Piutang' : wantHutang ? 'Hutang' : 'Hutang & piutang',
      value: 'Tidak ada',
      detail: 'Tidak ada sisa berjalan.',
      speak: 'Tidak ada',
    }
  }
  const total = list.reduce((s, d) => s + owed(d), 0)
  if (!wantPiutang && !wantHutang) {
    const t = netWorth(0, data.debts)
    return {
      title: 'Hutang & piutang',
      value: rp(t.payable),
      detail: `Piutang ${rp(t.receivable)} · hutang ${rp(t.payable)} · ${list.length} item`,
      speak: `Piutang ${say(t.receivable)}, hutang ${say(t.payable)}`,
    }
  }
  return {
    title: wantPiutang ? 'Total piutang' : 'Total hutang',
    value: rp(total),
    detail: `${list.length} item berjalan`,
    speak: `${wantPiutang ? 'Total piutang' : 'Total hutang'} ${say(total)}`,
  }
}
/* ---- tujuan tabungan ---- */
export function goalAnswer(n, data) {
  if (!/(tujuan|tabungan|goal)/.test(n) || /bersama/.test(n)) return null
  if (!/(progres|berapa|sisa|target|terdekat|semua|total|tercapai)/.test(n)) return null
  const goals = data.goals ?? []
  if (!goals.length) {
    return { title: 'Tujuan tabungan', value: 'Belum ada', detail: 'Belum ada tujuan tabungan.', speak: 'Belum ada tujuan tabungan' }
  }
  const wallet = Object.fromEntries(data.accounts.map((a) => [a.id, a]))
  /* Tujuan alokasi membawa `saved`; tujuan lama jatuh ke saldo walletnya. */
  const bal = (g) => (typeof g.saved === 'number'
    ? g.saved
    : Number(data.balances?.[g.account_id] ?? wallet[g.account_id]?.balance ?? 0))
  const info = (g) => {
    const now = bal(g)
    const target = Number(g.target_amount) || 0
    return { now, target, pct: target > 0 ? Math.min(100, Math.round((now / target) * 100)) : 0, left: Math.max(0, target - now) }
  }
  const answerFor = (g) => {
    const i = info(g)
    return {
      title: `Tujuan ${g.name}`,
      value: rp(i.now),
      detail: `${i.pct}% dari ${rp(i.target)} · sisa ${rp(i.left)}`,
      speak: `Tujuan ${g.name} ${say(i.now)} dari ${say(i.target)}, ${i.pct} persen`,
    }
  }

  const tw = words(n)
  const named = goals.filter((g) => {
    const gw = words(g.name)
    return gw.length > 0 && gw.every((w) => tw.includes(w))
  })
  if (named.length === 1) return answerFor(named[0])
  if (named.length > 1) {
    return { title: 'Tujuan tabungan', value: 'Maksudmu?', detail: named.slice(0, 3).map((g) => g.name).join(' · '), speak: 'Maksudnya yang mana?' }
  }
  if (/(terdekat|tercapai|paling)/.test(n)) {
    const best = [...goals].sort((a, b) => info(b).pct - info(a).pct)[0]
    const i = info(best)
    return {
      title: `Tujuan terdekat · ${best.name}`,
      value: `${i.pct}%`,
      detail: `${rp(i.now)} dari ${rp(i.target)} · sisa ${rp(i.left)}`,
      speak: `Tujuan terdekat ${best.name}, ${i.pct} persen`,
    }
  }
  const total = goals.reduce((s, g) => s + info(g).now, 0)
  return { title: 'Total tabungan tujuan', value: rp(total), detail: `${goals.length} tujuan`, speak: `Total tabungan tujuan ${say(total)}` }
}
/* ---- transaksi berulang ---- */
export function recurringAnswer(n, data) {
  if (!/(berulang|langganan|tagihan|rutin|subscription)/.test(n)) return null
  const active = (data.recurring ?? []).filter((r) => r.active)
  if (!active.length) {
    return { title: 'Transaksi berulang', value: 'Belum ada', detail: 'Belum ada jadwal berulang.', speak: 'Belum ada transaksi berulang' }
  }
  const catName = Object.fromEntries(data.categories.map((c) => [c.id, c.name]))
  const label = (r) => r.note || catName[r.category_id] || (r.kind === 'pemasukan' ? 'Pemasukan' : 'Tagihan')
  if (/(berikut|terdekat|kapan|jatuh tempo)/.test(n)) {
    const next = active.filter((r) => r.next_due).sort((a, b) => String(a.next_due).localeCompare(String(b.next_due)))[0]
    if (!next) {
      return { title: 'Tagihan berikutnya', value: 'Tidak ada', detail: 'Tidak ada tanggal berikutnya.', speak: 'Tidak ada tagihan berikutnya' }
    }
    const income = next.kind === 'pemasukan'
    return {
      title: income ? 'Pemasukan berulang berikutnya' : 'Tagihan berikutnya',
      value: rp(next.amount),
      detail: `${label(next)} · ${dayLabel(next.next_due)}`,
      speak: `${income ? 'Pemasukan' : 'Tagihan'} berikutnya ${label(next)} ${say(next.amount)}, ${dayLabel(next.next_due)}`,
    }
  }
  const out = active.filter((r) => r.kind !== 'pemasukan')
  const total = out.reduce((s, r) => s + perMonth(r), 0)
  return {
    title: 'Total tagihan berulang',
    value: rp(total),
    detail: `${out.length} jadwal, setara per bulan`,
    speak: `Total tagihan berulang ${say(total)} dari ${out.length} jadwal`,
  }
}
