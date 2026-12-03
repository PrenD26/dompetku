/* Jembatan klien ke mesin aturan kategori bersama.

   Implementasinya tinggal di `supabase/functions/_shared/chat/rules.js`
   supaya impor, catat cepat, dan bot chat memakai satu sumber kebenaran
   (pola yang sama dengan `src/lib/chat/quickCapture.js` → `parse.js`).
   Berkas ini hanya mengekspor ulang + pembungkus kecil agar komponen tidak
   perlu tahu struktur folder Edge Function. */

import { learnRules } from '../../../supabase/functions/_shared/chat/rules.js'

export {
  noteTokens, merchantKey, learnRules, suggestCategory, mergeRules, RULES_MIN,
} from '../../../supabase/functions/_shared/chat/rules.js'

/* Aturan dari riwayat transaksi milik pengguna. `txs` boleh berupa seluruh
   transaksi yang sudah dimuat Dashboard; fungsi belajar sendiri hanya dari
   baris yang punya kategori. */
export function rulesFromTransactions(txs = [], opts) {
  return learnRules(txs, opts)
}
