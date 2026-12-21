/* Pembantu panggilan fungsi database (`supabase.rpc`). Murni, tanpa React/Supabase, supaya bisa dites.

   Klien harus tetap jalan bila migrasi terbaru belum dijalankan. `rpcHilang` mengenali galat "fungsi itu tidak
   ada di server" (PostgREST PGRST202, atau 42883 dari Postgres) supaya pemanggil bisa memakai jalur lama; galat
   lain (saldo kurang, wallet tidak ditemukan, ...) tetap ditampilkan apa adanya. */

export function rpcHilang(error) {
  if (!error) return false
  const code = String(error.code ?? '')
  if (code === 'PGRST202' || code === '42883') return true
  return /could not find the function|schema cache/i.test(String(error.message ?? ''))
}
