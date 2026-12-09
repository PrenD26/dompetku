import { freshNav, loadFunds, matchFund } from './reksadana.js'

/* NAV reksa dana yang dimiliki, diperbarui otomatis dari reksadana.risanb.com.

   Polanya sama dengan crypto (lihat cryptoSync.js): harga terbaru ditulis ke baris
   asetnya (`current_price`, sumber `auto`), jadi Ringkasan, Total Kekayaan, dan
   riwayat bulanan memakai angka yang sama. Bedanya, NAV hanya terbit sekali sehari
   dan tanggal terbitnya ikut disimpan di `price_updated_at`; dengan begitu
   "Harga N hari belum diperbarui" menghitung umur NAV, bukan umur kunjungan.

   Hanya reksa dana yang namanya dikenal sumber yang disentuh. Nama yang tidak
   cocok tetap memakai harga manual — lebih baik tidak ada harga otomatis daripada
   harga produk lain. */

/* Selisih di bawah ini dianggap NAV yang sama, supaya tidak menulis ulang tiap kunjungan. */
const SAME = 1e-6

/** Aset reksa dana yang masih dimiliki → { id, name, price, source, day }. */
export function reksadanaHeld(holdings) {
  return (holdings ?? [])
    .filter((h) => h.type === 'reksadana' && h.qty > 0 && String(h.name ?? '').trim())
    .map((h) => ({
      id: h.id,
      name: String(h.name).trim(),
      price: Number(h.current_price ?? 0),
      source: h.price_source,
      day: String(h.price_updated_at ?? ''),
    }))
}

/** Baris yang NAV-nya perlu ditulis. `rows` = daftar reksa dana (reksadana.js). */
export function priceChanges(held, rows, today = new Date().toLocaleDateString('en-CA')) {
  const out = []
  for (const h of held) {
    const fund = matchFund(rows, h.name)
    if (!fund || !(fund.nav > 0) || !freshNav(fund.day, today)) continue
    const same = h.price > 0
      && Math.abs(fund.nav - h.price) / fund.nav < SAME
      && h.source === 'auto'
      && h.day === fund.day
    if (!same) out.push({ id: h.id, name: h.name, fund: fund.name, price: fund.nav, day: fund.day })
  }
  return out
}

/* Tulis NAV baru ke aset. Mengembalikan jumlah baris yang berubah (0 = tak perlu muat ulang). */
export async function syncReksadanaPrices(supabase, holdings) {
  const held = reksadanaHeld(holdings)
  if (!held.length) return 0
  const rows = await loadFunds()
  if (!rows.length) return 0
  const changes = priceChanges(held, rows)
  if (!changes.length) return 0
  const today = new Date().toLocaleDateString('en-CA')
  const results = await Promise.all(changes.map((c) =>
    supabase.from('investments')
      .update({ current_price: c.price, price_source: 'auto', price_updated_at: c.day || today })
      .eq('id', c.id)))
  return results.filter((r) => !r.error).length
}
