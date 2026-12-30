/* Tanya AI: pertanyaan suara spontan dipahami Avara AI, dijawab dari data di HP.

   Masalahnya dulu: AI hanya menulis ulang ucapan menjadi satu kalimat baku, lalu parser di HP membaca
   kalimat itu. Ucapan yang tidak cocok dengan kalimat baku ("itu beneran transaksi terbesar atau ada
   yang lain lagi?") tidak punya bentuk baku, jadi kata sisanya dibaca sebagai nama transaksi dan
   hasilnya "tidak ada".

   Sekarang AI (fungsi `paham`, mode `tanya`) menerima ucapan + beberapa giliran terakhir, lalu
   memilih SATU alat dan isiannya sebagai JSON:
     - `transaksi`: daftar/total/jumlah/rata-rata transaksi dengan saringan periode, jenis, kata kunci,
       wallet, kategori, batas nominal, urutan, dan berapa yang ditampilkan;
     - `rekap`: pengelompokan per kategori, wallet, hari, atau bulan;
     - `laporan`: laporan tahunan (setahun kalender, dibanding tahun lalu) dari `laporanTahunan`.
   Alat itu dijalankan DI SINI dengan data lokal. Angka tidak pernah berasal dari AI, jadi tidak
   bisa dikarang. Selain pertanyaan transaksi, AI mengembalikan `kalimat` (kalimat baku untuk parser
   lama: saldo, anggaran, hutang, perintah catat) atau `tanya_balik` (pertanyaan singkat bila memang
   ambigu). Keluaran rusak, id karangan, timeout, atau offline → null, dan pemanggil memakai jalur
   lama dengan ucapan asli.

   Murni (tanpa React/DOM; jaringan lewat `invoke`): `node tests/test-voice-tanya.mjs`. */

import { cycleFor } from '../finance/budget.js'
import { kategoriPilihan } from '../finance/kategoriSistem.js'
import { searchTxs } from '../finance/cariHasil.js'
import { laporanTahunan } from '../finance/laporan.js'
import { CONTEXT_MS, checkRapi } from './voiceRapi.js'
import { dayLabel, periodFor, rp, say, vocabOf, words } from './voiceAsk.js'

/* Batas keras jeda: pemanggil memakai ucapan asli bila AI belum menjawab sampai sini. */
export const TANYA_MS = 4500
const MAX_TURNS = 5
const MAX_SHOWN = 10
const MAX_VOCAB = 80

const MONTH_FULL = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const KIND_NOUN = { pengeluaran: 'Pengeluaran', pemasukan: 'Pemasukan', transfer: 'Transfer' }
const ORDER_WORD = { terbesar: 'terbesar', terkecil: 'terkecil', terbaru: 'terakhir', terlama: 'terlama' }
/* Kata sambung yang tidak pernah menjadi isi catatan, walau AI sempat menyertakannya. */
const KATA_STOP = new Set(['di', 'pada', 'dari', 'untuk', 'yang', 'itu', 'tadi', 'sama', 'sih', 'deh', 'dong', 'donk', 'ya', 'yah', 'apa', 'apakah', 'kah', 'nya', 'ku'])

const clip = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n)
const nums = (s) => String(s ?? '').match(/\d+(?:[.,]\d+)*/g) ?? []
const oneOf = (v, list, d = null) => (list.includes(v) ? v : d)
const int = (v, lo, hi, d) => {
  const n = Math.trunc(Number(v))
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d
}
const money = (v) => {
  if (v == null || v === '') return null
  const n = Math.round(Number(v))
  return Number.isFinite(n) && n >= 0 ? n : null
}
const ymdOk = (s) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s ?? ''))) return null
  const d = new Date(`${s}T00:00:00Z`)
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? null : s
}

/* ---- kapan memakai Tanya AI ---- */

/* Ucapan yang diawali kata kerja perintah (catat, buat, hapus, bayar, beli…) tetap lewat jalur lama
   (perapi kalimat): tujuannya mengisi form, bukan menjawab pertanyaan. */
const COMMAND_START = /^(?:(?:tolong|coba|ayo|mau|saya|aku|dong|bisa|eh|anu)\s+)*(?:catat\w*|tambah\w*|masukk?an|masukin|input\w*|tulis\w*|buat\w*|bikin\w*|pindah\w*|transfer\w*|tf|hapus\w*|buang|ubah\w*|ganti\w*|koreksi|edit|bayar\w*|lunasi\w*|beli|jajan|isi|gaji|terima|top ?up|setor\w*|tarik|buka\w*)\b/

