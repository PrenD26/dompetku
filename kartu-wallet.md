# Kartu wallet bergaya kartu debit — arah pekerjaan

Dokumen kerja untuk desain kartu wallet di menu Kekayaan (tab Wallet, `WalletStack`). Dibaca oleh siapa pun
(manusia atau agent AI) yang melanjutkan pekerjaan ini. Perbarui bagian **Status** setiap kali satu fase selesai.

## Tujuan

Kartu wallet tampil seperti kartu debit sungguhan (chip, contactless, 4 digit terakhir, warna merek), tanpa
membuat desain terpisah untuk tiap bank. Contoh acuan: kartu **blu by BCA** (gradien biru tua ke biru, wordmark
"blu" di kiri atas, label DEBIT di kanan atas, chip emas dan ikon contactless, nomor tersamarkan, saldo di kiri
bawah, masa berlaku di kanan bawah). Sisi belakang tetap grafik saldo 30 hari (`WalletTrend`).

## Keputusan (sudah disepakati pemilik proyek)

1. **Satu kerangka kartu yang digerakkan data**, bukan satu desain per bank. Yang berbeda antar wallet hanya
   warna, logo, dan ada tidaknya chip dan angka. Wallet baru atau tak dikenal otomatis dapat kartu yang rapi.
2. **Tiga gaya menurut jenis wallet** (`accounts.kind`): `bank` = kartu debit lengkap (chip, contactless,
   4 digit); `ewallet` = kartu digital polos (warna merek dan logo besar, tanpa chip); `tunai` = gaya dompet,
   tanpa nomor.
3. **4 digit terakhir bukan data otomatis.** Aplikasi tidak punya akses ke bank. Isinya satu kolom bebas dan
   opsional di form wallet, berlabel jelas "4 digit terakhir". Pengguna memilih sendiri mengisi angka rekening,
   angka kartu, atau (e-wallet) 4 digit terakhir nomor HP. **Hanya 4 digit yang disimpan, tidak pernah nomor
   penuh.** Kosong = bagian itu disembunyikan dan kartu tetap rapi.
4. **Logo memakai yang sudah ada**: `WalletMark` dan `walletLogoSlug` (katalog idn-finlogos lewat CDN), dengan
   monogram sebagai cadangan. Jangan menggambar atau menyalin logo merek sendiri. Logo jaringan kartu (GPN,
   Visa, dan sebagainya) tidak ditampilkan; label netral "DEBIT" saja.
5. **Warna merek hanya tabel kecil** (sekitar 10 merek populer). Merek di luar tabel memakai warna dari palet
   tetap (8 sampai 10 warna) yang dipilih dari nama wallet secara stabil. Pengguna boleh mengganti warna dari
   palet yang sama.
6. **Kontras wajib terjaga.** Semua warna kartu harus lolos kontras 4,5:1 dengan teks putih (atau teks otomatis
   gelap untuk warna terang seperti kuning). Jangan menaruh warna cyan atau kuning terang mentah di bawah
   teks putih.
7. Kartu mengikuti proporsi kartu asli (sekitar 1,59:1). Di lebar HP tingginya sekitar 226 px (sekarang 184 px),
   jadi tinggi tumpukan dan rincian di bawahnya ikut bergeser. `CARD_H` di `WalletStack.jsx` harus disesuaikan.
8. Dikerjakan bertahap, **satu patch per fase**.

## Yang sudah ada (jangan dibuat ulang)

- `src/components/wallet/WalletStack.jsx` (build 3.0.9): tumpukan mengintip ke atas, geser kiri/kanan dengan
  kunci arah, animasi keluar-selip-masuk. Tidak perlu diubah untuk fase 1 sampai 3 kecuali `CARD_H`.
- `src/components/wallet/WalletCards.jsx`: membuat `cards` (`id`, `tone`, `label`, `front`, `back`) dari
  `groupByInduk`. Isi sisi depan kartu dibuat di sini; fase 2 memindahkannya ke komponen sendiri.
- Wallet berkantong tampil sebagai satu kartu berisi total gabungan. Kartu memakai data induk (nama, jenis,
  4 digit induk); kantong tidak punya kartu sendiri.
- Pembaca statement **menyamarkan** deretan 8+ angka sebelum dikirim (`statementAi.js`, "tidak pernah dikirim").
  Jadi 4 digit dari impor tidak tersedia sekarang; lihat fase 5.

## Model data

| Kolom | Arti |
|---|---|
| `accounts.kartu_akhir text null` | 4 digit terakhir. Dijaga `check (kartu_akhir ~ '^[0-9]{4}$')`. `null` = tidak ditampilkan. |
| `accounts.warna text null` | Kunci palet pilihan pengguna (mis. `biru`, `hijau`). `null` = otomatis dari merek atau nama. |

