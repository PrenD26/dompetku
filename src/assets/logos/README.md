# Logo aset

Yahoo Finance dan GoldPedia (sumber harga aplikasi) tidak menyediakan logo,
jadi logo ditaruh di sini secara manual. Nama berkas = kode, huruf besar/kecil bebas:

    saham/BBCA.png     saham/BBRI.svg     emas/Antam.png     emas/UBS.webp

Format: png, jpg, webp, svg. Disarankan persegi atau bulat, min. 96x96 px.
Pastikan kamu berhak memakai logonya. Kode tanpa berkas otomatis memakai monogram.

## Logo bank dan e-wallet (`wallet/`)

Dipakai `WalletMark`. Nama berkas = kunci di `src/lib/util/walletLogo.js`
(mis. `bca.svg`, `shopeepay.svg`); format SVG disarankan karena tajam di semua
ukuran. Yang dipakai adalah logo merek, BUKAN ikon aplikasi (BRImo, BCA Mobile,
Livin', ...). Wallet tanpa berkas (saat ini Sakuku memakai gambar lama) tampil
sebagai monogram.

Sumber: paket `idn-finlogos` (kategori `bank-logo` dan `e-wallet`), diunduh
dengan `npx idn-finlogos download <slug>` lalu diberi nama sesuai kunci.
Lisensi gambarnya CC BY-NC 4.0 (nonkomersial, wajib mencantumkan sumber); merek
dagang tetap milik masing-masing pemegangnya, jadi pemakaian komersial perlu
izin dari merek yang bersangkutan.
