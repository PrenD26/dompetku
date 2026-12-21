# Aturan saldo dan keamanan data di server

Hasil audit 21 Des 2026 atas skema produksi. Sumbernya ada di `supabase/snapshot/` (salinan, bukan migrasi):
`kebijakan-rls.json` (semua kebijakan RLS), `constraint.json` (semua CHECK, FOREIGN KEY, UNIQUE), dan `fungsi-saldo.sql`
(fungsi `check_balance`, `check_tx_update`, `check_group_balance`). `npm run test:skema` membandingkannya dengan kode klien.
Perbarui ketiga berkas itu setiap skema berubah.

## Yang belum bisa diaudit (belum diekspor)
- Definisi **pemicu** (kapan tepatnya fungsi di bawah berjalan: sebelum atau sesudah, sisip, ubah, hapus).
- **Daftar kolom** tiap tabel (tipe dan nilai bawaan), sehingga `schema.sql` utuh belum bisa dibuat.
- Definisi view `account_balances`, yang menjadi dasar semua pemeriksaan saldo.
- Apakah RLS **menyala** di setiap tabel (`pg_class.relrowsecurity`), dan kebijakan bucket Storage `avatars`.

## Aturan saldo (dari definisi fungsi)

| Fungsi | Aturan |
| --- | --- |
| `check_balance` | Untuk transaksi baru: wallet asal dan tujuan tidak boleh diarsipkan. Untuk `pengeluaran` dan `transfer` (selain setoran grup `group_dir = 'in'`), saldo wallet asal di `account_balances` harus ≥ nominal. |
| `check_tx_update` | Sesudah ubah atau hapus: setoran tabungan bersama hanya boleh diubah dari halaman tabungan bersama; wallet lama/baru tidak boleh diarsipkan; **tidak boleh ada wallet terlibat (lama atau baru, asal atau tujuan) yang saldonya minus**. |
| `check_group_balance` | Saldo tabungan bersama tidak boleh minus, kecuali selama operasi massal internal (`dompetku.bulk`). |

Impor e-statement (`dompetku.impor = '1'`) melewati `check_balance` dan `check_tx_update`, jadi boleh membuat saldo minus.

## Akibat bagi aplikasi
1. **Transfer + biaya admin** (`transfer_with_fee`): transfer hanya diperiksa terhadap nominalnya. Biayanya diperiksa terhadap saldo
   sisa setelah transfer (di dalam transaksi yang sama). Bila sisa kurang, **seluruh** operasi dibatalkan. Dulu transfernya sudah
   tersimpan sementara biayanya ditolak.
2. **Hapus massal** (`tx_bulk_delete`): satu pernyataan, jadi saldo diperiksa pada akhirnya, tidak per baris. Biaya admin yang ikut
   terhapus lewat cascade (`transactions_fee_of_fkey ... ON DELETE CASCADE`) ikut dihitung.
3. **Urungkan hapus** (`tx_bulk_restore`) menyisipkan baris satu per satu menurut `created_at`, sehingga `check_balance` melihat
   urutan yang sama seperti saat dicatat dulu.
4. **Perlu diuji: wallet yang sedang minus.** Karena `check_tx_update` menolak setiap ubah/hapus yang menyentuh wallet minus
   (tanpa memeriksa apakah ubahannya yang membuat minus), ganti kategori atau hapus pada transaksi di wallet paylater yang
   minus, atau wallet yang minus akibat impor, bisa ditolak dengan "Saldo tidak mencukupi". Apakah `account_balances` memperlakukan
   paylater secara khusus belum terlihat dari data yang ada. Dengan fungsi massal yang atomik, satu baris seperti itu membatalkan seluruh pilihan.

## Temuan RLS dan constraint
- Semua tabel yang disentuh klien punya kebijakan, dan hampir semuanya terikat ke `auth.uid()` atau anggota grup. Hanya dua yang
  sengaja terbuka: `market_prices` (harga pasar publik) dan `impor_profil` (baca: profil format statement dipakai bersama).
- **`impor_profil` dibaca semua pengguna.** Tidak masalah bila `profil` hanya berisi pemetaan kolom. Pastikan tidak pernah berisi nama, nomor rekening, atau nominal.
- `transactions` memeriksa wallet asal dan tujuan milik sendiri, tetapi **tidak memeriksa `category_id`**. Kategori milik orang lain tidak bisa dibaca,
  hanya bisa ditempel bila id-nya diketahui (UUID acak). Risiko rendah. Kebijakan `recurring` sudah memeriksanya.
- `categories` tidak punya UNIQUE (`user_id`, `kind`, `name`). Dua perangkat yang sama-sama membuat "Biaya admin" untuk pertama kali bisa menghasilkan kategori ganda.
- `group_transactions.user_id` mereferensi `auth.users(id)` **tanpa** `ON DELETE`, jadi menghapus akun yang pernah menyetor ke tabungan bersama bisa
  tertahan. Tabel lain memakai CASCADE. Periksa `wipe_my_data` dan alur hapus akun.
- `investments_type_check` berstatus `NOT VALID`: baris lama tidak diperiksa. Jalankan `VALIDATE CONSTRAINT` setelah memastikan datanya bersih.
- `transfer_ok` mengizinkan `transfer` dengan `to_account_id` kosong (dipakai setoran grup). Kode klien harus tetap memeriksa tujuan terisi.
- Fungsi bantu `_insert_json`, `_debt_patch`, dan `_debt_tx` masih bisa dipanggil `anon` lewat API. Tidak ada kebocoran (RLS menolak), tetapi ditutup di migrasi `kunci_fungsi_bantu`.
