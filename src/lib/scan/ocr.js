/* OCR struk (jalur lokal): seluruh proses berjalan di perangkat. Foto hanya dipakai untuk
   membaca teks, lalu dibuang — tidak diunggah dan tidak disimpan di mana pun.
   Jalur ini dipakai bila Avara AI mati, atau sebagai cadangan bila Avara AI gagal membaca foto
   (lihat `receiptAi.js`: bila Avara AI menyala, foto dibaca AI sepenuhnya dan OCR ini tidak jalan). */

/* ---------- OCR ---------- */

import { fixLetters } from './letters.js'
import { reconcileLines } from './reconcile.js'

let workerPromise = null
let onProgress = () => {}
let pass = { index: 1, total: 2 }

function startWorker() {
  return import('tesseract.js')
    .then(({ createWorker }) => createWorker('ind', 1, { logger: (m) => onProgress({ ...m, ...pass }) }))
    .catch((e) => {
      workerPromise = null
      throw new Error(/fetch|network|load/i.test(e?.message ?? '')
        ? 'Gagal mengunduh mesin OCR. Sambungkan internet sekali untuk mengunduhnya.'
        : e?.message || 'Gagal menyiapkan mesin OCR')
    })
}

/* Dua lintasan. PSM 3 (otomatis) bagus untuk screenshot yang rapi; foto struk
   yang miring/berkolom sering baru terbaca di PSM 6 (satu blok teks). Tapi
   PSM 6 justru merusak screenshot (51 → 14 kata), jadi lintasan kedua hanya
   dijalankan bila lintasan pertama memang gagal. */
export async function readText(canvas, progress) {
  onProgress = progress || (() => {})
  if (!workerPromise) workerPromise = startWorker()
  const worker = await workerPromise
  const tries = []
  for (const psm of ['3', '6']) {
    pass = { index: tries.length + 1, total: 2 }
    const { data } = await worker.recognize(
      canvas,
      { tessedit_pageseg_mode: psm, user_defined_dpi: '300' },
      { text: true, tsv: true },
    )
    const text = data?.text || ''
    const tsv = data?.tsv || ''
    const conf = Number(data?.confidence) || 0
    tries.push({ psm, text, tsv, conf, parsed: parseReceipt(text, { tsv }) })
    const good = tries[tries.length - 1].parsed
    if (good.amount != null && good.confidence !== 'low') break
    if (psm === '3' && good.amount != null && conf >= 45) break
  }

  const rank = (t) =>
    (t.parsed.amount == null ? 0 : t.parsed.confidence === 'high' ? 400 : t.parsed.confidence === 'medium' ? 250 : 120) +
    t.conf / 5 +
    Math.min(20, (t.parsed.candidates?.length || 0) * 2)
  const best = tries.reduce((a, b) => (rank(b) > rank(a) ? b : a))
  return {
    text: best.text,
    /* Teks yang sama dengan kata ragu ditandai ⟨…⟩, khusus untuk Avara AI (lihat `markedText`). */
    marked: markedText(best.tsv),
    tsv: best.tsv,
    parsed: best.parsed,
    confidence: best.conf,
    psm: best.psm,
    passes: tries.length,
  }
}

export async function stopOcr() {
  const p = workerPromise
  workerPromise = null
  if (!p) return
  try { await (await p).terminate() } catch { /* sudah mati */ }
}

/* ---------- Parsing ---------- */

const MONTHS = {
  jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7,
  agu: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12,
}

/* Label yang tegas: di bukti transfer, "Jumlah Transfer" adalah uang yang
   benar-benar dikirim, sedangkan "Jumlah Total" sudah termasuk biaya admin. */
