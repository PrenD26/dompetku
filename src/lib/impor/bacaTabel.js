/* Impor e-statement untuk susunan apa pun: pembaca lokal → susunan tersimpan → Avara AI.

   1. PEMBACA LOKAL (`parseDoc`) dicoba dulu. Hasilnya dipakai bila tidak ada tanda salah baca
      (rantai saldo atau total ringkasan bank tidak cocok).
   2. SUSUNAN TERSIMPAN. Susunan kolom bank yang pernah berhasil dibaca Avara AI disimpan per sidik judul
      tabel (tabel `impor_profil`, dipakai bersama semua pengguna karena isinya hanya posisi kolom, tanpa data
      transaksi). Berkas bank yang sama berikutnya dibaca lokal dengan susunan itu, tanpa AI.
   3. AVARA AI membaca tabel. AI TIDAK menulis tanggal atau nominal: ia hanya menunjuk SEL mana yang berisi
      tanggal, nominal, saldo, dan keterangan tiap transaksi ("12.0" = sel pertama baris 12). Nilainya dibaca
      dari sel itu oleh kode lokal, jadi angka karangan tidak mungkin masuk.
      Hasilnya lalu diperiksa: rantai saldo per baris harus cocok, atau total masuk/keluar harus sama dengan
      ringkasan bank, dan tidak boleh ada baris bertanggal-bernominal yang terlewat. Hanya bacaan yang lolos
      yang susunannya disimpan (langkah 2). Yang tidak lolos tetap ditampilkan dengan peringatan supaya
      pengguna memeriksa sendiri.

   Murni (tanpa React/DOM/jaringan): pemanggilan AI dan Supabase di-inject, diuji lewat
   `node tests/test-baca-tabel.mjs`. */

import {
  linesFromItems, parseStatementDate, findStatementPeriod, findSummary, parseAmount, parseAmountCents,
  amountSign, cleanPdfText, withSaldoChain, saldoMeta, isNoiseLine, letterKey, parseDoc,
} from './impor.js'
import { maskDigits } from './statementAi.js'

export const CHUNK_LINES = 90
const OVERLAP = 8
const MAX_LINES = 1200
const MAX_CELL = 80
const MAX_CELLS = 14
const NEAR = 4            // tanggal, nominal, saldo, keterangan satu transaksi paling jauh 4 baris
const CALL_MS = 45_000
const TOTAL_MS = 150_000
const ROLES = ['date', 'note', 'amount', 'debit', 'credit', 'balance']

const withTimeout = (p, ms) => new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('timeout')), ms)
  Promise.resolve(p).then((v) => { clearTimeout(t); resolve(v) }, (e) => { clearTimeout(t); reject(e) })
})

/* ---------------- Dokumen → baris bernomor ---------------- */

/** Semua baris dokumen dengan sel dan posisinya. Baris CSV/XLSX: sel ke-n berada di x = n × 100. */
export function docLines(doc) {
  const out = []
  if (doc.src === 'pdf') {
    doc.pages.forEach((items, page) => {
      for (const l of linesFromItems(items)) {
        const text = l.cells.map((c) => c.text).join(' ').trim()
        if (!text || isNoiseLine(text)) continue
        out.push({ id: out.length, page, cells: l.cells.map((c) => ({ text: c.text, x: c.x, w: c.w || 0 })) })
      }
    })
  } else {
    (doc.matrix || []).forEach((row, r) => {
      const cells = (Array.isArray(row) ? row : []).map((v) => String(v ?? '').replace(/\s+/g, ' ').trim())
      let last = cells.length - 1
      while (last >= 0 && !cells[last]) last--
      if (last < 0) return
      out.push({ id: out.length, page: 0, row: r, cells: cells.slice(0, last + 1).map((text, i) => ({ text, x: i * 100, w: 0 })) })
    })
  }
  return out.slice(0, MAX_LINES)
}

const center = (c) => c.x + (c.w || 0) / 2

/** Paket untuk AI: baris bernomor, isi sel dipotong dan deretan angka panjang (rekening, kartu) disamarkan. */
export function linesPayload(lines) {
  return lines.map((l) => [l.id, l.cells.slice(0, MAX_CELLS).map((c) => maskCell(c.text).slice(0, MAX_CELL))])
}

