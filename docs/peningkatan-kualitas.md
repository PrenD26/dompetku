# Peningkatan kualitas Avara

Rencana bertahap dari tinjauan fitur (Desember 2026). Satu fase = satu patch + satu naik versi + satu catatan di `CHANGELOG.md`.
Urutan disusun dari yang paling memengaruhi angka harian pengguna dan paling kecil risikonya. Tandai fase selesai di tabel ini
setiap patch dirilis, dan perbarui README bila perilaku yang terdokumentasi berubah.

| Fase | Judul | Perlu migrasi DB | Status |
| --- | --- | --- | --- |
| 1 | Batas percobaan PIN yang tahan tutup aplikasi | Tidak | Selesai (v3.7.8) |
| 2 | Paylater masuk prakiraan arus kas | Ya | Selesai (v3.7.9) |
| 3 | Jadwal berulang multi-frekuensi, gaji ikut prakiraan | Ya | Selesai (v3.8.0) |
| 4 | Hutang: cicilan, bunga, piutang tak tertagih | Ya | Selesai (v3.8.1) |
| 5 | Biaya admin transfer, anggaran bergulir dan peringatan | Ya | Selesai (v3.8.2) |
| 6 | Offline: operasi hutang atomik, antrean ubah dan hapus | Ya (RPC) | Belum |
| 7 | Investasi: dividen, bunga deposito berjalan, mata uang asing | Ya | Belum |

## Fase 1 - Batas percobaan PIN (selesai)

**Masalah.** Hitungan PIN salah dan jeda 30 detik hanya hidup di state `LockScreen`. Menutup lalu membuka aplikasi
mengembalikan lima percobaan penuh, sehingga PIN 4 angka (10.000 kombinasi) bisa ditebak tanpa hambatan berarti.
Dialog ubah/matikan PIN di Pengaturan juga memeriksa PIN tanpa batas apa pun.

**Perubahan.**
- Hitungan salah dan waktu buka disimpan di perangkat per pengguna (`avara:lock-fail:<uid>`).
- Tiap 5 PIN salah berturut-turut jeda naik: 30 detik, 2 menit, 10 menit, lalu 30 menit untuk seterusnya.
- Selama jeda PIN tidak diperiksa sama sekali, jadi PIN yang benar pun ditolak sampai jeda habis.
- Layar kunci yang dibuka ulang saat jeda masih jalan langsung terkunci dengan sisa waktunya.
- Jam perangkat yang dimundurkan tidak bisa memperpanjang jeda melebihi 30 menit.
- Dialog di Pengaturan memakai batas yang sama dengan layar kunci.
- PIN benar, PIN baru, dan mematikan kunci mengosongkan hitungan.

**Batas yang tetap.** Ini masih kunci tampilan, bukan enkripsi (lihat README). Orang yang membuka devtools atau
menghapus data situs tetap lolos; yang ditutup adalah tebak-tebakan lewat layar kunci.

**Uji.** `npm run test:kunci`.

## Fase 2 - Paylater masuk prakiraan arus kas (selesai)

**Masalah.** `forecast()` memakai uang yang dipegang dan mengurangi jadwal berulang, sisa hutang, anggaran, dan kebiasaan.
Tagihan paylater/kartu kredit tidak punya tanggal, jadi tidak pernah jadi kejadian "keluar". Prakiraan terlalu longgar
tepat saat tagihan jatuh tempo.

**Perubahan.**
- Migrasi `20261215120000_paylater_tagihan.sql`: kolom opsional `tagihan_cetak`, `tagihan_tempo` (tanggal 1-31) dan `limit_kredit` di
  `accounts`. Aman dijalankan ulang; klien mundur ke pembacaan lama bila migrasi belum jalan.
- Kelola → wallet paylater → **Tagihan & limit**: tiga isian opsional. Pembukuan saldo minus tidak berubah.
- `paylaterDue()` (`lib/finance/paylater.js`) menghitung satu tagihan per wallet pada jatuh tempo berikutnya (hari ini ikut):
  - tanpa tanggal cetak: seluruh tagihan berjalan;
  - dengan tanggal cetak yang sudah lewat: tagihan berjalan dikurangi belanja wallet itu sesudah tanggal cetak (itu tagihan bulan berikutnya);
  - tanggal cetak yang belum tiba: seluruh tagihan berjalan;
  - pembayaran sebelumnya sudah ada di saldo, jadi otomatis mengurangi.
- `forecast()` menerima `paylater` sebagai kejadian keluar. Tidak terhitung ganda: belanjanya sudah terjadi dan tagihan memang tidak ikut
  uang yang dipegang.