Migrasi harus aman dijalankan ulang dan klien tetap jalan bila migrasi belum dijalankan (baca kolom dengan
cadangan, seperti `fetchOpenings` untuk `induk_id`).

## Peta berkas (rencana)

- `src/lib/finance/walletKartu.js` (baru): logika murni. `kartuGaya(account)` (bank, ewallet, tunai),
  `kartuWarna(account)` (pilihan pengguna, lalu tabel merek, lalu palet dari nama), `kartuTeks(warna)`
  (putih atau gelap menurut kontras), `cleanAkhir(teks)` (ambil 4 digit terakhir dari isian apa pun),
  `maskNomor(akhir)`. Semua fase menambah fungsi di sini.
- `tests/test-wallet-kartu.mjs` (baru): uji tiap aturan di atas. Daftarkan di `package.json` (`test:kartu`).
- `src/components/wallet/WalletCard.jsx` (baru, fase 2): wajah depan kartu.
- `src/components/wallet/AddWallet.jsx`, `WalletSheets.jsx`: kolom "4 digit terakhir" dan pemilih warna.

## Fase

### Fase 1: Data dan logika murni
- Migrasi `kartu_akhir` dan `warna`. Baca dan tulis kolom di tempat wallet dibaca (`fetchOpenings` dan form).
- `walletKartu.js` dengan `cleanAkhir`, `kartuGaya`, `kartuWarna`, `kartuTeks`, tabel merek, dan palet.
- Kolom "4 digit terakhir" opsional di form tambah dan edit wallet (juga di opsi wallet untuk mengubahnya).
- Uji: pembersihan isian (spasi, huruf, kurang dari 4 digit), pemilihan warna stabil untuk nama yang sama,
  kontras setiap warna palet dan merek terhadap teks yang dipilih.

### Fase 2: Wajah kartu
- Komponen `WalletCard` untuk tiga gaya. Gaya bank: logo `WalletMark` atau nama, label DEBIT, chip, ikon
  contactless, nomor tersamarkan dengan `kartu_akhir`, saldo, dan masa berlaku **tidak** ditampilkan (aplikasi
  tidak punya datanya; jangan mengarang). Gaya e-wallet dan tunai sesuai keputusan 2.
- `WalletCards.jsx` memakai `WalletCard` untuk `front`. Sesuaikan `CARD_H` dan pastikan angka panjang tidak
  melewati kartu (pakai `fitFontSize` seperti di tempat lain).
- Cek semua kartu terbaca dengan `data-masked` (angka disamarkan bila mode sembunyikan angka aktif).

### Fase 3: Warna dan pilihan pengguna
- Tabel merek (sekitar 10) di `walletKartu.js`, palet tetap, dan pemilih warna di sheet opsi wallet.
- Wallet kantong memakai warna induknya.

### Fase 4: Navigasi bila wallet banyak
- Tumpukan hanya menampilkan 3 kartu, jadi jumlah wallet tidak merusak tampilan, tetapi mencapai wallet ke-15
  dengan geser satu per satu melelahkan. Tambahkan salah satu: deretan chip nama untuk lompat langsung, atau
  tombol "Lihat semua" yang membuka daftar. Pilihan belum diputuskan; tanyakan pemilik proyek sebelum membuat.

### Fase 5: Isi otomatis dari impor statement (opsional)
- Saat ini angka disamarkan sebelum dikirim, jadi 4 digit belum tersedia. Bila dikerjakan: ambil 4 digit di
  sisi klien, di pembaca lokal, SEBELUM penyamaran, dan jangan pernah mengirim atau menyimpan angka penuh.
  Isi `kartu_akhir` hanya bila kosong, dan tawarkan, jangan menimpa isian pengguna.
- Awas: itu nomor rekening, bukan nomor kartu. Beri tahu pengguna dari mana angkanya.

## Aturan kerja proyek (wajib)

- Hasil kerja diserahkan sebagai **satu berkas patch** (bukan zip), **naikkan versi build** di `package.json` dan
  `package-lock.json` (dua tempat), dan **tambah catatan di `CHANGELOG.md`** dengan bahasa awam (lihat aturan di
  kepala berkas itu). Jalankan `node tests/test-changelog.mjs`.
- Pemilik proyek melakukan commit sendiri lewat `commit.bat` (Windows CMD). Jangan memberi perintah gaya bash
  seperti `SKIP_BUMP=1 git commit`.
- Berkas memakai akhir baris CRLF; jaga tetap CRLF.
- Logika baru dibuat murni di `src/lib/...` dan diuji dengan `node tests/<nama>.mjs`. Build: `npx vite build`.
- Migrasi SQL harus aman dijalankan ulang, dan klien harus tetap jalan bila migrasi belum dijalankan.

## Status

- [ ] Fase 1
- [ ] Fase 2
- [ ] Fase 3
- [ ] Fase 4 (pilihan chip atau "Lihat semua" belum diputuskan)
- [ ] Fase 5 (opsional)
