# Kartu wallet bergaya kartu debit: arah pekerjaan

Dokumen kerja untuk desain kartu wallet di menu Kekayaan (tab Wallet, `WalletStack`). Dibaca oleh siapa pun
(manusia atau agent AI) yang melanjutkan pekerjaan ini. Perbarui bagian **Status** setiap kali satu fase selesai.

## Tujuan

Kartu wallet tampil seperti kartu debit sungguhan (chip, contactless, 4 digit terakhir, warna merek), tanpa
membuat desain terpisah untuk tiap bank. Contoh acuan: kartu **blu by BCA** (gradien biru tua ke biru, wordmark
"blu" di kiri atas, label DEBIT di kanan atas, chip emas dan ikon contactless, nomor tersamarkan, saldo di kiri
bawah). Sisi belakang tetap grafik saldo 30 hari (`WalletTrend`).

## Keputusan (sudah disepakati pemilik proyek)

1. **Satu kerangka kartu yang digerakkan data**, bukan satu desain per bank. Yang berbeda antar wallet hanya
   warna, logo, dan ada tidaknya chip dan angka. Wallet baru atau tak dikenal otomatis dapat kartu yang rapi.
2. **Tiga gaya menurut jenis wallet** (`accounts.kind`): `bank` = kartu debit lengkap (chip, contactless,
   4 digit); `ewallet` = kartu digital polos (warna merek dan logo, tanpa chip); `tunai` = gaya dompet, tanpa
   nomor.
3. **4 digit terakhir bukan data otomatis.** Aplikasi tidak punya akses ke bank. Isinya satu kolom bebas dan
   opsional di form wallet, berlabel "4 digit terakhir". Pengguna memilih sendiri mengisi angka rekening, angka
   kartu, atau (e-wallet) 4 digit terakhir nomor HP. **Hanya 4 digit yang disimpan, tidak pernah nomor penuh.**
   Kosong = bagian itu disembunyikan dan kartu tetap rapi.
4. **Logo memakai yang sudah ada**: `WalletMark` dan `walletLogoSlug` (katalog idn-finlogos lewat CDN), dengan
   monogram sebagai cadangan. Jangan menggambar atau menyalin logo merek sendiri. Logo jaringan kartu (GPN,
   Visa, dan sebagainya) tidak ditampilkan; label netral "DEBIT" saja.
5. **Warna merek hanya tabel kecil.** Merek di luar tabel memakai warna dari palet tetap (10 warna) yang dipilih
   dari nama wallet secara stabil. Pengguna boleh mengganti warna dari palet yang sama.
6. **Kontras wajib terjaga.** Semua warna kartu harus lolos kontras 4,5:1 dengan teks putih (atau teks otomatis
   gelap untuk warna terang). Jangan menaruh warna cyan atau kuning terang mentah di bawah teks putih.
7. Kartu mengikuti proporsi kartu asli (sekitar 1,59:1). Di lebar HP tingginya 226 px (`CARD_H` di
   `WalletStack.jsx`).
8. **Saldo tetap di kiri bawah kartu.** Masa berlaku tidak ditampilkan (aplikasi tidak punya datanya).
9. **Ketuk kartu di tampilan utama tetap membalik kartu ke grafik saldo.** Tidak ada fitur yang boleh mengambil
   alih ketukan itu.
10. **Navigasi bila wallet banyak = tombol "Tampilkan semua" yang membuka lembar berisi grid kartu mini**
    (fase 4, rinciannya di bawah). Referensi: aplikasi serupa membuka tumpukan menjadi daftar strip; kita
    memilih grid kartu utuh dalam lembar karena saldo, warna, dan logo tetap terbaca penuh.
11. Dikerjakan bertahap, **satu patch per fase** (fase 3 dan 5 digabung dalam satu patch).

## Yang sudah ada (jangan dibuat ulang)

- `src/components/wallet/WalletStack.jsx`: tumpukan yang mengintip ke atas, geser kiri/kanan dengan kunci arah
  (menu tidak ikut pindah, halaman tidak ikut menggulir), animasi keluar-selip-masuk, ketuk = balik kartu.
  Urutan kartu disimpan di state `order` komponen ini.