- Saran baru "Tagihan <nama>" saat jatuh tempo dalam 3 hari (bisa disembunyikan seperti saran lain).
- Daftar Tagihan paylater di Kekayaan menampilkan jatuh tempo dan sisa limit (ikut menyamarkan angka bila mode samar aktif).

**Batas yang disengaja.**
- Hanya jatuh tempo berikutnya yang masuk prakiraan; tagihan yang sudah lewat dan belum dibayar ikut terhitung pada jatuh tempo berikutnya
  (tidak ada penanda "terlambat" untuk paylater, karena saldo awal wallet baru tidak bisa dibedakan dari tagihan lama).
- Limit hanya untuk tampilan sisa limit; pencatatan tidak dibatasi.
- Belum ada isian tagihan di form Tambah wallet dan belum ada sisa limit di kartu wallet; pengisian lewat Kelola.

**Uji.** `test:paylater`, `test:cashflow`, `test:insights` (sudah diperluas).

## Fase 3 - Jadwal berulang multi-frekuensi (selesai)

**Masalah.** `recurring.js` hanya mengenal "tanggal sekian tiap bulan". Gaji mingguan atau dua mingguan, asuransi atau pajak
tahunan, dan langganan kuartalan tidak bisa dicatat benar, dan prakiraan ikut salah. Pemasukan di prakiraan hanya datang
dari jadwal berulang, jadi pengguna tanpa jadwal gaji tidak punya pemasukan sama sekali di prakiraan.

**Perubahan.**
- Migrasi `20261215130000_jadwal_frekuensi.sql`: kolom `freq` (mingguan, dua_mingguan, bulanan, kuartalan, tahunan, bawaan bulanan)
  dan `interval` (kelipatan 1-12, bawaan 1) di `recurring`, plus fungsi `recurring_next()` yang dipakai fungsi server untuk
  memajukan `next_due`. Aman dijalankan ulang; klien tetap menyimpan jadwal bulanan bila migrasi belum jalan.
- `recurring.js`: `nextDate`, `alignDue`, `scheduleOf`, `perMonth`, `cadenceLabel`, `perLabel`; `occurrence` dan `firstDue` tidak berubah.
  Mingguan dan dua mingguan berjalan dari `next_due`; bulanan, kuartalan, tahunan memakai `day_of_month` (29-31 dijepit ke akhir bulan pendek).
- Form jadwal: baris **Frekuensi**. Bulanan tetap "Tiap tanggal"; frekuensi lain memakai satu tanggal jatuh tempo. Jatuh tempo baru dihitung ulang
  hanya bila frekuensi atau tanggalnya berubah (menyunting nominal tidak menggeser jadwal yang berjalan).
- Daftar jadwal: label ("Tiap Jumat", "Tiap 3 bulan · tgl 15") dan total masuk/keluar per bulan memakai nominal setara per bulan (`perMonth`).
  Widget Langganan dan jawaban suara "total tagihan berulang" ikut.
- `forecast()` memakai `scheduleOf` baru: satu jadwal bisa muncul beberapa kali dalam siklus. Jadwal yang dijeda tidak lagi ikut
  (sebelumnya ikut terhitung). Hasilnya membawa `notes`: `tanpa-pemasukan` (tak ada jadwal pemasukan aktif) dan `tanpa-kebiasaan`
  (belanja belum terbaca); panel Arus kas menuliskannya, dan teks "belum cukup data" menyebut apa yang dibutuhkan.
- `gaji.js` (`detectSalary`): saran "Jadwalkan gaji" dari pemasukan yang jelas berulang di riwayat (3 tanggal atau lebih dalam 400 hari, jarak rapi,
  nominal dalam 25% dari median, belum berhenti). Yang dipilih setara per bulan terbesar; tak ada tawaran bila sudah ada jadwal pemasukan
  aktif yang setara (70% atau lebih). Mengetuk "Buat" membuka form jadwal baru yang sudah terisi; pengguna yang menyimpan.
- Saran "dua jadwal mirip" hanya untuk frekuensi yang sama.

**Batas yang disengaja.**
- Prakiraan tetap tidak mengarang pemasukan: tanpa jadwal pemasukan, ia hanya memberi catatan dan tawaran.
- Jadwal yang terlambat dihitung satu kejadian hari ini (seperti dulu) ditambah kejadian berikutnya yang jatuh di siklus ini; kejadian yang terlewat lebih dari satu tidak dihitung terpisah.
- Kategori yang punya jadwal berulang tetap dikeluarkan dari anggaran dan kebiasaan belanja seluruh siklus, juga untuk jadwal kuartalan dan tahunan.
- `interval` didukung di data dan perhitungan, tetapi form belum punya isian kelipatan; nilainya dipertahankan saat menyunting.
- Deteksi gaji tidak mengenali gaji tahunan (terlalu jarang untuk disimpulkan) dan menggabungkan hanya pemasukan dengan keterangan serupa atau kategori sama.

