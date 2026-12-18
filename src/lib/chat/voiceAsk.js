/* Pertanyaan suara: ucapan seperti "berapa saldo BCA" atau "sisa anggaran makan
   berapa" dijawab dari data yang SUDAH ada di HP, bukan dibuka sebagai pencarian.

   Murni (tanpa React/DOM/jaringan), jadi bisa diuji lewat
   `node tests/test-voice-ask.mjs`. Siklus memakai `cycleFor` yang sama dengan
   kartu Anggaran, supaya "bulan ini" berarti siklus gajian pengguna, bukan
   selalu tanggal 1-akhir bulan.

   `askVoice` mengembalikan null bila ucapan bukan pertanyaan yang dikenal;
   pemanggil meneruskannya ke `parseVoice` (catat) atau panel Cari seperti biasa.
   Nama yang ambigu/tidak terbaca mengembalikan `kind: 'clarify'` berisi chip
   pilihan; tiap chip sudah membawa jawabannya sendiri, jadi tidak perlu
   menebak ulang. Perintah ubah/hapus hanya MENYIAPKAN aksi (`editTx` membuka
   form berisi perubahan, `deleteTx` meminta konfirmasi); penyimpanan dan
   penghapusan tetap dilakukan pemanggil lewat jalur yang sudah ada. */

import { groupShares } from '../data/local.js'
import { buildStatus } from '../finance/insights.js'
import { cycleFor } from '../finance/budget.js'
import { cleanSearchSpeech, findDatePhrase, monthNumber, parseDateQuery } from '../finance/cariTanggal.js'
import { searchTxs } from '../finance/cariHasil.js'
import { buildHoldings, totalOf, TYPE_LABEL } from '../finance/investasi.js'
import { netWorth } from '../finance/networth.js'
import { dueOf, isUncollectible, owed } from '../finance/debts.js'
import { cashTotal } from '../finance/paylater.js'
import { perMonth } from '../finance/recurring.js'
import { dayFromSpec, findAmount, searchWithAmounts, tokenize } from './voiceCapture.js'
import { nearWords } from './voiceBunyi.js'
import { normalizeAsk } from './voiceNorm.js'
import { fullMatches, nearCandidates, sameWord } from './voicePick.js'

const nf = new Intl.NumberFormat('id-ID')
export const rp = (n) => 'Rp\u00A0' + nf.format(Math.round(Number(n) || 0))
/* Angka tanpa "Rp" supaya dibaca wajar oleh TTS ("2.500.000 rupiah"). */
export const say = (n) => nf.format(Math.round(Number(n) || 0)) + ' rupiah'

