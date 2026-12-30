/* Batalkan impor statement (murni, tanpa React/Supabase; dites `npm run test:batal-impor`).
   Fungsi database `batalkan_impor` (migrasi 20261231100000) melakukan pekerjaannya; di sini hanya
   pembentukan data dan teks untuk layar. */
import { rpcHilang } from '../data/rpc.js'

/* Saldo awal wallet SEBELUM impor, untuk dikembalikan saat dibatalkan. Hanya wallet yang benar-benar berubah. */
export function saldoAwalLama(daftar = []) {
  const out = new Map()
  for (const { id, lama, baru } of daftar) {
    if (!id || lama == null || baru == null) continue
    if (!Number.isFinite(Number(lama)) || !Number.isFinite(Number(baru))) continue
    if (Math.round(Number(lama)) === Math.round(Number(baru))) continue
    if (!out.has(id)) out.set(id, { id, nilai: Math.round(Number(lama)) })
  }
  return [...out.values()]
}

/* Teks pada dialog konfirmasi. */
export function pesanBatal({ file, imported }) {
  const n = Number(imported) || 0
  return `Hapus ${n} transaksi yang masuk dari ${file || 'impor ini'}? Transaksi lama yang sudah ada tidak ikut terhapus.`
}

/* Hasil dari fungsi database menjadi satu kalimat untuk toast. */
export function ringkasBatal(res) {
  const n = Number(res?.dihapus) || 0
  const t = Number(res?.transfer_lama) || 0
  const base = n > 0 ? `${n} transaksi impor dihapus` : 'Impor dibatalkan'
  return t > 0 ? `${base}. ${t} transfer lama yang digabung tetap ada.` : base
}

/* Jalankan pembatalan. Mengembalikan { ok, res } atau { ok: false, pesan }. */
export async function batalkanImpor(supabase, id) {
  const { data, error } = await supabase.rpc('batalkan_impor', { p_import: id })
  if (error) {
    return {
      ok: false,
      pesan: rpcHilang(error)
        ? 'Fitur ini butuh pembaruan database. Jalankan migrasi terbaru di Supabase dulu.'
        : `Gagal membatalkan impor: ${error.message}`,
    }
  }
  return { ok: true, res: data }
}