const TOTAL_STRONG = /\b(jumlah|nominal|total|nilai)\s*(transfer|dikirim|dibayar|diterima)\b/i
const TOTAL_LABEL = /\b(grand\s*total|total|jumlah|nominal|take\s*home|thp\b|gaji\s*bersih|net\s*(salary|pay)|diterima|dibayar|bayar)\b/i
/* Baris ini bukan nominal transaksi: subtotal, biaya, pajak, kembalian, saldo. */
const TOTAL_NOISE = /\b(sub\s*total|jumlah\s*total|biaya|admin(istrasi)?|fee|materai|ppn|pajak|tax|diskon|discount|potongan|tunai|cash|kembali|kembalian|change|dpp|hemat|voucher|poin|point|saldo|bunga|denda)\b/i
/* Nomor identitas: NPWP, NIK, rekening, nomor transaksi. */
const ID_LINE = /\b(npwp|npwpd|nik|nib|rekening|no\.?\s*(rek|akun|hp|telp|telpon|transaksi|referensi|ref|kartu))\b/i

const MERCHANT_SKIP = /(bukti|hasil\s+transfer|transfer\s+berhasil|pembayaran\s+diterima|transaksi\s+berhasil|struk|nota|invoice|kwitansi|resi|detail|saldo|mutasi|riwayat|selamat|terima\s+kasih|alamat|telp|tlp|www\.|http|@|jl\.|jalan|kec\.|kab\.|kota|provinsi)/i

const STRIP_DATE = /\b\d{1,2}\s*[/\-.]\s*\d{1,2}\s*[/\-.]\s*\d{2,4}\b/g
const STRIP_ISO = /\b\d{4}-\d{2}-\d{2}\b/g
const STRIP_NAMED_DATE = /\b\d{1,2}\s+(jan|feb|mar|apr|mei|may|jun|jul|agu|agt|aug|sep|okt|oct|nov|des|dec)[a-z]*\.?\s+\d{2,4}\b/gi
const STRIP_MONTH_YEAR = /\b(jan|feb|mar|apr|mei|may|jun|jul|agu|agt|aug|sep|okt|oct|nov|des|dec)[a-z]*\.?\s+\d{4}\b/gi
/* Jam: 14:01, 14:01:33, 14.01 (tapi bukan 17.12.2024). */
const STRIP_TIME = /\b\d{1,2}:\d{2}(?::\d{2})?\b|\b\d{1,2}\.\d{2}(?![\d.,/:-])/g

const plausible = (n) => Number.isFinite(n) && n >= 500 && n <= 1e10

/* "125.000" / "125,000" / "125.000,00" / "1.250.000" -> 125000 */
export function toNumber(raw) {
  let s = String(raw ?? '').replace(/[^\d.,]/g, '')
  if (!s) return NaN
  const hasDot = s.includes('.')
  const hasComma = s.includes(',')
  if (hasDot && hasComma) {
    s = s.lastIndexOf('.') > s.lastIndexOf(',')
      ? s.replace(/,/g, '')                       // 1,250,000.00
      : s.replace(/\./g, '').replace(',', '.')    // 1.250.000,00
  } else if (hasDot) {
    s = /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s.replace(/\.(?=\d{3}\b)/g, '')
  } else if (hasComma) {
    s = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.')
  }
  const n = Number.parseFloat(s)
  return Number.isFinite(n) ? Math.round(n) : NaN
}

/* NPWP/NIK/nomor rekening sering tampil sebagai angka besar dan sempat
   diambil sebagai nominal (contoh nyata: 51.62616625.000 → 62.616.625). */
const looksLikeId = (token) => {
  const digits = token.replace(/[^\d]/g, '')
  if (digits.length >= 12) return true
  if (/^\d{1,2}\.\d{6,}\.\d{2,}$/.test(token)) return true
  if (/^(62|0)8\d{7,}$/.test(digits)) return true
  return false
}

/* Printer termal sering mencetak nol bergaris; OCR membacanya sebagai a, o, @, atau 8, dan "4.000" kadang
   keluar sebagai "4, 000". Dibetulkan HANYA di kelompok tiga angka sesudah pemisah ribuan, karena di sana
   huruf tidak mungkin angka sungguhan: "Rp 19. aaa" → "Rp 19.000", "15.088" → "15.000". Kelompok yang
   bisa saja nominal sungguhan (800, 880) dibiarkan. Angka di depannya tidak pernah diubah. */