export const usesTanya = (text) => !COMMAND_START.test(String(text ?? '').toLowerCase().trim())

/* ---- riwayat percakapan ---- */

/** Ringkasan satu jawaban untuk dibaca AI giliran berikutnya (angka dan nama yang tampil di kartu). */
export const briefOf = (a) => clip(a?.brief ?? [a?.title, a?.caption, a?.value, a?.detail].filter(Boolean).join(' · '), 320)

/** Tambahkan jawaban yang tampil ke riwayat (maks. 5 giliran). Jawaban yang sama tidak dicatat dua kali. */
export function pushTurn(turns, answer, at = Date.now()) {
  if (!answer || answer.loading || !answer.speak) return turns
  if (turns.length && turns[turns.length - 1].ref === answer) return turns
  const turn = { ref: answer, q: clip(answer.asked || answer.heard || answer.title, 200), jawab: briefOf(answer), plan: answer.plan ?? null, at }
  return [...turns, turn].slice(-MAX_TURNS)
}

/** Giliran yang masih nyambung (jeda antar giliran dan sampai sekarang ≤ 5 menit), siap dikirim ke AI. */
export function historyFor(turns, now = Date.now()) {
  const out = []
  let edge = now
  for (let i = turns.length - 1; i >= 0; i -= 1) {
    if (edge - turns[i].at > CONTEXT_MS) break
    out.unshift({ q: turns[i].q, jawab: turns[i].jawab, ...(turns[i].plan ? { plan: turns[i].plan } : {}) })
    edge = turns[i].at
  }
  return out
}

/** Kata yang sering muncul di catatan, kategori, dan wallet: bahan AI untuk memulihkan salah dengar. */
export function vocabFor({ txs = [], categories = [], accounts = [] }) {
  const m = vocabOf({ txs, categories, accounts })
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, MAX_VOCAB).map(([w]) => w.slice(0, 30))
}

/* ---- panggilan AI ---- */