export const words = (s) => String(s ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
const lower = (s) => String(s ?? '').toLowerCase()

/* ---- lanjutan percakapan ----
   "kalau bulan lalu?", "yang kopi berapa?", "totalnya?" memakai jawaban sebelumnya.
   Hanya bentuk yang jelas lanjutan yang diambil; kalimat perintah/pertanyaan utuh
   tetap jatuh ke parser biasa. */
const FOLLOW_LEAD = new Set(['kalau', 'kalo', 'gimana', 'bagaimana', 'lalu', 'terus', 'nah', 'yang'])
const FOLLOW_TAIL = new Set(['tadi', 'dong', 'ya', 'sih', 'deh', 'aja', 'saja', 'nya', 'kah', 'nih', 'please'])
const FOLLOW_METRIC = new Map([
  ['terbesar', 'largest'], ['besar', 'largest'], ['tertinggi', 'largest'], ['tinggi', 'largest'],
  ['termahal', 'largest'], ['mahal', 'largest'],
  ['terakhir', 'latest'], ['terbaru', 'latest'], ['baru', 'latest'],
  ['total', 'total'], ['totalnya', 'total'], ['nominal', 'total'], ['sebesar', 'total'],
  ['berapa', 'count'], ['banyak', 'count'], ['banyaknya', 'count'], ['jumlah', 'count'],
  ['jumlahnya', 'count'], ['kali', 'count'],
])
const FOLLOW_KIND = new Map([
  ['pemasukan', 'pemasukan'], ['pendapatan', 'pemasukan'], ['income', 'pemasukan'],
  ['pengeluaran', 'pengeluaran'], ['belanja', 'pengeluaran'], ['spending', 'pengeluaran'],
])
/* Kata yang menandakan pertanyaan/perintah utuh, bukan lanjutan. */
const FOLLOW_ABORT = new Set([
  'riwayat', 'catatan', 'saldo', 'anggaran', 'budget',
  'kategori', 'kategorinya', 'catat', 'tambah', 'bayar', 'lunasi', 'pindah', 'transfer',
])
/* "transaksi" hanya mengingatkan topik yang sedang dibahas. `followText` sudah
   menambahkannya sendiri untuk jawaban transaksi, jadi kata ini bukan kata kunci
   dan bukan tanda pertanyaan baru. */
const METRIC_WORD = { largest: 'terbesar', smallest: 'terkecil', latest: 'terakhir', total: 'total', count: 'berapa' }

function followSpec(text, today) {
  const raw = words(text)
  if (!raw.length) return null
  const lead = FOLLOW_LEAD.has(raw[0])
  let w = [...raw]
  while (w.length && FOLLOW_LEAD.has(w[0])) w.shift()
  while (w.length && FOLLOW_TAIL.has(w[w.length - 1])) w.pop()
  if (!w.length) return null

  let period = null
  const hit = findDatePhrase(w, today)
  if (hit) {
    const rest = [...w.slice(0, hit.i), ...w.slice(hit.i + hit.len)]
    /* Sisa setelah frasa tanggal harus metrik/pengisi saja; kata lain berarti
       kalimat itu pertanyaan utuh ("pengeluaran bulan ini berapa"). */
    if (rest.some((t) => !FOLLOW_METRIC.has(t) && !FOLLOW_LEAD.has(t) && !FOLLOW_TAIL.has(t))) return null
    period = w.slice(hit.i, hit.i + hit.len).join(' ')
    w = rest
  }

  const rest = w.filter((t) => !FOLLOW_LEAD.has(t) && !FOLLOW_TAIL.has(t))
  if (rest.some((t) => FOLLOW_ABORT.has(t))) return null
  const kind = rest.map((t) => FOLLOW_KIND.get(t)).find(Boolean) ?? null
  const metric = rest.map((t) => FOLLOW_METRIC.get(t)).find(Boolean) ?? null
  const query = rest.filter((t) => !FOLLOW_KIND.has(t) && !FOLLOW_METRIC.has(t)).join(' ')
  if (!period && !metric && !query && !kind) return null
  /* Tanpa kata pembuka, hanya periode dan/atau metrik yang boleh berdiri sendiri;
     kata kunci atau jenis polos tetap pertanyaan/pencarian biasa. */
  if (!lead && (kind || query)) return null
  return { period, metric, query: query || null, kind }
}

function followText(prev, spec) {
  if (!prev || !spec) return null
  const period = spec.period ?? prev.period
  if (prev.type === 'tx') {
    const parts = ['transaksi']
    const query = spec.query ?? prev.query
    const kind = spec.kind ?? prev.kind
    const metric = spec.metric ?? prev.metric
    if (query) parts.push(query)
    if (kind) parts.push(kind)
    if (metric) parts.push(METRIC_WORD[metric])
    if (period) parts.push(period)
    return parts.join(' ')
  }
  if (prev.type === 'expense') return spec.period ? `berapa ${prev.kind} ${spec.period}` : null
  if (prev.type === 'category') return spec.period ? `kategori terbesar ${spec.period}` : null
  if (prev.type === 'budget') return spec.query ? `sisa anggaran ${spec.query}` : null
  if (prev.type === 'balance') return spec.query ? `saldo ${spec.query}` : null
  return null
}

/* Ucapan yang diawali kata perintah adalah catatan, bukan pertanyaan. Termasuk
   "pindah"/"transfer": "pindah saldo bri ke bca" mengandung kata "saldo" tapi
   artinya transfer, bukan pertanyaan saldo. */
const COMMAND = /^(?:(?:tolong|coba|ayo|mau|saya|aku|dong|bisa)\s+)*(?:tambah|tambahkan|tambahin|catat|catatkan|catatin|masukkan|masukin|input|inputkan|tulis|tuliskan|buat|buatkan|bikin|pindah|pindahkan|pindahin|transfer|transferkan|tf)\b/

/* "buat kategori kopi" / "tambah kategori langganan streaming". */
const NEW_CATEGORY = /^(?:(?:tolong|coba|ayo|mau|saya|aku|dong|bisa)\s+)*(?:buat|buatkan|bikin|tambah|tambahkan|tambahin)\s+(?:kategori|label)(?:\s+baru)?\s+(.{2,})$/

/* "buat wallet BCA" / "tambah dompet DANA bank" / "bikin wallet baru OVO". */
const NEW_WALLET = /^(?:(?:tolong|coba|ayo|mau|saya|aku|dong|bisa)\s+)*(?:buat|buatkan|bikin|tambah|tambahkan|tambahin)\s+(?:wallet|dompet|rekening|akun)(?:\s+baru)?\s+(.{2,})$/

/* "tambah anggaran makan 500 ribu" / "buat anggaran transport 1jt" / "atur batas kopi". */
const NEW_BUDGET = /^(?:(?:tolong|coba|ayo|mau|saya|aku|dong|bisa)\s+)*(?:buat|buatkan|bikin|tambah|tambahkan|tambahin|atur|pasang|isi)\s+(?:anggaran|batas|budget)(?:\s+(?:untuk|buat|ke|di))?\s+(.{2,})$/

/* Jenis kategori diucapkan bersama nama: "kategori pemasukan hadiah", "kategori hadiah pemasukan". */
const CATEGORY_KIND_WORD = {
  pemasukan: 'pemasukan', pendapatan: 'pemasukan', income: 'pemasukan',
  pengeluaran: 'pengeluaran', expense: 'pengeluaran', belanja: 'pengeluaran',
}

const WALLET_KIND_WORD = {
  tunai: 'tunai', cash: 'tunai',
  bank: 'bank', rekening: 'bank',
  ewallet: 'ewallet', 'e-wallet': 'ewallet', digital: 'ewallet',
}

/** Ambil jenis (pemasukan/pengeluaran) dari sisa ucapan; sisanya jadi nama kategori. */
function parseCategoryName(rest) {
  const toks = words(rest)
  let kind = null
  const nameParts = []
  for (const w of toks) {
    if (CATEGORY_KIND_WORD[w]) kind = CATEGORY_KIND_WORD[w]
    else nameParts.push(w)
  }
  const name = nameParts.join(' ').trim()
  if (name.length < 2) return null
  return { name, kind: kind || 'pengeluaran' }
}

function parseWalletName(rest) {
  const toks = words(rest)
  let kind = null
  const nameParts = []
  for (const w of toks) {
    if (WALLET_KIND_WORD[w]) kind = WALLET_KIND_WORD[w]
    else nameParts.push(w)
  }
  const name = nameParts.join(' ').trim()
  return name.length >= 2 ? { name, kind } : null
}

function parseBudgetSpec(rest) {
  const raw = String(rest ?? '').trim()
  if (raw.length < 2) return null
  const toks = tokenize(raw)
  const amt = findAmount(toks)
  let name = raw
  if (amt) {
    /* Buang token nominal yang dikenali (slice start..end) dari nama kategori. */
    const kept = toks.filter((_, i) => i < amt.start || i >= amt.end)
    name = kept.join(' ').trim()
  }
  name = name.replace(/^(untuk|buat|ke|di)\s+/i, '').trim()
  if (name.length < 2) return null
  return { name, amount: amt ? Math.round(amt.value) : null }
}

/* Kata yang tidak menunjukkan nama wallet; sisanya dianggap nama yang tidak dikenal. */
const STOP = new Set([
  'berapa', 'saldo', 'sisa', 'dari', 'di', 'ke', 'punya', 'aku', 'saya', 'ku',
  'sekarang', 'total', 'semua', 'seluruh', 'keseluruhan', 'wallet', 'dompet',
  /* kata tanya dan peringkat, bukan nama wallet */
  'apa', 'yang', 'mana', 'dimana', 'dengan', 'paling', 'banyak', 'terbanyak',
  'besar', 'terbesar', 'kecil', 'terkecil', 'sedikit', 'tertinggi', 'terendah',
])

const WALLET_KIND = { tunai: 'Tunai', bank: 'Bank', ewallet: 'E-wallet' }

const spendIn = (txs, cycle, categoryId = null) => {
  let total = 0
  let count = 0
  for (const t of txs) {
    if (t.kind !== 'pengeluaran' || !cycle.inCycle(t.occurred_on)) continue
    if (categoryId !== null && t.category_id !== categoryId) continue
    total += Number(t.amount)
    count += 1
  }
  return { total, count }
}

const sumKind = (txs, period, kind) => {
  const test = period.test ?? period.inCycle
  let total = 0
  let count = 0
  for (const t of txs) {
    if (t.kind !== kind || !test(t.occurred_on)) continue
    total += Number(t.amount)
    count += 1
  }
  return { total, count }
}

/* Siklus sebelumnya = siklus yang berakhir sehari sebelum siklus ini mulai. */
function prevCycle(payday, cycle) {
  const d = new Date(cycle.start + 'T00:00:00')
  d.setDate(d.getDate() - 1)
  return cycleFor(payday, d)
}

const pctChange = (cur, prev) => (prev > 0 ? Math.round(((cur - prev) / prev) * 100) : null)

function describeChange(p) {
  if (p === null) return 'belum ada data bulan lalu'
  if (p === 0) return 'sama dengan bulan lalu'
  return `${p > 0 ? 'naik' : 'turun'} ${Math.abs(p)}% dari bulan lalu`
}

/* Chip klarifikasi. `options` membawa jawaban/prefill pilihan itu, jadi
   mengetuknya tidak menjalankan pencocokan nama lagi. */
function clarify(title, heard, options) {
  return {
    kind: 'clarify',
    title,
    value: 'Maksudmu?',
    detail: `Terdengar "${heard}".`,
    speak: 'Maksudnya yang mana?',
    heard,
    options,
  }
}

function accountOption(a) {
  return { id: a.id, kind: 'account', label: a.name, answer: balanceFor(a) }
}

function balanceFor(wallet) {
  const value = Number(wallet.balance) || 0
  return {
    title: `Saldo ${wallet.name}`,
    value: rp(value),
    detail: WALLET_KIND[wallet.kind] ?? '',
    speak: `Saldo ${wallet.name} ${say(value)}`,
    follow: { type: 'balance' },
  }
}

const RANK_TOP = /(paling banyak|terbanyak|paling besar|terbesar|paling tinggi|tertinggi|paling gede)/
const RANK_LOW = /(paling sedikit|tersedikit|paling kecil|terkecil|paling rendah|terendah)/

/* "wallet mana yang saldonya paling banyak" bukan nama wallet: urutkan saldo. */
function balanceRank(n, accounts) {
  const top = RANK_TOP.test(n) ? 1 : RANK_LOW.test(n) ? -1 : 0
  if (!top || !accounts.length) return null
  const rows = [...accounts].sort((a, b) => (Number(b.balance) || 0) - (Number(a.balance) || 0))
  if (top < 0) rows.reverse()
  const first = rows[0]
  const kind = WALLET_KIND[first.kind] ?? ''
  const next = rows.slice(1, 3)
  return {
    title: top > 0 ? 'Saldo terbesar' : 'Saldo terkecil',
    value: rp(first.balance),
    detail: `${first.name}${kind && kind !== first.name ? ` · ${kind}` : ''} · dari ${rows.length} wallet${next.length ? ` · disusul ${next.map((a) => `${a.name} ${rp(a.balance)}`).join(', ')}` : ''}`,
    speak: `Saldo ${top > 0 ? 'terbesar' : 'terkecil'} di ${first.name}, ${say(first.balance)}`,
    follow: { type: 'balance' },
  }
}

function balanceAnswer(text, n, { accounts }) {
  const total = /(semua|total|seluruh|keseluruhan)/.test(n)
  const named = total ? [] : fullMatches(text, accounts)
  const rank = total ? null : balanceRank(n, named.length ? named : accounts)
  if (rank) return rank
  const rest = words(text).filter((w) => !STOP.has(w))
  if (named.length === 1) {
    /* "BCA" juga awalan dari "BCA Digital": tawarkan keduanya daripada menebak. */
    const key = words(named[0].name)
    const siblings = accounts.filter((a) => {
      const aw = words(a.name)
      return a.id !== named[0].id && aw.length > key.length && key.every((w, i) => aw[i] === w)
    })
    if (siblings.length) {
      return clarify('Saldo wallet', rest.join(' '), [named[0], ...siblings].slice(0, 3).map(accountOption))
    }
    return balanceFor(named[0])
  }
  if (named.length > 1) return clarify('Saldo wallet', rest.join(' '), named.slice(0, 3).map(accountOption))

  if (!total) {
    if (rest.length) {
      const cands = nearCandidates(rest.join(' '), accounts)
      if (cands.length) return clarify('Saldo wallet', rest.join(' '), cands.map(accountOption))
      const names = accounts.slice(0, 4).map((a) => a.name)
      return {
        title: 'Saldo wallet',
        value: 'Tidak ketemu',
        detail: `Tidak ada wallet "${rest.join(' ')}".${names.length ? ` Coba ${names.join(', ')}.` : ''}`,
        speak: `Wallet ${rest.join(' ')} tidak ada`,
        follow: { type: 'balance' },
      }
    }
  }

  const value = cashTotal(accounts)
  return {
    title: 'Total saldo',
    value: rp(value),
    detail: `${accounts.length} dompet`,
    speak: `Total saldo ${say(value)}`,
    follow: { type: 'balance' },
  }
}

function largestAnswer(raw, n, data, today) {
  const { txs, categories } = data
  const period = spanFor(raw, data, today)
  const inPeriod = txs.filter((t) => t.kind === 'pengeluaran' && period.test(t.occurred_on))
  const total = inPeriod.reduce((s, t) => s + Number(t.amount), 0)
  if (!total) {
    return {
      title: 'Kategori terbesar',
      value: 'Belum ada',
      detail: `Belum ada pengeluaran · ${period.label}`,
      speak: 'Belum ada pengeluaran',
      follow: { type: 'category' },
    }
  }
  const by = {}
  for (const t of inPeriod) by[t.category_id] = (by[t.category_id] ?? 0) + Number(t.amount)
  const [id, amount] = Object.entries(by).sort((a, b) => b[1] - a[1])[0]
  const name = categories.find((c) => c.id === id)?.name ?? 'Tanpa kategori'
  const share = Math.round((amount / total) * 100)
  return {
    title: `Kategori terbesar · ${name}`,
    value: rp(amount),
    detail: `${share}% dari ${rp(total)} · ${period.label}`,
    speak: `Kategori terbesar ${name}, ${say(amount)}, ${share} persen dari pengeluaran ${period.phrase ?? period.label}`,
    follow: { type: 'category' },
  }
}

const pad2 = (n) => String(n).padStart(2, '0')

/* Jumlah baris rincian: "3 kategori", "top 5 dompet", atau bawaan 3. */
function topLimit(n) {
  const m = /(?:top|teratas)\s+(\d{1,2})/.exec(n) || /(\d{1,2})\s+(?:kategori|dompet|wallet)/.exec(n)
  return m ? Math.max(2, Math.min(10, Number(m[1]))) : 3
}

function categoryBreakdown(raw, n, data, today) {
  const listCue = /(rincian|breakdown|top|teratas|peringkat|per kategori|tiap kategori|\d{1,2} kategori)/.test(n)
  if (!listCue) return null
  if (!/(kategori|pengeluaran|belanja|spending|pemasukan|pendapatan|income)/.test(n)) return null
  if (/(^| )(dompet|wallet|rekening|akun)( |$)/.test(n)) return null

  const income = /(pemasukan|pendapatan|income)/.test(n)
  const kind = income ? 'pemasukan' : 'pengeluaran'
  const noun = income ? 'pemasukan' : 'pengeluaran'
  const period = spanFor(raw, data, today)
  const rows = data.txs.filter((t) => t.kind === kind && period.test(t.occurred_on))
  const total = rows.reduce((s, t) => s + (Number(t.amount) || 0), 0)
  if (!total) {
    return {
      title: 'Rincian kategori',
      value: 'Belum ada',
      detail: `Belum ada ${noun} · ${period.label}`,
      speak: `Belum ada ${noun}`,
      follow: { type: 'category' },
    }
  }
  const catName = Object.fromEntries(data.categories.map((c) => [c.id, c.name]))
  const by = {}
  for (const t of rows) by[t.category_id] = (by[t.category_id] ?? 0) + (Number(t.amount) || 0)
  const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, topLimit(n))
  const label = (id) => catName[id] ?? 'Tanpa kategori'
  return {
    title: `Rincian kategori ${noun}`,
    value: rp(total),
    detail: `${top.map(([id, amount]) => `${label(id)} ${rp(amount)}`).join(' · ')} · ${period.label}`,
    speak: `${noun[0].toUpperCase() + noun.slice(1)} ${period.phrase ?? period.label}: ${top.map(([id, amount]) => `${label(id)} ${say(amount)}`).join(', ')}`,
    follow: { type: 'category' },
  }
}