/* Tanggal berangka ("2026-12-01", "01-12-2026") tidak ikut disamarkan: AI perlu melihatnya. */
const DATE_LIKE = /^(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}-\d{1,2}-\d{2,4})(?=$|\D)/
function maskCell(text) {
  const t = String(text ?? '')
  const m = DATE_LIKE.exec(t.trim())
  if (!m) return maskDigits(t)
  const lead = t.indexOf(m[1]) + m[1].length
  return t.slice(0, lead) + maskDigits(t.slice(lead))
}

export function chunks(lines, size = CHUNK_LINES, overlap = OVERLAP) {
  const out = []
  for (let s = 0; s < lines.length; s += size - overlap) {
    out.push(lines.slice(s, s + size))
    if (s + size >= lines.length) break
  }
  return out
}

/* ---------------- Keluaran AI → baris transaksi ---------------- */

function cellAt(lines, ref) {
  const m = /^(\d{1,5})\.(\d{1,2})$/.exec(String(ref ?? '').trim())
  if (!m) return null
  const line = lines[+m[1]]
  const cell = line?.cells[+m[2]]
  return cell && cell.text ? { line, cell, key: `${m[1]}.${m[2]}` } : null
}

/* Nominal ditulis apa adanya oleh bank: "- 25.900,00", "Rp50.000", "1,250,000.00 CR", "(25.000)". */
const DIR_SUFFIX = /\s*\b(cr|db|dr|d|k)\.?\s*$/i
function moneyOf(text) {
  const t = String(text ?? '').trim()
  const suf = DIR_SUFFIX.exec(t)
  const bare = suf ? t.slice(0, suf.index) : t
  if (!/\d/.test(bare)) return null
  if (/[a-z]/i.test(bare.replace(/\b(rp|idr)\.?/gi, ''))) return null
  if (/^\d{1,2}[./:]\d{1,2}$/.test(bare.replace(/\s/g, ''))) return null
  const cents = parseAmountCents(bare)
  if (cents == null || cents === 0 || bare.replace(/\D/g, '').length > 15) return null
  let sign = amountSign(bare)
  if (suf) sign = /^(cr|k)$/i.test(suf[1]) ? 1 : -1
  return { cents: Math.abs(cents), sign, value: Math.abs(parseAmount(bare)) }
}

const near = (a, b) => a.line.page === b.line.page && Math.abs(a.line.id - b.line.id) <= NEAR

function guessDayFirst(texts, period) {
  for (const t of texts) {
    if (!parseStatementDate(t, true, period) && parseStatementDate(t, false, period)) return false
  }
  return true
}

/**
 * Keluaran AI ({ header, rows:[{ date, amount, balance, note, dir }] }) → baris impor. Setiap rujukan sel
 * diperiksa; baris yang rujukannya tidak masuk akal dibuang (dihitung di `rejected`).
 */
