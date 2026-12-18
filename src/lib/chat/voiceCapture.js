/* Mikrofon Dashboard: satu tombol, dua fungsi. Ucapan yang diawali kata perintah
   ("tambah", "catat", ...) dicatat sebagai transaksi; selain itu tetap jadi kata
   kunci pencarian seperti sebelumnya.

   Parser TIDAK diduplikasi: ucapan diterjemahkan dulu ke satu baris format bot
   ("+2000000 gaji tunai"), lalu diserahkan ke `parseChat` — jadi pencocokan wallet,
   kategori (nama utuh + aturan yang dipelajari), dan batas nominal sama persis dengan
   teks biasa. Yang ditambahkan di sini hanya:
   - mengenali niat (kata perintah + jenis: pemasukan / pengeluaran / pindah),
   - membaca nominal sebagaimana pengenal suara menuliskannya: "2 juta", "2,5 juta",
     "Rp2.000.000", "2jt", "25 ribu", atau kata ("dua puluh lima ribu", "setengah juta"),
   - membuang kata sambung ("pakai", "lewat", ...) dan kata waktu ("kemarin").

   Hasilnya SELALU `prefill` untuk form Catat, tidak pernah langsung disimpan: pengenal
   suara sering keliru di angka ("2 juta" jadi "20 juta"), jadi pengguna memeriksa dulu.
   Teks yang terdengar ikut ditampilkan di catatan form supaya salah dengar mudah terlihat.

   Fungsi ini murni (tanpa jam, jaringan, atau DOM): tanggal hari ini dioper dari luar.
   Diuji lewat `node tests/test-voice-capture.mjs`. */

import { parseChat } from '../../../supabase/functions/_shared/chat/parse.js'
import { cleanSearchSpeech, findDatePhrase } from '../finance/cariTanggal.js'
import { nearCandidates } from './voicePick.js'
import { kategoriPilihan } from '../finance/kategoriSistem.js'

export const VOICE_EXAMPLE = 'tambah pemasukan gaji tunai 2 juta'
export const VOICE_TRANSFER_EXAMPLE = 'catat pindah 50 ribu dari tunai ke dana'

/* Nominal di bawah ini dianggap bukan uang ("makan dua kali", "beli 2 kopi"). */
const MIN_AMOUNT = 100
const HEARD_MAX = 80

/* Kata pembuka yang boleh mendahului perintah ("tolong catat ..."). */
const LEAD = new Set(['tolong', 'coba', 'ayo', 'mau', 'saya', 'aku', 'dong', 'bisa'])
const TRIGGER = new Set([
  'tambah', 'tambahkan', 'tambahin', 'catat', 'catatkan', 'catatin', 'masukkan', 'masukin',
  'input', 'inputkan', 'tulis', 'tuliskan', 'buat', 'buatkan', 'bikin',
])
/* Kata yang boleh menyelip tepat setelah perintah ("catat transaksi baru pengeluaran ..."). */
const HEAD_FILLER = new Set(['transaksi', 'baru', 'data', 'sebuah', 'suatu'])
/* Map, bukan objek biasa: ucapan "constructor" tidak boleh cocok dengan prototipe objek. */
const KIND = new Map(Object.entries({
  pemasukan: 'pemasukan', pendapatan: 'pemasukan', penghasilan: 'pemasukan', income: 'pemasukan', masuk: 'pemasukan',
  pengeluaran: 'pengeluaran', expense: 'pengeluaran', keluar: 'pengeluaran', belanja: 'pengeluaran',
  pindah: 'transfer', pindahkan: 'transfer', pindahin: 'transfer', transfer: 'transfer', transferkan: 'transfer', tf: 'transfer', mindah: 'transfer', mindahin: 'transfer',
}))
/* Kata yang menyertai perintah pindah tapi bukan bagian catatan ("pindah saldo bri ke bca"). */
const TRANSFER_NOISE = new Set(['saldo', 'uang', 'duit'])
/* Kata sambung sebelum nama wallet; tidak berarti apa-apa di catatan. */
const GLUE = new Set(['pakai', 'pake', 'memakai', 'menggunakan', 'lewat', 'via'])
/* Kata sambung yang tersisa di ujung catatan setelah nama wallet dibuang ("gaji dari"). */
const EDGE_GLUE = new Set(['untuk', 'buat', 'dari', 'di', 'ke', 'dengan', 'pada'])

