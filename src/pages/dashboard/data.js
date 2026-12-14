/* Bahan data mentah Dashboard: bentuk kosong data, pembacaan saldo awal wallet, dan
   penyimpanan saran (disembunyikan / narasi AI) di perangkat. Dipindah dari
   `Dashboard.jsx` tanpa mengubah perilaku. */
import { supabase } from '../../lib/data/supabase'

export const EMPTY = {
  accounts: [], openings: [], txs: [], categories: [], investments: [], gtx: [],
  trades: [], budgets: [], snapshots: [], recurring: [], profile: null, debts: [], goals: [], goalEntries: [],
}

/* Saran yang disembunyikan disimpan per pengguna dan per siklus. Nilainya awal
   siklus saat saran disembunyikan, bukan tanggal sembunyinya: begitu siklus
   berganti, saran yang sama boleh muncul lagi tanpa pembersihan manual. */
const hiddenKey = (uid) => `avara:saran:${uid}`
export const readHiddenInsights = (uid) => {
  try { return JSON.parse(localStorage.getItem(hiddenKey(uid)) || '{}') } catch { return {} }
}
export const writeHiddenInsights = (uid, map) => {
  try { localStorage.setItem(hiddenKey(uid), JSON.stringify(map)) } catch { /* penyimpanan penuh */ }
}

/* Narasi AI disimpan per pengguna dan per kondisi siklus. Key-nya memuat angka
   yang dipakai, jadi begitu data berubah narasi lama tidak ditampilkan lagi. */
const saranAiKey = (uid) => `avara:saran:ai:${uid}`
export const readSaranAi = (uid) => {
  try { return JSON.parse(localStorage.getItem(saranAiKey(uid)) || 'null') } catch { return null }
}
export const writeSaranAi = (uid, value) => {
  try { localStorage.setItem(saranAiKey(uid), JSON.stringify(value)) } catch { /* penyimpanan penuh */ }
}

/* Saldo awal tiap wallet beserta induknya (`induk_id`, lihat docs/kantong.md). Kolom `induk_id` baru ada setelah
   migrasi kantong_induk_id dijalankan; sebelum itu pembacaan jatuh ke saldo awal saja supaya daftar wallet tidak
   kosong karena galat. Kolom kartu (`kartu_akhir`, `warna`, `desain`; docs/kartu-wallet.md) diperlakukan sama:
   bila migrasinya belum jalan, pembacaan mundur satu langkah ke pilihan kolom sebelumnya. */
export async function fetchOpenings() {
  const r = await supabase.from('accounts').select('id, opening_balance, induk_id, kartu_akhir, warna, desain')
  if (!r.error || !/kartu_akhir|warna|desain|induk/i.test(r.error.message || '')) return r
  const r2 = await supabase.from('accounts').select('id, opening_balance, induk_id, kartu_akhir, warna')
  if (!r2.error || !/kartu_akhir|warna|induk/i.test(r2.error.message || '')) return r2
  const r3 = await supabase.from('accounts').select('id, opening_balance, induk_id')
  if (!r3.error || !/induk/i.test(r3.error.message || '')) return r3
  return supabase.from('accounts').select('id, opening_balance')
}
