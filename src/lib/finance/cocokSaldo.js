/* Cocokkan saldo mingguan: seminggu sekali Avara menanyakan saldo asli tiap wallet,
   lalu selisihnya dirapikan lewat penyesuaian saldo yang sudah ada (`rencanaPenyesuaian`).
   Tidak mengubah `opening_balance`. Murni (tanpa React/DOM/jaringan):
   diuji lewat `node tests/test-cocok-saldo.mjs`. */

import { addDays } from './recurring.js'
import { rencanaPenyesuaian } from './penyesuaian.js'
import { idOf } from './pengingat.js'

export const COCOK_HARI = 7
export const COCOK_JAM = 9
export const HARI_COCOK = 'sunday'

/**
 * Jatuh tempo cocokkan saldo: belum pernah dicek, atau sudah 7 hari sejak cek terakhir.
 * `tunda` (tanggal) menahan tawaran sampai hari berikutnya.
 */
export function jatuhCocok(state = {}, today) {
  const t = String(today || '').slice(0, 10)
  if (!t) return false
  const s = state && typeof state === 'object' ? state : {}
  if (s.tunda && String(s.tunda).slice(0, 10) >= t) return false
  const last = String(s.last || '').slice(0, 10)
  if (!last) return true
  return addDays(last, COCOK_HARI) <= t
}

/** Notifikasi mingguan APK (khusus APK, dijadwalkan `LocalNotifications`). */
export function jadwalCocokSaldo({ jam = COCOK_JAM } = {}) {
  return {
    id: idOf('saldo:cocok'),
    title: 'Cocokkan saldo',
    body: 'Cek saldo asli tiap wallet supaya catatan Avara tetap pas.',
    on: { weekday: HARI_COCOK, hour: jam, minute: 0 },
    extra: { type: 'saldo', ref: 'cocok' },
  }
}

/**
 * Rencana penyesuaian untuk banyak wallet sekaligus. Wallet yang isiannya kosong dilewati;
 * wallet yang angkanya sama menghasilkan `payload: null`; yang berselisih membawa payload
 * transaksi "Penyesuaian saldo". Galat dikumpulkan per wallet agar bisa ditampilkan.
 */
export function rencanaCocokSaldo({ accounts = [], targets = {}, categories = [], today, time = null }) {
  const items = []
  const payloads = []
  const errors = []
  const diisi = []
  for (const account of accounts || []) {
    if (!account?.id) continue
    const raw = targets?.[account.id]
    if (raw == null || String(raw).trim() === '') continue
    const plan = rencanaPenyesuaian({ account, target: raw, categories, today, time })
    items.push({ account, ...plan })
    diisi.push(account.id)
    if (plan.error) {
      errors.push({ accountId: account.id, account, error: plan.error })
      continue
    }
    if (plan.payload) payloads.push(plan.payload)
  }
  return { items, payloads, errors, diisi }
}