/* ---------- nominal ---------- */

const DIGIT = new Map(Object.entries({ satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9 }))
const FIXED = new Map(Object.entries({ sepuluh: 10, sebelas: 11, seratus: 100, setengah: 0.5 }))
const FIXED_SCALE = new Map(Object.entries({ seribu: 1e3, sejuta: 1e6, semiliar: 1e9 }))
const SCALE = new Map(Object.entries({ ribu: 1e3, rb: 1e3, k: 1e3, juta: 1e6, jt: 1e6, miliar: 1e9, milyar: 1e9 }))
const MARK = new Set(['rp', 'rupiah'])

const EDGE = /^[("'“”‘’[]+|[.,;:!?)"'“”‘’\]]+$/g
const UNIT_SUFFIX = /^(\d[\d.,]*?)(rb|ribu|k|jt|juta|miliar|milyar)$/

/** Pecah ucapan jadi kata huruf kecil. "Rp2.000.000" → rp, 2.000.000; "2jt" → 2, jt. */
export function tokenize(text) {
  const out = []
  for (const raw of String(text ?? '').toLowerCase().split(/\s+/)) {
    const w = raw.replace(EDGE, '')
    if (!w) continue
    const rp = /^rp\.?(\d.*)$/.exec(w)
    for (const p of rp ? ['rp', rp[1]] : [w]) {
      const u = UNIT_SUFFIX.exec(p)
      if (u) out.push(u[1], u[2])
      else out.push(p)
    }
  }
  return out
}

/* "2.000.000" → 2000000, "2,5" → 2.5, "2.5" → 2.5 (titik dengan 1–2 angka = desimal). */
function numOf(t) {
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) return Number(t.replace(/\./g, '').replace(',', '.'))
  if (/^\d+(,\d+)?$/.test(t)) return Number(t.replace(',', '.'))
  if (/^\d+\.\d{1,2}$/.test(t)) return Number(t)
  return null
}

const isNumTok = (t) => numOf(t) !== null || DIGIT.has(t) || FIXED.has(t) || FIXED_SCALE.has(t)
  || SCALE.has(t) || MARK.has(t) || t === 'puluh' || t === 'ratus' || t === 'belas'

/* Nilai satu deret kata bilangan. `last` = angka satuan terakhir, supaya "dua puluh"
   jadi 20 dan "dua ratus" jadi 200 tanpa menggandakan bilangan di depannya
   ("seratus dua puluh lima ribu" = 125000). Null bila tak ada angka sama sekali. */
function valueOf(run) {
  let total = 0
  let cur = 0
  let last = 0
  let qty = false
  for (const t of run) {
    const n = numOf(t)
    if (n !== null) { cur += n; last = 0; qty = true }
    else if (DIGIT.has(t)) { last = DIGIT.get(t); cur += last; qty = true }
    else if (FIXED.has(t)) { cur += FIXED.get(t); last = 0; qty = true }
    else if (FIXED_SCALE.has(t)) { total += cur + FIXED_SCALE.get(t); cur = 0; last = 0; qty = true }
    else if (t === 'belas') { cur += 10; last = 0 }
    else if (t === 'puluh') { cur += last * 9; last = 0 }
    else if (t === 'ratus') { cur += last * 99; last = 0 }
    else if (SCALE.has(t)) { total += (cur || 1) * SCALE.get(t); cur = 0; last = 0 }
  }
  return qty ? Math.round(total + cur) : null
}

/** Cari nominal di antara kata: deret kata bilangan terbesar yang masuk akal sebagai uang.
 *  → { start, end, value } (end eksklusif) atau null. */
export function findAmount(tokens) {
  let best = null
  let i = 0
  while (i < tokens.length) {
    if (!isNumTok(tokens[i])) { i += 1; continue }
    let j = i
    while (j < tokens.length && isNumTok(tokens[j])) j += 1
    const value = valueOf(tokens.slice(i, j))
    if (value !== null && value >= MIN_AMOUNT && (!best || value > best.value)) best = { start: i, end: j, value }
    i = j
  }
  return best
}

/** Ucapan pencarian: nominal yang disebut dengan satuan ("20juta", "dua puluh ribu", "5 rb") diganti
 *  angka utuh ("20000000") agar cocok dengan nominal transaksi. Angka polos ("50000", tanggal "12",
 *  tahun "2025") dibiarkan. Tanpa nominal bersatuan, teks dikembalikan apa adanya (huruf besar utuh). */
export function searchWithAmounts(text) {
  const words = tokenize(text)
  const out = []
  let changed = false
  let i = 0
  while (i < words.length) {
    if (!isNumTok(words[i])) { out.push(words[i]); i += 1; continue }
    let j = i
    while (j < words.length && isNumTok(words[j])) j += 1
    const raw = words.slice(i, j)
    const run = raw.filter((t) => !MARK.has(t))
    if (run.length !== raw.length) changed = true // "Rp2.000.000" → "2.000.000"
    /* Nominal sungguhan selalu bersatuan (ribu/juta/…) atau "ratus"; deret angka polos bisa saja
       tanggal dan tahun ("bulan 12 2026"), jadi tidak digabung. */
    const unit = run.some((t) => SCALE.has(t) || FIXED_SCALE.has(t) || t === 'ratus')
    const value = unit ? valueOf(run) : null
    if (value !== null && value >= MIN_AMOUNT) { out.push(String(value)); changed = true } else out.push(...run)
    i = j
  }
  return changed ? out.join(' ') : String(text ?? '').trim()
}

/* ---------- kategori dari ucapan ---------- */

const CAT_STOP = new Set(['dan', 'dengan', 'atau', 'untuk', 'buat', 'dari', 'di', 'ke', 'yang'])
const catWords = (s) => String(s ?? '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !CAT_STOP.has(w))
/* Sama, atau satu kata awalan kata lain ("makan" ~ "makanan"); kata pendek harus persis. */
const sameWord = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)))