export function repairAmounts(line) {
  return String(line ?? '')
    .replace(/(\d)([.,])\s+(?=[0-9Ooa@A8]{3}(?![\p{L}\d]))/gu, '$1$2')
    .replace(/(\d[.,])([0-9Ooa@A8]{3})(?![\p{L}\d])/gu, (all, head, grp) => {
      const lookalike = /[Ooa@A]/.test(grp) && /^[0Ooa@A8]{3}$/.test(grp)
      return lookalike || ['888', '088', '808', '008'].includes(grp) ? `${head}000` : all
    })
}

/* Angka di satu baris, setelah tanggal/jam/nomor identitas dibuang.
   Mengembalikan [{ value, conf }]. */
function numbersIn(line, conf = 100) {
  const clean = String(line)
    .replace(STRIP_ISO, ' ')
    .replace(STRIP_NAMED_DATE, ' ')
    .replace(STRIP_MONTH_YEAR, ' ')
    .replace(STRIP_DATE, ' ')
    .replace(STRIP_TIME, ' ')
  const out = []
  for (const raw of clean.match(/[A-Za-z]*\d[\d.,]*[A-Za-z]*/g) || []) {
    const token = raw.replace(/^(rp|idr)/i, '').replace(/(rp|idr)$/i, '')
    if (!token || /\p{L}/u.test(token)) continue
    if (looksLikeId(token)) continue
    const value = toNumber(token)
    if (plausible(value)) out.push({ value, conf })
  }
  return out
}

/* Semua nominal yang masuk akal di seluruh teks (tanpa tanggal/jam/nomor identitas). Dipakai
   `receiptAi.js` untuk menolak angka keluaran AI yang tidak benar-benar tercetak di struk. */
export function allNumbers(text) {
  const out = new Set()
  for (const line of String(text ?? '').split(/\r?\n/)) {
    for (const n of numbersIn(line)) out.add(n.value)
  }
  return out
}

const iso = (d) => d.toISOString().slice(0, 10)
const DAY = 864e5

/* Baris disusun ulang dari TSV memakai tumpang-tindih vertikal, bukan dari
   teks polos. Di PSM 3 label "TOTAL" dan angkanya kadang keluar sebagai dua
   baris terpisah; pengelompokan ini menyatukannya kembali. */
function rowsFromTsv(tsv) {
  const words = []
  for (const line of String(tsv || '').split(/\r?\n/).slice(1)) {
    const c = line.split('\t')
    if (c.length < 12 || c[0] !== '5') continue
    const conf = Number(c[10])
    const text = c[11]
    if (!text || text === '-1' || !Number.isFinite(conf) || conf < 0) continue
    words.push({
      text,
      left: Number(c[6]),
      top: Number(c[7]),
      height: Number(c[9]) || 8,
      conf,
    })
  }
  if (!words.length) return []
  const mid = (w) => w.top + w.height / 2
  words.sort((a, b) => mid(a) - mid(b) || a.left - b.left)

  const rows = []
  for (const w of words) {
    let target = null
    for (let i = rows.length - 1; i >= 0 && i >= rows.length - 4; i--) {
      const r = rows[i]
      if (Math.abs(r.mid - mid(w)) <= Math.max(4, Math.min(r.h, w.height) * 0.6)) {
        target = r
        break
      }
    }
    if (!target) {
      rows.push({ mid: mid(w), h: w.height, words: [w] })
      continue
    }
    target.words.push(w)
    target.mid = target.words.reduce((s, x) => s + mid(x), 0) / target.words.length
    target.h = Math.max(target.h, w.height)
  }

  rows.sort((a, b) => a.mid - b.mid)
  return rows
    .map((r) => {
      const ws = r.words.sort((a, b) => a.left - b.left)
      return {
        text: ws.map((w) => w.text).join(' ').replace(/\s+/g, ' ').trim(),
        marked: ws.map((w) => (w.conf < LOW_CONF && /\p{L}/u.test(w.text) ? `⟨${w.text}⟩` : w.text)).join(' ').replace(/\s+/g, ' ').trim(),
        conf: ws.reduce((s, w) => s + w.conf, 0) / ws.length,
      }
    })
    .filter((r) => r.text)
}