**Uji.** `test:berulang` (baru), `test:cashflow`, `test:insights`, `test:widget` (sudah diperluas).

## Fase 4 - Hutang: cicilan, bunga, piutang tak tertagih (selesai)

**Masalah.** Hutang hanya punya satu tanggal jatuh tempo dan prakiraan menganggap seluruh sisa dibayar sekaligus.
Tidak ada bunga atau jadwal angsuran. Piutang yang menunggak berbulan-bulan tetap dihitung penuh di kekayaan bersih.

**Perubahan.**
- Migrasi `20261215140000_hutang_cicilan_bunga.sql`: kolom opsional di `debts` - `installment_amount`, `installment_next`,
  `installment_day`, `interest_rate`, `interest_from`, `interest_booked`, `uncollectible`. Aman dijalankan ulang; hutang biasa tetap
  disimpan tanpa kolom baru bila migrasi belum jalan (cicilan, bunga, dan tanda tak tertagih ditolak dengan "Jalankan migrasi terbaru dulu").
- Form Catat dan Edit hutang: kartu **Cicilan dan bunga** (cicilan per bulan, cicilan pertama, bunga per bulan dalam persen).
- Cicilan bulanan (`installmentEvents` di `lib/finance/debts.js`): `installment_next` adalah jatuh tempo berikutnya; tiap pelunasan
  memajukannya satu bulan per cicilan penuh. Tanggal 29-31 dijepit ke akhir bulan pendek.
  - `forecast()` memuat satu kejadian per cicilan di siklus ini, total dijepit ke sisa yang harus dibayar; tanpa jadwal tetap seluruh sisa pada jatuh tempo.
  - Kartu Hari ini, widget Tagihan mendatang, dan jawaban suara memakai tanggal dan nominal cicilan; lembar pelunasan terisi satu cicilan.
- Bunga sederhana: sisa pokok x tarif x **bulan penuh** sejak `interest_from`. `remaining` tetap sisa pokok; yang harus dibayar = `owed()`
  (pokok + bunga). Rincian menampilkan "Pokok + bunga"; kekayaan bersih, widget, prakiraan, dan suara memakai `owed()`.
- Pelunasan (`applyPayment`) membayar bunga lebih dulu, sisanya mengurangi pokok; bunga yang belum terbayar dibukukan (`interest_booked`)
  dan hitungan bulan penuh maju. Lunas bila pokok dan bunga terbukukan sama-sama nol. Mengubah tarif membukukan bunga yang sudah jatuh lebih dulu.
- Piutang tak tertagih: tombol **Tandai tak tertagih** / **Hitung lagi** di rincian (hanya satu kolom berubah, saldo wallet tidak disentuh).
  Keluar dari kekayaan bersih, total daftar, widget Hutang & piutang, dan pengingat; catatan dan riwayat pelunasan tetap ada.

**Batas yang disengaja.**
- Bunga hanya sederhana dan per bulan penuh; tidak ada bunga harian, bunga berbunga, atau denda keterlambatan.
- Awal hitung bunga adalah hari mengisi tarif (harinya dibatasi 28); belum ada isian tanggal mulai pinjaman.
- Pelunasan yang kurang dari satu cicilan tidak memajukan jadwal, dan kelebihannya tidak dibawa ke cicilan berikutnya.
- Hanya hutang yang masuk prakiraan; piutang tidak, karena prakiraan tidak mengarang pemasukan.
- Cicilan, bunga, dan tanda tak tertagih diubah dari Edit/rincian dan butuh koneksi (seperti Edit lain); mencatat pelunasan tetap bisa offline.
- Cicilan yang terlambat dihitung satu kejadian hari ini; cicilan terlewat lebih dari satu tidak dihitung terpisah.

**Uji.** `test:cicilan` (baru); `test:debts`, `test:cashflow`, `test:insights`, `test:widget`, `test:hutang` tetap lulus.

## Fase 5 - Biaya admin transfer, anggaran bergulir dan peringatan (selesai)

**Masalah.** Biaya admin transfer (bank ke e-wallet) harus dicatat sebagai pengeluaran terpisah secara manual, jadi sering terlewat
dan anggaran tidak pernah melihatnya. Anggaran selalu mulai dari nol tiap siklus, dan peringatan 80% atau 100% hanya berupa saran
di Ringkasan yang baru terlihat bila aplikasi dibuka.

**Perubahan.**
- Migrasi `20261216120000_biaya_admin_bergulir.sql`: `transactions.fee_of` (menunjuk transfer, `on delete cascade`) dan
  `budgets.rollover_since` (tanggal awal siklus saat "Bawa sisa" dinyalakan). Aman dijalankan ulang; klien mundur ke perilaku lama
  bila migrasi belum jalan (biaya admin dan "Bawa sisa" ditolak dengan "Jalankan migrasi terbaru dulu").