/** Kategori yang namanya disebut dalam ucapan. "makan dan minum" cocok dengan "Makan & Minum"
 *  (kata sambung dan tanda & tidak dihitung; urutan bebas).
 *  - `full`: SEMUA kata nama kategori ada di ucapan; yang namanya paling panjang menang, kembar → null.
 *  - `partial`: hanya sebagian kata nama kategori bermakna ≥ 4 huruf ("tagihan" ~ "Tagihan & Utilitas"),
 *    dipakai bila tak ada yang lain dan hanya satu kategori yang cocok.
 *  Mengembalikan id atau null; kategori diarsipkan dan jenis yang beda dilewati. */
export function spokenCategory(note, kind, categories = []) {
  const nw = catWords(note)
  if (!nw.length) return { full: null, partial: null }
  const pool = kategoriPilihan(categories, kind)
  const full = new Map()
  const part = new Set()
  for (const c of pool) {
    const cw = catWords(c.name)
    if (!cw.length || cw.join('').length < 3) continue
    const hit = cw.filter((w) => nw.some((x) => sameWord(w, x)))
    if (hit.length === cw.length) full.set(c.id, cw.length)
    else if (hit.some((w) => w.length >= 4)) part.add(c.id)
  }
  let fullId = null
  if (full.size) {
    const best = Math.max(...full.values())
    const top = [...full].filter(([, n]) => n === best)
    fullId = top.length === 1 ? top[0][0] : null
  }
  return { full: fullId, partial: !full.size && part.size === 1 ? [...part][0] : null }
}

/* Kata sederhana untuk mencocokkan nama; kata sambung tetap dihitung. */
const wordsOf = (s) => String(s ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)

/* Chip klarifikasi saat nama wallet/kategori diucapkan tidak terbaca pasti.
   Mengembalikan { slot, heard, pool } atau null. Kata yang mirip nama wallet
   hanya dicek bila ucapan tidak menyebut wallet sama sekali, supaya kata catatan
   biasa tidak memicu pertanyaan. */
