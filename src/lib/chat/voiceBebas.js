/* Pertanyaan suara: pertanyaan bebas (terbesar, terkecil, rata-rata, jumlah, total) atas transaksi. */

import { fullMatches } from './voicePick.js'
import { dayLabel, rp, say, words } from './voiceDasar.js'
import { balanceRank } from './voiceSaldo.js'
import { periodFor } from './voicePeriode.js'

const Q_MAX = /(terbesar|tertinggi|termahal|paling besar|paling tinggi|paling mahal|paling banyak|terbanyak|top)/
const Q_MIN = /(terkecil|terendah|termurah|paling kecil|paling rendah|paling sedikit|tersedikit)/
export const Q_AVG = /(rata|rata-rata)/
const Q_COUNT = /(berapa (banyak|kali|jumlah)|jumlahnya|banyaknya|\bjumlah\b)/
const Q_SUM = /(total|totalnya|semua|seluruh|keseluruhan)/
const Q_WALLET = /(wallet|dompet|rekening|akun)/
const Q_CATEGORY = /(kategori|kategorinya)/
export const Q_TX = /(transaksi|pengeluaran|pemasukan|pendapatan|belanja|jajan|spending|income)/
/* Pertanyaan yang tidak cocok dengan satu pun bentuk di atas diurai menjadi
   domain + ukuran + saringan, lalu dieksekusi satu kali. Menambah dukungan
   berarti menambah kata di tabel ini, bukan menambah cabang kalimat. Hanya
   dipakai sebagai jalan terakhir sehingga jawaban lama tidak berubah. */
export function freeQuery(raw, data, today) {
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
