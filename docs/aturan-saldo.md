# Aturan saldo dan keamanan data di server

Hasil audit 21 Des 2026 atas skema produksi. Sumbernya ada di `supabase/snapshot/` (salinan, bukan migrasi):
`kebijakan-rls.json` (semua kebijakan RLS), `constraint.json` (semua CHECK, FOREIGN KEY, UNIQUE), dan `fungsi-saldo.sql`
(fungsi `check_balance`, `check_tx_update`, `check_group_balance`). `npm run test:skema` membandingkannya dengan kode klien.
Perbarui ketiga berkas itu setiap skema berubah.

## Yang belum bisa diaudit (belum diekspor)
- Definisi **pemicu** (kapan tepatnya fungsi di bawah berjalan: sebelum atau sesudah, sisip, ubah, hapus).
- **Daftar kolom** tiap tabel (tipe dan nilai bawaan), sehingga `schema.sql` utuh belum bisa dibuat.
- ~~Definisi view `account_balances`~~ dan pemicu `accounts`/`transactions`: sudah ada di `supabase/snapshot/saldo-live.sql`.
- ~~RLS menyala di setiap tabel dan kebijakan bucket Storage `avatars`~~: sudah terjawab, lihat `rls-status.json` (RLS menyala di
  semua 27 tabel `public` saat itu) dan `kebijakan-storage.json` (delapan kebijakan untuk `avatars` dan `aset-fisik`, semuanya terikat ke folder `auth.uid()`).
  Tabel yang dibuat sesudahnya (mis. `watchlist_items`) diperiksa `test:skema` lewat migrasinya sendiri.
- Daftar kolom hanya diterima untuk 100 baris pertama (sampai `group_transactions`); kolom `transactions`, `investment_trades`,
  `investments`, dan tabel sesudahnya belum diekspor, jadi `schema.sql` utuh belum bisa dibuat.

## Aturan saldo (dari definisi fungsi)

| Fungsi | Aturan |
| --- | --- |
| `check_balance` | Untuk transaksi baru: wallet asal dan tujuan tidak boleh diarsipkan. Untuk `pengeluaran` dan `transfer` (selain setoran grup `group_dir = 'in'`), saldo wallet asal di `account_balances` harus ≥ nominal. |
| `check_tx_update` | Sesudah ubah (pemicunya `AFTER UPDATE` saja, **tidak ada pemicu saldo untuk hapus**): setoran tabungan bersama hanya boleh diubah dari halaman tabungan bersama; wallet lama/baru tidak boleh diarsipkan; **tidak boleh ada wallet terlibat (lama atau baru, asal atau tujuan) yang saldonya minus**. |
| `check_group_balance` | Saldo tabungan bersama tidak boleh minus, kecuali selama operasi massal internal (`dompetku.bulk`). |

Impor e-statement (`dompetku.impor = '1'`) melewati `check_balance` dan `check_tx_update`, jadi boleh membuat saldo minus.

## Akibat bagi aplikasi
1. **Transfer + biaya admin** (`transfer_with_fee`): transfer hanya diperiksa terhadap nominalnya. Biayanya diperiksa terhadap saldo
   sisa setelah transfer (di dalam transaksi yang sama). Bila sisa kurang, **seluruh** operasi dibatalkan. Dulu transfernya sudah
   tersimpan sementara biayanya ditolak.
2. **Hapus massal** (`tx_bulk_delete`): satu pernyataan, tetapi **server tidak memeriksa saldo sama sekali** saat hapus (tidak ada pemicu
   hapus selain `transactions_block_archived`). Satu-satunya penjaga adalah klien (`deleteEffects` di `useTxActions`), jadi hapus yang
   diantre offline atau dikirim dari klien lain bisa membuat saldo minus. Biaya admin ikut terhapus lewat cascade
   (`transactions_fee_of_fkey ... ON DELETE CASCADE`).
3. **Urungkan hapus** (`tx_bulk_restore`) menyisipkan baris satu per satu menurut `created_at`, sehingga `check_balance` melihat
   urutan yang sama seperti saat dicatat dulu.
4. **Perlu diuji: wallet yang sedang minus.** Karena `check_tx_update` menolak setiap ubah/hapus yang menyentuh wallet minus
   (tanpa memeriksa apakah ubahannya yang membuat minus), ganti kategori atau hapus pada transaksi di wallet paylater yang
   minus, atau wallet yang minus akibat impor, bisa ditolak dengan "Saldo tidak mencukupi". Apakah `account_balances` memperlakukan
   paylater secara khusus belum terlihat dari data yang ada. Dengan fungsi massal yang atomik, satu baris seperti itu membatalkan seluruh pilihan.
   **Terjawab** lewat `saldo-live.sql`: view TIDAK memperlakukan paylater khusus, dan `check_balance` serta `check_tx_update`
   memang menolak paylater. Diperbaiki migrasi `20261226120000_saldo_dividen_paylater.sql`.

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

## Temuan dari view, pemicu, dan `archive_wallet` (`saldo-live.sql`)
1. **`dividen` tidak ikut saldo.** View hanya menghitung trade `beli` dan `jual`. Dividen/kupon/bunga cair tidak pernah menambah saldo wallet di
   server, padahal tampilan transaksi, `project()` (antrean offline), dan `walletFlow.js` menganggapnya uang masuk. Rumus SQL dan klien harus sama.
2. **View tidak diketahui `security_invoker`.** Tanpa opsi itu view berjalan sebagai pemiliknya (melewati RLS) dan tidak punya `where user_id`.
   Cek: `select relname, reloptions from pg_class where relname = 'account_balances'`. Tiruan lokal view ini tanpa opsi tadi memang memperlihatkan
   saldo semua pengguna. Opsinya diset eksplisit di migrasi perbaikan.
3. **Koreksi butir `check_tx_update` di atas:** pemicunya `AFTER UPDATE` saja. Tidak ada pemicu saldo untuk `DELETE` (satu-satunya pemicu hapus
   adalah `transactions_block_archived`). Jadi hapus massal (`tx_bulk_delete`) tidak memeriksa saldo sama sekali, dan menghapus pemasukan yang sudah
   dipakai belanja berikutnya bisa membuat saldo minus. Belum diputuskan apakah itu disengaja.
4. **`archive_wallet`, `delete_category`, `skip_recurring`, `confirm_recurring`, `add_investment`, `group_deposit`** dipanggil klien tetapi tidak
   ikut dicabut hak EXECUTE-nya dari `public`/`anon`. Ditutup migrasi `20261226110000_kunci_rpc_susulan.sql`.
5. `archive_wallet` mengizinkan arsip wallet bersaldo minus (tagihan paylater yang belum lunas) tanpa pemindahan apa pun.

## Perbaikan di migrasi (belum dijalankan sampai kamu menjalankannya di Supabase)
- `20261226100000_kantong_atomik.sql`: `buat_kantong` dan `ganti_nama_induk` (satu transaksi; klien jatuh ke jalur lama bila belum ada).
- `20261226110000_kunci_rpc_susulan.sql`: butir 4.
- `20261226120000_saldo_dividen_paylater.sql`: butir 1 dan 2, plus pengecualian paylater di `check_balance`/`check_tx_update`.
  Pratinjau dampak dividen ada di kepala berkasnya; saldo wallet berdividen akan naik.