function walletBreakdown(raw, n, data, today) {
  if (!/(^| )(dompet|wallet|rekening|akun)( |$)/.test(n)) return null
  /* "wallet mana yang saldonya paling banyak" soal saldo, bukan pengeluaran. */
  if (/(^| )(saldo|saldonya|uang|isinya|sisa)( |$)/.test(n)) return null
  if (!/(rincian|breakdown|per|tiap|terbesar|paling banyak|top|teratas)/.test(n)) return null

  const income = /(pemasukan|pendapatan|income)/.test(n)
  const kind = income ? 'pemasukan' : 'pengeluaran'
  const noun = income ? 'pemasukan' : 'pengeluaran'
  const period = spanFor(raw, data, today)
  const rows = data.txs.filter((t) => t.kind === kind && period.test(t.occurred_on))
  const total = rows.reduce((s, t) => s + (Number(t.amount) || 0), 0)
  if (!total) {
    return {
      title: 'Rincian dompet',
      value: 'Belum ada',
      detail: `Belum ada ${noun} · ${period.label}`,
      speak: `Belum ada ${noun}`,
      follow: { type: 'expense', kind },
    }
  }
  const accName = Object.fromEntries(data.accounts.map((a) => [a.id, a.name]))
  const by = {}
  for (const t of rows) by[t.account_id] = (by[t.account_id] ?? 0) + (Number(t.amount) || 0)
  const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, topLimit(n))
  const label = (id) => accName[id] ?? 'Dompet lain'
  return {
    title: `Rincian dompet ${noun}`,
    value: rp(total),
    detail: `${top.map(([id, amount]) => `${label(id)} ${rp(amount)}`).join(' · ')} · ${period.label}`,
    speak: `${noun[0].toUpperCase() + noun.slice(1)} ${period.phrase ?? period.label}: ${top.map(([id, amount]) => `${label(id)} ${say(amount)}`).join(', ')}`,
    follow: { type: 'expense', kind },
  }
}

function flowAnswer(raw, n, data, today) {
  const period = spanFor(raw, data, today)
  let masuk = 0
  let keluar = 0
  for (const t of data.txs) {
    if (!period.test(t.occurred_on)) continue
    if (t.kind === 'pemasukan') masuk += Number(t.amount) || 0
    else if (t.kind === 'pengeluaran') keluar += Number(t.amount) || 0
  }
  const net = masuk - keluar
  return {
    title: 'Pemasukan & pengeluaran',
    caption: net === 0 ? 'Seimbang' : net > 0 ? 'Surplus' : 'Defisit',
    value: rp(Math.abs(net)),
    detail: `Masuk ${rp(masuk)} · Keluar ${rp(keluar)} · ${period.label}`,
    speak: `Pemasukan ${say(masuk)}, pengeluaran ${say(keluar)}, ${net >= 0 ? 'surplus' : 'defisit'} ${say(Math.abs(net))}`,
    bars: [
      { label: 'Masuk', amount: masuk, text: rp(masuk) },
      { label: 'Keluar', amount: keluar, text: rp(keluar), strong: true },
    ],
    follow: { type: 'compare' },
  }
}

function startOfMonth(ymd, delta) {
  return new Date(Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1 + delta, 1)).toISOString().slice(0, 10)
}

function monthKeys(from, to) {
  const out = []
  let y = +from.slice(0, 4)
  let m = +from.slice(5, 7)
  const ey = +to.slice(0, 4)
  const em = +to.slice(5, 7)
  while ((y < ey || (y === ey && m <= em)) && out.length < 12) {
    out.push(`${y}-${pad2(m)}`)
    m += 1
    if (m === 13) { m = 1; y += 1 }
  }
  return out
}

function trendAnswer(raw, n, data, today) {
  const income = /(pemasukan|pendapatan|income)/.test(n)
  const kind = income ? 'pemasukan' : 'pengeluaran'
  const noun = income ? 'pemasukan' : 'pengeluaran'
  const p = periodFor(raw, data, today)
  const from = p.test ? p.from : startOfMonth(today, -2)
  const to = p.test ? p.to : today
  const label = p.test ? (p.phrase ?? p.label) : '3 bulan terakhir'
  const keys = from && to ? monthKeys(from, to) : []
  const by = Object.fromEntries(keys.map((k) => [k, 0]))
  for (const t of data.txs) {
    if (t.kind !== kind) continue
    const k = String(t.occurred_on).slice(0, 7)
    if (k in by) by[k] += Number(t.amount) || 0
  }
  const total = Object.values(by).reduce((s, v) => s + v, 0)
  const shown = keys.slice(-6)
  const last = keys.length ? by[keys[keys.length - 1]] : 0
  const prev = keys.length > 1 ? by[keys[keys.length - 2]] : 0
  const dir = keys.length > 1 ? (last > prev ? 'naik' : last < prev ? 'turun' : 'stabil') : ''
  return {
    title: `Tren ${noun}`,
    value: rp(total),
    detail: `${shown.map((k) => `${MONTHS[+k.slice(5, 7) - 1]} ${rp(by[k])}`).join(' · ')} · ${label}`,
    speak: `Tren ${noun} ${label}, total ${say(total)}${dir ? `, bulan terakhir ${dir}` : ''}`,
    follow: { type: 'expense', kind },
  }
}

function compareAnswer({ txs, payday, cycle }) {
  const cur = spendIn(txs, cycle)
  const prev = spendIn(txs, prevCycle(payday, cycle))
  const p = pctChange(cur.total, prev.total)
  const sign = p === null ? '' : ` (${p > 0 ? '+' : ''}${p}%)`
  return {
    title: 'Pengeluaran bulan ini',
    value: rp(cur.total),
    detail: `Bulan lalu ${rp(prev.total)}${sign} · ${cycle.label}`,
    speak: `Pengeluaran bulan ini ${say(cur.total)}, ${describeChange(p)}`,
    /* Dua batang pembanding di kartu jawaban (lebar relatif terhadap yang terbesar). */
    bars: [
      { label: 'Bulan lalu', amount: prev.total, text: rp(prev.total) },
      { label: 'Bulan ini', amount: cur.total, text: rp(cur.total), strong: true },
    ],
    follow: { type: 'compare' },
  }
}

