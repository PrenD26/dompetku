/* Pertanyaan suara: perintah ubah/hapus transaksi (hanya menyiapkan aksi, tidak menyimpan). */

import { findDatePhrase } from '../finance/cariTanggal.js'
import { searchTxs } from '../finance/cariHasil.js'
import { dayFromSpec, findAmount, searchWithAmounts, tokenize } from './voiceCapture.js'
import { fullMatches, nearCandidates } from './voicePick.js'
import { clarify, dayLabel, rp, say, words } from './voiceDasar.js'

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
export function txMatches(spec, data, today) {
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
export function txCommand(raw, data, today) {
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
