/* Kekayaan bersih = aset - utang.

   `wealthTotal` di Ringkasan adalah aset bruto: saldo wallet + investasi +
   bagian tabungan bersama. Piutang dan utang sudah dicatat di tabel `debts`
   tetapi tidak pernah ikut dihitung, jadi angka besar itu bisa lebih besar
   dari kondisi sebenarnya. Modul ini murni angka - tidak menyentuh database.

   Aturan yang disengaja:
   - Sisa = pokok + bunga berjalan (`owed`); status `paid` = 0.
   - Piutang yang ditandai tak tertagih tidak dihitung (catatannya tetap ada).
   - Piutang menambah kekayaan (uang di tangan orang lain), utang mengurangi.
   - Angka negatif tidak dimunculkan sebagai "sisa": remaining dibatasi >= 0. */

import { isUncollectible, owed } from './debts.js'

export const outstanding = (debt, now = new Date()) =>
  (isUncollectible(debt) ? 0 : owed(debt, now))

/* → { receivable, payable } dalam rupiah. */
export function debtTotals(debts = []) {
  let receivable = 0
  let payable = 0
  for (const d of debts) {
    const left = outstanding(d)
    if (!left) continue
    if (d.type === 'piutang') receivable += left
    else if (d.type === 'hutang') payable += left
  }
  return { receivable, payable }
}

/* `assets` = angka bruto yang sudah tampil di hero. */
export function netWorth(assets, debts = []) {
  const gross = Number(assets) || 0
  const { receivable, payable } = debtTotals(debts)
  return { gross, receivable, payable, net: gross + receivable - payable }
}

/* Perubahan Total Kekayaan bulan kalender ini, untuk pil di kartu Ringkasan.

   `rows` = [{ day, val }] urut menaik (snapshot harian + titik hari ini yang
   sudah memakai angka hidup). Pembanding = snapshot terakhir SEBELUM tanggal 1
   bulan ini; kalau belum ada (pengguna baru), snapshot paling awal bulan ini
   sebelum hari ini. Tanpa pembanding, atau pembandingnya 0, hasilnya null:
   persen dari nol tidak bermakna. */
export function monthChange(rows = [], live, todayKey) {
  if (!todayKey || !Number.isFinite(Number(live))) return null
  const first = todayKey.slice(0, 8) + '01'
  const past = rows.filter((r) => r.day < todayKey && Number.isFinite(Number(r.val)))
  const before = past.filter((r) => r.day < first)
  const base = before.length ? before[before.length - 1] : past.find((r) => r.day >= first)
  if (!base || !Number(base.val)) return null
  const diff = Number(live) - Number(base.val)
  return { diff, pct: (diff / Math.abs(Number(base.val))) * 100, up: diff >= 0 }
}
