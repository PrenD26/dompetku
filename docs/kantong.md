# Kantong wallet — arah pekerjaan

Dokumen kerja untuk fitur kantong (pocket). Dibaca oleh siapa pun (manusia atau agent AI) yang melanjutkan
pekerjaan ini. Perbarui bagian **Status** setiap kali satu fase selesai.

## Keputusan (sudah disepakati pemilik proyek)

1. **Kantong tetap wallet sendiri** (satu baris di `accounts`), bukan label di transaksi. Alasannya: saldo per
   kantong, rantai saldo impor per kantong, dan pindah antar kantong sebagai transfer biasa tetap bekerja tanpa
   perubahan di tempat lain.
2. **Wallet utama adalah induknya.** Kantong menunjuk induk lewat `accounts.induk_id`. Saldo wallet induk = saldo
   kantong utama. Total bank/wallet = induk + semua kantongnya. Tidak ada entitas "bank" terpisah.
3. **Semua jenis wallet boleh punya kantong**, termasuk tunai (contoh: Dompet → "Uang belanja").
4. **Satu tingkat saja.** Kantong tidak bisa punya kantong; wallet yang punya kantong tidak bisa jadi kantong.
   Dijaga trigger `accounts_cek_induk` di database.
5. Kolom teks lama `accounts.induk` (dari impor 2.8.x) sudah dihapus di fase 5; jangan dihidupkan lagi.
6. Dikerjakan bertahap, **satu patch per fase**.

## Model data

| Kolom | Arti |
|---|---|
| `accounts.induk_id uuid null` | Wallet induk. `null` = wallet biasa atau wallet induk. FK `on delete set null`. |
| `accounts.induk text null` | Dihapus di fase 5 (migrasi 20261212120000). Kode tidak boleh membaca atau menulisnya. |

Istilah di kode dan UI: **induk** = wallet utama, **kantong** = wallet ber-`induk_id`, label di dalam kelompok:
"Utama" untuk induk, "Kantong" untuk anggota lain. Nama tampil kantong hasil impor dipotong awalan banknya
(`kantongName`: "Krom · Tumbas Rokok" → "Tumbas Rokok").

## Peta berkas

- `src/lib/finance/walletInduk.js` — logika murni: `groupByInduk`, `orderByInduk`, `kantongName`, `indukName`,
  `planInduk` (impor), `mergeInduk`. Semua fase memakai fungsi di sini; tambah fungsi baru di sini juga.
- `tests/test-wallet-induk.mjs` — uji logika di atas. Tambahkan uji untuk setiap aturan baru.
- `src/lib/finance/wealthGroups.js` — Total Kekayaan memakai `groupByInduk`.
- `src/components/wallet/WalletList.jsx` — daftar wallet di Kelola (kelompok bisa dibuka).
- `src/components/transaction/AddTransaction.jsx` — pemilih wallet (fase 2).
- `src/components/transaction/ImportTransactions.jsx` — impor statement berkantong; mengisi `induk_id` setelah simpan.
- `src/pages/dashboard/data.js` — `fetchOpenings` membaca `induk_id` (dengan cadangan bila migrasi belum jalan).
- `supabase/migrations/20261212100000_kantong_induk_id.sql` — kolom, trigger, isi awal dari teks lama.

## Fase

### Fase 1 — Fondasi data (build 2.8.7) ✅
- Kolom `induk_id`, trigger aturan satu tingkat, isi awal dari kelompok teks lama (induk = wallet bernama sama
  dengan bank, atau anggota bernama "Tabungan Utama"/"Utama").
- `groupByInduk` mengenali induk_id (induk lebih dulu, lalu kantong), cadangan teks tetap jalan.
- Daftar wallet di Kelola: kelompok dibuka menampilkan "Utama" dan "Kantong" dengan nama pendek.
- Total Kekayaan: wallet berkantong satu baris.
- Impor berkantong: setelah simpan, kantong diberi `induk_id` (lihat `planInduk`).

### Fase 2 — Mencatat transaksi (build 2.8.9) ✅
- Pemilih wallet di `AddTransaction.jsx`: tampilkan kelompok (induk sebagai baris utama, kantong menjorok di
  bawahnya dengan nama pendek). Memilih kelompok = memilih induk (Utama).
- Label wallet di riwayat dan detail transaksi: "Induk · Kantong" (mis. "BCA · Liburan"), "Induk" untuk utama.
  Buat fungsi `walletLabel(account, accounts)` di `walletInduk.js`.
- Transfer antara dua wallet satu kelompok tampil sebagai "Pindah kantong" (data tetap `kind = 'transfer'`).
- Uji: label, urutan pemilih.

### Fase 3 — Dashboard dan ringkasan (build 2.9.0) ✅
- Kartu saldo/daftar wallet di dashboard memakai `groupByInduk` (total kelompok, bisa dibuka).
- Pastikan semua analisis (pemasukan/pengeluaran, anggaran, insight) tidak menghitung pindah kantong sebagai
  pemasukan/pengeluaran (cek setiap tempat yang memfilter `kind === 'transfer'`).
