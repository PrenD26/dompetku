# Logo aset

Yahoo Finance dan GoldPedia (sumber harga aplikasi) tidak menyediakan logo,
jadi logo ditaruh di sini secara manual. Nama berkas = kode, huruf besar/kecil bebas:

    saham/BBCA.png     saham/BBRI.svg     emas/Antam.png     emas/UBS.webp

Format: png, jpg, webp, svg. Disarankan persegi atau bulat, min. 96x96 px.
Pastikan kamu berhak memakai logonya. Kode tanpa berkas otomatis memakai monogram.

## Logo bank dan e-wallet

Tidak disimpan di sini. `WalletMark` memuatnya dari CDN jsDelivr (paket npm
`idn-finlogos`, versi dikunci di `LOGO_VERSION` pada `src/lib/util/walletLogo.js`)
dan service worker menyimpannya untuk offline (cache `wallet-logos-v2`).

Nama wallet yang diketik pengguna dicocokkan dengan indeks `CATALOG` di
`walletLogo.js` (bank + e-wallet, tanpa varian -alt/-old): nama utuh, tanpa kata
umum seperti "Bank"/"Tabungan", sebutan lain (`ALIASES`, mis. BRImo → BRI), atau
salah ketik satu huruf. Tanpa kecocokan, atau selama logo belum terunduh,
tampil monogram.

- Menambah sebutan lain: tambahkan ke `ALIASES`, lalu jalankan `npm run test:logo`.
- Menaikkan versi paket: ubah `LOGO_VERSION`, cek slug baru di README
  idn-finlogos, dan perbarui `CATALOG` bila ada bank/e-wallet baru.
- Pakai slug kategori `bank-logo` dan `e-wallet`, jangan `bank-app` (itu ikon
  aplikasi: BRImo, BCA Mobile, ...).

Lisensi gambar CC BY-NC 4.0 (nonkomersial, wajib mencantumkan sumber: paket
`idn-finlogos`). Merek dagang milik masing-masing pemegangnya, jadi pemakaian
komersial perlu izin dari merek yang bersangkutan.
