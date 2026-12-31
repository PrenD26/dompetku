/* Peringatan catatan ganda: cari catatan yang baru saja ada dengan jenis, nominal, dan kategori yang sama.
   "Baru saja" = dibuat dalam 10 menit terakhir, atau jamnya berdekatan di tanggal yang sama (catatan dari
   notifikasi membawa jam pembayaran, bukan jam mengetik). Kategori yang kosong di salah satunya dianggap
   cocok. Transfer tidak diperiksa. Fungsi murni. */
export const JENDELA_MENIT = 10

const menit = (jam) => {
  const [h, m] = String(jam ?? '').split(':').map(Number)
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null
}

export function cariGanda(txs = [], baru = {}, now = Date.now()) {
  if (baru.kind !== 'pengeluaran' && baru.kind !== 'pemasukan') return null
  return txs.find((t) => {
    if (t.kind !== baru.kind || Number(t.amount) !== Number(baru.amount)) return false
    if (t.category_id && baru.category_id && String(t.category_id) !== String(baru.category_id)) return false
    if (t.occurred_on !== baru.occurred_on) return false
    const dibuat = Date.parse(t.created_at)
    if (Number.isFinite(dibuat) && Math.abs(now - dibuat) <= JENDELA_MENIT * 60000) return true
    const a = menit(t.occurred_time)
    const b = menit(baru.occurred_time)
    return a != null && b != null && Math.abs(a - b) <= JENDELA_MENIT
  }) ?? null
}
