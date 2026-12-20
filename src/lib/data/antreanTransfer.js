/* Transfer + biaya admin di antrean offline, dan penyuntingan catatan yang masih menunggu dikirim.

   Transfer dengan biaya admin diantre sebagai SATU catatan `transfer_fee` ({ transfer, fee }) dan dikirim lewat satu
   fungsi database (transfer_with_fee), jadi tidak mungkin transfernya tersimpan tanpa biayanya. Di tampilan, biayanya
   muncul sebagai baris sendiri berid `<id transfer>-fee`. Murni (tanpa DOM/Supabase) supaya bisa diuji di Node:
   `npm run test:atomik`. */

export const FEE_NOTE = 'Biaya admin transfer'
export const feeId = (id) => `${id}-fee`

/** Pengeluaran biaya admin untuk satu transfer (kategori diisi server, atau `categoryId` pada jalur lama). */
export function buildFeeTx(transferId, transfer, fee, categoryId = null) {
  return {
    kind: 'pengeluaran',
    account_id: transfer.account_id,
    to_account_id: null,
    category_id: categoryId,
    amount: fee,
    note: FEE_NOTE,
    occurred_on: transfer.occurred_on,
    occurred_time: transfer.occurred_time ?? null,
    fee_of: transferId,
  }
}

const feeItemOf = (items, id) => items.find((x) => x.type === 'transfer_fee' && feeId(x.id) === id)
const isPending = (x, id) => x.id === id && (x.type === 'tx' || x.type === 'transfer_fee')

/** Catatan belum terkirim yang dihapus pengguna → antrean baru, atau null bila id itu bukan catatan menunggu.
    Menghapus baris biaya saja membuang biayanya (transfer tetap); menghapus transfernya membuang keduanya. */
export function hapusMenunggu(items, id) {
  const fee = feeItemOf(items, id)
  if (fee) return items.map((x) => (x === fee ? { ...x, payload: { ...x.payload, fee: 0 } } : x))
  if (items.some((x) => isPending(x, id)))
    return items.filter((x) => x.id !== id && !(x.type === 'tx' && x.payload?.fee_of === id))
  return null
}

/** Ubah catatan belum terkirim → antrean baru, atau null bila id itu bukan catatan menunggu.
    Mengubah baris biaya hanya memengaruhi nominalnya; mengubah transfer menjadi jenis lain membuang biayanya. */
export function ubahMenunggu(items, id, changes) {
  const reset = { status: 'pending', error: null }
  const fee = feeItemOf(items, id)
  if (fee) {
    const amount = Number(changes?.amount)
    return items.map((x) => (x === fee ? { ...x, ...reset, payload: { ...x.payload, fee: amount > 0 ? amount : x.payload.fee } } : x))
  }
  const tf = items.find((x) => x.id === id && x.type === 'transfer_fee')
  if (tf) {
    const drop = changes?.kind && changes.kind !== 'transfer'
    return items.map((x) => (x === tf
      ? { ...x, ...reset, payload: { ...x.payload, transfer: { ...x.payload.transfer, ...changes }, ...(drop ? { fee: 0 } : {}) } }
      : x))
  }
  const tx = items.find((x) => x.id === id && x.type === 'tx')
  if (tx) return items.map((x) => (x === tx ? { ...x, ...reset, payload: { ...x.payload, ...changes } } : x))
  return null
}