function budgetFor(cat, { txs, budgets, cycle }) {
  const budget = budgets.find((b) => b.category_id === cat.id)
  if (!budget) {
    return {
      title: `Anggaran ${cat.name}`,
      value: 'Belum diatur',
      detail: 'Atur di menu Anggaran.',
      speak: `Belum ada anggaran untuk ${cat.name}`,
      follow: { type: 'budget' },
    }
  }
  const limit = Number(budget.amount) || 0
  const used = spendIn(txs, cycle, cat.id).total
  const left = limit - used
  if (left < 0) {
    return {
      title: `Anggaran ${cat.name}`,
      value: `Lewat ${rp(-left)}`,
      detail: `${rp(used)} dari ${rp(limit)} · ${cycle.label}`,
      speak: `Anggaran ${cat.name} lewat ${say(-left)}`,
      follow: { type: 'budget' },
    }
  }
  return {
    title: `Sisa anggaran ${cat.name}`,
    value: rp(left),
    detail: `${rp(used)} dari ${rp(limit)} · ${cycle.label}`,
    speak: `Sisa anggaran ${cat.name} ${say(left)}`,
    follow: { type: 'budget' },
  }
}

const categoryOption = (c, data) => ({ id: c.id, kind: 'category', label: c.name, answer: budgetFor(c, data) })

/* Kategori yang mungkin dimaksud: nama utuh, lalu sebagian nama, lalu kandidat
   salah dengar. Nama yang disebut utuh persis ("makanan") menang supaya tidak
   ikut ambigu dengan "Makan & Minuman". */
function categoryCandidates(text, pool) {
  const tw = words(text)
  const exact = pool.filter((c) => {
    const nw = words(c.name).join(' ')
    return nw && (` ${tw.join(' ')} `).includes(` ${nw} `)
  })
  if (exact.length) return exact
  const full = fullMatches(text, pool)
  const partial = pool.filter((c) => words(c.name).some((w) => w.length >= 4 && tw.some((t) => sameWord(w, t))))
  const union = [...new Map([...full, ...partial].map((c) => [c.id, c])).values()]
  return union.length ? union : nearCandidates(text, pool)
}

function budgetAnswer(text, data) {
  const pool = data.categories.filter((c) => c.kind === 'pengeluaran' && !c.archived_at && !c.sistem)
  const cands = categoryCandidates(text, pool)
  if (!cands.length) return null
  if (cands.length === 1) return budgetFor(cands[0], data)
  const tw = words(text)
  const heard = tw.find((t) => cands.some((c) => words(c.name).some((w) => sameWord(w, t)))) ?? tw.join(' ')
  return clarify('Anggaran kategori', heard, cands.slice(0, 3).map((c) => categoryOption(c, data)))
}

function expenseAnswer(raw, n, data, today) {
  const income = /(pemasukan|pendapatan|income)/.test(n)
  const kind = income ? 'pemasukan' : 'pengeluaran'
  const noun = income ? 'Pemasukan' : 'Pengeluaran'
  const period = spanFor(raw, data, today)
  const { total, count } = sumKind(data.txs, period, kind)
  const label = period.phrase ?? period.label
  return {
    title: `${noun} ${label}`,
    value: rp(total),
    detail: `${count} transaksi · ${period.label}`,
    speak: `${noun} ${label} ${say(total)} dari ${count} transaksi`,
    follow: { type: 'expense', kind },
  }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
export const dayLabel = (ymd) => {
  const [y, m, d] = String(ymd ?? '').slice(0, 10).split('-')
  if (!y || !m || !d) return String(ymd ?? '')
  return `${Number(d)} ${MONTHS[Number(m) - 1] ?? ''} ${y}`.trim()
}

function specLabel(spec) {
  if (!spec) return 'semua waktu'
  if (spec.label) return spec.label
  if (spec.from) return `${dayLabel(spec.from)} – ${dayLabel(spec.to)}`
  const month = spec.m ? MONTHS[spec.m - 1] : ''
  if (spec.d) return `${spec.d} ${month}${spec.y ? ` ${spec.y}` : ''}`.trim()
  if (spec.m) return `${month}${spec.y ? ` ${spec.y}` : ''}`.trim()
  if (spec.y) return `tahun ${spec.y}`
  return 'semua waktu'
}

/* "november", "nov 2026", "bulan 11" → rentang bulan penuh. Tanpa tahun, bulan yang
   belum lewat dipetakan ke tahun berjalan, bulan yang sudah lewat tetap tahun berjalan,
   dan bulan depan berarti tahun lalu — kejadian terdekat yang masuk akal. */
function monthSpan(w, today) {
  for (let i = 0; i < w.length; i += 1) {
    const withWord = w[i] === 'bulan' && (monthNumber(w[i + 1]) || /^\d{1,2}$/.test(w[i + 1] ?? ''))
    const m = withWord ? monthNumber(w[i + 1]) ?? Number(w[i + 1]) : monthNumber(w[i])
    if (!m || m < 1 || m > 12) continue
    const at = i + (withWord ? 2 : 1)
    const year = /^\d{4}$/.test(w[at] ?? '') ? Number(w[at]) : null
    const nowY = Number(today.slice(0, 4))
    const nowM = Number(today.slice(5, 7))
    const y = year ?? (m > nowM ? nowY - 1 : nowY)
    const b = boundsOf({ y, m }, today)
    return {
      test: (d) => d >= b.from && d <= b.to,
      label: specLabel({ y, m }),
      phrase: w.slice(i, at + (year ? 1 : 0)).join(' '),
      from: b.from,
      to: b.to,
    }
  }
  return null
}

/* "bulan ini/lalu" mengikuti siklus gajian seperti jawaban anggaran; tanggal lain
   (kemarin, minggu ini, nama bulan) memakai pembaca tanggal yang sama dengan Cari. */
export function periodFor(raw, data, today) {
  const n = ' ' + words(raw).join(' ') + ' '
  if (/\b(?:bulan|siklus)\s+ini\b/.test(n)) {
    return { test: data.cycle.inCycle, label: data.cycle.label, phrase: 'bulan ini', from: data.cycle.start, to: data.cycle.end }
  }
  if (/\b(?:bulan|siklus)\s+(?:lalu|kemarin)\b/.test(n)) {
    const c = prevCycle(data.payday, data.cycle)
    return { test: c.inCycle, label: c.label, phrase: 'bulan lalu', from: c.start, to: c.end }
  }
  const q = parseDateQuery(raw, today)
  const w = words(raw)
  const hit = findDatePhrase(w, today)
  /* Frasa tanggal yang hanya menyebut bulan ("bulan november") belum punya tahun;
     pin ke kejadian terdekat supaya tidak mencampur November beberapa tahun. */
  const onlyMonth = q.test && q.date?.m != null && q.date.y == null && q.date.d == null && !q.date.from
  if (!q.test || onlyMonth) {
    const month = monthSpan(w, today)
    if (month) return month
  }
  const b = boundsOf(q.date, today)
  return {
    test: q.test,
    label: specLabel(q.date),
    phrase: hit ? w.slice(hit.i, hit.i + hit.len).join(' ') : null,
    from: b?.from,
    to: b?.to,
  }
}

/* Batas tanggal untuk pengelompokan bulanan (tren). */
function boundsOf(spec, today) {
  if (!spec) return null
  if (spec.from) return { from: spec.from, to: spec.to }
  const [ty, tm] = today.split('-').map(Number)
  const y = spec.y ?? ty
  const pad = (n) => String(n).padStart(2, '0')
  if (spec.d != null) {
    const m = spec.m ?? tm
    const day = `${y}-${pad(m)}-${pad(spec.d)}`
    return { from: day, to: day }
  }
  if (spec.m != null) {
    const end = new Date(Date.UTC(y, spec.m, 0)).getUTCDate()
    return { from: `${y}-${pad(spec.m)}-01`, to: `${y}-${pad(spec.m)}-${pad(end)}` }
  }
  if (spec.y != null) return { from: `${spec.y}-01-01`, to: `${spec.y}-12-31` }
  return null
}

/* Periode untuk jawaban total/rincian: tanggal yang disebut, atau siklus berjalan. */
function spanFor(raw, data, today) {
  const p = periodFor(raw, data, today)
  if (p.test) return p
  return {
    test: data.cycle.inCycle,
    label: data.cycle.label,
    phrase: 'bulan ini',
    from: data.cycle.start,
    to: data.cycle.end,
  }
}

/* Kata yang menjelaskan pertanyaan, bukan isi transaksi. Dibuang sebelum sisa kata
   dipakai sebagai kata kunci pencarian yang sama dengan panel Cari. */
const TX_STOP = new Set([
  'terbesar', 'paling', 'besar', 'tertinggi', 'tinggi', 'termahal', 'mahal',
  'terakhir', 'terbaru', 'baru', 'kali', 'pernah', 'banyak', 'banyaknya',
  'total', 'totalnya', 'nominal', 'sebesar',
  'kita', 'kami', 'punya', 'ku', 'yang', 'sekarang',
  'pengeluaran', 'pemasukan', 'belanja', 'pendapatan', 'income', 'spending', 'keluar', 'masuk',
  'siklus', 'lalu', 'kemarin', 'ini',
  /* kata sambung percakapan, bukan nama transaksi */
  'kalau', 'kalo', 'klo', 'gimana', 'bagaimana', 'terus', 'trus', 'nah',
  /* serpihan salah dengar di sekitar frasa waktu ("ke bulan lalu") */
  'ke', 'dengan',
  /* kata sambung yang tertinggal setelah frasa tanggal dibuang ("di bulan november") */
  'di', 'pada', 'dari', 'untuk', 'sama', 'itu', 'tadi',
])

function txQuery(raw, today, phrase = null) {
  const q = parseDateQuery(cleanSearchSpeech(raw), today)
  const drop = new Set(phrase ? words(phrase) : [])
  return q.tokens
    .map((w) => String(w).toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, ''))
    .filter((w) => w && !TX_STOP.has(w) && !drop.has(w))
    .join(' ')
}

