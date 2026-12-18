/* Impor PDF: membentuk baris transaksi dari sel (pasangan baris, tanda nominal, nomor referensi, kantong). */

import { isRefWord, roleOfCell } from './pdfTeks.js'
import { norm, parseAmount } from './nilai.js'

export const MAX_DESC_GAP = 45
/* Sel satu baris → nominal, keterangan, dan jenis menurut peran kolomnya.
   Sel tanpa peran yang berisi angka uang tetap dianggap nominal. */
export function readCells(cells, dateCell, bounds) {
  const nums = []
  const notes = []
  const kinds = []
  for (const c of cells) {
    if (c === dateCell) continue
    if (/^[-–—]$/.test(c.text)) continue
    const role = bounds ? roleOfCell(bounds, c) : null
    const v = parseAmount(c.text)
    if ((role === 'debit' || role === 'credit' || role === 'amount' || role === 'balance') && v != null) {
      nums.push({ role, cell: c, value: v })
      continue
    }
    if (role === 'kind') { kinds.push(c.text); continue }
    if (role === 'note' || role === 'wallet' || role === 'category') {
      notes.push({ text: c.text, x: c.x, y: c.y })
      continue
    }
    if (v != null && /\d[.,]\d{3}/.test(c.text)) {
      nums.push({ role: null, cell: c, value: v })
      continue
    }
    notes.push({ text: c.text, x: c.x, y: c.y })
  }
  return { nums, notes, kinds }
}
/* Beberapa bank (blu by BCA Digital) menaruh nominal di tengah-tengah tinggi
   baris, sedangkan tanggal di baris teks paling atas. Selisih tingginya cukup
   untuk membuat keduanya terbaca sebagai dua baris: satu bertanggal tanpa
   nominal, satu bernominal tanpa tanggal. Pasangan terdekat (paling jauh
   MAX_PAIR_GAP) digabung menjadi satu jangkar transaksi. Yang tidak punya
   pasangan kembali menjadi teks lepas seperti sebelumnya. */
const MAX_PAIR_GAP = 20
export function pairSplitRows(dateOnly, numOnly, anchors, loose) {
  const pairs = []
  for (let i = 0; i < dateOnly.length; i++) {
    for (let j = 0; j < numOnly.length; j++) {
      const d = Math.abs(dateOnly[i].y - numOnly[j].y)
      if (d <= MAX_PAIR_GAP) pairs.push({ d, i, j })
    }
  }
  pairs.sort((a, b) => a.d - b.d)
  const usedD = new Set()
  const usedN = new Set()
  for (const { i, j } of pairs) {
    if (usedD.has(i) || usedN.has(j)) continue
    usedD.add(i)
    usedN.add(j)
    const a = dateOnly[i]
    const n = numOnly[j]
    anchors.push({
      date: a.date, dateCell: a.dateCell, pocket: a.pocket, bounds: a.bounds,
      cells: [...a.cells, ...n.cells],
      nums: n.nums,
      notes: [...a.notes, ...n.notes],
      kinds: [...a.kinds, ...n.kinds],
      text: `${a.text} ${n.text}`,
      y: (a.y + n.y) / 2,
      at: Math.min(a.at, n.at),
    })
  }
  anchors.sort((x, y) => x.at - y.at) // urutan baca dokumen, penting untuk rantai saldo
  dateOnly.forEach((a, i) => { if (!usedD.has(i) && a.notes.length) loose.push({ notes: a.notes, y: a.y }) })
  numOnly.forEach((n, j) => { if (!usedN.has(j) && n.notes.length) loose.push({ notes: n.notes, y: n.y }) })
}
/* Kolom nominal tunggal yang hanya menandai pengeluaran ("- 25.900,00") dan
   menulis pemasukan tanpa tanda ("2.200.000,00", hanya diberi warna hijau).
   Arah baris tanpa tanda dipastikan dari bukti terkuat lebih dulu:
   1. Saldo berjalan: selisih dengan saldo baris sebelumnya (statement urut
      naik) atau sesudahnya (urut turun) sama dengan +nominal atau −nominal.
   2. Konvensi tabel: ada baris bertanda minus dan tidak ada yang bertanda
      plus, berarti baris tanpa tanda adalah pemasukan (kecuali jenisnya sudah
      jelas dari teks). */
export function settleUnsignedKinds(rows, signs, fallback = null) {
  const dirOf = (cur, other) => {
    if (!other || cur.saldo == null || other.saldo == null) return 0
    if (cur.wallet_name && other.wallet_name && norm(cur.wallet_name) !== norm(other.wallet_name)) return 0
    const d = cur.saldo - other.saldo
    if (Math.abs(d - cur.amount) <= 1) return 1
    if (Math.abs(d + cur.amount) <= 1) return -1
    return 0
  }
  const minusOnly = signs.minus > 0 && signs.plus === 0
  return rows.map((r, i) => {
    if (!r._unsigned || r.kind === 'transfer') return r
    const ev = [dirOf(r, rows[i - 1]), dirOf(r, rows[i + 1])].filter(Boolean)
    const up = ev.includes(1)
    const down = ev.includes(-1)
    if (up !== down) return { ...r, kind: up ? 'pemasukan' : 'pengeluaran', kindGuessed: false }
    if (minusOnly && !r._textKind) return { ...r, kind: 'pemasukan' }
    if (fallback && !r._textKind) return { ...r, kind: fallback }
    return r
  })
}
export const idrCents = (cents) => {
  const [i, f] = (Math.abs(cents) / 100).toFixed(2).split('.')
  return `Rp${i.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${f}`
}
/* Kode referensi pertama di keterangan ("4004E931792641885691"). Pemindahan saldo antar kantong ditulis dua
   kali, di kantong asal dan kantong tujuan, dengan kode yang sama: itulah yang memasangkan keduanya. */
export function refOf(detail) {
  const word = String(detail ?? '').split(/\s+/)
    .map((w) => w.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, ''))
    .find((w) => isRefWord(w))
  return word || null
}
/* Ringkasan per kantong (saldo awal/akhir, total masuk/keluar) dari baris "Saldo Sebelumnya … Total Pemasukan …"
   di bawah judul tiap kantong, lalu dicocokkan dengan jumlah baris kantong itu (dalam sen, termasuk transaksi
   di bawah Rp1 yang tidak diimpor). `valid` false bila totalnya tidak sama. */
export function buildKantong(sums, rows, skipped) {
  const out = []
  for (const [name, s] of sums) {
    if (s.akhir == null) continue
    let masuk = 0
    let keluar = 0
    let n = 0
    for (const r of rows) {
      if (r.pocket !== name) continue
      n++
      if (r.kind === 'pemasukan') masuk += r._cents
      else if (r.kind === 'pengeluaran') keluar += r._cents
    }
    for (const x of skipped) {
      if (x.pocket !== name) continue
      if (x.kind === 'pemasukan') masuk += x.cents
      else if (x.kind === 'pengeluaran') keluar += x.cents
    }
    const cocok = (key, cents) => s[key] == null || Math.abs(cents - Math.abs(s[key])) <= 1
    out.push({
      name,
      awal: s.awal == null ? null : Math.round(s.awal / 100),
      akhir: Math.round(s.akhir / 100),
      masuk: Math.round((s.masuk == null ? masuk : Math.abs(s.masuk)) / 100),
      keluar: Math.round((s.keluar == null ? keluar : Math.abs(s.keluar)) / 100),
      baris: n,
      tanggal: null,
      valid: cocok('masuk', masuk) && cocok('keluar', keluar),
    })
  }
  return out
}
