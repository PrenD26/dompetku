/* Pencocokan pencarian transaksi.

   Dipakai panel Cari DAN kartu jawaban suara (`voiceCari`), supaya jumlah yang disebut asisten
   selalu sama dengan yang tampil di panel. Murni (tanpa React/DOM), bisa diuji lewat Node. */
import { parseDateQuery } from './cariTanggal.js'
import { parseAmountRange } from './cariNominal.js'
import { norm, words, similarWord } from './cari.js'
import { TYPE_LABEL } from './investasi.js'
import { namaBarang } from '../scan/isiStruk.js'

const MONTHS = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember']

/** Paling banyak baris yang dikembalikan di `list`; `count` tetap jumlah SEMUA yang cocok. */
export const MAX_SHOWN = 100

/**
 * @param {string} q kata kunci (boleh memuat frasa tanggal dan batas nominal)
 * @param {object} ctx { txs, trades, inv (id → investasi), accName, catName, filter, today }
 * @returns {null | { list, all, count, similar, top, masuk, keluar }} null bila tidak ada yang bisa dicari
 */
export function searchTxs(q, { txs = [], trades = [], inv = {}, accName = {}, catName = {}, filter = 'semua', today = new Date().toLocaleDateString('en-CA') } = {}) {
  /* Frasa tanggal ("tanggal 12", "kemarin", "bulan lalu") dibaca ARTINYA dan menyaring tanggal
     transaksi; kata sisanya dicocokkan seperti biasa. */
  const dated = parseDateQuery(q, today)
  const { test } = dated
  /* Batas nominal ("di atas 1 juta", "kurang dari 50 ribu") juga dibaca artinya. */
  const { tokens, test: inRange } = parseAmountRange(dated.tokens)
  if (!tokens.length && !test && !inRange) return null
  const items = [...txs.map((t) => ({ ...t, type: t.kind })), ...trades.map((t) => ({ ...t, type: 'investasi' }))]
  const hay = (x) => {
    const [y, m] = x.occurred_on.split('-')
    const parts = [x.occurred_on, MONTHS[Number(m) - 1], y, String(Number(x.amount)),
      new Intl.NumberFormat('id-ID').format(Number(x.amount)), accName[x.account_id], accName[x.to_account_id], x.kind]
    if (x.type === 'investasi') {
      const i = inv[x.investment_id]
      parts.push('investasi', i?.name, i?.venue, i?.provider, TYPE_LABEL[i?.type])
    } else parts.push(x.note, catName[x.category_id], namaBarang(x.isi_struk))
    return norm(parts.join(' '))
  }
  const byDate = (a, b) => b.occurred_on.localeCompare(a.occurred_on) || String(b.created_at).localeCompare(String(a.created_at))
  const pool = items.filter((x) => (filter === 'semua' || x.type === filter) && (!test || test(x.occurred_on)) && (!inRange || inRange(Number(x.amount)))).map((x) => [x, hay(x)])
  /* Total dihitung dari SEMUA yang cocok (bukan hanya 100 yang ditampilkan). Transfer dan investasi
     bukan pemasukan/pengeluaran, jadi tidak ikut. */
  const sum = (rows) => {
    let masuk = 0
    let keluar = 0
    for (const x of rows) {
      if (x.type === 'pemasukan') masuk += Number(x.amount)
      else if (x.type === 'pengeluaran') keluar += Number(x.amount)
    }
    return { masuk, keluar }
  }
  /* Nominal terbesar dari SEMUA yang cocok, bukan hanya 100 baris yang ditampilkan. */
  const top = (rows) => rows
    .filter((x) => x.type === 'pengeluaran' || x.type === 'pemasukan')
    .reduce((a, x) => (!a || Number(x.amount) > Number(a.amount) ? x : a), null)
  const exact = pool.filter(([, h]) => tokens.every((t) => h.includes(t))).map(([x]) => x)
  if (exact.length) return { list: exact.sort(byDate).slice(0, MAX_SHOWN), all: exact, count: exact.length, similar: false, top: top(exact), ...sum(exact) }
  const mirip = pool.filter(([, h]) => { const ws = words(h); return tokens.every((t) => h.includes(t) || similarWord(t, ws)) }).map(([x]) => x)
  return { list: mirip.sort(byDate).slice(0, MAX_SHOWN), all: mirip, count: mirip.length, similar: mirip.length > 0, top: top(mirip), ...sum(mirip) }
}
