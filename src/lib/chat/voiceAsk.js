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
   menebak ulang. Semua niat di sini hanya MEMBACA data — tidak ada yang disimpan. */

import { cycleFor } from '../finance/budget.js'
import { findAmount, tokenize } from './voiceCapture.js'
import { fullMatches, nearCandidates, sameWord } from './voicePick.js'

const nf = new Intl.NumberFormat('id-ID')
const rp = (n) => 'Rp\u00A0' + nf.format(Math.round(Number(n) || 0))
/* Angka tanpa "Rp" supaya dibaca wajar oleh TTS ("2.500.000 rupiah"). */
const say = (n) => nf.format(Math.round(Number(n) || 0)) + ' rupiah'

const words = (s) => String(s ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
const lower = (s) => String(s ?? '').toLowerCase()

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
  }
}

function balanceAnswer(text, n, { accounts }) {
  const total = /(semua|total|seluruh|keseluruhan)/.test(n)
  const named = total ? [] : fullMatches(text, accounts)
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
      }
    }
  }

  const value = accounts.reduce((s, a) => s + (Number(a.balance) || 0), 0)
  return {
    title: 'Total saldo',
    value: rp(value),
    detail: `${accounts.length} dompet`,
    speak: `Total saldo ${say(value)}`,
  }
}

function largestAnswer(n, { txs, categories, payday, cycle }) {
  const period = /(bulan lalu|siklus lalu)/.test(n) ? prevCycle(payday, cycle) : cycle
  const inPeriod = txs.filter((t) => t.kind === 'pengeluaran' && period.inCycle(t.occurred_on))
  const total = inPeriod.reduce((s, t) => s + Number(t.amount), 0)
  if (!total) {
    return {
      title: 'Kategori terbesar',
      value: 'Belum ada',
      detail: `Belum ada pengeluaran · ${period.label}`,
      speak: 'Belum ada pengeluaran',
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
    speak: `Kategori terbesar ${name}, ${say(amount)}, ${share} persen dari pengeluaran`,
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
    }
  }
  return {
    title: `Sisa anggaran ${cat.name}`,
    value: rp(left),
    detail: `${rp(used)} dari ${rp(limit)} · ${cycle.label}`,
    speak: `Sisa anggaran ${cat.name} ${say(left)}`,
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
  const pool = data.categories.filter((c) => c.kind === 'pengeluaran' && !c.archived_at)
  const cands = categoryCandidates(text, pool)
  if (!cands.length) return null
  if (cands.length === 1) return budgetFor(cands[0], data)
  const tw = words(text)
  const heard = tw.find((t) => cands.some((c) => words(c.name).some((w) => sameWord(w, t)))) ?? tw.join(' ')
  return clarify('Anggaran kategori', heard, cands.slice(0, 3).map((c) => categoryOption(c, data)))
}

function expenseAnswer(n, { txs, payday, cycle }) {
  const past = /(bulan lalu|siklus lalu)/.test(n)
  const period = past ? prevCycle(payday, cycle) : cycle
  const { total, count } = spendIn(txs, period)
  const label = past ? 'bulan lalu' : 'bulan ini'
  return {
    title: `Pengeluaran ${label}`,
    value: rp(total),
    detail: `${count} transaksi · ${period.label}`,
    speak: `Pengeluaran ${label} ${say(total)} dari ${count} transaksi`,
  }
}

/**
 * Ucapan → jawaban ringkas, `{ kind: 'clarify', … }`,
 * `{ kind: 'newCategory' | 'newWallet' | 'newBudget', … }`,
 * atau null bila bukan pertanyaan/perintah buat yang dikenal.
 * Perintah buat membuka form (bukan pencarian mentah atas ucapan).
 * `ctx`: { accounts, categories, txs, budgets, payday }
 * `now` hanya dipakai untuk menentukan siklus berjalan.
 */
export function askVoice(text, ctx = {}, now = new Date()) {
  const raw = String(text ?? '').trim()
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

  const cycle = cycleFor(ctx.payday, now)
  const data = {
    accounts: (ctx.accounts ?? []).filter((a) => !a.archived_at),
    categories: ctx.categories ?? [],
    txs: ctx.txs ?? [],
    budgets: ctx.budgets ?? [],
    payday: ctx.payday,
    cycle,
  }

  if (/banding/.test(n) && /(bulan|siklus)/.test(n)) return compareAnswer(data)
  if (/(anggaran|budget)/.test(n)) return budgetAnswer(raw, data)
  if (/(kategori|pengeluaran|belanja)/.test(n) && /(terbesar|paling besar|paling banyak|tertinggi)/.test(n))
    return largestAnswer(n, data)
  if (/(^| )saldo( |$)/.test(n)) return balanceAnswer(raw, n, data)
  if (/(pengeluaran|belanja)/.test(n) && /(berapa|total|jumlah)/.test(n)) return expenseAnswer(n, data)
  return null
}