/* Kata dengan keyakinan Tesseract di bawah ini dianggap kemungkinan salah baca huruf. */
const LOW_CONF = 65

/** Teks per baris dengan kata berhuruf yang ragu dibungkus ⟨…⟩ ("⟨1NDOMIE⟩ GORENG 7.000").
 *  Kosong bila tidak ada TSV. Angka tidak pernah ditandai: nominal divalidasi terhadap teks polos. */
export function markedText(tsv) {
  return rowsFromTsv(tsv).map((r) => r.marked).filter(Boolean).join('\n')
}

const toRows = (text, tsv) => {
  const fromTsv = rowsFromTsv(tsv)
  /* Nol salah baca dibetulkan dua tahap: per kata (`repairAmounts`), lalu dengan pemeriksa aritmetika struk
     (`reconcileLines`: jumlah item = total, bayar − kembali = total). */
  if (fromTsv.length) {
    const fixed = reconcileLines(fromTsv.map((r) => repairAmounts(r.text)))
    return fromTsv.map((r, i) => ({ ...r, text: fixed[i] }))
  }
  const lines = reconcileLines(String(text || '')
    .split(/\r?\n/)
    .map((l) => repairAmounts(l.replace(/\s+/g, ' ').trim()))
    .filter(Boolean))
  return lines.map((t) => ({ text: t, conf: 100 }))
}

/* ---------- Nominal ---------- */

/* Hasil: { amount, confidence, candidates }.
   amount null = jangan diisikan otomatis ke form. */
function pickAmount(rows) {
  const labeled = []
  rows.forEach((row, i) => {
    const line = row.text
    if (ID_LINE.test(line)) return
    if (!TOTAL_LABEL.test(line)) return
    if (TOTAL_NOISE.test(line) && !/grand\s*total/i.test(line)) return
    const nums = numbersIn(line, row.conf)
    if (!nums.length) return
    const strong = TOTAL_STRONG.test(line)
    /* "Total Belanja / Grand Total" lebih dipercaya daripada "Bayar" (uang diserahkan, sering + kembalian). */
    const isTotalWord = /\b(grand\s*total|total\s*belanja|total\s*tagihan|total\s*harga|total)\b/i.test(line)
    const isPayOnly = /\b(bayar|dibayar)\b/i.test(line) && !isTotalWord
    const best = nums.reduce((a, b) => (b.value > a.value ? b : a))
    labeled.push({
      value: best.value,
      conf: Math.min(row.conf, best.conf),
      tier: strong ? 1 : isTotalWord ? 2 : isPayOnly ? 4 : 3,
      label: line.slice(0, 40),
      index: i,
    })
  })

  /* Kandidat cadangan: angka besar tanpa label, hanya untuk chip pilihan.
     Tidak pernah dipakai sebagai isi otomatis. */
  const loose = []
  rows.forEach((row) => {
    if (ID_LINE.test(row.text) || /\b(no|nomor|nomer|kode|ref|struk|nota|invoice|kartu)\b/i.test(row.text)) return
    if (TOTAL_LABEL.test(row.text) || TOTAL_NOISE.test(row.text)) return
    for (const n of numbersIn(row.text, row.conf)) {
      if (n.value >= 1000) loose.push({ value: n.value, conf: n.conf, tier: 3, label: row.text.slice(0, 40) })
    }
  })

  labeled.sort((a, b) => a.tier - b.tier || b.value - a.value)
  loose.sort((a, b) => b.value - a.value)

  const seen = new Set()
  const candidates = []
  for (const c of [...labeled, ...loose]) {
    if (seen.has(c.value)) continue
    seen.add(c.value)
    candidates.push(c)
    if (candidates.length >= 5) break
  }

  const best = labeled.find((c) => c.tier === 1) || labeled[0] || null
  if (!best) return { amount: null, confidence: 'low', candidates }

  const distinct = new Set(labeled.map((c) => c.value))
  const unsure = best.conf < 45 || (best.tier === 2 && distinct.size > 2)
  return {
    amount: best.value,
    confidence: unsure ? 'medium' : 'high',
    candidates,
  }
}

