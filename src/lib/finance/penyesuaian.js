/* Sesuaikan saldo: selisih saldo wallet dicatat sebagai transaksi "Penyesuaian saldo".

   Saldo yang terlihat di aplikasi berasal dari `account_balances` (saldo awal + efek transaksi/trade).
   Supaya saldo wallet sama dengan angka di rekening, selisihnya dicatat sebagai transaksi pada kategori
   sistem "Penyesuaian saldo", bukan dengan mengubah `accounts.opening_balance`:

   - wallet biasa: saldo naik = pemasukan, saldo turun = pengeluaran;
   - wallet paylater: yang diketik adalah TAGIHAN (positif, kebalikan saldo minus), jadi tagihan naik =
     pengeluaran dan tagihan turun = pemasukan.

   Murni (tanpa React/DOM/jaringan): diuji lewat `node tests/test-penyesuaian.mjs`. */

import { isPaylater, shownAmount } from './paylater.js'
import { sistemUntuk } from './kategoriSistem.js'

const round = (n) => Math.round(Number(n) || 0)

/** Selisih antara angka yang diketik pengguna dan saldo/tagihan yang tampil di aplikasi. */
export function hitungPenyesuaian(account, target) {
  const bill = isPaylater(account)
  const now = shownAmount(account)
  const empty = target === '' || target == null || !Number.isFinite(Number(target))
  const next = empty ? null : round(target)
  const diff = next == null ? null : next - now
  const kind = diff == null || diff === 0 ? null : (bill ? diff > 0 : diff < 0) ? 'pengeluaran' : 'pemasukan'
  return { bill, now, next, diff, kind, amount: diff == null ? null : Math.abs(diff) }
}

/** Bentuk transaksi yang dikirim ke `saveTransaction` (note dan tanggal sudah diisi). */
export function payloadPenyesuaian({ accountId, kind, amount, categoryId, occurredOn, occurredTime = null }) {
  return {
    kind,
    account_id: accountId,
    to_account_id: null,
    category_id: categoryId,
    amount: Math.abs(round(amount)),
    note: 'Penyesuaian saldo',
    occurred_on: occurredOn,
    occurred_time: occurredTime,
  }
}

/**
 * Rencana lengkap untuk menyimpan penyesuaian: hitungan selisih + kategori sistem + payload transaksi.
 * `error` terisi bila angka belum diisi, kategori sistem belum ada (migrasi belum jalan), dsb.
 * Selisih 0 bukan galat: `payload` null dan tidak ada transaksi yang perlu dibuat.
 */
export function rencanaPenyesuaian({ account, target, categories = [], today, time = null }) {
  const h = hitungPenyesuaian(account, target)
  if (h.diff == null)
    return { ...h, category: null, payload: null, error: h.bill ? 'Isi dulu tagihan yang sebenarnya.' : 'Isi dulu saldo yang sebenarnya.' }
  if (h.diff === 0) return { ...h, category: null, payload: null, error: null }
  const category = sistemUntuk(categories, h.kind)
  if (!category)
    return { ...h, category: null, payload: null, error: 'Kategori Penyesuaian saldo belum ada. Jalankan migrasi terbaru dulu.' }
  const payload = payloadPenyesuaian({
    accountId: account?.id,
    kind: h.kind,
    amount: h.amount,
    categoryId: category.id,
    occurredOn: today,
    occurredTime: time,
  })
  return { ...h, category, payload, error: null }
}
