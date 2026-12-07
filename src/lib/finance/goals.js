/* Tujuan tabungan berbasis alokasi.

   Uang sebuah tujuan adalah jumlah alokasinya (`savings_goal_entries`): setoran
   bernilai positif, penarikan negatif. Alokasi hanya label di atas saldo wallet,
   jadi Total Saldo tidak berubah dan tidak ada hitungan ganda. Satu wallet boleh
   dipakai banyak tujuan; yang dibatasi hanya total alokasi per wallet, yang tidak
   boleh melebihi saldo wallet saat menyisihkan.

   Tujuan lama masih punya `account_id`: progresnya seluruh saldo wallet itu
   sampai pengguna mengubahnya ke alokasi. Semua fungsi di sini murni. */

const num = (v) => Number(v) || 0

/* true = tujuan berbasis alokasi; false = tujuan lama yang memakai satu wallet. */
export const isAllocGoal = (goal) => !goal?.account_id

/* Jumlah alokasi per wallet dari semua tujuan: { [account_id]: jumlah }.
   Entri tanpa wallet (wallet terhapus) tidak ikut karena tidak ada saldonya. */
export function allocatedByWallet(entries = []) {
  const out = {}
  for (const e of entries) {
    if (!e.account_id) continue
    out[e.account_id] = (out[e.account_id] ?? 0) + num(e.amount)
  }
  return out
}

/* Saldo wallet yang belum dialokasikan. Negatif berarti alokasi melebihi saldo
   (mis. wallet dipakai belanja setelah disisihkan). */
export const freeBalance = (accountId, balances = {}, allocated = {}) =>
  num(balances[accountId]) - num(allocated[accountId])

/* Wallet yang total alokasinya melebihi saldo: [{ id, over }], terbesar dulu. */
export function overAllocated(balances = {}, allocated = {}) {
  return Object.keys(allocated)
    .map((id) => ({ id, over: num(allocated[id]) - num(balances[id]) }))
    .filter((w) => w.over > 0)
    .sort((a, b) => b.over - a.over)
}

/* Progres satu tujuan. Tujuan alokasi memakai `saved` hasil `withGoalProgress`;
   tujuan lama (atau data mentah tanpa `saved`) jatuh ke saldo wallet-nya. */
export function goalSaved(goal, balances = {}) {
  if (!goal) return 0
  if (typeof goal.saved === 'number') return goal.saved
  return Math.max(0, num(balances[goal.account_id] ?? goal.balance))
}

/* Menambah ke setiap tujuan:
   - `saved`        uang yang terkumpul (tidak pernah negatif)
   - `byWallet`     alokasi tujuan ini per wallet, hanya yang > 0
   - `lastDeposit`  tanggal setoran terakhir (YYYY-MM-DD) atau null
   - `entryCount`   jumlah catatan alokasi
   Tujuan lama diteruskan apa adanya dengan `saved` dari saldo walletnya. */
export function withGoalProgress(goals = [], entries = [], balances = {}) {
  const byGoal = new Map()
  for (const e of entries) {
    if (!byGoal.has(e.goal_id)) byGoal.set(e.goal_id, [])
    byGoal.get(e.goal_id).push(e)
  }
  return goals.map((g) => {
    const list = byGoal.get(g.id) ?? []
    if (!isAllocGoal(g)) {
      return { ...g, saved: Math.max(0, num(balances[g.account_id])), byWallet: {}, lastDeposit: null, entryCount: list.length }
    }
    const byWallet = {}
    let total = 0
    let lastDeposit = null
    for (const e of list) {
      const amount = num(e.amount)
      total += amount
      const key = e.account_id ?? ''
      byWallet[key] = (byWallet[key] ?? 0) + amount
      if (amount > 0 && e.entry_date && (!lastDeposit || e.entry_date > lastDeposit)) lastDeposit = e.entry_date
    }
    for (const k of Object.keys(byWallet)) if (byWallet[k] <= 0) delete byWallet[k]
    return { ...g, saved: Math.max(0, total), byWallet, lastDeposit, entryCount: list.length }
  })
}

/* Hasil validasi satu setoran/penarikan: { ok, error }. `mode` = 'tambah' | 'tarik'.
   Menyisihkan dibatasi saldo bebas wallet; menarik dibatasi alokasi tujuan di
   wallet itu. Dipakai form dan diuji terpisah dari tampilan. */
export function checkAllocation({ mode, amount, accountId, goal, balances = {}, allocated = {} }) {
  const value = num(amount)
  if (!(value > 0)) return { ok: false, error: 'Isi jumlahnya.' }
  if (mode === 'tarik') {
    const have = num(goal?.byWallet?.[accountId ?? ''])
    if (value > have) return { ok: false, error: 'Melebihi dana tujuan di wallet ini.' }
    return { ok: true, error: '' }
  }
  if (!accountId) return { ok: false, error: 'Pilih wallet sumber dana.' }
  if (value > freeBalance(accountId, balances, allocated)) {
    return { ok: false, error: 'Melebihi saldo wallet yang belum dialokasikan.' }
  }
  return { ok: true, error: '' }
}
