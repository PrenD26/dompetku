/* Pemulihan nol yang salah baca, diverifikasi dengan aritmetika struk.

   Printer termal mencetak nol bergaris; OCR membacanya sebagai 8, 9, 4, 6, atau huruf, dan tiap foto
   salah dengan cara berbeda ("15.000" → "15.800" / "15.009", "20.000" → "28.880"). Aturan per kata tidak
   aman (4.800 dan 9.900 nominal sungguhan), tetapi struk membawa pemeriksanya sendiri:
     - jumlah semua item = total belanja;
     - bayar − kembali = total belanja.
   Fungsi ini mengganti angka yang dicurigai dengan 0 HANYA bila hasilnya membuat semua persamaan di atas
   cocok persis, dan memilih penyelesaian dengan paling banyak nominal bulat (…000), lalu paling sedikit
   penggantian. Persamaan yang sudah cocok, struk dengan pajak/diskon/layanan, atau tanpa penyelesaian →
   teks tidak disentuh. Murni (tanpa DOM), diuji di `tests/test-receipt-ai.mjs`. */

const TOKEN = /\d{1,3}(?:[.,]\d{3})+/g
const SWAPPABLE = new Set(['8', '9', '6', '4'])
const MAX_STEPS = 1_500_000

const KEMBALI = /\b(kembali|kembalian|change)\b/i
const EXTRA = /\b(sub\s*total|subtotal|ppn|pajak|tax|diskon|discount|disc|service|layanan|voucher|poin|point|pembulatan)\b/i
const BAYAR = /\b(bayar|dibayar|tunai|cash|debit|kredit|qris|tendered)\b/i
const TOTAL = /\b(total|jumlah|grand)\b/i

const value = (s) => Number(s.replace(/[.,]/g, ''))

/* Semua varian satu token: angka 8/9/6/4 (selain digit pertama) boleh diganti 0. [{ text, subs }]. */
function variants(tok) {
  const idx = []
  for (let i = 1; i < tok.length; i++) if (SWAPPABLE.has(tok[i])) idx.push(i)
  if (idx.length > 6) return [{ text: tok, subs: 0 }]
  const out = []
  for (let mask = 0; mask < 1 << idx.length; mask++) {
    const chars = tok.split('')
    let subs = 0
    idx.forEach((pos, k) => { if (mask & (1 << k)) { chars[pos] = '0'; subs++ } })
    out.push({ text: chars.join(''), subs })
  }
  return out
}

/** Perbaiki nol pada baris-baris teks struk. Mengembalikan baris baru (sama bila tak ada yang pasti). */
export function reconcileLines(lines) {
  const src = Array.isArray(lines) ? lines.map(String) : []
  const parsed = src.map((line) => ({ line, tokens: [...line.matchAll(TOKEN)].map((m) => ({ text: m[0], at: m.index })) }))

  let total = null
  let pay = null
  let change = null
  const items = []
  for (let i = 0; i < parsed.length; i++) {
    const { line, tokens } = parsed[i]
    if (!tokens.length) continue
    if (EXTRA.test(line)) return src
    if (KEMBALI.test(line)) { if (change) return src; change = { row: i, tok: tokens.length - 1 }; continue }
    if (TOTAL.test(line)) { if (total) return src; total = { row: i, tok: tokens.length - 1 }; continue }
    if (BAYAR.test(line)) { if (pay) return src; pay = { row: i, tok: tokens.length - 1 }; continue }
    if (/\p{L}/u.test(line)) items.push({ row: i, tok: tokens.length - 1 })
  }
  if (!total) return src
  const hasPay = pay && change
  if (!items.length && !hasPay) return src

  const at = (ref) => parsed[ref.row].tokens[ref.tok].text
  const cur = (ref) => value(at(ref))
  const itemSum = items.reduce((s, r) => s + cur(r), 0)
  const okItems = !items.length || itemSum === cur(total)
  const okPay = !hasPay || cur(pay) - cur(change) === cur(total)
  if (okItems && okPay) return src

  /* Variabel: total, item, bayar, kembali. Persamaan dicek di akhir; jumlah item dipangkas sejak awal. */
  const vars = [total, ...items, ...(hasPay ? [pay, change] : [])]
  const opts = vars.map((ref) => variants(at(ref)))
  let best = null
  let steps = 0
  const pick = new Array(vars.length)

  const finish = () => {
    const t = value(opts[0][pick[0]].text)
    if (items.length) {
      let s = 0
      for (let k = 1; k <= items.length; k++) s += value(opts[k][pick[k]].text)
      if (s !== t) return
    }
    if (hasPay) {
      const p = value(opts[vars.length - 2][pick[vars.length - 2]].text)
      const c = value(opts[vars.length - 1][pick[vars.length - 1]].text)
      if (p - c !== t) return
    }
    let round = 0
    let subs = 0
    pick.forEach((p, k) => { const o = opts[k][p]; subs += o.subs; if (value(o.text) % 1000 === 0) round++ })
    if (!best || round > best.round || (round === best.round && subs < best.subs)) best = { round, subs, pick: [...pick] }
  }
  const walk = (k) => {
    if (steps++ > MAX_STEPS) return
    if (k === vars.length) { finish(); return }
    for (let p = 0; p < opts[k].length; p++) { pick[k] = p; walk(k + 1) }
  }
  walk(0)
  if (!best || steps > MAX_STEPS) return src

  /* Tulis balik token yang berubah. */
  const out = [...src]
  const edits = new Map()
  vars.forEach((ref, k) => {
    const next = opts[k][best.pick[k]].text
    if (next === at(ref)) return
    if (!edits.has(ref.row)) edits.set(ref.row, [])
    edits.get(ref.row).push({ at: parsed[ref.row].tokens[ref.tok].at, from: at(ref), to: next })
  })
  /* Harga satuan di baris item yang sama (qty 1: harga = jumlah) ikut disamakan bila variannya mencakup nilai itu. */
  items.forEach((ref, k) => {
    const chosen = opts[k + 1][best.pick[k + 1]].text
    parsed[ref.row].tokens.forEach((t, j) => {
      if (j === ref.tok || t.text === chosen || !variants(t.text).some((v) => v.text === chosen)) return
      if (!edits.has(ref.row)) edits.set(ref.row, [])
      edits.get(ref.row).push({ at: t.at, from: t.text, to: chosen })
    })
  })
  for (const [row, list] of edits) {
    let line = out[row]
    for (const e of list.sort((a, b) => b.at - a.at)) line = line.slice(0, e.at) + e.to + line.slice(e.at + e.from.length)
    out[row] = line
  }
  return out
}