export function nameClarify({ kind, note, accountId, fallbackId, categoryId }, ctx = {}) {
  const noteTokens = tokenize(note)
  if (!noteTokens.length) return null
  const cats = kategoriPilihan(ctx.categories, kind)
  const isCategoryWord = (t) => cats.some((c) => wordsOf(c.name).some((w) => sameWord(w, t)))

  /* Dua kategori sebagian cocok dan tak ada yang utuh ("makan" ~ Makanan,
     Makan & Minuman). Bila satu yang utuh, parser sudah memilihnya. */
  if (!categoryId) {
    const part = cats.filter((c) => wordsOf(c.name).some((w) => w.length >= 4 && noteTokens.some((t) => sameWord(w, t))))
    if (part.length > 1) {
      const heard = noteTokens.find((t) => part.some((c) => wordsOf(c.name).some((w) => sameWord(w, t)))) ?? note
      return { slot: 'category', heard, pool: part }
    }
  }

  if (kind !== 'transfer' && accountId === fallbackId) {
    const live = (ctx.accounts ?? []).filter((a) => !a.archived_at)
    let best = null
    for (const t of noteTokens) {
      if (isCategoryWord(t) || /^\d+$/.test(t)) continue
      const cands = nearCandidates(t, live)
      if (cands.length && (!best || cands.length > best.pool.length)) best = { token: t, pool: cands }
    }
    if (best) return { slot: 'account', heard: best.token, pool: best.pool }
  }
  return null
}

/** Nominal dari satu frasa ucapan, mis. "dua puluh lima ribu" → 25000. Null bila tak terbaca. */
export const parseSpokenAmount = (text) => findAmount(tokenize(text))?.value ?? null

/* ---------- niat + terjemahan ---------- */

const short = (s) => (s.length > HEARD_MAX ? s.slice(0, HEARD_MAX - 1) + '…' : s)

/* Frasa tanggal ucapan → 'YYYY-MM-DD'. Frasa rentang ("minggu lalu") dan bulan
   tanpa tanggal ditolak (null) supaya tidak diam-diam jadi catatan. */
const pad2 = (n) => String(n).padStart(2, '0')
export function dayFromSpec(spec, today) {
  if (spec.from || spec.d == null) return null
  const [ty, tm, td] = today.split('-').map(Number)
  const fits = (y, m) => spec.d <= new Date(Date.UTC(y, m, 0)).getUTCDate()
  /* Tanpa bulan: kemunculan terakhir tanggal itu — transaksi adalah catatan yang
     sudah terjadi ("tanggal 12" pada 4 Des = 12 Nov). */
  if (spec.m == null) {
    let y = ty
    let m = tm
    for (let k = 0; k < 12; k += 1) {
      if (fits(y, m) && (k > 0 || spec.d <= td)) return `${y}-${pad2(m)}-${pad2(spec.d)}`
      m -= 1
      if (m === 0) { m = 12; y -= 1 }
    }
    return null
  }
  const y = spec.y ?? ty
  return fits(y, spec.m) ? `${y}-${pad2(spec.m)}-${pad2(spec.d)}` : null
}

/* ---------- jam ---------- */
const ANGKA = 'dua belas|sebelas|sepuluh|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan'
const NILAI = Object.fromEntries('satu dua tiga empat lima enam tujuh delapan sembilan sepuluh sebelas'.split(' ').map((w, i) => [w, i + 1]))
NILAI['dua belas'] = 12
const MENIT = `\\d{1,2}|seperempat|(?:dua|tiga|empat|lima) (?:puluh|belas)(?: lima)?|${ANGKA}`
const WAKTU = 'pagi|siang|sore|malam'
const BUKAN_UANG = '(?!\\s*(?:rb|ribu|jt|juta|k)\\b)(?![\\d])'
const JAM = new RegExp(
  `(?:\\b(${WAKTU}) )?\\b(?:jam|pukul) ?(setengah )?(\\d{1,2}(?:[.:]\\d{2})?|${ANGKA})${BUKAN_UANG}(?: ?(${WAKTU}))?`
  + `(?: (lebih|lewat|kurang) (${MENIT})${BUKAN_UANG}(?: menit)?)?(?: ?(${WAKTU}))?(?![a-z])`,
)

function menitDari(s) {
  if (s === 'seperempat') return 15
  if (/^\d/.test(s)) return Number(s)
  if (s in NILAI) return NILAI[s]
  const [a, unit, b] = s.split(' ')
  return (unit === 'puluh' ? NILAI[a] * 10 : NILAI[a] + 10) + (b ? NILAI[b] : 0)
}

