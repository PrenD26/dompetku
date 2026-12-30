export const TYPE_LABEL = {
  emas: 'Emas', saham: 'Saham', deposito: 'Deposito', reksadana: 'Reksadana', crypto: 'Crypto', lainnya: 'Lainnya',
  properti: 'Properti', kendaraan: 'Kendaraan', barang: 'Barang berharga',
}
export const SUBTYPE_LABEL = { batangan: 'Batangan', digital: 'Digital', perhiasan: 'Perhiasan' }
/* Aset fisik: properti, kendaraan, barang berharga, dan perhiasan (emas subtype perhiasan).
   Disimpan di tabel `investments` juga, tetapi tanpa jumlah dan tanpa harga pasar. */
export const ASET_FISIK = ['properti', 'kendaraan', 'barang']
export const isAsetFisik = (h) =>
  Boolean(h) && (ASET_FISIK.includes(h.type) || h.jewelry || (h.type === 'emas' && h.subtype === 'perhiasan'))
/* Kunci kelompok di halaman Aset dan pengelompokan rincian kekayaan. */
export const groupKeyOf = (h) => (isAsetFisik(h) ? 'aset-fisik' : h?.type)
export const SOURCE_LABEL = {
  manual: 'harga manual',
  transaksi: 'harga transaksi terakhir',
  auto: 'harga otomatis',
}
export const LOT = 100

/* Nama penghasilan menurut jenis aset (fase 7). */
export const incomeLabel = (type) =>
  type === 'saham' || type === 'crypto' ? 'Dividen' : type === 'deposito' ? 'Bunga' : type === 'reksadana' ? 'Bagi hasil' : 'Hasil'

export const hasQty = (type) => type === 'emas' || type === 'saham' || type === 'reksadana' || type === 'crypto'

/* Crypto dihitung dalam koin utuh dengan sampai 8 desimal (satoshi). Jumlah diketik
   pengguna dengan koma atau titik, dibulatkan ke 8 desimal supaya selisih
   pecahan biner tidak menumpuk di jumlah yang dimiliki. */
export const COIN_DECIMALS = 8
export const COIN_QTY = /^\d+([.,]\d{1,8})?$/
export const toCoinQty = (s) => {
  const raw = String(s ?? '').trim()
  if (!COIN_QTY.test(raw)) return 0
  return Math.round(Number(raw.replace(',', '.')) * 1e8) / 1e8
}
/* Jumlah koin sebagai teks isian ("0,005"): tanpa notasi ilmiah dan tanpa nol di ekor. */
export const coinInput = (n) => {
  const v = Number(n)
  if (!Number.isFinite(v)) return ''
  return v.toFixed(COIN_DECIMALS).replace(/\.?0+$/, '').replace('.', ',')
}
export const cryptoCode = (h) => String(h?.name ?? '').trim().toUpperCase()
export const today = () => new Date().toLocaleDateString('en-CA')
export const daysSince = (d) => Math.floor((Date.now() - new Date(d + 'T00:00:00').getTime()) / 86400000)

/* Harga dianggap basi: manual/transaksi setelah 30 hari. Harga otomatis seharusnya bergerak
   tiap hari bursa (akhir pekan dan libur panjang masih di bawah 10 hari); kalau diam lebih
   lama, sumbernya kemungkinan berhenti dan nilainya tampak normal padahal sudah beku. */
export const STALE_DAYS = 30
export const AUTO_STALE_DAYS = 10
export function priceStale(h, age = daysSince(h.price_updated_at)) {
  if (isAsetFisik(h) || h.dep) return false
  return age > (h.price_source === 'auto' ? AUTO_STALE_DAYS : STALE_DAYS)
}
export const fmtNum = (n, max = 4) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: max }).format(Number(n))
export const unitLabel = (type) =>
  type === 'saham' ? 'Harga per lembar'
    : type === 'emas' ? 'Harga per gram'
      : type === 'reksadana' ? 'NAV per unit'
        : type === 'crypto' ? 'Harga per koin'
          : ASET_FISIK.includes(type) ? 'Nilai aset'
            : 'Nilai saat ini'
export const qtyText = (h) =>
  h.type === 'saham'
    ? `${fmtNum(h.qty / LOT)} lot (${fmtNum(h.qty)} lembar)`
    : h.type === 'emas' ? `${fmtNum(h.qty)} gram`
      : h.type === 'reksadana' ? `${fmtNum(h.qty)} unit`
        : h.type === 'crypto' ? `${fmtNum(h.qty, COIN_DECIMALS)} ${cryptoCode(h)}` : ''

const byDate = (a, b) =>
  a.occurred_on.localeCompare(b.occurred_on) || a.created_at.localeCompare(b.created_at)

// Metode harga rata-rata: modal, jumlah, rata-rata, dan untung yang sudah terealisasi
export function summarize(trades) {
  let qty = 0, cost = 0, realized = 0, income = 0
  const sales = []
  for (const t of [...trades].sort(byDate)) {
    const q = Number(t.quantity), amount = Number(t.amount), fee = Number(t.fee)
    if (t.kind === 'dividen') {
      /* Dividen, kupon, bunga cair, bagi hasil: uang masuk tanpa mengubah jumlah unit atau modal. */
      income += amount - fee
    } else if (t.kind === 'beli') {
      qty += q
      cost += amount + fee
    } else {
      const avg = qty > 0 ? cost / qty : 0
      const costSold = avg * q
      const proceeds = amount - fee
      realized += proceeds - costSold
      sales.push({account_id: t.account_id ?? null, id: t.id, date: t.occurred_on, at: String(t.created_at), qty: q, proceeds, cost: costSold, gain: proceeds - costSold, pending: !!t.pending })
      cost -= costSold
      qty -= q
    }
  }
  if (qty < 1e-9) { qty = 0; cost = 0 }
  return { qty, cost: Math.round(cost), avg: qty > 0 ? cost / qty : 0, realized: Math.round(realized + income), income: Math.round(income), sales }
}

