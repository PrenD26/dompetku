/* Jembatan antara notifikasi dan pencatatan: satu baris teks → payload
   transaksi.

   Parser-nya BUKAN salinan. `parseChat` di `supabase/functions/_shared/chat`
   adalah fungsi murni yang sudah dipakai bot Telegram/WhatsApp, halaman
   bantuan, dan tes Node — mengimpornya langsung dari klien membuat aturan
   nominal, wallet, dan kategori hanya punya satu sumber kebenaran. Yang
   ditambahkan di sini hanya pemetaan nama kolom `transactions` (yang dipakai
   `handle.js` dan `AddTransaction`) plus pesan untuk perintah bot yang tidak
   berlaku di sheet catat cepat.

   Fungsi ini murni (tanpa jam, jaringan, atau localStorage) supaya bisa diuji
   lewat `node tests/test-quick-capture.mjs`. */

import { parseChat } from '../../../supabase/functions/_shared/chat/parse.js'

export const QUICK_EXAMPLE = '-5000 tunai makanan'
export const QUICK_MAX = 500

export const quickPayload = (parsed, occurredOn) => ({
  kind: parsed.kind,
  account_id: parsed.accountId,
  to_account_id: parsed.toAccountId ?? null,
  category_id: parsed.categoryId ?? null,
  amount: parsed.amount,
  note: parsed.note || null,
  occurred_on: occurredOn,
})

export function parseQuick(text, ctx = {}, occurredOn = '') {
  const clean = String(text ?? '').trim().slice(0, QUICK_MAX)
  if (!clean) {
    return { ok: false, error: `Tulis transaksinya dulu. Contoh: ${QUICK_EXAMPLE}` }
  }

  const parsed = parseChat(clean, ctx)

  if (parsed.type === 'transaction') {
    return { ok: true, payload: quickPayload(parsed, occurredOn), parsed }
  }

  if (parsed.type === 'error') {
    return { ok: false, code: parsed.code, error: parsed.message }
  }

  /* `saldo` dan `batal` bergantung pada riwayat chat di server; di sheet ini
     keduanya tidak punya arti. Arahkan ke bot, jangan diam-diam diabaikan. */
  if (parsed.type === 'command') {
    return {
      ok: false,
      code: parsed.command,
      error: parsed.command === 'bantuan'
        ? `Di sini cukup satu baris transaksi. Contoh: ${QUICK_EXAMPLE}`
        : `Perintah "${parsed.command}" hanya ada di bot. Di sini tulis transaksi, mis. ${QUICK_EXAMPLE}`,
    }
  }

  return { ok: false, error: `Tulis transaksi, mis. ${QUICK_EXAMPLE}` }
}