export function rowsFromRefs(lines, out, period = null) {
  const list = Array.isArray(out?.rows) ? out.rows : []
  const dateTexts = list.map((r) => cellAt(lines, r?.date)?.cell.text).filter(Boolean)
  const dayFirst = guessDayFirst(dateTexts, period)
  const used = new Set()
  const rows = []
  let rejected = 0

  for (const r of list) {
    const d = cellAt(lines, r?.date)
    const a = cellAt(lines, r?.amount)
    const b = r?.balance == null ? null : cellAt(lines, r.balance)
    const date = d ? parseStatementDate(d.cell.text, dayFirst, period) : null
    const money = a ? moneyOf(a.cell.text) : null
    const bal = b && near(a, b) ? moneyOf(b.cell.text) : null
    if (!date || !money || !near(d, a) || used.has(a.key) || (b && b.key === a.key)) { rejected++; continue }
    used.add(a.key)

    const taken = new Set([d.key, a.key, b?.key])
    const notes = (Array.isArray(r.note) ? r.note : [r.note])
      .map((ref) => cellAt(lines, ref))
      .filter((n) => n && !taken.has(n.key) && near(n, a) && !moneyOf(n.cell.text))
      .sort((x, y) => x.line.id - y.line.id || x.cell.x - y.cell.x)
    const note = cleanPdfText(notes.map((n) => n.cell.text).join(' ')) || null
    const aiDir = r.dir === 'in' ? 'pemasukan' : r.dir === 'out' ? 'pengeluaran' : null

    rows.push({
      date,
      rawDate: d.cell.text,
      amount: money.value,
      kind: money.sign < 0 ? 'pengeluaran' : money.sign > 0 ? 'pemasukan' : null,
      note,
      kindGuessed: false,
      category_name: null,
      wallet_name: null,
      saldo: bal ? Math.round(bal.cents / 100) * (/^\s*[-−(]/.test(b.cell.text) ? -1 : 1) : null,
      saldoOk: null,
      raw: [d.cell.text, ...notes.map((n) => n.cell.text), a.cell.text, b?.cell.text].filter(Boolean),
      _at: a.line.id,
      _refs: { date: d, amount: a, balance: bal ? b : null, notes },
      _cents: money.cents,
      _signed: money.sign !== 0,
      _aiDir: aiDir,
    })
  }

  rows.sort((x, y) => x._at - y._at)
  settleKinds(rows)
  return { rows, rejected, dayFirst }
}

/* Arah baris tanpa tanda: rantai saldo dulu, lalu konvensi dokumen (hanya minus yang ditulis = sisanya
   masuk), lalu tebakan AI (ditandai supaya diperiksa), terakhir pengeluaran (ditandai). */
function settleKinds(rows) {
  const dirOf = (cur, other) => {
    if (!other || cur.saldo == null || other.saldo == null) return 0
    const d = cur.saldo - other.saldo
    if (Math.abs(d - cur.amount) <= 1) return 1
    if (Math.abs(d + cur.amount) <= 1) return -1
    return 0
  }
  const minus = rows.filter((r) => r._signed && r.kind === 'pengeluaran').length
  const plus = rows.filter((r) => r._signed && r.kind === 'pemasukan').length
  rows.forEach((r, i) => {
    r._unsigned = !r._signed
    if (r.kind) return
    const ev = [dirOf(r, rows[i - 1]), dirOf(r, rows[i + 1])].filter(Boolean)
    const up = ev.includes(1)
    const down = ev.includes(-1)
    if (up !== down) r.kind = up ? 'pemasukan' : 'pengeluaran'
    else if (minus > 0 && plus === 0) r.kind = 'pemasukan'
    else if (r._aiDir) { r.kind = r._aiDir; r.kindGuessed = true; r.kindAi = true }
    else { r.kind = 'pengeluaran'; r.kindGuessed = true }
  })
}

/* ---------------- Pemeriksaan ---------------- */

/**
 * Memeriksa bacaan terhadap isi dokumen sendiri. Lolos bila (a) rantai saldo cocok di semua baris dan, bila
 * bank menulis ringkasan, saldo akhirnya sama; atau (b) total masuk dan keluar sama persis dengan ringkasan
 * bank. Selain itu tidak boleh ada pasangan tanggal + nominal di area tabel yang tidak terbaca.
 */
export function verifyRows(rows, lines, { summary = {}, headerId = null, period = null, dayFirst = true } = {}) {
  const problems = []
  if (!rows.length) return { ok: false, how: null, problems: ['tidak ada transaksi'], meta: null }

  const chained = withSaldoChain(rows).rows
  const meta = saldoMeta(chained)
  const masuk = rows.filter((r) => r.kind === 'pemasukan').reduce((s, r) => s + r._cents, 0)
  const keluar = rows.filter((r) => r.kind === 'pengeluaran').reduce((s, r) => s + r._cents, 0)

  const allSaldo = rows.every((r) => r.saldo != null)
  const chainOk = allSaldo && rows.length >= 2 && meta.tidakCocok === 0
  const endOk = summary.akhir == null || (meta.akhir != null && Math.abs(meta.akhir * 100 - summary.akhir) <= 100) ||
    (allSaldo && [rows[0], rows[rows.length - 1]].some((r) => Math.abs(r.saldo * 100 - summary.akhir) <= 100))
  const totalsOk = summary.masuk != null && summary.keluar != null &&
    Math.abs(masuk - Math.abs(summary.masuk)) <= 1 && Math.abs(keluar - Math.abs(summary.keluar)) <= 1

  if (allSaldo && meta.tidakCocok) problems.push(`${meta.tidakCocok} baris tidak cocok dengan saldo berjalan`)
  if (!endOk) problems.push('saldo akhir tidak sama dengan ringkasan bank')
  if (summary.masuk != null && summary.keluar != null && !totalsOk) problems.push('total masuk/keluar tidak sama dengan ringkasan bank')

  /* Baris yang terlewat: sel tanggal di bawah judul tabel yang punya nominal di dekatnya, tetapi tidak dipakai. */
  const usedDates = new Set(rows.map((r) => r._refs.date.line.id))
  const usedMoney = new Set(rows.flatMap((r) => [r._refs.amount.key, r._refs.balance?.key]).filter(Boolean))
  let missed = 0
  for (const l of lines) {
    if (headerId != null && l.id <= headerId) continue
    if (usedDates.has(l.id)) continue
    if (!l.cells.some((c) => parseStatementDate(c.text, dayFirst, period))) continue
    const hasMoney = lines.some((o) => o.page === l.page && Math.abs(o.id - l.id) <= 1 &&
      o.cells.some((c, ci) => moneyOf(c.text) && !usedMoney.has(`${o.id}.${ci}`)))
    if (hasMoney) missed++
  }
  if (missed) problems.push(`${missed} baris bertanggal belum terbaca`)

  const ok = !missed && ((chainOk && endOk) || totalsOk)
  return { ok, how: ok ? (chainOk && endOk ? 'saldo' : 'ringkasan') : null, problems, meta, masuk, keluar }
}

/* ---------------- Susunan (dipelajari dari bacaan yang lolos) ---------------- */

/**
 * Susunan kolom dari bacaan yang lolos pemeriksaan: sidik judul tabel + rentang x tiap peran. Nominal yang
 * terbagi dua kelompok x dengan arah yang konsisten menjadi kolom debit dan kredit. Mengembalikan null bila
 * kolomnya tidak konsisten (mis. statement berbentuk kartu), sehingga dokumen seperti itu selalu lewat AI.
 */
export function deriveLayout(rows, lines, { src, headerId, dayFirst = true } = {}) {
  const head = headerId == null ? null : lines[headerId]
  const fp = head ? letterKey(head.cells.map((c) => c.text).join(' ')) : ''
  if (fp.length < 8 || rows.length < 2) return null

  const pad = src === 'pdf' ? 8 : 10
  const span = (cells) => {
    const xs = cells.map(center)
    return { lo: Math.min(...xs) - pad, hi: Math.max(...xs) + pad }
  }
  const groups = { date: [], note: [], balance: [] }
  for (const r of rows) {
    groups.date.push(r._refs.date.cell)
    if (r._refs.balance) groups.balance.push(r._refs.balance.cell)
    if (r._refs.notes.length) groups.note.push(...r._refs.notes.map((n) => n.cell))
  }

  const bounds = []
  const amounts = rows.map((r) => ({ x: center(r._refs.amount.cell), kind: r.kind, cell: r._refs.amount.cell }))
    .sort((a, b) => a.x - b.x)
  let split = -1
  let gap = 0
  for (let i = 1; i < amounts.length; i++) {
    const g = amounts[i].x - amounts[i - 1].x
    if (g > gap) { gap = g; split = i }
  }
  const minGap = src === 'pdf' ? 30 : 50
  const left = split > 0 ? amounts.slice(0, split) : []
  const right = split > 0 ? amounts.slice(split) : []
  const pure = (list) => list.length && list.every((a) => a.kind === list[0].kind)
  if (gap >= minGap && pure(left) && pure(right) && left[0].kind !== right[0].kind) {
    for (const part of [left, right]) {
      bounds.push({ role: part[0].kind === 'pengeluaran' ? 'debit' : 'credit', ...span(part.map((a) => a.cell)) })
    }
  } else {
    bounds.push({ role: 'amount', ...span(amounts.map((a) => a.cell)) })
  }
  bounds.push({ role: 'date', ...span(groups.date) })
  if (groups.balance.length) bounds.push({ role: 'balance', ...span(groups.balance) })
  if (groups.note.length) bounds.push({ role: 'note', ...span(groups.note) })

  bounds.sort((a, b) => a.lo - b.lo)
  for (let i = 1; i < bounds.length; i++) if (bounds[i].lo < bounds[i - 1].hi) return null
  if (src === 'tabel') {
    const cols = bounds.map((b) => Math.round((b.lo + b.hi) / 2 / 100))
    if (new Set(cols).size !== cols.length) return null
  }
  /* Kolom nominal tunggal tanpa tanda yang ternyata uang masuk (blu): simpan supaya pembaca lokal tahu. */
  const unsignedIn = rows.some((r) => r._unsigned && r.kind === 'pemasukan' && !r.kindGuessed)
  return {
    v: 1, src, fp, dayFirst,
    bounds: bounds.map((b) => ({ role: b.role, lo: Math.round(b.lo * 10) / 10, hi: Math.round(b.hi * 10) / 10 })),
    unsigned: unsignedIn ? 'pemasukan' : null,
  }
}

/** Susunan yang aman dipakai (dari server, bisa ditulis pengguna lain): bentuknya diperiksa ketat. */
export function cleanLayout(p) {
  if (!p || typeof p !== 'object' || p.v !== 1) return null
  if (p.src !== 'pdf' && p.src !== 'tabel') return null
  if (typeof p.fp !== 'string' || !/^[a-z]{8,400}$/.test(p.fp)) return null
  if (!Array.isArray(p.bounds) || p.bounds.length < 2 || p.bounds.length > 8) return null
  const bounds = []
  for (const b of p.bounds) {
    if (!b || !ROLES.includes(b.role) || !Number.isFinite(b.lo) || !Number.isFinite(b.hi) || b.hi <= b.lo) return null
    bounds.push({ role: b.role, lo: b.lo, hi: b.hi })
  }
  if (!bounds.some((b) => b.role === 'date')) return null
  if (!bounds.some((b) => ['amount', 'debit', 'credit'].includes(b.role))) return null
  return {
    v: 1, src: p.src, fp: p.fp, dayFirst: p.dayFirst !== false, bounds,
    unsigned: p.unsigned === 'pemasukan' || p.unsigned === 'pengeluaran' ? p.unsigned : null,
  }
}

/** Sidik kandidat: setiap baris di awal dokumen bisa jadi judul tabel. */
export function candidatePrints(lines, max = 60) {
  const set = new Set()
  for (const l of lines.slice(0, max)) {
    const k = letterKey(l.cells.map((c) => c.text).join(' '))
    if (k.length >= 8 && k.length <= 400) set.add(k)
  }
  return [...set]
}

/* ---------------- Avara AI ---------------- */

export function bacaPayload(chunk) {
  return { mode: 'baca', lines: linesPayload(chunk) }
}

/**
 * Membaca dokumen lewat AI, per potongan baris. Tidak pernah melempar galat: gagal → { rows: [] }.
 */
export async function readWithAi(doc, { invoke, onProgress, callMs = CALL_MS, totalMs = TOTAL_MS } = {}) {
  const lines = docLines(doc)
  const linesByPage = []
  for (const l of lines) (linesByPage[l.page] ||= []).push(l)
  const period = findStatementPeriod(linesByPage.filter(Boolean))
  const summary = findSummary(linesByPage.filter(Boolean))
  const merged = { header: null, rows: [] }
  const parts = chunks(lines)
  const started = Date.now()
  let failed = 0

  for (let i = 0; i < parts.length; i++) {
    if (Date.now() - started > totalMs) { failed += parts.length - i; break }
    onProgress?.(i + 1, parts.length)
    let out
    try {
      out = await withTimeout(invoke(bacaPayload(parts[i])), callMs)
    } catch {
      failed++
      continue
    }
    const ids = new Set(parts[i].map((l) => String(l.id)))
    const h = out?.header
    if (merged.header == null && h != null && ids.has(String(h))) merged.header = Number(h)
    for (const r of Array.isArray(out?.rows) ? out.rows : []) {
      if (r && typeof r === 'object' && ids.has(String(r.amount ?? '').split('.')[0])) merged.rows.push(r)
    }
  }

  const res = rowsFromRefs(lines, merged, period)
  const check = verifyRows(res.rows, lines, { summary, headerId: merged.header, period, dayFirst: res.dayFirst })
  if (failed) {
    check.ok = false
    check.problems.push(`${failed} bagian dokumen gagal dibaca Avara AI`)
  }
  const layout = check.ok ? deriveLayout(res.rows, lines, { src: doc.src, headerId: merged.header, dayFirst: res.dayFirst }) : null
  return { ...res, lines, summary, period, headerId: merged.header, check, layout }
}

/** Hasil AI → bentuk yang sama dengan `parseDoc`. */
function toResult(doc, ai) {
  const rows = withSaldoChain(ai.rows.map(({ _at, _refs, _cents, _signed, _aiDir, _unsigned, ...r }) => r)).rows
  let meta = saldoMeta(rows)
  if (!rows.some((r) => r.saldo != null) && ai.summary.akhir != null) {
    const dates = rows.map((r) => r.date).sort()
    meta = {
      awal: ai.summary.awal == null ? null : Math.round(ai.summary.awal / 100),
      akhir: Math.round(ai.summary.akhir / 100),
      tanggal: dates[dates.length - 1] || null,
      masuk: Math.round(ai.check.masuk / 100),
      keluar: Math.round(ai.check.keluar / 100),
      diperiksa: 0, tidakCocok: 0, valid: ai.check.ok, walletNames: [], sumber: 'ringkasan',
    }
  }
  const warnings = []
  if (!ai.check.ok) {
    warnings.push(`Avara AI membaca tabel ini, tetapi hasilnya belum bisa dipastikan (${ai.check.problems.join('; ') || 'tidak ada saldo atau ringkasan untuk dicocokkan'}). Periksa setiap baris sebelum menyimpan.`)
  }
  if (ai.rejected) warnings.push(`${ai.rejected} bacaan Avara AI dibuang karena tidak sesuai isi berkas.`)
  const guessed = rows.filter((r) => r.kindAi).length
  if (guessed) warnings.push(`${guessed} baris: arah masuk/keluar ditebak Avara AI, periksa kembali.`)
  const headRow = doc.src === 'tabel' && ai.headerId != null ? ai.lines[ai.headerId]?.row : null
  const head = parseDocHead(doc, headRow)
  return { rows, warnings, dayFirst: ai.dayFirst, period: ai.period, meta, head }
}

function parseDocHead(doc, headerRow) {
  if (doc.src === 'pdf') {
    try { return parseDoc(doc, {}).head } catch { /* pembaca lokal gagal: kepala diambil langsung */ }
    return docLines(doc).slice(0, 18).map((l) => l.cells.map((c) => c.text).join(' '))
  }
  return (doc.matrix || []).slice(0, headerRow ?? 8).map((r) => (r || []).join(' ').trim()).filter(Boolean)
}

/* ---------------- Alur lengkap ---------------- */

/** Hasil baca dianggap layak bila ada baris dan tidak ada tanda salah baca dari saldo/ringkasan bank. */
export const trustworthy = (res) => !!res && res.rows?.length > 0 && res.meta?.valid !== false

/**
 * Lokal → susunan tersimpan → Avara AI. `profiles.find(prints)` mengembalikan daftar susunan,
 * `profiles.save(layout)` menyimpan susunan baru (keduanya boleh gagal). `onStage('profil' | 'ai', info)`
 * dipanggil saat berpindah tahap. Melempar galat hanya bila tidak ada satu pun bacaan.
 */
export async function smartParse(doc, { opts = {}, profiles = {}, ai = {}, onStage } = {}) {
  let local = null
  let localErr = null
  try { local = parseDoc(doc, opts) } catch (e) { localErr = e }
  if (trustworthy(local)) return { ...local, via: 'lokal' }

  const lines = docLines(doc)
  if (typeof profiles.find === 'function') {
    let found = []
    try { found = (await profiles.find(candidatePrints(lines))) || [] } catch { found = [] }
    for (const raw of found) {
      const layout = cleanLayout(raw)
      if (!layout || layout.src !== doc.src) continue
      onStage?.('profil')
      try {
        const res = parseDoc(doc, { ...opts, layout })
        if (trustworthy(res) && (res.meta?.diperiksa > 0 || res.meta?.sumber === 'ringkasan')) return { ...res, via: 'profil' }
      } catch { /* susunan tidak cocok untuk berkas ini: coba yang lain */ }
    }
  }

  if (ai.enabled && typeof ai.invoke === 'function') {
    onStage?.('ai', { done: 0, all: 0 })
    const read = await readWithAi(doc, { invoke: ai.invoke, onProgress: (done, all) => onStage?.('ai', { done, all }) })
    if (read.check.ok) {
      if (read.layout && typeof profiles.save === 'function') {
        Promise.resolve().then(() => profiles.save(read.layout)).catch(() => {})
      }
      return { ...toResult(doc, read), via: 'ai' }
    }
    if (local?.rows?.length) {
      return { ...local, warnings: [...(local.warnings || []), 'Avara AI juga tidak bisa memastikan isi berkas ini. Periksa setiap baris sebelum menyimpan.'], via: 'lokal' }
    }
    if (read.rows.length) return { ...toResult(doc, read), via: 'ai' }
  }

  if (local) return { ...local, via: 'lokal' }
  const hint = ai.enabled ? '' : ' Nyalakan Avara AI supaya susunan statement yang belum dikenal bisa dibaca.'
  throw new Error((localErr?.message || 'Gagal membaca berkas.') + hint)
}