/* Kosakata catatan pengguna (keterangan, nama kategori, nama wallet): kata → jumlah. Dipakai untuk
   membedakan "kata itu ada tetapi bukan di periode ini" dari "kata itu tidak pernah ada" (salah dengar). */
export function vocabOf(data) {
  const m = new Map()
  const add = (text) => { for (const w of words(text)) if (w.length >= 3 && !/^\d+$/.test(w)) m.set(w, (m.get(w) ?? 0) + 1) }
  for (const t of data.txs) add(t.note)
  for (const c of data.categories) if (!c.sistem) add(c.name)
  for (const a of data.accounts) add(a.name)
  return m
}

/* Pertanyaan tentang transaksi (bukan kategori/anggaran/saldo): jumlah, total,
   terbesar, atau terakhir — dengan kata kunci, jenis, dan periode. */
function txAnswer(raw, n, data, today, opts = {}) {
  if (/(kategori|kategorinya)/.test(n)) return null
  const txWord = /(transaksi|transaksinya|riwayat|catatan)/.test(n)
  const income = /(pemasukan|pendapatan|income)/.test(n)
  const expense = /(pengeluaran|belanja|spending)/.test(n)
  const kind = income ? 'pemasukan' : expense ? 'pengeluaran' : null
  if (!txWord && !kind) return null

  /* "3 bulan terakhir" bukan berarti "transaksi terakhir": buang frasa tanggal dulu. */
  const w = words(raw)
  const hit = findDatePhrase(w, today)
  const metricN = ' ' + (hit ? [...w.slice(0, hit.i), ...w.slice(hit.i + hit.len)] : w).join(' ') + ' '
  const largest = /(terbesar|paling besar|tertinggi|paling tinggi|termahal|paling mahal)/.test(metricN)
  const latest = /(terakhir|terbaru|paling baru)/.test(metricN)
  const total = /(total|totalnya|nominal|sebesar)/.test(metricN)
  const count = /(berapa|banyak|banyaknya|jumlah|jumlahnya|kali)/.test(metricN)
  const metric = largest ? 'largest' : latest ? 'latest' : total ? 'total' : count ? 'count' : null
  if (!metric) return null

  const period = opts.allTime
    ? { test: null, label: 'semua waktu', phrase: null, from: undefined, to: undefined }
    : periodFor(raw, data, today)
  /* Kata yang membentuk periode ("november") bukan kata kunci pencarian. */
  const query = txQuery(raw, today, period.phrase)
  /* Tanpa kata "transaksi", kata kunci, atau kata superlatif, "berapa pengeluaran"
     tetap dijawab jawaban total pengeluaran yang sudah ada. */
  if (!txWord && kind && !query && !largest && !latest) return null

  const follow = { type: 'tx', kind, query, metric, period: period.phrase }
  const withFollow = (answer) => ({ ...answer, follow })
  const accName = Object.fromEntries(data.accounts.map((a) => [a.id, a.name]))
  const catName = Object.fromEntries(data.categories.map((c) => [c.id, c.name]))
  const txLabel = (t) => t.note || catName[t.category_id] || (t.kind === 'pemasukan' ? 'Pemasukan' : t.kind === 'transfer' ? 'Transfer' : 'Pengeluaran')
  const when = (t) => `${dayLabel(t.occurred_on)}${accName[t.account_id] ? ` · ${accName[t.account_id]}` : ''}`
  const byDate = (a, b) => String(b.occurred_on).localeCompare(String(a.occurred_on))
    || String(b.created_at ?? '').localeCompare(String(a.created_at ?? ''))
  const sums = (rows) => {
    let masuk = 0
    let keluar = 0
    for (const t of rows) {
      if (t.kind === 'pemasukan') masuk += Number(t.amount) || 0
      else if (t.kind === 'pengeluaran') keluar += Number(t.amount) || 0
    }
    return { masuk, keluar }
  }
  const topOf = (rows) => rows
    .filter((t) => t.kind === 'pemasukan' || t.kind === 'pengeluaran')
    .reduce((a, t) => (!a || Number(t.amount) > Number(a.amount) ? t : a), null)

  const base = data.txs.filter((t) => (!period.test || period.test(t.occurred_on)) && (!kind || t.kind === kind))
  let res
  if (query) {
    res = searchTxs(query, { txs: base, accName, catName, today })
    if (!res) res = { list: [], count: 0, masuk: 0, keluar: 0, top: null }
  } else {
    const rows = [...base].sort(byDate)
    res = { list: rows, count: rows.length, top: topOf(rows), ...sums(rows) }
  }

  const emptyBase = () => ({
    title: metric === 'largest' ? 'Transaksi terbesar' : metric === 'latest' ? 'Transaksi terakhir' : 'Transaksi',
    value: 'Tidak ada',
    detail: `Tidak ada transaksi${query ? ` "${query}"` : ''} · ${period.label}`,
    speak: `Tidak ada transaksi${query ? ` ${query}` : ''}`,
  })

  /* Jawaban kosong yang jujur. "Tidak ada" saja menyembunyikan kemungkinan salah dengar, jadi bila ada kata
     kunci kita periksa dulu MENGAPA kosong:
       - kata kunci ada di catatanmu tetapi di periode/jenis lain → tawarkan "Semua waktu";
       - kata kunci tidak pernah muncul → tawarkan kata mirip (huruf atau bunyi) dari catatanmu, atau
         katakan terus terang bahwa kata itu tidak ada, bukan pura-pura "tidak ada transaksi". */
  const empty = () => {
    const base = emptyBase()
    if (!query || opts.noSuggest) return base
    const vocab = vocabOf(data)
    const unknown = words(query).filter((w) => w.length >= 3 && !/^\d+$/.test(w) && !vocab.has(w))
    const again = (more = {}, swap = null) => {
      let r2 = raw
      if (swap) r2 = r2.replace(new RegExp(`(^|[^a-z0-9])${swap[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9])`, 'i'), `$1${swap[1]}`)
      return txAnswer(r2, ' ' + words(r2).join(' ') + ' ', data, today, { ...more, noSuggest: true })
    }

    if (!unknown.length) {
      if (opts.allTime || !period.test) return base
      const elsewhere = searchTxs(query, { txs: data.txs.filter((t) => !kind || t.kind === kind), accName, catName, today })
      if (!elsewhere?.count) return base
      const all = again({ allTime: true })
      if (!all) return base
      return {
        kind: 'clarify',
        title: base.title,
        value: 'Tidak ada',
        detail: `Tidak ada transaksi "${query}" di ${period.label}, tapi ada ${elsewhere.count} di waktu lain.`,
        speak: `Tidak ada transaksi ${query} di periode itu, tapi ada ${elsewhere.count} di waktu lain.`,
        heard: query,
        options: [{ id: 'semua-waktu', kind: 'scope', label: 'Semua waktu', answer: all }],
      }
    }

    const token = unknown[0]
    const near = nearWords(token, vocab, 3)
    if (!near.length) {
      return {
        ...base,
        detail: `Kata "${token}" tidak ada di catatanmu. Mungkin salah dengar.`,
        speak: `Kata ${token} tidak ada di catatanmu. Mungkin salah dengar.`,
      }
    }
    const options = near.map((w) => ({ id: w, kind: 'term', label: w, answer: again({}, [token, w]) })).filter((o) => o.answer)
    if (!options.length) return base
    return {
      kind: 'clarify',
      title: base.title,
      value: 'Maksudmu?',
      detail: `Tidak ada "${token}" di catatanmu. Mungkin salah dengar.`,
      speak: 'Maksudnya yang mana?',
      heard: token,
      options,
    }
  }

  if (metric === 'largest') {
    const t = res.top
    if (!t) return withFollow(empty())
    const amount = Number(t.amount) || 0
    const title = kind === 'pemasukan' ? 'Pemasukan terbesar' : kind === 'pengeluaran' ? 'Pengeluaran terbesar' : 'Transaksi terbesar'
    if (t.id != null) follow.topId = t.id
    return withFollow({
      title,
      value: rp(amount),
      detail: `${txLabel(t)} · ${when(t)} · ${period.label}`,
      speak: `${title} ${txLabel(t)}, ${say(amount)}, ${dayLabel(t.occurred_on)}`,
    })
  }

  if (metric === 'latest') {
    const t = res.list[0]
    if (!t) return withFollow(empty())
    const amount = Number(t.amount) || 0
    const title = kind === 'pemasukan' ? 'Pemasukan terakhir' : kind === 'pengeluaran' ? 'Pengeluaran terakhir' : 'Transaksi terakhir'
    return withFollow({
      title,
      value: rp(amount),
      detail: `${txLabel(t)} · ${when(t)} · ${period.label}`,
      speak: `${title} ${txLabel(t)}, ${say(amount)}, ${dayLabel(t.occurred_on)}`,
    })
  }

  if (!res.count) return withFollow(empty())
  const bits = []
  if (res.keluar) bits.push(`Keluar ${rp(res.keluar)}`)
  if (res.masuk) bits.push(`Masuk ${rp(res.masuk)}`)
  if (!bits.length) bits.push('Tanpa nominal')
  bits.push(period.label)

  if (metric === 'count') {
    const title = query ? `Transaksi ${query}` : kind === 'pemasukan' ? 'Pemasukan' : kind === 'pengeluaran' ? 'Pengeluaran' : 'Transaksi'
    return withFollow({
      title,
      value: `${res.count} transaksi`,
      detail: bits.join(' · '),
      speak: `Ada ${res.count} transaksi${query ? ` ${query}` : ''} ${period.label}, ${bits.slice(0, -1).join(', ')}`,
    })
  }

  const amount = kind === 'pemasukan' ? res.masuk : kind === 'pengeluaran' ? res.keluar : (res.keluar || res.masuk)
  const title = query ? `Total ${query}` : kind === 'pemasukan' ? 'Total pemasukan' : kind === 'pengeluaran' ? 'Total pengeluaran' : 'Total transaksi'
  return withFollow({
    title,
    value: rp(amount),
    detail: [`${res.count} transaksi`, ...(kind ? [] : bits.slice(0, -1)), period.label].join(' · '),
    speak: `${title} ${say(amount)}, ${res.count} transaksi`,
  })
}

