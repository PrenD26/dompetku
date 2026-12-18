/* Pertanyaan suara: mencari dan menyebut transaksi. */

import { cleanSearchSpeech, findDatePhrase, parseDateQuery } from '../finance/cariTanggal.js'
import { searchTxs } from '../finance/cariHasil.js'
import { nearWords } from './voiceBunyi.js'
import { dayLabel, rp, say, vocabOf, words } from './voiceDasar.js'
import { periodFor } from './voicePeriode.js'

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
/* Pertanyaan tentang transaksi (bukan kategori/anggaran/saldo): jumlah, total,
   terbesar, atau terakhir — dengan kata kunci, jenis, dan periode. */
export function txAnswer(raw, n, data, today, opts = {}) {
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