/* ---------- Tanggal ---------- */

function dateFrom(line) {
  const text = String(line).replace(STRIP_TIME, ' ')

  const isoMatch = text.match(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/)
  if (isoMatch) {
    const d = new Date(Date.UTC(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3])))
    if (d.getUTCMonth() === Number(isoMatch[2]) - 1) return d
  }

  const num = text.match(/\b(\d{1,2})\s*[/\-.]\s*(\d{1,2})\s*[/\-.]\s*(\d{2,4})\b/)
  if (num) {
    const a = Number(num[1])
    const b = Number(num[2])
    const yy = Number(num[3]) < 100 ? 2000 + Number(num[3]) : Number(num[3])
    /* Indonesia pakai dd/mm. Kalau salah satu > 12, urutannya sudah pasti. */
    const order = a > 12 ? [a, b] : b > 12 ? [b, a] : [a, b]
    const d = new Date(Date.UTC(yy, order[1] - 1, order[0]))
    if (d.getUTCDate() === order[0] && d.getUTCMonth() === order[1] - 1) return d
  }

  const named = text.match(/\b(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{2,4})\b/)
  if (named) {
    const mm = MONTHS[named[2].slice(0, 3).toLowerCase()]
    if (mm) {
      const yy = Number(named[3]) < 100 ? 2000 + Number(named[3]) : Number(named[3])
      const d = new Date(Date.UTC(yy, mm - 1, Number(named[1])))
      if (d.getUTCDate() === Number(named[1])) return d
    }
  }
  return null
}

/* Jendela lebar: struk lama dan slip gaji bisa berumur beberapa tahun. */
function pickDate(rows) {
  const now = Date.now()
  const ok = (d) => {
    const t = d.getTime()
    return t >= now - 1095 * DAY && t <= now + 2 * DAY
  }
  const labelled = /\b(tanggal|tgl|date|waktu\s*(transaksi|pembayaran|transfer)?|dibayar\s*pada)\b/i
  const passes = [
    rows.filter((r) => labelled.test(r.text)),
    rows,
  ]
  for (const group of passes) {
    for (const row of group) {
      const d = dateFrom(row.text)
      if (d && ok(d)) return iso(d)
    }
  }
  return null
}

/* ---------- Jam ---------- */

/* Jam tercetak: 14:01, 14:01:33, 14.01 (titik hanya bila bukan bagian tanggal), atau "jam 14.01". */
const CLOCK = /(?<![\d.:/-])([01]?\d|2[0-3])\s*[:.]\s*([0-5]\d)(?:\s*[:.]\s*[0-5]\d)?(?![\d.:/-])/

function clockFrom(line) {
  const text = String(line).replace(STRIP_ISO, ' ').replace(STRIP_NAMED_DATE, ' ').replace(STRIP_DATE, ' ')
  const m = text.match(CLOCK)
  if (!m) return null
  const withColon = /:/.test(m[0])
  const labelled = /\b(jam|pukul|waktu|time|wib|wita|wit)\b/i.test(text)
  /* "14.01" tanpa titik dua dan tanpa label bisa saja harga kecil atau nomor; hanya dipercaya di baris tanggal. */
  if (!withColon && !labelled && !dateFrom(line)) return null
  return `${String(m[1]).padStart(2, '0')}:${m[2]}`
}

/* Jam transaksi: baris berlabel (jam/waktu/pukul) dulu, lalu baris yang memuat tanggal, lalu baris mana pun
   yang jelas berbentuk jam (pakai titik dua). Hasil "HH:MM" atau null. */
function pickTime(rows) {
  const head = rows.slice(0, 14)
  const passes = [
    rows.filter((r) => /\b(jam|pukul|waktu|time)\b/i.test(r.text)),
    head.filter((r) => dateFrom(r.text)),
    rows.filter((r) => /\d{1,2}\s*:\s*\d{2}/.test(r.text)),
  ]
  for (const group of passes) {
    for (const row of group) {
      const t = clockFrom(row.text)
      if (t) return t
    }
  }
  return null
}

/* ---------- Alamat ---------- */