- Biaya admin: chip **Biaya** di form Transfer baru membuka lembar isian. Biaya tersimpan sebagai pengeluaran dari wallet asal,
  kategori "Biaya admin" (dibuat otomatis bila belum ada), catatan "Biaya admin transfer", tanggal dan jam sama dengan transfer.
  Saldo wallet asal dicek terhadap nominal + biaya. Saldo tetap dihitung dari transaksi, jadi tidak ada perubahan di tampilan saldo.
  Menghapus transfer ikut menghapus biayanya (`saveTransfer` di `lib/data/offline.js`; offline: dua catatan berurutan di antrean).
- Anggaran bergulir (`withCarry` di `lib/finance/budget.js`): sakelar **Bawa sisa** di lembar batas kategori. Sisa (atau kelebihan)
  SATU siklus sebelumnya = batas dasar - belanja kategori itu di siklus tersebut, ditambahkan ke batas siklus ini. Baru berlaku bila
  siklus sebelumnya dimulai pada atau sesudah `rollover_since`, jadi menyalakannya tidak langsung menambah batas dari riwayat lama.
  Batas efektif (`amount`) dipakai cincin, "Aman sampai gajian", saran, dan prakiraan; lembar ubah batas tetap memakai `base_amount`.
  Baris kategori menampilkan bawaan ("+Rp 200.000 bawaan").
- Peringatan (`lib/finance/anggaranAlert.js`, `lib/view/anggaranNotif.js`): saat data dimuat, kategori yang baru melewati 80% atau 100%
  memunculkan satu toast gabungan (maksimal tiga nama). Tiap kategori hanya sekali per tingkat per siklus (`avara:anggaran-alert:<uid>`);
  melewati 100% langsung menandai 80% terkirim. Bila izin notifikasi sudah diberikan, pesan yang sama dikirim sebagai notifikasi sistem.
  Izin hanya diminta lewat kartu **Peringatan anggaran** di halaman Anggaran, tidak pernah otomatis.

**Batas yang disengaja.**
- Sisa hanya dibawa satu siklus dan tidak berantai; sisa yang sudah dibawa tidak dibawa lagi. Batas dasar siklus lalu dianggap sama dengan
  batas sekarang (riwayat batas tidak disimpan).
- Batas efektif minimal Rp 1: kelebihan besar tetap terbaca "lewat batas", bukan anggaran yang hilang.
- Biaya admin hanya untuk transfer baru; mengubah transfer lama tidak menyentuh biayanya, dan biaya yang sudah tercatat diubah seperti
  pengeluaran biasa. Bila offline dan kategori "Biaya admin" belum ada, biaya dicatat tanpa kategori.
- Notifikasi muncul saat aplikasi dimuat atau datanya diperbarui; belum ada push dari server saat aplikasi tertutup.
- Bila biaya gagal tersimpan sesudah transfernya berhasil, transfer tetap ada dan pengguna diberi tahu lewat toast.

**Uji.** `test:anggaran` (baru); `test:budget`, `test:insights`, `test:cashflow` tidak berubah.

## Fase 6 - Offline lebih tahan

**Masalah.** `execDebt` menjalankan beberapa langkah berurutan dan membatalkan manual bila gagal di tengah; bila pembatalan
ikut gagal, data setengah jadi. Mengubah atau menghapus transaksi yang sudah tersimpan wajib online.

**Rencana.**
- Pindahkan `debt_create`, `debt_pay`, `debt_edit`, `debt_delete` ke fungsi RPC server (satu transaksi database), mengikuti pola
  `impor_transaksi` dan `skip_recurring`.
- Antrean untuk ubah dan hapus transaksi, dengan penyelesaian konflik lewat `updated_at`.
- Keluar akun dengan antrean tersisa menawarkan "kirim dulu" sebelum membuangnya.

## Fase 7 - Investasi

**Catatan.** Nilai deposito yang baru naik saat jatuh tempo adalah pilihan sengaja (kartu menyebut "belum masuk ke nilai"),
bukan galat. Fase ini menjadikannya pilihan, bukan mengubah bawaan.

**Rencana.**
- Jenis transaksi dividen/kupon/bagi hasil: menambah saldo wallet tanpa mengubah jumlah unit, dan ikut hasil investasi.
- Opsi "hitung bunga berjalan" untuk deposito, dengan pengaturan pajak bunga yang bisa diisi pengguna.
- Mata uang asing untuk wallet dan transaksi, dengan kurs yang dicatat per transaksi.
