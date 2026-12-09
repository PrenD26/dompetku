import { loadCoins, loadCrypto, cryptoSymbol } from './crypto.js'
import { quoteOf } from './pasar.js'

/* Harga crypto yang dimiliki, diperbarui otomatis dari Indodax.

   Saham dan emas diperbarui server (`update-prices`). Crypto sudah dibaca aplikasi langsung
   dari Indodax untuk halaman Jelajahi, jadi pembaruannya ikut di sisi aplikasi: harga
   terbaru ditulis ke baris asetnya (`current_price`, sumber `auto`), dan semua tempat
   yang membaca nilai aset (Ringkasan, Total Kekayaan, riwayat bulanan) memakai angka yang
   sama tanpa perlu tahu dari mana harganya datang.

   Hanya koin yang dikenal Indodax yang disentuh; koin lain tetap memakai harga manual. */

/* Selisih di bawah ini dianggap harga yang sama, supaya tidak menulis ulang tiap kunjungan. */
const SAME = 1e-6

/** Aset crypto yang masih dimiliki → { id, code } (satu per baris aset). */
export function cryptoHeld(holdings) {
  return (holdings ?? [])
    .filter((h) => h.type === 'crypto' && h.qty > 0 && String(h.name ?? '').trim())
    .map((h) => ({ id: h.id, code: String(h.name).trim().toUpperCase(), price: Number(h.current_price ?? 0), source: h.price_source }))
}

/** Daftar baris yang harganya perlu ditulis: `prices` = { KODE: harga rupiah }. */
export function priceChanges(held, prices) {
  const out = []
  for (const h of held) {
    const next = Number(prices[h.code])
    if (!(next > 0)) continue
    const same = h.price > 0 && Math.abs(next - h.price) / next < SAME && h.source === 'auto'
    if (!same) out.push({ id: h.id, code: h.code, price: next })
  }
  return out
}

/** Unduh harga terakhir tiap koin yang dimiliki → { KODE: harga }. Koin tak dikenal dilewati. */
export async function fetchHeldPrices(held) {
  await loadCoins().catch(() => null)
  const prices = {}
  await Promise.all([...new Set(held.map((h) => h.code))].map(async (code) => {
    if (!cryptoSymbol(code)) return
    const quote = quoteOf('crypto', await loadCrypto(code).catch(() => null))
    if (quote?.price > 0) prices[code] = quote.price
  }))
  return prices
}

/* Tulis harga baru ke aset. Mengembalikan jumlah baris yang berubah (0 = tak perlu muat ulang). */
export async function syncCryptoPrices(supabase, holdings) {
  const held = cryptoHeld(holdings)
  if (!held.length) return 0
  const changes = priceChanges(held, await fetchHeldPrices(held))
  if (!changes.length) return 0
  const day = new Date().toLocaleDateString('en-CA')
  const results = await Promise.all(changes.map((c) =>
    supabase.from('investments')
      .update({ current_price: c.price, price_source: 'auto', price_updated_at: day })
      .eq('id', c.id)))
  return results.filter((r) => !r.error).length
}
