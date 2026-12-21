/* Kunci fungsi bantu internal (hasil audit skema, 21 Des 2026).

   `_insert_json`, `_debt_patch`, dan `_debt_tx` (migrasi `hutang_atomik`) hanya dipanggil dari fungsi lain atas nama
   pengguna yang sudah masuk. Migrasi itu mencabut EXECUTE dari `public`, tetapi Supabase memberi EXECUTE ke peran `anon`
   secara langsung pada fungsi baru, jadi `anon` masih bisa memanggilnya lewat API. Tidak ada kebocoran data yang terbukti
   (fungsinya berjalan sebagai pemanggil, sehingga RLS menolak `anon`), tetapi permukaan serangannya tidak perlu terbuka.

   Aman dijalankan berulang. Pengguna tamu memakai peran `authenticated`, jadi tidak terpengaruh. */

revoke execute on function public._insert_json(regclass, jsonb) from public, anon;
revoke execute on function public._debt_patch(uuid, jsonb) from public, anon;
revoke execute on function public._debt_tx(jsonb) from public, anon;
grant execute on function public._insert_json(regclass, jsonb) to authenticated;
grant execute on function public._debt_patch(uuid, jsonb) to authenticated;
grant execute on function public._debt_tx(jsonb) to authenticated;