/* ---- ubah & hapus transaksi ----
   Perintah ini hanya menyiapkan aksi. `editTx` membuka form yang sudah terisi
   (pengguna tetap memeriksa dan menyimpan); `deleteTx` menampilkan konfirmasi,
   lalu pemanggil memakai jalur hapus + undo yang sama dengan Riwayat. */

const TX_LATEST = new Set(['terakhir', 'terbaru', 'barusan', 'tadi'])
const TX_CMD_DROP = new Set([
  'transaksi', 'transaksinya', 'tolong', 'coba', 'dong', 'ya', 'nih', 'deh', 'sih', 'aja', 'saja', 'yang', 'nya',
])
const TX_FIELD_WORD = new Set([
  'nominal', 'nominalnya', 'jumlah', 'jumlahnya', 'uang', 'harga', 'total', 'totalnya',
  'kategori', 'kategorinya', 'dompet', 'dompetnya', 'wallet', 'rekening', 'akun',
  'tanggal', 'tgl', 'catatan', 'keterangan', 'memo',
])
const TX_FIELD = [
  ['catatan', /\b(catatan|keterangan|memo)\b/],
  ['kategori', /\b(kategori|kategorinya)\b/],
  ['dompet', /\b(dompet|dompetnya|wallet|rekening|akun)\b/],
  ['tanggal', /\b(tanggal|tgl)\b/],
  ['nominal', /\b(nominal|nominalnya|jumlah|jumlahnya|uang|harga|total|totalnya)\b/],
]
const TX_VERB = new Set(['hapus', 'buang', 'ubah', 'ganti', 'koreksi', 'edit'])

function txCommandSpec(raw) {
  const n = ' ' + words(raw).join(' ') + ' '
  const verb = /\b(hapus|buang)\b/.test(n) ? 'hapus' : /\b(ubah|ganti|koreksi|edit)\b/.test(n) ? 'ubah' : null
  if (!verb) return null

  const split = /\b(jadi|menjadi|ke)\b/i.exec(raw)
  const before = verb === 'ubah' && split ? raw.slice(0, split.index) : raw
  const value = split ? raw.slice(split.index + split[0].length).trim() : ''
  let field = null
  if (verb === 'ubah') {
    if (!split) return null
    field = TX_FIELD.find(([, re]) => re.test(before))?.[0] ?? null
    /* Tanpa kata bidang, hanya kalimat yang nilainya nominal yang dianggap
       perintah transaksi ("ubah kopi jadi 30 ribu"). "Ganti bahasa jadi
       Inggris" tidak ikut direbut. */
    if (!field) {
      if (findAmount(tokenize(value)) == null) return null
      field = 'nominal'
    }
  }

  const toks = words(before)
  const latest = toks.some((t) => TX_LATEST.has(t))
  const target = toks
    .filter((t) => !TX_CMD_DROP.has(t) && !TX_LATEST.has(t) && !TX_FIELD_WORD.has(t) && !TX_VERB.has(t))
    .join(' ')
  return { verb, field, target, latest, value }
}

const txNewest = (a, b) => String(b.occurred_on).localeCompare(String(a.occurred_on))
  || String(b.created_at ?? '').localeCompare(String(a.created_at ?? ''))

function txDesc(t, data) {
  const cat = data.categories.find((c) => c.id === t.category_id)?.name
  const acc = data.accounts.find((a) => a.id === t.account_id)?.name
  const what = t.note || cat || (t.kind === 'pemasukan' ? 'Pemasukan' : t.kind === 'transfer' ? 'Transfer' : 'Pengeluaran')
  return `${what} · ${rp(t.amount)} · ${dayLabel(t.occurred_on)}${acc ? ` · ${acc}` : ''}`
}

/* Transaksi yang cocok dengan kata kunci/frasa tanggal perintah. Pencocokan
   memakai `searchTxs` yang sama dengan panel Cari. */
function txMatches(spec, data, today) {
  const rows = [...data.txs].sort(txNewest)
  if (!spec.target) return rows
  const res = searchTxs(searchWithAmounts(spec.target), {
    txs: rows,
    accName: Object.fromEntries(data.accounts.map((a) => [a.id, a.name])),
    catName: Object.fromEntries(data.categories.map((c) => [c.id, c.name])),
    today,
  })
  return (res?.list ?? []).filter((t) => t.id)
}

/* Satu transaksi, atau daftar bila belum spesifik. */
function txTarget(spec, data, today) {
  const rows = txMatches(spec, data, today)
  if (spec.latest) return rows[0] ?? null
  if (rows.length === 1) return rows[0]
  return rows.length ? { list: rows } : null
}

function editAnswer(tx, patch, data) {
  const next = { ...tx, ...patch }
  return {
    kind: 'editTx',
    title: 'Ubah transaksi',
    value: rp(next.amount),
    detail: `${txDesc(next, data)} · periksa lalu simpan`,
    speak: `Ubah transaksi menjadi ${say(next.amount)}`,
    tx: next,
  }
}

function deleteAnswer(tx, data) {
  return {
    kind: 'deleteTx',
    title: 'Hapus transaksi?',
    value: rp(tx.amount),
    detail: txDesc(tx, data),
    speak: `Hapus ${tx.note || 'transaksi'} ${say(tx.amount)}?`,
    tx,
    options: [
      { id: 'hapus', label: 'Hapus' },
      { id: 'batal', label: 'Batal' },
    ],
  }
}

function txPickAnswer(rows, data) {
  return {
    kind: 'txPick',
    title: 'Hapus transaksi',
    value: 'Maksudnya?',
    detail: `${rows.length} transaksi cocok. Pilih satu.`,
    speak: 'Pilih transaksi yang dimaksud',
    options: rows.slice(0, 3).map((t) => ({ id: t.id, label: txDesc(t, data), answer: deleteAnswer(t, data) })),
  }
}

/* Perubahan satu field. Hasil: `{ patch }`, `{ options }` (nama ambigu),
   atau `{ error }` (nilai belum jelas). */