- Cari semua pemakaian `accounts` yang menampilkan nama wallet: `grep -rn "\.name" src/components | grep -i account`.

### Fase 4 — Kelola kantong (bisa dibuat manual, termasuk tunai) (build 2.9.1) ✅
- Sheet opsi wallet: "Tambah kantong" (buat wallet baru dengan `induk_id`, jenis sama dengan induk, saldo awal 0
  atau pindahkan sebagian saldo dari induk lewat transfer).
- Kantong: ganti nama, "Lepas dari induk" (`induk_id = null`), arsipkan (tawarkan pindah sisa saldo ke induk
  lewat transfer sebelum diarsip).
- Induk: tidak bisa diarsip/dihapus selama punya kantong aktif (tampilkan alasan); kelompok teks lama tanpa induk
  diberi pilihan "Pilih wallet utama" yang mengisi `induk_id` anggota lain.
- Tambah wallet baru: opsi "Jadikan kantong dari…".

### Fase 5 — Bersih-bersih (build 2.9.2) ✅
- Impor berhenti menulis `accounts.induk`; migrasi memindahkan sisa kelompok teks (bila masih ada) lalu
  `alter table accounts drop column induk`. Hapus cadangan teks di `groupByInduk` dan `fetchOpenings`.

## Aturan kerja proyek (wajib)

- Hasil kerja diserahkan sebagai **berkas patch** (bukan zip), **naikkan versi build** di `package.json` dan
  `package-lock.json` (dua tempat), dan **tambah catatan di `CHANGELOG.md`** dengan bahasa awam (lihat aturan di
  kepala berkas itu). Jalankan `node tests/test-changelog.mjs`.
- Berkas memakai akhir baris CRLF; jaga tetap CRLF.
- Logika baru dibuat murni di `src/lib/...` dan diuji dengan `node tests/<nama>.mjs`. Build: `npx vite build`.
- Migrasi SQL harus aman dijalankan ulang, dan klien harus tetap jalan bila migrasi belum dijalankan.

## Status

- [x] Fase 1 — build 2.8.7 (perbaikan migrasi tanpa kolom `induk`: build 2.8.8)
- [x] Fase 2 — build 2.8.9 (`walletLabel`, `pickerRows`, `kelompokMap`/`isPindahKantong` di `walletInduk.js`; baris wallet berkantong di Total Kekayaan bisa dibuka)
- [x] Fase 3 — build 2.9.0 (`WalletDetail` dan `DashWallets` berkelompok; label `walletLabel` + urutan `orderByInduk` di semua pemilih wallet; audit pindah kantong di `tests/test-kantong-analisis.mjs` — semua agregasi sudah memakai kind pemasukan/pengeluaran, jadi tidak ada yang perlu diubah)
- [x] Fase 4 — build 2.9.1. Logika di `walletInduk.js` (`kantongInfo`, `newKantong`, `planPindahSaldo`, `bisaArsip`, `archiveTargets`, `planRenameInduk`, `planPilihUtama`, …); lembar `AddKantong` dan `PilihWallet` di `components/wallet/KantongSheets.jsx`; opsi wallet di `WalletSheets.jsx`/`Manage.jsx`; "Jadikan kantong dari…" di `AddWallet.jsx`. Nama simpanan kantong selalu berawalan induk ("BCA · Liburan", `kantongStoredName`), jadi tidak bentrok antar induk; induk diganti nama → kantongnya ikut. Migrasi `20261212110000_kantong_arsip.sql` menolak mengarsipkan induk yang masih punya kantong aktif.
- [x] Fase 5 — build 2.9.2. Migrasi `20261212120000_kantong_bersih.sql` memindahkan sisa kelompok teks lalu `drop column induk` (bila masih dipakai objek lain, kolom dibiarkan dan hanya muncul catatan). Kode: `groupByInduk`, `indukRoot`, `indukName`, `mergeInduk`, `pickerRows`, `fetchOpenings` tidak lagi membaca teks `induk`; impor tidak lagi menulisnya; "Pilih wallet utama" (fase 4) dan peran `judul` di pemilih wallet dihapus. Jalankan migrasi fase 5 bersama atau sebelum memasang build 2.9.2: sebelum itu kelompok yang hanya berteks `induk` tampil sebagai wallet biasa.
- [x] Fase 6 — build 5.4.6. Operasi kantong atomik: migrasi `20261226100000_kantong_atomik.sql` menambah `buat_kantong` (kantong + transfer saldo awal, satu transaksi) dan `ganti_nama_induk` (induk + kantong sekaligus). `AddKantong` dan `RenameSheet` memanggilnya lewat `rpc`; `rpcHilang` (`src/lib/data/rpc.js`) mengenali fungsi yang belum ada sehingga jalur lama (beberapa langkah) tetap dipakai sebelum migrasi dijalankan.
