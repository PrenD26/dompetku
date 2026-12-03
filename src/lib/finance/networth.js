/* Kekayaan bersih = aset - utang.

   `wealthTotal` di Ringkasan adalah aset bruto: saldo wallet + investasi +
   bagian tabungan bersama. Piutang dan utang sudah dicatat di tabel `debts`
   tetapi tidak pernah ikut dihitung, jadi angka besar itu bisa lebih besar
   dari kondisi sebenarnya. Modul ini murni angka - tidak menyentuh database.

   Aturan yang disengaja:
   - `debts.remaining` adalah sisa yang masih berjalan; status `paid` = 0.
   - Piutang menambah kekayaan (uang di tangan orang lain), utang mengurangi.
   - Angka negatif tidak dimunculkan sebagai "sisa": remaining dibatasi >= 0. */

export const outstanding = (debt) =>
  debt?.status === 'paid' ? 0 : Math.max(0, Number(debt?.remaining) || 0)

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