/** Gagal/timeout/offline → null (pemanggil memakai ucapan asli). `invoke(body)` → JSON dari fungsi `paham`. */
export async function askTanya(text, { turns = [], accounts = [], categories = [], txs = [] }, invoke, ms = TANYA_MS) {
  let timer
  try {
    return await Promise.race([
      invoke({
        mode: 'tanya',
        text,
        riwayat: historyFor(turns),
        wallets: accounts.filter((a) => !a.archived_at).map((a) => ({ id: a.id, name: a.name })),
        categories: kategoriPilihan(categories).map((c) => ({ id: c.id, name: c.name, kind: c.kind })),
        kosakata: vocabFor({ txs, categories, accounts }),
      }),
      new Promise((resolve) => { timer = setTimeout(resolve, ms, null) }),
    ])
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/* ---- memeriksa rencana dari AI ---- */

/**
 * @returns {null | object} rencana yang sudah dibersihkan, atau null bila tidak sah.
 * Id wallet/kategori yang tidak ada di daftar menggagalkan seluruh rencana (jangan menjawab dengan
 * saringan yang diam-diam hilang). Angka di `paham` yang tidak ada di ucapan/riwayat dibuang.
 */
export function parsePlan(data, { text = '', history = [], accounts = [], categories = [] } = {}) {
  if (!data || typeof data !== 'object') return null

  if (data.jenis === 'tanya_balik') {
    const pertanyaan = clip(data.pertanyaan, 200)
    return pertanyaan ? { jenis: 'tanya_balik', pertanyaan } : null
  }
  if (data.jenis !== 'tanya') return null
  const alat = oneOf(data.alat, ['transaksi', 'rekap', 'laporan'])
  if (!alat) return null
  const tahunNum = Math.trunc(Number(data.tahun))
  const tahun = Number.isFinite(tahunNum) && tahunNum >= 2000 && tahunNum <= 2100 ? tahunNum : null

  const pick = (v, list) => {
    if (v == null || v === '') return null
    const hit = list.find((i) => String(i.id) === String(v))
    return hit ? hit.id : false
  }
  const wallet = pick(data.wallet_id, accounts.filter((a) => !a.archived_at))
  const kategori = pick(data.kategori_id, categories.filter((c) => !c.sistem))
  if (wallet === false || kategori === false) return null

  const dari = ymdOk(data.dari)
  const sampai = ymdOk(data.sampai)
  const range = dari && sampai && dari <= sampai
  const tampil = int(data.tampil, 1, MAX_SHOWN, null)
  const lewati = int(data.lewati, 0, 50, 0)

  let paham = clip(data.paham, 140)
  const allowed = new Set([...nums(text), ...history.flatMap((t) => nums(`${t.q} ${t.jawab}`)), String(tampil), String(lewati + 1)])
  if (nums(paham).some((n) => !allowed.has(n))) paham = ''
  const kata = clip(data.kata, 60).split(/\s+/).filter((w) => w && !KATA_STOP.has(w.toLowerCase())).join(' ')

  return {
    jenis: 'tanya',
    alat,
    periode: clip(data.periode, 40).replace(/[^\p{L}\p{N} /-]/gu, '') || null,
    dari: range ? dari : null,
    sampai: range ? sampai : null,
    tipe: oneOf(data.tipe, ['pengeluaran', 'pemasukan', 'transfer']),
    kata: kata || null,
    wallet,
    kategori,
    min: money(data.min),
    maks: money(data.maks),
    urut: oneOf(data.urut, ['terbesar', 'terkecil', 'terbaru', 'terlama']),
    tampil,
    lewati,
    hitung: oneOf(data.hitung, ['daftar', 'total', 'jumlah', 'rata'], 'daftar'),
    per: oneOf(data.per, ['kategori', 'wallet', 'hari', 'bulan']),
    ukuran: oneOf(data.ukuran, ['total', 'jumlah'], 'total'),
    tahun: alat === 'laporan' ? tahun : null,
    cek: data.cek === true,
    paham,
  }
}

/**
 * Keluaran AI → `{ plan }` (jawab dari data), `{ rapi }` (kalimat baku untuk jalur lama), atau null.
 * `history` = `historyFor(turns)`.
 */
export function readTanya(raw, { text = '', prevQ = '', history = [], accounts = [], categories = [] } = {}) {
  const plan = parsePlan(raw, { text, history, accounts, categories })
  if (plan) return { plan }
  if (raw && (raw.jenis === 'tanya' || raw.jenis === 'tanya_balik')) return null
  const rapi = checkRapi(raw, text, prevQ)
  return rapi ? { rapi } : null
}

/* ---- menjalankan alat ---- */

const compactPlan = (plan) => Object.fromEntries(
  Object.entries(plan).filter(([k, v]) => k !== 'paham' && k !== 'jenis' && v != null && v !== false && v !== '' && !(k === 'lewati' && v === 0)),
)

const todayOf = (now) => (now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date()).toLocaleDateString('en-CA')

function dataOf(ctx, now) {
  const when = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date()
  return {
    accounts: (ctx.accounts ?? []).filter((a) => !a.archived_at),
    allAccounts: ctx.accounts ?? [],
    categories: ctx.categories ?? [],
    txs: ctx.txs ?? [],
    trades: ctx.trades ?? [],
    grupGroups: ctx.grupGroups ?? [],
    grupMap: ctx.grupMap ?? [],
    payday: ctx.payday,
    cycle: cycleFor(ctx.payday, when),
  }
}

/* Periode dari frasa ("bulan lalu" mengikuti siklus gajian), atau rentang tanggal dari AI.
   Tanggal dari AI dipakai lebih dulu untuk acuan kalender (nama bulan, tahun, rentang), karena
   AI sudah menghitungnya dan tahu tahun yang dimaksud. Frasa siklus gajian tetap milik lokal.
   Periode yang tidak terbaca TIDAK menghentikan jawaban: jatuh ke semua waktu dan jawabannya
   diberi catatan jujur (`unknown`), supaya pengguna tetap dapat data, bukan "Maksudmu?". */
const CYCLE_PHRASE = /^(?:bulan|siklus)\s+(?:ini|lalu|kemarin)$/
const dateSpan = (plan) => ({
  test: (d) => String(d) >= plan.dari && String(d) <= plan.sampai,
  label: plan.dari === plan.sampai ? dayLabel(plan.dari) : `${dayLabel(plan.dari)} – ${dayLabel(plan.sampai)}`,
  phrase: plan.periode ?? null,
  from: plan.dari,
  to: plan.sampai,
})

function spanOf(plan, data, today) {
  const cycle = plan.periode && CYCLE_PHRASE.test(String(plan.periode).trim().toLowerCase())
  if (!cycle && plan.dari && plan.sampai) return dateSpan(plan)
  if (plan.periode) {
    const p = periodFor(plan.periode, data, today)
    if (p.test) return p
  }
  if (plan.dari && plan.sampai) return dateSpan(plan)
  return { test: null, label: 'semua waktu', phrase: plan.periode ?? null, unknown: plan.periode ?? null }
}

const askBack = (pertanyaan, plan = null) => ({
  title: 'Avara AI',
  value: 'Maksudmu?',
  detail: pertanyaan,
  speak: pertanyaan,
  follow: { type: 'ai' },
  ...(plan ? { plan: compactPlan(plan) } : {}),
})

const byDate = (a, b) => String(b.occurred_on).localeCompare(String(a.occurred_on))
  || String(b.created_at ?? '').localeCompare(String(a.created_at ?? ''))
const amt = (t) => Number(t.amount) || 0
const SORT = {
  terbesar: (a, b) => amt(b) - amt(a) || byDate(a, b),
  terkecil: (a, b) => amt(a) - amt(b) || byDate(a, b),
  terbaru: byDate,
  terlama: (a, b) => byDate(b, a),
}

/* Saring transaksi menurut periode, jenis, wallet, kategori, nominal, dan kata kunci. Kata kunci yang
   tidak pernah ada di catatanmu (salah dengar, atau kata percakapan seperti "beneran") dibuang dan
   dicatat di `dropped`, bukan dijadikan alasan "tidak ada". */
function select(plan, data, span, today, kinds) {
  const accName = Object.fromEntries(data.allAccounts.map((a) => [a.id, a.name]))
  const catName = Object.fromEntries(data.categories.map((c) => [c.id, c.name]))
  let rows = data.txs.filter((t) => kinds.includes(t.kind) && (!span.test || span.test(t.occurred_on)))
  if (plan.wallet != null) rows = rows.filter((t) => t.account_id === plan.wallet || t.to_account_id === plan.wallet)
  if (plan.kategori != null) rows = rows.filter((t) => t.category_id === plan.kategori)
  if (plan.min != null) rows = rows.filter((t) => amt(t) >= plan.min)
  if (plan.maks != null) rows = rows.filter((t) => amt(t) <= plan.maks)

  const dropped = []
  let similar = false
  if (plan.kata) {
    const find = (q) => searchTxs(q, { txs: rows, accName, catName, today })
    let res = find(plan.kata)
    if (!res?.count) {
      const vocab = vocabOf(data)
      const toks = words(plan.kata)
      const unknown = toks.filter((w) => w.length >= 3 && !/^\d+$/.test(w) && !vocab.has(w))
      if (unknown.length) {
        dropped.push(...unknown)
        const rest = toks.filter((w) => !unknown.includes(w)).join(' ')
        res = rest ? find(rest) : null
        if (!rest) res = { all: rows, count: rows.length, similar: false }
      }
    }
    rows = res?.all ?? []
    similar = !!res?.similar
  }
  return { rows, accName, catName, dropped, similar }
}

const sums = (rows) => {
  let masuk = 0
  let keluar = 0
  for (const t of rows) {
    if (t.kind === 'pemasukan') masuk += amt(t)
    else if (t.kind === 'pengeluaran') keluar += amt(t)
  }
  return { masuk, keluar }
}

function transaksi(plan, data, span, today, prevFollow) {
  const list = plan.hitung === 'daftar'
  const urut = plan.urut ?? 'terbaru'
  const amountBased = !list || urut === 'terbesar' || urut === 'terkecil'
  const kinds = plan.tipe ? [plan.tipe] : amountBased ? ['pemasukan', 'pengeluaran'] : ['pemasukan', 'pengeluaran', 'transfer']
  const { rows, accName, catName, dropped, similar } = select(plan, data, span, today, kinds)

  const noun = plan.tipe ? KIND_NOUN[plan.tipe] : 'Transaksi'
  const txLabel = (t) => t.note || catName[t.category_id] || (t.kind === 'pemasukan' ? 'Pemasukan' : t.kind === 'transfer' ? 'Transfer' : 'Pengeluaran')
  const when = (t) => `${dayLabel(t.occurred_on)}${accName[t.account_id] ? ` · ${accName[t.account_id]}` : ''}`
  const metric = urut === 'terbesar' ? 'largest' : urut === 'terbaru' ? 'latest' : null
  const follow = { type: 'tx', kind: plan.tipe, query: plan.kata, metric, period: span.phrase }
  const note = [
    dropped.length ? `Kata “${dropped.join(' ')}” tidak ada di catatanmu, jadi tidak kupakai.` : '',
    span.unknown ? `Periode “${span.unknown}” belum kupahami, jadi semua waktu.` : '',
  ].filter(Boolean).join(' ')
  const withNote = (detail) => [detail, note].filter(Boolean).join(' · ')
  const base = { follow, plan: compactPlan(plan), ...(plan.paham ? { understood: plan.paham } : {}) }

  if (!rows.length) {
    const what = `${noun === 'Transaksi' ? 'transaksi' : noun.toLowerCase()}${plan.kata ? ` “${plan.kata}”` : ''}`
    return {
      ...base,
      title: noun,
      value: 'Tidak ada',
      detail: withNote(`Tidak ada ${what} · ${span.label}`),
      speak: `Tidak ada ${what} ${span.label}`,
    }
  }

  const { masuk, keluar } = sums(rows)
  const kw = plan.kata ? ` ${plan.kata}` : ''

  if (plan.hitung === 'jumlah') {
    const bits = [keluar && `Keluar ${rp(keluar)}`, masuk && `Masuk ${rp(masuk)}`, span.label].filter(Boolean)
    return {
      ...base,
      title: `${noun}${kw}`,
      value: `${rows.length} transaksi`,
      detail: withNote(bits.join(' · ')),
      speak: `Ada ${rows.length} ${noun === 'Transaksi' ? 'transaksi' : noun.toLowerCase()}${kw} ${span.label}`,
    }
  }

  if (plan.hitung === 'total' || plan.hitung === 'rata') {
    const total = plan.tipe === 'pemasukan' ? masuk : plan.tipe === 'pengeluaran' ? keluar : (keluar || masuk)
    const n = plan.tipe ? rows.length : rows.filter((t) => (keluar ? t.kind === 'pengeluaran' : t.kind === 'pemasukan')).length || rows.length
    const avg = plan.hitung === 'rata'
    const value = avg ? Math.round(total / Math.max(1, n)) : total
    const title = `${avg ? 'Rata-rata' : 'Total'} ${plan.kata ?? noun.toLowerCase()}`
    const bits = [`${rows.length} transaksi`, !plan.tipe && keluar && masuk ? `Masuk ${rp(masuk)}` : '', span.label].filter(Boolean)
    return {
      ...base,
      title,
      value: rp(value),
      detail: withNote(bits.join(' · ')),
      speak: `${title} ${say(value)}${avg ? ' per transaksi' : `, ${rows.length} transaksi`}`,
    }
  }

  /* daftar */
  const n = plan.tampil ?? 1
  const sorted = [...rows].sort(SORT[urut])
  const shown = sorted.slice(plan.lewati, plan.lewati + n)
  if (!shown.length) {
    return {
      ...base,
      title: noun,
      value: 'Tidak ada',
      detail: withNote(`Hanya ada ${rows.length} transaksi · ${span.label}`),
      speak: `Hanya ada ${rows.length} transaksi ${span.label}`,
    }
  }
  const first = shown[0]
  if (metric === 'largest' && plan.lewati === 0 && first.id != null) follow.topId = first.id

  /* "Itu beneran yang terbesar?": hanya dijawab ya/bukan bila jawaban sebelumnya juga "terbesar" dengan
     saringan yang sama; selain itu daftar saja. */
  let verdict = ''
  if (plan.cek && urut === 'terbesar' && plan.lewati === 0 && prevFollow?.type === 'tx' && prevFollow.metric === 'largest'
      && prevFollow.topId != null && (prevFollow.period || null) === (span.phrase || null)
      && (prevFollow.query || null) === (plan.kata || null) && (prevFollow.kind || null) === (plan.tipe || null)) {
    verdict = prevFollow.topId === first.id ? 'Ya, itu yang terbesar.' : 'Bukan, yang terbesar ternyata yang ini.'
  }

  const orderWord = ORDER_WORD[urut]
  const rank = plan.lewati > 0 ? ` ke-${plan.lewati + 1}` : ''
  const lines = shown.map((t) => `${txLabel(t)} ${rp(amt(t))}, ${dayLabel(t.occurred_on)}`)
  const simNote = similar ? 'Kata kunci dicocokkan yang mirip' : ''

  if (shown.length === 1) {
    return {
      ...base,
      title: `${noun}${kw} ${orderWord}${rank}`,
      value: rp(amt(first)),
      detail: withNote([verdict, `${txLabel(first)} · ${when(first)} · ${span.label}`, simNote].filter(Boolean).join(' · ')),
      speak: `${verdict ? `${verdict} ` : ''}${noun}${kw} ${orderWord}${rank} ${txLabel(first)}, ${say(amt(first))}, ${dayLabel(first.occurred_on)}`,
      brief: `${noun}${kw} ${orderWord}${rank}: ${lines[0]} (dari ${rows.length} transaksi ${span.label})`,
    }
  }

  const title = `${shown.length} ${noun.toLowerCase()}${kw} ${orderWord}`
  return {
    ...base,
    title,
    caption: `${shown.length} dari ${rows.length} transaksi · ${span.label}`,
    value: rp(amt(first)),
    detail: withNote([verdict, `${txLabel(first)} · ${when(first)}`, simNote].filter(Boolean).join(' · ')),
    rows: shown.map((t) => ({ ...t, type: t.kind })),
    more: 0,
    speak: `${verdict ? `${verdict} ` : ''}${title}: ${shown.slice(0, 3).map((t) => `${txLabel(t)} ${say(amt(t))}`).join(', lalu ')}`,
    brief: `${title}: ${lines.join('; ')} (dari ${rows.length} transaksi ${span.label})`,
  }
}

function rekap(plan, data, span, today) {
  const per = plan.per ?? 'kategori'
  const tipe = plan.tipe ?? 'pengeluaran'
  const measure = plan.ukuran
  const { rows, accName, catName, dropped } = select(plan, data, span, today, [tipe])
  const note = [
    dropped.length ? `Kata “${dropped.join(' ')}” tidak ada di catatanmu, jadi tidak kupakai.` : '',
    span.unknown ? `Periode “${span.unknown}” belum kupahami, jadi semua waktu.` : '',
  ].filter(Boolean).join(' ')
  const title = `${KIND_NOUN[tipe]} per ${per}`
  const base = {
    follow: per === 'kategori' ? { type: 'category', period: span.phrase } : { type: 'ai' },
    plan: compactPlan(plan),
    ...(plan.paham ? { understood: plan.paham } : {}),
  }
  if (!rows.length) {
    return { ...base, title, value: 'Tidak ada', detail: [`Tidak ada ${KIND_NOUN[tipe].toLowerCase()} · ${span.label}`, note].filter(Boolean).join(' · '), speak: `Tidak ada ${KIND_NOUN[tipe].toLowerCase()} ${span.label}` }
  }

  const groups = new Map()
  for (const t of rows) {
    let key
    let label
    if (per === 'kategori') { key = t.category_id ?? '_none'; label = catName[t.category_id] ?? 'Tanpa kategori' }
    else if (per === 'wallet') { key = t.account_id ?? '_none'; label = accName[t.account_id] ?? 'Tanpa wallet' }
    else if (per === 'hari') { key = String(t.occurred_on).slice(0, 10); label = dayLabel(key) }
    else { key = String(t.occurred_on).slice(0, 7); label = `${MONTH_FULL[Number(key.slice(5, 7)) - 1] ?? key} ${key.slice(0, 4)}` }
    const g = groups.get(key) ?? { key, label, total: 0, count: 0 }
    g.total += amt(t)
    g.count += 1
    groups.set(key, g)
  }
  const val = (g) => (measure === 'jumlah' ? g.count : g.total)
  const timeline = per === 'hari' || per === 'bulan'
  const urut = plan.urut ?? (timeline ? 'terbaru' : 'terbesar')
  const sorters = {
    terbesar: (a, b) => val(b) - val(a) || a.label.localeCompare(b.label),
    terkecil: (a, b) => val(a) - val(b) || a.label.localeCompare(b.label),
    terbaru: (a, b) => b.key.localeCompare(a.key),
    terlama: (a, b) => a.key.localeCompare(b.key),
  }
  const all = [...groups.values()].sort(sorters[urut])
  const top = all.slice(0, plan.tampil ?? (timeline ? 6 : 5))
  const sum = rows.reduce((s, t) => s + amt(t), 0)
  const text = (g) => (measure === 'jumlah' ? `${g.count}×` : rp(g.total))
  const spoken = (g) => (measure === 'jumlah' ? `${g.label} ${g.count} kali` : `${g.label} ${say(g.total)}`)
  return {
    ...base,
    title,
    caption: `${top.length} dari ${all.length} ${per} · ${span.label}`,
    value: measure === 'jumlah' ? `${rows.length} transaksi` : rp(sum),
    detail: [`${rows.length} transaksi`, note].filter(Boolean).join(' · '),
    bars: top.map((g, i) => ({ label: g.label, text: text(g), amount: val(g), strong: i === 0 })),
    speak: `${title} ${span.label}: ${top.slice(0, 3).map(spoken).join(', ')}`,
    brief: `${title} ${span.label}: ${top.map((g) => `${g.label} ${text(g)}`).join('; ')}`,
  }
}

/* Laporan tahunan: memakai `laporanTahunan` yang sama dengan Riwayat, jadi angkanya identik
   dengan laporan tahunan di layar. `tahun` kosong = tahun berjalan. */
function laporan(plan, data, now) {
  const rep = laporanTahunan({
    txs: data.txs,
    trades: data.trades,
    categories: data.categories,
    grupGroups: data.grupGroups,
    grupMap: data.grupMap,
    year: plan.tahun ?? now.getFullYear(),
    now,
  })
  const title = `Laporan tahunan ${rep.year}`
  const base = {
    follow: { type: 'ai' },
    plan: compactPlan(plan),
    ...(plan.paham ? { understood: plan.paham } : {}),
  }
  if (rep.empty) {
    return {
      ...base,
      title,
      value: 'Belum ada',
      detail: `Belum ada transaksi ${rep.year}`,
      speak: `Belum ada transaksi tahun ${rep.year}`,
    }
  }
  const top = rep.teratas[0]
  const peak = [...rep.months].filter((m) => m.expense > 0).sort((a, b) => b.expense - a.expense)[0]
  const peakName = peak ? `${MONTH_FULL[Number(peak.month.slice(5, 7)) - 1]} ${peak.month.slice(0, 4)}` : null
  const cmp = rep.bandingKeluar && rep.bandingKeluar.type !== 'same'
    ? `pengeluaran ${rep.bandingKeluar.type === 'up' ? 'naik' : 'turun'} ${rep.bandingKeluar.pct}% dari ${rep.prevYear}`
    : null
  const parts = [
    `Masuk ${rp(rep.income)}`,
    `Keluar ${rp(rep.expense)}`,
    cmp,
    rep.savingPct != null ? `tabungan ${rep.savingPct}%` : null,
    top ? `terbesar ${top.name} ${rp(top.total)}` : null,
    peak ? `${peakName} paling boros ${rp(peak.expense)}` : null,
  ].filter(Boolean)
  const spoken = [
    `pemasukan ${say(rep.income)}`,
    `pengeluaran ${say(rep.expense)}`,
    rep.net >= 0 ? `surplus ${say(rep.net)}` : `defisit ${say(Math.abs(rep.net))}`,
    top ? `terbesar ${top.name} ${say(top.total)}` : null,
    peak ? `${peakName} paling boros ${say(peak.expense)}` : null,
  ].filter(Boolean)
  return {
    ...base,
    title,
    value: rp(rep.expense),
    detail: parts.join(', '),
    bars: rep.teratas.map((r, i) => ({ label: r.name, text: rp(r.total), amount: r.total, strong: i === 0 })),
    speak: `${title}: ${spoken.join(', ')}`,
    brief: `${title}: ${parts.join('; ')}`,
  }
}

/**
 * Rencana → kartu jawaban (bentuk yang sama dengan `askVoice`). Tidak pernah melempar: rencana yang
 * tidak bisa dijalankan menjadi pertanyaan balik yang sopan.
 * `prevFollow` = `answer.follow` jawaban sebelumnya (dipakai untuk memeriksa "beneran yang terbesar?").
 */
export function runPlan(plan, ctx = {}, now = new Date(), prevFollow = null) {
  if (!plan) return null
  if (plan.jenis === 'tanya_balik') return askBack(plan.pertanyaan)
  try {
    const when = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date()
    const today = todayOf(when)
    const data = dataOf(ctx, when)
    if (plan.alat === 'laporan') return laporan(plan, data, when)
    const span = spanOf(plan, data, today)
    return plan.alat === 'rekap' ? rekap(plan, data, span, today) : transaksi(plan, data, span, today, prevFollow)
  } catch {
    return null
  }
}
