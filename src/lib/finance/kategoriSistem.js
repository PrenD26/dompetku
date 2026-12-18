/* Penanda kategori sistem (tanpa React, bisa diuji di Node).

   Kategori sistem adalah baris bersama (`user_id` kosong) yang dipakai aplikasi untuk transaksi khusus,
   mis. "Penyesuaian saldo". Ia tetap tampil di riwayat lewat peta nama/ikon biasa, tetapi tidak boleh
   muncul di pemilih kategori, anggaran, penggabungan, impor, atau suara. */

export const SISTEM_SALDO = 'penyesuaian_saldo'
export const NAMA_SALDO = 'Penyesuaian saldo'

/** Kategori sistem? */
export const isSistem = (c) => Boolean(c?.sistem)

/** Cari kategori sistem menurut jenisnya (mis. transaksi pengeluaran). */
export function sistemUntuk(categories = [], kind, key = SISTEM_SALDO) {
  return (categories ?? []).find((c) => c.sistem === key && c.kind === kind) ?? null
}

/** Kategori yang boleh dipilih pengguna: aktif (tidak diarsipkan), bukan sistem, dan jenisnya cocok. */
export function kategoriPilihan(categories = [], kind = null) {
  return (categories ?? []).filter(
    (c) => !c.sistem && !c.archived_at && (!kind || c.kind === kind)
  )
}

/** Id kategori sistem (sebagai teks) untuk menyaring transaksi dari hitungan anggaran. */
export const idSistem = (categories = []) =>
  new Set((categories ?? []).filter((c) => c.sistem).map((c) => String(c.id)))