- `src/components/wallet/WalletCard.jsx`: wajah depan kartu untuk tiga gaya, ikut mode sembunyikan angka.
- `src/components/wallet/WalletCards.jsx`: membuat `cards` (`id`, `tone`, `label`, `front`, `back`) dari
  `groupByInduk`. Wallet berkantong tampil sebagai satu kartu berisi total gabungan; kantongnya terdaftar di
  rincian di bawah kartu (`WalletFocus`).
- `src/lib/finance/walletKartu.js`: `kartuGaya`, `kartuWarna`, `kartuTeks`, `kontras`, `cleanAkhir`, `maskNomor`,
  `mergeKartu`, `akhirDariKepala`, tabel `MERK`, palet `PALET`. Diuji di `tests/test-wallet-kartu.mjs`.
- Kolom `accounts.kartu_akhir` dan `accounts.warna` (migrasi `20261212130000_kartu_wallet.sql`), dibaca dengan
  cadangan bila migrasi belum jalan (`fetchOpenings`).
- Opsi wallet (`WalletSheets.jsx`): item "Warna kartu" (`WarnaSheet`) dan "4 digit terakhir" (`KartuSheet`),
  dipasang lewat `Manage.jsx`. `BottomSheet` dari berkas yang sama dipakai ulang untuk lembar baru.
- Impor e-statement mengisi `kartu_akhir` wallet tujuan hanya bila masih kosong
  (`akhirDariKepala` di `ImportTransactions.jsx`). Angka diambil di perangkat sebelum disamarkan.

## Model data

| Kolom | Arti |
|---|---|
| `accounts.kartu_akhir text null` | 4 digit terakhir. Dijaga `check (kartu_akhir ~ '^[0-9]{4}$')`. `null` = tidak ditampilkan. |
| `accounts.warna text null` | Kunci palet pilihan pengguna (mis. `biru`, `hijau`). `null` = otomatis dari merek atau nama. |

## Fase 4: Tampilkan semua (grid kartu mini dalam lembar)

Masalah yang dijawab: tumpukan hanya menampilkan 3 kartu, jadi jumlah wallet tidak merusak tampilan, tetapi
mencapai wallet ke-15 dengan geser satu per satu melelahkan.

### Perilaku
- Tombol **"Tampilkan semua"** di bawah tumpukan kartu (di atas rincian `WalletFocus`). Hanya muncul bila jumlah
  kartu (`entries.length`) **lebih dari 3**; sampai 3 kartu geser saja sudah cukup.
- Menekan tombol membuka **lembar dari bawah** (`BottomSheet`) berjudul "Semua wallet" dengan jumlahnya. Isinya
  **grid 2 kolom kartu mini** dengan proporsi tetap 1,59:1. Grid menggulir di dalam lembar bila panjang.
- **Mengetuk kartu mini memilih wallet itu dan menutup lembar.** Kartu terpilih menjadi kartu depan di tumpukan.
  Urutan **diputar** (kartu-kartu sebelum yang terpilih pindah ke belakang), sama seperti menggeser berkali-kali,
  jadi urutan geser tidak berubah.
- Kartu yang sedang di depan diberi **cincin** (tanda terpilih) di grid.
- Satu kartu mini mewakili satu entri, sama dengan tumpukan: wallet berkantong = satu kartu berisi total
  gabungan. Kantong tidak punya kartu mini sendiri.
- Ketuk kartu di tampilan utama tetap membalik ke grafik (keputusan 9). Lembar tidak mengubah tumpukan di
  belakangnya sampai ada kartu yang dipilih, jadi halaman tidak bergeser dan gulirnya aman.
- Aksesibilitas: tombol berlabel "Tampilkan semua wallet, N wallet"; di lembar tiap kartu mini adalah tombol
  berlabel "Nama, saldo X" (saldo ikut tersamar bila mode sembunyikan angka aktif), `aria-pressed` pada kartu
  yang sedang di depan; Esc menutup lembar; fokus kembali ke tombol pemicu.