function editPatch(field, value, tx, data, today) {
  if (field === 'catatan') {
    const note = String(value ?? '').replace(/^["'“”]+|["'“”]+$/g, '').trim()
    return note ? { patch: { note } } : { error: 'Catatan belum jelas.' }
  }
  if (field === 'nominal') {
    const amount = findAmount(tokenize(value))?.value
    return amount != null ? { patch: { amount } } : { error: 'Nominal belum jelas.' }
  }
  if (field === 'tanggal') {
    const hit = findDatePhrase(words(value), today)
    const day = hit ? dayFromSpec(hit.spec, today) : null
    return day ? { patch: { occurred_on: day } } : { error: 'Tanggal belum jelas. Sebut satu hari.' }
  }

  const kategori = field === 'kategori'
  const pool = kategori ? data.categories.filter((c) => !c.sistem) : data.accounts
  const exact = fullMatches(value, pool)
  if (exact.length === 1) {
    return { patch: kategori ? { category_id: exact[0].id } : { account_id: exact[0].id } }
  }
  const cands = exact.length > 1 ? exact : nearCandidates(value, pool)
  if (!cands.length) return { error: kategori ? 'Kategori tidak ketemu.' : 'Dompet tidak ketemu.' }
  return {
    options: cands.slice(0, 3).map((it) => ({
      id: it.id,
      kind: kategori ? 'category' : 'account',
      label: it.name,
      answer: editAnswer(tx, kategori ? { category_id: it.id } : { account_id: it.id }, data),
    })),
  }
}

function txCommand(raw, data, today) {
  const spec = txCommandSpec(raw)
  if (!spec) return null

  const title = spec.verb === 'hapus' ? 'Hapus transaksi' : 'Ubah transaksi'
  if (!spec.target && !spec.latest) {
    return {
      title,
      value: 'Sebutkan transaksinya',
      detail: `Contoh: "${spec.verb === 'hapus' ? 'hapus' : 'ubah nominal'} transaksi kopi terakhir${spec.verb === 'hapus' ? '' : ' jadi 30 ribu'}".`,
      speak: spec.verb === 'hapus' ? 'Transaksi mana yang mau dihapus?' : 'Transaksi mana yang mau diubah?',
    }
  }

  const found = txTarget(spec, data, today)
  if (!found) {
    return {
      title,
      value: 'Tidak ketemu',
      detail: `Tidak ada transaksi cocok "${spec.target}".`,
      speak: 'Transaksi tidak ketemu',
    }
  }
  if (found.list) {
    if (spec.verb === 'hapus') return txPickAnswer(found.list, data)
    return {
      title: 'Transaksi belum spesifik',
      value: `${found.list.length} cocok`,
      detail: `Sebutkan nominal, tanggal, atau "terakhir". Contoh: "ubah nominal ${spec.target} terakhir jadi 30 ribu".`,
      speak: `Ada ${found.list.length} transaksi cocok. Sebutkan lebih spesifik.`,
    }
  }

  if (spec.verb === 'hapus') return deleteAnswer(found, data)
  const res = editPatch(spec.field, spec.value, found, data, today)
  if (res.patch) return editAnswer(found, res.patch, data)
  if (res.options) return clarify(spec.field === 'kategori' ? 'Kategori transaksi' : 'Dompet transaksi', spec.value, res.options)
  return { title, value: 'Belum jelas', detail: res.error, speak: res.error }
}

/* ---- kekayaan & investasi ---- */
const WORD_ASSET = /(^| )(investasi|saham|emas|deposito|reksadana|reksa dana|crypto|kripto)( |$)/

function wealthAnswer(n, data) {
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

function debtAnswer(raw, n, data, today) {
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
function goalAnswer(n, data) {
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
function recurringAnswer(n, data) {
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

/* Saran pertanyaan lanjutan di kartu jawaban. Tiap `text` adalah kalimat utuh yang dijawab
   `askVoice` (dijaga `tests/test-voice-ask.mjs`), jadi mengetuk chip selalu menghasilkan jawaban,
   bukan pencarian kosong. `type` = `answer.follow.type`; tanpa itu dipakai saran umum. */
const CHIP_COMPARE = { label: 'Bandingkan bulan lalu', text: 'pengeluaran bulan ini dibanding bulan lalu' }
const CHIP_CATEGORY = { label: 'Kategori terbesar', text: 'kategori terbesar bulan ini' }
const CHIP_TX = { label: 'Transaksi terbesar', text: 'transaksi terbesar bulan ini' }
const CHIP_WEALTH = { label: 'Total kekayaan', text: 'total kekayaan' }
const FOLLOW_CHIPS = {
  compare: [CHIP_CATEGORY, CHIP_TX, CHIP_WEALTH],
  category: [CHIP_COMPARE, { label: 'Bulan lalu', text: 'kategori terbesar bulan lalu' }, CHIP_TX],
  balance: [CHIP_COMPARE, CHIP_CATEGORY, CHIP_WEALTH],
  expense: [CHIP_COMPARE, CHIP_CATEGORY],
  budget: [CHIP_CATEGORY, CHIP_COMPARE],
  tx: [{ label: 'Transaksi terakhir', text: 'transaksi terakhir' }, CHIP_CATEGORY],
}
const DEFAULT_CHIPS = [CHIP_COMPARE, CHIP_CATEGORY, { label: 'Total saldo', text: 'berapa total saldo' }]

export function followChips(type) {
  return FOLLOW_CHIPS[type] ?? DEFAULT_CHIPS
}

const Q_MAX = /(terbesar|tertinggi|termahal|paling besar|paling tinggi|paling mahal|paling banyak|terbanyak|top)/
const Q_MIN = /(terkecil|terendah|termurah|paling kecil|paling rendah|paling sedikit|tersedikit)/
const Q_AVG = /(rata|rata-rata)/
const Q_COUNT = /(berapa (banyak|kali|jumlah)|jumlahnya|banyaknya|\bjumlah\b)/
const Q_SUM = /(total|totalnya|semua|seluruh|keseluruhan)/
const Q_WALLET = /(wallet|dompet|rekening|akun)/
const Q_CATEGORY = /(kategori|kategorinya)/
const Q_TX = /(transaksi|pengeluaran|pemasukan|pendapatan|belanja|jajan|spending|income)/

/* Pertanyaan yang tidak cocok dengan satu pun bentuk di atas diurai menjadi
   domain + ukuran + saringan, lalu dieksekusi satu kali. Menambah dukungan
   berarti menambah kata di tabel ini, bukan menambah cabang kalimat. Hanya
   dipakai sebagai jalan terakhir sehingga jawaban lama tidak berubah. */
function freeQuery(raw, data, today) {
  const n = ' ' + words(raw).join(' ') + ' '
  /* Pertanyaan terbuka tidak dijawab dengan angka yang tidak ditanya. */
  if (/(kenapa|mengapa|gimana|bagaimana|saran|prediksi|menurut|sebaiknya)/.test(n)) return null

  if (Q_WALLET.test(n) && !Q_TX.test(n) && !Q_CATEGORY.test(n)) {
    const ranked = balanceRank(n, data.accounts)
    if (ranked) return ranked
    if (!Q_COUNT.test(n)) return null
    return {
      title: 'Jumlah wallet',
      value: `${data.accounts.length} wallet`,
      detail: data.accounts.slice(0, 4).map((a) => a.name).join(', '),
      speak: `Ada ${data.accounts.length} wallet`,
      follow: { type: 'balance' },
    }
  }

  if (!Q_TX.test(n)) return null

  const income = /(pemasukan|pendapatan|income)/.test(n)
  const expense = /(pengeluaran|belanja|jajan|spending|keluar)/.test(n)
  const kind = income && expense ? null : income ? 'pemasukan' : expense ? 'pengeluaran' : null
  const period = periodFor(raw, data, today)
  const span = period.test ? period : { test: data.cycle.inCycle, label: data.cycle.label, phrase: 'bulan ini' }

  const wallets = fullMatches(raw, data.accounts)
  const cats = fullMatches(raw, data.categories.filter((c) => !c.sistem))
  if (wallets.length > 1 || cats.length > 1) return null

  const metric = Q_AVG.test(n) ? 'rata' : Q_COUNT.test(n) ? 'jumlah' : Q_MAX.test(n) ? 'terbesar' : Q_MIN.test(n) ? 'terkecil' : Q_SUM.test(n) ? 'total' : null
  if (!metric && !kind && !period.test) return null

  let rows = data.txs.filter((t) => span.test(t.occurred_on))
  if (kind) rows = rows.filter((t) => t.kind === kind)
  if (wallets.length === 1) rows = rows.filter((t) => t.account_id === wallets[0].id || t.to_account_id === wallets[0].id)
  if (cats.length === 1) rows = rows.filter((t) => t.category_id === cats[0].id)

  const noun = kind === 'pemasukan' ? 'Pemasukan' : kind === 'pengeluaran' ? 'Pengeluaran' : 'Transaksi'
  const label = span.phrase ?? span.label
  const follow = { type: 'expense', kind: kind ?? 'pengeluaran' }
  const total = rows.reduce((s, t) => s + (Number(t.amount) || 0), 0)

  if (!rows.length) {
    return {
      title: `${noun} ${label}`,
      value: 'Tidak ada',
      detail: `Tidak ada ${noun.toLowerCase()} · ${span.label}`,
      speak: `Tidak ada ${noun.toLowerCase()} ${label}`,
      follow,
    }
  }
  if (metric === 'jumlah') {
    return {
      title: `Jumlah ${noun.toLowerCase()}`,
      value: `${rows.length} transaksi`,
      detail: span.label,
      speak: `Ada ${rows.length} ${noun.toLowerCase()} ${label}`,
      follow,
    }
  }
  if (metric === 'rata') {
    return {
      title: `Rata-rata ${noun.toLowerCase()}`,
      value: rp(total / rows.length),
      detail: `${rows.length} transaksi · ${span.label}`,
      speak: `Rata-rata ${noun.toLowerCase()} ${say(total / rows.length)} dari ${rows.length} transaksi`,
      follow,
    }
  }
  if (metric === 'terbesar' || metric === 'terkecil') {
    const by = [...rows].sort((a, b) => (Number(b.amount) || 0) - (Number(a.amount) || 0))
    const t = metric === 'terbesar' ? by[0] : by[by.length - 1]
    const acc = data.accounts.find((a) => a.id === t.account_id)?.name
    const cat = data.categories.find((c) => c.id === t.category_id)?.name
    const what = t.note || cat || (t.kind === 'pemasukan' ? 'Pemasukan' : t.kind === 'transfer' ? 'Transfer' : 'Pengeluaran')
    return {
      title: `${noun} ${metric === 'terbesar' ? 'terbesar' : 'terkecil'}`,
      value: rp(t.amount),
      detail: `${what} · ${dayLabel(t.occurred_on)}${acc ? ` · ${acc}` : ''} · ${span.label}`,
      speak: `${noun} ${metric === 'terbesar' ? 'terbesar' : 'terkecil'} ${what}, ${say(t.amount)}, ${dayLabel(t.occurred_on)}`,
      follow: { type: 'tx', kind, query: null, metric: metric === 'terbesar' ? 'largest' : 'smallest', period: span.phrase },
    }
  }
  return {
    title: `${noun} ${label}`,
    value: rp(total),
    detail: `${rows.length} transaksi · ${span.label}`,
    speak: `${noun} ${label} ${say(total)} dari ${rows.length} transaksi`,
    follow,
  }
}

/**
 * Ucapan → jawaban ringkas, `{ kind: 'clarify', … }`,
 * `{ kind: 'newCategory' | 'newWallet' | 'newBudget', … }`,
 * atau null bila bukan pertanyaan/perintah buat yang dikenal.
 * Perintah buat membuka form (bukan pencarian mentah atas ucapan).
 * `ctx`: { accounts, categories, txs, budgets, payday, debts, goals, recurring,
 *          investments, trades, gtx, balances }
 * `now` hanya dipakai untuk menentukan siklus berjalan.
 * `prev` = `answer.follow` jawaban sebelumnya, untuk pertanyaan lanjutan.
 */
export function askVoice(text, ctx = {}, now = new Date(), prev = null) {
  /* "transaksiku", "terbesarku", "ke bulan lalu", "transaksih": ejaan lisan dirapikan dulu supaya tidak
     dibaca sebagai kata kunci. Kata milik pengguna (wallet, kategori, catatan) tidak pernah diubah. */
  const keep = new Set()
  for (const x of [...(ctx.accounts ?? []), ...(ctx.categories ?? [])]) for (const w of words(x.name)) keep.add(w)
  for (const t of ctx.txs ?? []) for (const w of words(t.note)) keep.add(w)
  const fixed = normalizeAsk(text, { keep })
  const a = answerVoice(fixed, ctx, now, prev)
  return a && fixed && fixed !== String(text ?? '').trim() ? { ...a, understood: a.understood ?? fixed } : a
}

function answerVoice(raw, ctx, now, prev) {
  if (!raw) return null
  const low = lower(raw)

  const makeCat = NEW_CATEGORY.exec(low)
  if (makeCat) {
    const parsed = parseCategoryName(makeCat[1])
    if (parsed) {
      const kindLabel = parsed.kind === 'pemasukan' ? 'pemasukan' : 'pengeluaran'
      return {
        kind: 'newCategory',
        title: 'Kategori baru',
        value: parsed.name,
        detail: `Jenis: ${kindLabel}`,
        speak: `Buat kategori ${kindLabel} ${parsed.name}`,
        name: parsed.name,
        categoryKind: parsed.kind,
      }
    }
  }

  const makeWallet = NEW_WALLET.exec(low)
  if (makeWallet) {
    const parsed = parseWalletName(makeWallet[1])
    if (parsed) {
      return {
        kind: 'newWallet',
        title: 'Wallet baru',
        value: parsed.name,
        detail: parsed.kind ? `Jenis: ${WALLET_KIND[parsed.kind] ?? parsed.kind}` : 'Buka formulir wallet dengan nama ini?',
        speak: `Buat wallet ${parsed.name}`,
        name: parsed.name,
        walletKind: parsed.kind,
      }
    }
  }

  const makeBudget = NEW_BUDGET.exec(low)
  if (makeBudget) {
    const parsed = parseBudgetSpec(makeBudget[1])
    if (parsed) {
      return {
        kind: 'newBudget',
        title: 'Anggaran baru',
        value: parsed.amount != null ? `${parsed.name} · ${rp(parsed.amount)}` : parsed.name,
        detail: 'Buka formulir anggaran dengan isian ini?',
        speak: parsed.amount != null
          ? `Anggaran ${parsed.name} ${say(parsed.amount)}`
          : `Buat anggaran ${parsed.name}`,
        name: parsed.name,
        amount: parsed.amount,
      }
    }
  }

  if (COMMAND.test(low)) return null
  const n = ' ' + words(raw).join(' ') + ' '
  if (!n.trim()) return null

  const today = now instanceof Date && !Number.isNaN(now.getTime())
    ? now.toLocaleDateString('en-CA')
    : new Date().toLocaleDateString('en-CA')
  if (prev) {
    const synth = followText(prev, followSpec(raw, today))
    if (synth) {
      /* Kalimat lanjutan dijawab sebagai kalimat utuhnya; tampilkan kalimat utuh itu supaya jelas yang dimaksud. */
      const a = askVoice(synth, ctx, now, null)
      return a ? { ...a, understood: synth } : a
    }
  }
  const cycle = cycleFor(ctx.payday, now)
  const data = {
    accounts: (ctx.accounts ?? []).filter((a) => !a.archived_at),
    categories: ctx.categories ?? [],
    txs: ctx.txs ?? [],
    budgets: ctx.budgets ?? [],
    debts: ctx.debts ?? [],
    goals: ctx.goals ?? [],
    recurring: ctx.recurring ?? [],
    investments: ctx.investments ?? [],
    trades: ctx.trades ?? [],
    gtx: ctx.gtx ?? [],
    balances: ctx.balances ?? {},
    payday: ctx.payday,
    cycle,
  }

  const command = txCommand(raw, data, today)
  if (command) return command

  const incomeWord = /(pemasukan|pendapatan|income)/.test(n)
  const expenseWord = /(pengeluaran|belanja|spending)/.test(n)
  if (/(tren|trend|per bulan|tiap bulan|bulanan)/.test(n) && (incomeWord || expenseWord) && !(incomeWord && expenseWord))
    return trendAnswer(raw, n, data, today)
  if (incomeWord && expenseWord) return flowAnswer(raw, n, data, today)
  if (/banding/.test(n) && /(bulan|siklus)/.test(n)) return compareAnswer(data)
  if (/(anggaran|budget)/.test(n)) return budgetAnswer(raw, data)
  /* "Aku boros nggak" dijawab vonis yang sama dengan panel Saran, bukan daftar angka. */
  if (/(^| )(boros|hemat|pemborosan)( |$)/.test(n)
      || /(keuangan|finansial)(ku|mu|nya)?( |$).*(aman|sehat|gimana|bagaimana)/.test(n)) {
    const st = buildStatus({
      txs: data.txs,
      budgets: data.budgets,
      categories: data.categories,
      balances: data.balances,
      cycle: data.cycle,
      paydayDay: data.payday,
    }, now)
    if (st) {
      const detail = [st.body, st.detail].filter(Boolean).join(' ')
      return {
        title: 'Kondisi keuangan',
        value: st.title,
        detail,
        speak: `${st.title}. ${detail}`,
        follow: { type: 'insight' },
      }
    }
  }
  if (/(^| )saldo( |$)/.test(n)) return balanceAnswer(raw, n, data)
  if (/(^| )(kekayaan|net worth|networth|aset|kaya)( |$)/.test(n)) return wealthAnswer(n, data)
  if (WORD_ASSET.test(n) && /(nilai|total|berapa|untung|rugi|aset|kekayaan)/.test(n))
    return wealthAnswer(n, data)
  const debt = debtAnswer(raw, n, data, today)
  if (debt) return debt
  const goal = goalAnswer(n, data)
  if (goal) return goal
  const recurring = recurringAnswer(n, data)
  if (recurring) return recurring
  /* Rata-rata sebelum txAnswer: "rata" bukan kata kunci catatan. */
  if (Q_AVG.test(n) && Q_TX.test(n)) {
    const avg = freeQuery(raw, data, today)
    if (avg) return avg
  }
  const tx = txAnswer(raw, n, data, today)
  if (tx) return tx
  const wallet = walletBreakdown(raw, n, data, today)
  if (wallet) return wallet
  const cat = categoryBreakdown(raw, n, data, today)
  if (cat) return cat
  if (/(kategori|pengeluaran|belanja)/.test(n) && /(terbesar|paling besar|paling banyak|tertinggi)/.test(n))
    return largestAnswer(raw, n, data, today)
  if (/(pengeluaran|belanja|pemasukan|pendapatan|income)/.test(n) && /(berapa|total|jumlah)/.test(n))
    return expenseAnswer(raw, n, data, today)
  return freeQuery(raw, data, today)
}
