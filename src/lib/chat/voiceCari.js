/* Jawaban suara untuk pencarian: "carikan transaksi kopi bulan ini" tidak langsung membuka panel
   Cari, tetapi menampilkan kartu ringkas (ucapan yang terdengar, filter yang dipahami, jumlah dan
   total, tiga hasil teratas). Panel Cari penuh dibuka lewat tombol "Lihat semua".

   Murni (tanpa React/DOM/jaringan): `node tests/test-voice-cari.mjs`. Pencocokan memakai
   `searchTxs` yang sama dengan panel Cari, jadi angkanya selalu sama.

   Mengembalikan null bila tidak ada kata kunci atau tidak ada hasil: pemanggil membuka panel Cari
   seperti biasa (panel itulah yang menampilkan keadaan kosong dan saran). */

import { findDatePhrase } from '../finance/cariTanggal.js'
import { parseAmountRange } from '../finance/cariNominal.js'
import { searchTxs } from '../finance/cariHasil.js'

const nf = new Intl.NumberFormat('id-ID')
const rp = (n) => 'Rp\u00A0' + nf.format(Math.round(Number(n) || 0))
/* Angka tanpa "Rp" supaya dibaca wajar oleh TTS ("168.000 rupiah"). */
const say = (n) => nf.format(Math.round(Number(n) || 0)) + ' rupiah'
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const dayShort = (ymd) => { const [, m, d] = String(ymd).split('-'); return `${Number(d)} ${MON[Number(m) - 1] ?? ''}`.trim() }

const ROWS = 3
const MAX_CHIPS = 4

/** Token yang ada di `before` tetapi tidak di `after`, urutan `before` dijaga. */
function gone(before, after) {
  const rest = [...after]
  return before.filter((t) => {
    const k = rest.indexOf(t)
    if (k < 0) return true
    rest.splice(k, 1)
    return false
  })
}

/** Chip filter yang dipahami dari ucapan: frasa tanggal, batas nominal, lalu tiap kata kunci. */
export function cariChips(query, today) {
  const raw = String(query ?? '').toLowerCase().trim().split(/\s+/).filter(Boolean).filter((t) => t !== 'rp')
  const hit = findDatePhrase(raw, today)
  const afterDate = hit ? [...raw.slice(0, hit.i), ...raw.slice(hit.i + hit.len)] : raw
  const amt = parseAmountRange(afterDate)
  const chips = []
  if (hit) chips.push(raw.slice(hit.i, hit.i + hit.len).join(' '))
  const range = gone(afterDate, amt.tokens).join(' ')
  if (range) chips.push(range)
  chips.push(...amt.tokens)
  return chips.slice(0, MAX_CHIPS)
}

/**
 * @param {string} query kata kunci hasil `parseVoice` (sudah tanpa kata perintah)
 * @param {object} ctx { txs, trades, investments, accName, catName, heard, today }
 */
export function cariAnswer(query, ctx = {}) {
  const today = ctx.today ?? new Date().toLocaleDateString('en-CA')
  const inv = Object.fromEntries((ctx.investments ?? []).map((i) => [i.id, i]))
  const res = searchTxs(query, { txs: ctx.txs, trades: ctx.trades, inv, accName: ctx.accName, catName: ctx.catName, today })
  if (!res || !res.count) return null

  const { count, masuk, keluar, list, similar } = res
  const catName = ctx.catName ?? {}
  const hasOut = keluar > 0
  const hasIn = masuk > 0
  const total = hasOut ? keluar : hasIn ? masuk : 0
  const label = hasOut ? 'total keluar' : 'total masuk'

  /* Terbesar dari baris yang dimuat (paling banyak 100 teratas): cukup untuk ringkasan. */
  const money = list.filter((x) => x.type === 'pengeluaran' || x.type === 'pemasukan')
  const top = money.reduce((a, x) => (!a || Number(x.amount) > Number(a.amount) ? x : a), null)
  const parts = []
  if (hasOut && hasIn) parts.push(`Masuk ${rp(masuk)}`)
  if (top && money.length > 1) parts.push(`Terbesar ${rp(top.amount)} · ${top.note || catName[top.category_id] || top.kind}, ${dayShort(top.occurred_on)}`)

  const noun = similar ? 'transaksi mirip' : 'transaksi'
  const said = `Ketemu ${count} ${noun}${total ? `, ${label} ${say(total)}` : ''}.`

  return {
    kind: 'cari',
    title: 'Avara AI · Hasil pencarian',
    heard: ctx.heard ? String(ctx.heard).trim() : '',
    query,
    chips: cariChips(query, today),
    caption: total ? `${count} ${noun} · ${label}` : `${count} ${noun} ditemukan`,
    value: total ? rp(total) : `${count} transaksi`,
    detail: parts.join(' · '),
    speak: said,
    rows: list.slice(0, ROWS),
    more: Math.max(0, count - ROWS),
    actions: [
      { id: 'open', label: `Lihat semua ${count} di Cari`, primary: true },
      { id: 'again', label: 'Sebut lagi' },
    ],
  }
}