### Kartu mini (`WalletCardMini`)
Bukan kartu biasa yang diperkecil (nama 15 px jadi sekitar 7 px dan tidak terbaca). Tata letak sendiri:
- latar `kartuWarna(main).hex`, teks `kartuTeks`, sudut bulat, dekor pendar seperlunya;
- kiri atas: `WalletMark` kecil (sekitar 24 px) + nama (sekitar 11 px, terpotong titik-titik);
- nomor tersamarkan pendek (`•••• 4821`) bila `kartu_akhir` ada, ukuran kecil, tanpa chip;
- kiri bawah: saldo (sekitar 13 px, tebal) memakai `maskedRupiah` dan `fitFontSize` (pembungkus
  `[container-type:inline-size]`), kantong: tulisan kecil "N kantong" di atas saldo;
- tidak ada label DEBIT dan chip (terlalu ramai di ukuran ini).

### Peta berkas
- `src/components/wallet/WalletCardMini.jsx` (baru): kartu mini di atas.
- `src/components/wallet/WalletGrid.jsx` (baru): isi lembar (judul, grid, penanda terpilih), memakai `BottomSheet`.
- `WalletCards.jsx`: tombol "Tampilkan semua", state buka/tutup lembar, menyerahkan `cards` ke grid.
- `WalletStack.jsx`: perlu cara memilih kartu dari luar. Pilihan yang disarankan: prop `jumpTo` (id kartu) yang
  diterapkan lewat `putarKe` lalu dikosongkan oleh pemanggil, atau mengangkat `order` ke induk. Pilih yang
  paling sedikit mengubah logika geser/animasi; jangan menyentuh kunci arah gestur.
- `src/lib/finance/walletKartu.js`: tambah `putarKe(order, id)` (murni): hasilnya urutan yang dirotasi sehingga
  `id` jadi pertama dan urutan siklik tetap; `id` tak dikenal = urutan tak berubah.
- `tests/test-wallet-kartu.mjs`: uji `putarKe` (kartu pertama, tengah, terakhir, id tak dikenal, urutan kosong,
  tidak mengubah array asli) dan aturan "tombol muncul bila lebih dari 3".

### Di luar fase ini (boleh menyusul)
- Animasi kartu "terbang" dari grid ke tumpukan saat dipilih. Awalnya cukup lembar menutup dan tumpukan
  beranimasi seperti perpindahan kartu biasa.
- Mengurutkan ulang wallet dengan menyeret di grid.

## Aturan kerja proyek (wajib)

- Hasil kerja diserahkan sebagai **satu berkas patch** (bukan zip), **naikkan versi build** satu langkah dari
  versi sebelumnya (mis. 3.1.2 menjadi 3.1.3) di `package.json` dan `package-lock.json` (dua tempat), dan
  **tambah catatan di `CHANGELOG.md`** dengan bahasa awam (lihat aturan di kepala berkas itu). Jalankan
  `node tests/test-changelog.mjs`.
- Pemilik proyek melakukan commit sendiri lewat `commit.bat` (Windows CMD). Jangan memberi perintah gaya bash
  seperti `SKIP_BUMP=1 git commit`.
- Berkas memakai akhir baris CRLF; jaga tetap CRLF.
- Logika baru dibuat murni di `src/lib/...` dan diuji dengan `node tests/<nama>.mjs`. Build: `npx vite build`.
- Migrasi SQL harus aman dijalankan ulang, dan klien harus tetap jalan bila migrasi belum dijalankan.

## Status

- [x] Fase 1: data dan logika murni (build 3.1.0)
- [x] Fase 2: wajah kartu tiga gaya (build 3.1.1)
- [x] Fase 3: warna kartu dan pemilihnya (build 3.1.2, digabung dengan fase 5)
- [x] Fase 4: tombol "Tampilkan semua" dan grid kartu mini (build 3.1.3). `WalletCardMini.jsx` dan `WalletGrid.jsx` baru; `putarKe`, `tampilSemua`, `SEMUA_MIN` di `walletKartu.js`; `WalletStack` menerima prop `jumpTo` (`{ id }`) + `onJumped`, diterapkan saat render lewat `putarKe`; `WalletCards` memegang tombol, lembar (`BottomSheet` + `useHeldPanel`), dan memutar tumpukan setelah lembar hilang. Grid memakai urutan wallet tetap (tidak ikut berputar).
- [x] Fase 5: 4 digit dari impor statement (build 3.1.2, digabung dengan fase 3)