/** Ambil jam dari kata-kata ucapan. `past`: transaksinya bukan hari ini. */
export function takeTime(words, { past = false, now = new Date() } = {}) {
  const text = words.join(' ')
  const m = JAM.exec(text)
  if (!m) return { words, time: '' }
  const [all, before, half, num, p1, op, off, p2] = m
  const [hs, ms] = num.split(/[.:]/)
  let h = NILAI[hs] ?? Number(hs)
  let min = Number(ms ?? 0)
  if (h > 23 || min > 59) return { words, time: '' }
  const part = p1 || p2 || before
  if (part === 'pagi' && h === 12) h = 0
  else if (part === 'siang' && h <= 5) h += 12
  else if (part === 'sore' && h < 12) h += 12
  else if (part === 'malam') h = h === 12 ? 0 : h >= 5 && h < 12 ? h + 12 : h
  let total = h * 60 + min
  if (half) total -= 30
  if (op) total += (op === 'kurang' ? -1 : 1) * menitDari(off)
  /* Tanpa pagi/malam: pilih yang paling dekat sudah lewat. */
  if (!part && h >= 1 && h <= 12) {
    const am = ((total % 720) + 720) % 720
    const nowMin = now.getHours() * 60 + now.getMinutes()
    if (past) total = am < 7 * 60 ? am + 720 : am
    else total = am + 720 <= nowMin ? am + 720 : am <= nowMin ? am : am + 720
  }
  total = ((total % 1440) + 1440) % 1440
  const time = `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
  const rest = (text.slice(0, m.index) + ' ' + text.slice(m.index + all.length)).split(' ').filter(Boolean)
  return { words: rest, time }
}

function tidyNote(note) {
  const w = String(note ?? '').split(' ').filter(Boolean)
  while (w.length && EDGE_GLUE.has(w[0].toLowerCase())) w.shift()
  while (w.length && EDGE_GLUE.has(w[w.length - 1].toLowerCase())) w.pop()
  const s = w.join(' ')
  return s ? s[0].toUpperCase() + s.slice(1) : ''
}

const failure = (code, error, heard) => ({ kind: 'error', code, error: `Terdengar: "${short(heard)}". ${error}`, heard })

/**
 * Satu ucapan → salah satu dari:
 *   { kind: 'search', query }                    bukan perintah catat: kata kunci Cari (tanpa kata "cari"/"transaksi" di awal)
 *   { kind: 'catat', prefill, parsed, heard }    isi form Catat (belum disimpan)
 *   { kind: 'error', code, error, heard }        perintah catat tapi tak lengkap/ditolak
 *
 * `ctx`: { accounts, categories, rules, lastAccountId } — sama dengan `parseQuick`.
 * `today`: 'YYYY-MM-DD', hanya dipakai untuk kata "kemarin".
 */
export function parseVoice(text, ctx = {}, today = '') {
  const heard = String(text ?? '').trim()
  const words = tokenize(heard)

  let i = 0
  while (i < words.length && LEAD.has(words[i])) i += 1
  /* Bukan perintah catat → kata kunci Cari. Kata perintah di awal ("cari transaksi tanggal 12")
     dibuang supaya yang tersisa adalah maksudnya ("tanggal 12"); frasa tanggalnya sendiri dibaca
     panel Cari berdasarkan artinya (lihat `parseDateQuery`). */
  /* Perintah pindah boleh berdiri sendiri tanpa "catat" ("pindah saldo bri ke bca 5 juta"), asal ada
     nominal dan kata "ke". Tanpa keduanya tetap pencarian, mis. "transfer ke dana". */
  const bare = !TRIGGER.has(words[i]) && KIND.get(words[i]) === 'transfer'
    && words.includes('ke') && findAmount(words.slice(i + 1)) !== null
  if (!TRIGGER.has(words[i]) && !bare) return { kind: 'search', query: searchWithAmounts(cleanSearchSpeech(heard)) }

  let rest = bare ? words.slice(i) : words.slice(i + 1)
  while (rest.length && HEAD_FILLER.has(rest[0])) rest.shift()
  /* "catat satu pengeluaran ..." — tapi "catat satu juta ..." adalah nominal. */
  if (rest[0] === 'satu' && KIND.has(rest[1])) rest.shift()

  const k = rest.findIndex((w) => KIND.has(w))
  if (k < 0) {
    return failure('kind', `Sebut jenisnya: pemasukan, pengeluaran, atau pindah. Contoh: "${VOICE_EXAMPLE}".`, heard)
  }
  const kind = KIND.get(rest[k])
  rest.splice(k, 1)
  if (kind === 'transfer') rest = rest.filter((w) => !TRANSFER_NOISE.has(w))

  let date
  const hit = findDatePhrase(rest, today)
  if (hit) {
    const day = dayFromSpec(hit.spec, today)
    if (!day) {
      return failure('date', `Sebut satu tanggal, misalnya "kemarin" atau "tanggal 12".`, heard)
    }
    rest.splice(hit.i, hit.len)
    if (day !== today) date = day
  }
  const jam = takeTime(rest, { past: Boolean(date) })
  rest = jam.words.filter((w) => !GLUE.has(w))

  const amount = findAmount(rest)
  if (!amount) {
    return failure('amount', `Nominalnya belum terdengar jelas. Contoh: "${VOICE_EXAMPLE}".`, heard)
  }
  rest.splice(amount.start, amount.end - amount.start)

  const body = rest.join(' ')
  const line = kind === 'transfer'
    ? `pindah ${amount.value} ${body}`
    : `${kind === 'pemasukan' ? '+' : '-'}${amount.value} ${body}`

  /* Wallet tidak disebut → bukan error: pakai wallet terakhir, lalu Tunai, lalu yang pertama
     (urutan yang sama dengan bawaan form Catat). Pengguna melihatnya di form sebelum menyimpan. */
  const live = (ctx.accounts ?? []).filter((a) => !a.archived_at)
  const fallbackId = live.find((a) => a.id === ctx.lastAccountId)?.id
    ?? live.find((a) => a.kind === 'tunai')?.id
    ?? live[0]?.id
  const parsed = parseChat(line, { ...ctx, lastAccountId: fallbackId })

  if (parsed.type !== 'transaction') {
    const msg = parsed.code === 'transfer_format'
      ? `Sebut wallet asal dan tujuan. Contoh: "${VOICE_TRANSFER_EXAMPLE}".`
      : parsed.message
    return failure(parsed.code ?? 'parse', msg, heard)
  }

  /* Nama kategori yang diucapkan menang atas tebakan aturan; sebagian nama hanya mengisi yang kosong. */
  const note = tidyNote(parsed.note)
  const cat = parsed.kind === 'transfer' ? { full: null, partial: null } : spokenCategory(note, parsed.kind, ctx.categories)
  /* Kategori yang sudah diarsipkan tidak ditawarkan di form, jadi tebakan parser ke sana diabaikan. */
  const guessed = (ctx.categories ?? []).some((c) => c.id === parsed.categoryId && !c.archived_at && !c.sistem) ? parsed.categoryId : null
  const categoryId = cat.full ?? guessed ?? cat.partial ?? ''

  const prefill = {
    kind: parsed.kind,
    accountId: parsed.accountId,
    toId: parsed.toAccountId ?? '',
    categoryId,
    amount: parsed.amount,
    note,
    ...(date ? { date } : {}),
    ...(jam.time ? { time: jam.time } : {}),
    heardFull: heard,
    hint: `Dari ucapan: "${short(heard)}". Periksa nominal dan wallet sebelum menyimpan.`,
    /* Form Catat menampilkan `toast` (satu baris) dan `heard` (kutipan di kartu nominal). */
    heard: short(heard),
    toast: 'Terisi dari suara. Cek nominal & wallet.',
  }

  const clar = nameClarify({
    kind: parsed.kind,
    note,
    accountId: parsed.accountId,
    fallbackId,
    categoryId,
  }, { ...ctx, accounts: live })
  if (clar) {
    /* Kata yang salah didengar dibuang dari catatan hanya untuk pilihan wallet;
       nama kategori justru bagian dari catatan. */
    const dropped = new Set(tokenize(clar.heard))
    const stripped = clar.slot === 'account'
      ? tidyNote(note.split(' ').filter((w) => !dropped.has(w.toLowerCase())).join(' '))
      : note
    return {
      kind: 'clarify',
      heard: clar.heard,
      title: clar.slot === 'account' ? 'Wallet mana?' : 'Kategori mana?',
      value: 'Maksudmu?',
      detail: `Terdengar "${clar.heard}".`,
      speak: 'Maksudnya yang mana?',
      prefill,
      options: clar.pool.slice(0, 3).map((it) => ({
        id: it.id,
        kind: clar.slot,
        label: it.name,
        prefill: clar.slot === 'account'
          ? { ...prefill, accountId: it.id, note: stripped, hint: `Dari ucapan: "${short(heard)}". Wallet dipilih: ${it.name}.`, toast: `Terisi dari suara. Wallet: ${it.name}.` }
          : { ...prefill, categoryId: it.id },
      })),
    }
  }

  return { kind: 'catat', heard, parsed, prefill }
}

/* ---------- beberapa transaksi dalam satu ucapan ---------- */

/* Pemisah: kata sambung, "&", atau koma yang TIDAK diikuti angka (koma desimal
   "2,5 juta" bukan pemisah). */
const BATCH_SEP = /\s*(?:;|&|\bdan\b|\blalu\b|\bterus\b|\bkemudian\b|\bserta\b|,(?=\s*[a-zA-Z]))\s*/i

export const MAX_BATCH = 10

/** Potongan ucapan bila benar-benar berisi beberapa transaksi, atau null.
 *  Hanya dipecah kalau SETIAP potongan punya nominal; "makan dan minum 25 ribu"
 *  tetap satu transaksi. */
export function splitVoiceBatch(text) {
  const raw = String(text ?? '').trim()
  const words = tokenize(raw)
  let i = 0
  while (i < words.length && LEAD.has(words[i])) i += 1
  const bare = !TRIGGER.has(words[i]) && KIND.get(words[i]) === 'transfer'
    && words.includes('ke') && findAmount(words.slice(i + 1)) !== null
  if (!TRIGGER.has(words[i]) && !bare) return null

  const parts = raw.split(BATCH_SEP).map((p) => p.trim()).filter(Boolean)
  if (parts.length < 2) return null
  if (!parts.every((p) => findAmount(tokenize(p)))) return null
  return parts
}

/**
 * Satu ucapan berisi beberapa transaksi → daftar prefill, klarifikasi untuk
 * potongan yang ambigu, atau pesan galat. null bila bukan batch.
 *
 * Potongan setelah yang pertama boleh tidak mengulang kata perintah/jenis:
 * "catat pengeluaran makan 25 ribu dan bensin 50 ribu" memakai jenis potongan
 * pertama. Bila satu potongan gagal/ambigu, SELURUH batch ditahan — tidak ada
 * yang disimpan setengah-setengah.
 */
export function parseVoiceBatch(text, ctx = {}, today = '') {
  const parts = splitVoiceBatch(text)
  if (!parts) return null
  if (parts.length > MAX_BATCH) {
    return { kind: 'error', error: `Maksimal ${MAX_BATCH} transaksi dalam satu ucapan.` }
  }

  const items = []
  let kind = null
  for (let i = 0; i < parts.length; i += 1) {
    const segment = parts[i]
    let r = parseVoice(segment, ctx, today)
    if (r.kind === 'search' && kind) r = parseVoice(`catat ${kind} ${segment}`, ctx, today)

    if (r.kind === 'clarify') {
      /* Chip tetap dipakai; setelah diketuk, Dashboard mengulang ucapan penuh
         dengan alias yang baru disimpan. `prefill` tunggal tidak ditawarkan. */
      return { ...r, prefill: undefined, text: String(text).trim(), batch: true, segment: i + 1 }
    }
    if (r.kind !== 'catat') {
      const detail = r.kind === 'error' ? r.error : 'Belum terdengar sebagai transaksi.'
      return { kind: 'error', error: `Bagian ${i + 1} ("${short(segment)}"): ${detail}` }
    }
    if (i === 0) kind = r.prefill.kind
    items.push(r.prefill)
  }
  return { kind: 'batch', heard: String(text).trim(), items }
}