const ADDRESS_LINE = /\b(jl\.?|jalan|jln\.?|kec\.?|kel\.?|kab\.?|kota|ruko|blok|komp(lek)?|gg\.?|raya|no\.?\s*\d+)\b/i

/* Alamat/cabang singkat dari kepala struk (maks. 2 baris pertama yang berbentuk alamat). */
function pickAddress(rows) {
  const out = []
  for (const row of rows.slice(0, 8)) {
    if (!ADDRESS_LINE.test(row.text) || dateFrom(row.text)) continue
    const line = fixLetters(row.text.replace(/[^\p{L}\p{N} .,/&'()-]/gu, ' ').replace(/\s+/g, ' ').trim())
    if (line.length < 6) continue
    out.push(line)
    if (out.length >= 2) break
  }
  return out.join(', ').slice(0, 80)
}

/* ---------- Rincian belanja ---------- */

const ITEM_STOP = /\b(sub\s*total|total|jumlah\s*(item|total)|ppn|pajak|tax|dpp|tunai|cash|kembali|kembalian|change|debit|kredit|qris|bayar)\b/i
/* Baris meta/voucher/poin — bukan barang. Diskon per barang ditangani terpisah (ITEM_DISC). */
const ITEM_SKIP = /\b(hemat|voucher|v\.?\s*belanja|poin|point|member|kasir|operator|no\.?|nomor|struk|nota|invoice|tanggal|tgl|jam|pukul|npwp|telp|tlp|www|http)\b/i
const ITEM_DISC = /\b(disc\.?\s*(brg|barang|item)?|diskon|discount|potongan)\b/i
const NUM = '(\\d{1,3}(?:[.,]\\d{3})+|\\d+(?:[.,]\\d{1,3})?)'
/* "NAMA   2 x 3.500   7.000" / "NAMA 408 X 19.000= 7.752.000" */
const ITEM_FULL = new RegExp(`^(.*?\\p{L}.*?)\\s+(\\d{1,4})\\s*(?:[xX×*]|pcs|pc|buah|bh|@)\\s*${NUM}\\s*=?\\s*-?${NUM}$`, 'iu')
/* Baris kedua (nama di baris sebelumnya). Boleh ada kode barang di depan:
   "2 x 3.500 7.000" / "^150400002  408 X  19.000=  7.752.000" */
const ITEM_QTYLINE = new RegExp(`^(?:[^\\s]*\\d[^\\s]*\\s+)?(\\d{1,4})\\s*(?:[xX×*]|pcs|pc|buah|bh|@)\\s*${NUM}\\s*=?\\s*-?${NUM}$`, 'i')
/* Diskon per barang: "Disc Brg 408 X 0.300= -122.400" */
const ITEM_DISCLINE = new RegExp(`^(?:.*?\\s+)?(\\d{1,4})\\s*(?:[xX×*]|pcs|pc|buah|bh|@)\\s*${NUM}\\s*=?\\s*-?${NUM}$`, 'iu')
/* "NAMA   7.000" */
const ITEM_PLAIN = new RegExp(`^(.*?\\p{L}.*?)\\s+${NUM}$`, 'iu')

const cleanName = (s) => fixLetters(String(s).replace(/^[\d\s.*#-]{1,6}(?=\p{L})/u, '').replace(/[^\p{L}\p{N} .,&'/%()+-]/gu, ' ').replace(/\s+/g, ' ').trim()).slice(0, 48)

/* Item dari teks OCR. Menerima format retail dan grosir (qty besar, tanda =, Disc Brg).
   Diskon per barang dipotong dari amount item sebelumnya. Voucher/poin dilewati.
   Hanya baris yang angkanya konsisten (qty × harga = jumlah kotor) yang diterima.
   Mengembalikan [{ name, qty, price, amount }]. */
function pickItems(rows) {
  let from = rows.findIndex((r) => dateFrom(r.text) || clockFrom(r.text))
  from = from >= 0 ? from + 1 : Math.min(2, rows.length)
  const items = []
  let pending = ''
  const pushItem = (name, qty, price, amount) => {
    if (!name || !plausible(amount) || qty < 1 || !Number.isFinite(price) || price <= 0) return false
    /* Grosir: qty × price harus = amount kotor; Disc Brg menyusul akan memotong amount. */
    if (price * qty === amount) {
      items.push({ name, qty, price, amount })
      return true
    }
    return false
  }
  for (let i = from; i < rows.length; i++) {
    const t = rows[i].text
    if (ITEM_STOP.test(t) && numbersIn(t).length) break
    if (ID_LINE.test(t) || ITEM_SKIP.test(t)) { pending = ''; continue }

    /* Diskon per barang: potong amount item terakhir. */
    if (ITEM_DISC.test(t)) {
      const d = t.match(ITEM_DISCLINE) || t.match(ITEM_QTYLINE)
      if (d && items.length) {
        const discAmt = Math.abs(toNumber(d[3]))
        if (discAmt > 0) {
          const last = items[items.length - 1]
          const net = last.amount - discAmt
          if (net > 0) last.amount = net
        }
      }
      pending = ''
      continue
    }

    const full = t.match(ITEM_FULL)
    if (full) {
      const qty = Number(full[2])
      const price = toNumber(full[3])
      const amount = Math.abs(toNumber(full[4]))
      const name = cleanName(full[1])
      if (pushItem(name, qty, price, amount)) { pending = ''; continue }
    }
    const qline = t.match(ITEM_QTYLINE)
    if (qline) {
      const qty = Number(qline[1])
      const price = toNumber(qline[2])
      const amount = Math.abs(toNumber(qline[3]))
      const name = cleanName(pending)
      if (pushItem(name, qty, price, amount)) { pending = ''; continue }
    }
    const plain = t.match(ITEM_PLAIN)
    if (plain && !/[:/]/.test(plain[1])) {
      const amount = toNumber(plain[2])
      const name = cleanName(plain[1])
      if (name && name.length >= 3 && plausible(amount) && !looksLikeId(plain[2]) && !ITEM_DISC.test(name)) {
        items.push({ name, qty: 1, price: amount, amount })
        pending = ''
        continue
      }
    }
    /* Baris tanpa angka di ujung: kemungkinan nama item yang angkanya ada di baris berikutnya. */
    pending = /\p{L}{3}/u.test(t) && !ITEM_DISC.test(t) ? t : ''
  }
  return items.slice(0, 40)
}

/* ---------- Pedagang ---------- */

/* "PT" / "CV" tetap kapital; kata lain dijudulkan. */
const title = (s) => s
  .split(' ')
  .map((w) => (/^(PT|CV|UD|TB)$/.test(w) ? w : w.toLowerCase().replace(/^\p{L}/u, (c) => c.toUpperCase())))
  .join(' ')

function pickMerchant(rows) {
  for (const row of rows.slice(0, 6)) {
    let line = row.text
      .replace(/^[^\s:]{0,14}\d[^\s:]*\s*[:.]\s+/, '')   // kode di depan nama
      .replace(/[^\p{L}\p{N} .,&'-]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    if (line.length < 3 || line.length > 42) continue
    if (MERCHANT_SKIP.test(line)) continue
    if (TOTAL_LABEL.test(line) || TOTAL_NOISE.test(line)) continue
    const letters = (line.match(/\p{L}/gu) || []).length
    const digits = (line.match(/\d/g) || []).length
    if (letters < 3 || digits > letters / 2) continue
    if (dateFrom(line)) continue
    return title(fixLetters(line))
  }
  return ''
}

/* Hasil: { amount, date, time, merchant, address, items, confidence, candidates, text }.
   amount null = tidak yakin; jangan pernah dipakai untuk menyimpan otomatis. */
export function parseReceipt(text, { tsv = '' } = {}) {
  const rows = toRows(text, tsv)
  const { amount, confidence, candidates } = pickAmount(rows)
  return {
    amount,
    date: pickDate(rows),
    time: pickTime(rows),
    merchant: pickMerchant(rows),
    address: pickAddress(rows),
    items: pickItems(rows),
    confidence,
    candidates,
    text: String(text || '').slice(0, 2000),
  }
}