export function buildHoldings(investments, trades) {
  const by = {}
  for (const t of trades) (by[t.investment_id] ??= []).push(t)
  return investments.map((i) => {
    const list = [...(by[i.id] ?? [])].sort(byDate)
    const s = summarize(list)
    const jewelry = i.type === 'emas' && i.subtype === 'perhiasan'
    /* Aset manual (lainnya dan aset fisik) tanpa nilai sekarang memakai modalnya,
       supaya aset yang baru dicatat tidak tampil Rp 0. */
    const manual = !hasQty(i.type) && i.type !== 'deposito'
    /* Reksadana tanpa NAV memakai harga rata-rata transaksi, supaya aset yang
       baru dicatat tidak tampil Rp 0. Jenis lain tetap seperti sebelumnya. */
    const price = Number(i.current_price ?? 0)
      || (i.type === 'reksadana' && s.qty > 0 ? s.avg : manual && s.qty > 0 ? s.cost / s.qty : 0)
    const dep = s.qty > 0 ? depositInfo(i, list, s.cost) : null
    /* Deposito: bunga baru masuk nilai saat jatuh tempo, atau berjalan harian bila `accrue_interest` menyala. Bunga yang
       sudah dicairkan (catatan dividen) tidak dihitung dua kali. */
    const accrual = dep && (dep.matured || i.accrue_interest) ? Math.max(0, (dep.matured ? dep.netTotal : dep.netAccrued) - s.income) : 0
    const value = jewelry ? s.cost : dep ? s.cost + accrual : Math.round(s.qty * price)
    return { ...i, ...s, trades: [...list].reverse(), jewelry, dep, price, value, gain: value - s.cost }
  })
}

export const totalOf = (holdings, key) =>
  holdings.filter((h) => h.qty > 0 && (!key || groupKeyOf(h) === key)).reduce((s, h) => s + h.value, 0)

export const gainPct = (h) => (h.cost > 0 ? (h.gain / h.cost) * 100 : 0)
export const investKey = (type, subtype, provider, name, venue, sep) => {
  if (sep) return null
  const n = (name ?? '').trim()
  const v = (venue ?? '').trim().toLowerCase()
  if (type === 'emas' && (subtype === 'digital' || subtype === 'batangan')) return `emas|${subtype}|${provider ?? ''}|${v}`
  if (type === 'emas') return `emas|${subtype ?? ''}|${n.toLowerCase()}|${v}`
  if (type === 'saham' || type === 'reksadana' || type === 'crypto') return `${type}|${n.toUpperCase()}|${v}`
  return null
}

export const marketKey = (h) => {
  if (h.type === 'saham') return `saham:${h.name.trim().toUpperCase()}`
  if (h.type === 'emas' && (h.subtype === 'digital' || h.subtype === 'batangan')
      && h.provider && h.provider !== 'Lainnya')
    return `emas:${h.subtype}:${h.provider}`
  return null
}

export const addMonths = (dateStr, m) => {
  const d = new Date(dateStr + 'T00:00:00')
  const day = d.getDate()
  d.setMonth(d.getMonth() + m)
  if (d.getDate() !== day) d.setDate(0)
  return d.toLocaleDateString('en-CA')
}
export const daysBetween = (a, b) =>
  Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000)

export function depositPreview(amount, rate, months, start) {
  if (!(amount > 0) || !(rate > 0) || !Number.isInteger(months) || months < 1) return null
  const end = addMonths(start, months)
  const days = Math.max(1, daysBetween(start, end))
  const perDay = (amount * (rate / 100)) / 365
  return { end, days, perDay, total: Math.round(perDay * days) }
}

export function depositInfo(i, list, principal) {
  if (i.type !== 'deposito' || !i.rate_pa || !i.tenor_months) return null
  const start = list.reduce((m, t) => (t.kind === 'beli' && t.occurred_on < m ? t.occurred_on : m), '9999-12-31')
  if (start === '9999-12-31') return null
  const p = depositPreview(principal, Number(i.rate_pa), Number(i.tenor_months), start)
  if (!p) return null
  const today = new Date().toLocaleDateString('en-CA')
  const elapsed = Math.min(p.days, Math.max(0, daysBetween(start, today)))
  /* Pajak bunga (% yang diisi pengguna, bawaan 0) hanya memengaruhi angka bersih; angka kotor tetap ada. */
  const taxPct = Math.min(100, Math.max(0, Number(i.interest_tax) || 0))
  const net = (v) => Math.round(v * (1 - taxPct / 100))
  const accrued = Math.round(p.perDay * elapsed)
  return { ...p, start, elapsed, accrued, taxPct, netAccrued: net(accrued), netTotal: net(p.total), matured: today >= p.end }
}

export const allSales = (holdings) =>
  holdings
    .flatMap((h) => h.sales.map((s) => ({ ...s, type: h.type, name: h.name, venue: h.venue })))
    .sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at))