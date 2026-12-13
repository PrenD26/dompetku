# Avara

Pencatat keuangan pribadi dan tabungan bersama. React + Vite + Tailwind + Supabase, dipasang sebagai PWA.

## Menjalankan

```bash
npm install
npm run dev         # server lokal
npm run build       # bundle produksi ke dist/
npm run preview     # cek hasil build
npm run lint        # oxlint
npm run test:impor  # cek pembaca CSV/XLSX/PDF + rantai saldo + rencana rekonsiliasi
npm run test:chat       # parser catatan transaksi (+/-, nominal, wallet, kategori, transfer)
npm run test:budget     # siklus gajian + "aman sampai gajian" + kekayaan bersih
npm run test:rules      # aturan kategori otomatis dari riwayat merchant
npm run test:insights   # ambang 9 saran Ringkasan + sembunyikan per siklus
npm run test:cashflow   # prediksi saldo: jadwal, anggaran, kebiasaan belanja
npm run test:ikon       # pemilih ikon kategori: grup, pencarian, saran ikon dari nama
npm run test:version    # skema versi x.y.z + pemindahan changelog
npm run test:changelog  # pembaca CHANGELOG.md untuk modal Catatan perubahan
npm run test:memori     # halaman Kebiasaan suara: baris kalimat, kata, koreksi nama
npm run test:update     # modal pembaruan: penundaan, version.json, animasi tutup menu +
```

## Versi dan changelog

Versi ada di `package.json` (tampil di Pengaturan sebagai "Build v…") dan naik satu langkah tiap commit:
`1.0.0 → 1.0.1 … 1.0.9 → 1.1.0 … 1.9.9 → 2.0.0`. **Tiap angka maksimal 9**: setelah `3.3.9`
langsung `3.4.0`, bukan `3.3.10`. Jangan menaikkan versi manual melewati batas itu. Hook
`.githooks/pre-commit` yang melakukannya; `npm install` memasangnya otomatis
(`git config core.hooksPath .githooks`).

Tulis catatan perubahan di `CHANGELOG.md` di bawah `## [Belum dirilis]` sebelum commit — hook memindahkannya
ke judul versi baru. Kalau kosong, hook membuat catatan "Penyempurnaan dan perbaikan kecil". Catatan ini
dibaca pengguna di Pengaturan → Pembaruan & catatan, jadi pakai bahasa awam tanpa nama berkas, istilah kode, atau
analogi. Satu butir = satu kalimat pendek, dikelompokkan `### Baru`, `### Diperbaiki`, `### Dihapus` (judul lama
"Fitur baru" dan "Peningkatan" dilebur ke Baru oleh `mergeGroups`; dites `npm run test:changelog`). Lewati sekali dengan
`SKIP_BUMP=1 git commit …`; naikkan manual tanpa commit dengan `npm run versi`.

## Struktur folder

```
src/
  main.jsx, App.jsx
  pages/            halaman utama (Dashboard, Riwayat, Investasi, Bersama)
  components/
    ui/             bahan dasar bersama: Icon, Modal, Controls, DateField, Toaster, ...
    layout/         kerangka aplikasi: BootScreen, OneHeader, Kelola*, nav/ (Dock, Rail)
    auth/           kunci PIN dan mode tamu
    wallet/         dompet, saldo, kartu, kekayaan
    transaction/    catat, scan struk, impor, berulang, pencarian
    category/       kategori
    budget/         anggaran, tujuan tabungan, arus kas, saran
    debt/           hutang dan piutang
    invest/         pasar, saham, emas, transaksi investasi
    group/          tabungan bersama
    settings/       Pengaturan (profil + menu Kelola), cadangan, pilihan font, wallet & kategori
  lib/              logika murni (tanpa React sedapat mungkin), dikelompokkan sama
    auth/ data/ finance/ impor/ scan/ pasar/ chat/ view/ util/
  data/             daftar emiten (saham.js)
  styles/           index.css, depth.css
  assets/logos/     logo saham/emas (lihat README di dalamnya)
tests/              uji berbasis node (`npm run test:<nama>`)
scripts/            alat sekali jalan: build-saham, icons, scan-eval
supabase/           edge functions, migrasi, config
public/             ikon PWA
docs/               catatan desain (tema.md)
```

Buat `.env.local` berisi:

```
VITE_SUPABASE_URL=...
VITE_SUPABASE_KEY=...
VITE_GOOGLE_CLIENT_ID=...   # opsional, untuk cadangan ke Google Drive
```

## Impor e-statement (CSV, XLSX, PDF)

Dashboard → **Pengaturan → Data & Cadangan → Impor transaksi**. Berkas tetap dibaca di perangkat; yang dikirim ke
Supabase hanya baris transaksi, bukan berkasnya. Bila Avara AI menyala, teks keterangan baris dan kepala dokumen
(nomor panjang disamarkan) ikut dikirim ke Edge Function `baca-statement`; lihat "Wallet otomatis dan Avara AI" di bawah.

Alurnya: pilih berkas → periksa baris → **atur saldo** → simpan (sekaligus, lewat RPC `impor_transaksi`). Tidak ada data yang
masuk tanpa persetujuan.

Yang dikenali:

- CSV (pemisah `,` `;` tab `|`) dan XLSX/Excel (`.xlsx`, `.xlsm`). Excel lama `.xls` ditolak dengan
  pesan untuk menyimpan ulang sebagai `.xlsx`.
- PDF e-statement yang berisi teks. PDF hasil scan tidak dibaca; gunakan fitur Scan struk atau CSV.
- Nama kolom Indonesia maupun Inggris, termasuk kolom `debit`/`kredit` bank dan satu kolom nominal.
  Judul kolom boleh ditulis sesuka bank (`TGL.`, `MUTASI`, `KELUAR (IDR)`, `SALDO AKHIR (IDR)`);
  yang dicari perannya, bukan namanya.
- PDF dibaca menurut **bentuk tabel**, bukan urutan baris: baris yang memuat tanggal + nominal
  menjadi jangkar transaksi, dan keterangan yang terpecah beberapa baris — termasuk yang ditulis
  *di atas* baris nominal — ditempelkan ke jangkar terdekat. Kolom angka dipetakan dari posisi
  judulnya, jadi judul rata kiri dengan angka rata kanan tetap terbaca.
- Nominal `Rp 1.234.567`, `1,234,567.89`, `1.234,56`, `(25.000)`, `25.000,00-` (minus di belakang),
  dan sel angka Excel. Kalau bank menulis satu kolom nominal dengan tanda eksplisit
  (`+Rp50.000,00` / `-Rp25.920,00`), tandanya yang menentukan arah transaksi.
- Tanggal `2025-01-31`, `31/01/2025`, `1 Jan 2025`, `Jan 1, 2025`, serial tanggal Excel, serta
  tanggal tanpa tahun seperti `01 OCT` — tahunnya diambil dari baris periode
  (`01 OCT 2026 sampai 31 OCT 2026`), termasuk statement yang melewati pergantian tahun.
- Kolom **Saldo** berjalan: dipakai untuk memeriksa apakah kolom/urutan tanggal terbaca benar
  (selisih saldo antar baris harus sama dengan nominal barisnya) dan untuk menghitung saldo awal
  serta saldo akhir statement. Rantai ini juga yang menandai hasil baca yang mencurigakan.
- Kalau bank **tidak menulis saldo per baris** (Krom), dipakai ringkasan rekening di halaman
  pertama: saldo sebelumnya, saldo akhir, total pemasukan, dan total pengeluaran. Totalnya
  dicocokkan dengan jumlah baris sampai satuan sen, jadi selisih pembulatan Rp1 tidak dianggap salah.

Sudah dicoba pada statement **SeaBank** (PDF 7 halaman, 70 transaksi, saldo awal 915 → akhir 237):
seluruh baris terbaca, rantai saldo nyambung, dan angkanya sama dengan ringkasan di halaman pertama.
Juga pada statement **Krom** (PDF 5 halaman, 43 transaksi di 4 kantong): 39 baris diimpor, rantai
saldo tidak tersedia sehingga dipakai ringkasan rekening (awal Rp804.070,11 → akhir Rp3.443.618,01,
total masuk/keluar cocok sampai sen), dan 4 transaksi di bawah Rp1 (pajak/bunga Rp0,02–Rp0,32)
dilewati dengan catatan per baris — nilai sennya tetap dipakai untuk memvalidasi total.
Pembaca CSV/XLSX tetap seperti sebelumnya.

Beberapa kebiasaan bank yang ditangani tanpa konfigurasi:

- **Satu wallet untuk banyak kantong.** Krom menulis transaksi per kantong (Tabungan Utama, Kantong
  Extra, …). Semua kantong masuk ke satu wallet; nama kantong disimpan di keterangan, bukan
  dijadikan wallet baru.
- **Keterangan bersih.** Jam (`03.10 WIB`), kode referensi (`8a14E91790799046036`,
  `QRIS4E9317926420430218`), dan pemisah `|` dibuang. Bentuk akhirnya
  `kantong · merchant · jenis` (mis. `Tabungan Utama · Pt Tokopedia · Pembayaran QRIS`), dan jenis
  yang sama dengan merchant tidak diulang.
- **Judul tabel berulang.** Setiap kali bank mengulang judul tabel (ganti kantong atau ganti
  halaman) blok transaksi baru dimulai, jadi kolom tetap terbaca walau posisinya bergeser.
- **Baris di bawah Rp1** tidak bisa disimpan sebagai transaksi, tetapi tetap dihitung saat
  mencocokkan total ringkasan bank. Layar periksa menampilkannya sebagai "N catatan berkas".

### Wallet otomatis dan Avara AI

Pengguna baru tidak perlu menyiapkan wallet dulu, dan saldo 0 bukan halangan.

- **Wallet dikenali dari berkas.** Nama di kepala dokumen ("SeaBank", "GoPay", …) dicocokkan ke katalog logo
  tanpa AI; bila tidak ketemu dan Avara AI menyala, `baca-statement` (mode `identify`) menebaknya. Nama dari AI hanya
  dipakai bila benar-benar tertulis di kepala dokumen. Nama di kolom "wallet" berkas yang belum ada juga disiapkan.
- **Wallet baru dibuat saat menyimpan, bukan saat memilih.** Wallet yang belum ada hanya "disiapkan" (id sementara
  `baru:…`, saldo 0, ditandai "(baru)"). Wallet dibuat sungguhan di awal proses simpan, hanya bila dipakai baris
  terpilih, lalu id sementara diganti di semua baris. Membatalkan impor tidak meninggalkan wallet kosong. Saldo awal
  wallet baru dihitung oleh rekonsiliasi di langkah saldo (mulai dari 0).
- **"+ Buat wallet baru…"** ada di dropdown Wallet tujuan dan di dropdown wallet tiap baris. Jenis (Bank/E-wallet)
  ditebak dari nama dan bisa diubah. Nama yang sudah dipakai (termasuk wallet arsip) tidak dibuat ganda.
- **Merapikan baris.** Sesudah duplikat dan pasangan transfer dicari (keduanya butuh keterangan asli bank),
  `baca-statement` (mode `rapikan`, paket 60 baris, maksimal 300 baris) merapikan keterangan dan mengisi kategori yang
  masih kosong. Kategori dari kolom berkas dan aturan riwayat tidak ditimpa. Keterangan asli disimpan di baris
  ("Asli dari bank") dan semuanya bisa dikembalikan lewat tombol **Kembalikan**. Langkah ini berjalan di latar
  sesudah layar periksa terbuka: baris berganti per paket, keterangan yang sudah diubah pengguna dan kategori yang
  sudah terisi tidak ditimpa, dan **Lanjut ke saldo** menunggu sampai selesai atau sampai pengguna mengetuk **Lewati**.
- **Keluaran AI tidak dipercaya begitu saja** (`src/lib/impor/statementAi.js`): nominal, tanggal, dan jenis tidak pernah
  dibaca dari AI; keterangan baru ditolak bila memuat angka yang tidak ada di keterangan asli atau katanya tidak
  bisa ditelusuri; id kategori harus ada di daftar pengguna dan sejenis dengan barisnya. AI mati, offline, lambat,
  atau gagal → baris dipakai apa adanya.
- Keterangan yang sudah dirapikan dicek lagi terhadap catatan lama (`markAiDuplicates`) supaya impor ulang statement
  yang dulu dirapikan AI tidak menggandakan transaksi.
- Edge Function harus dideploy sekali: `supabase functions deploy baca-statement` (rahasia sama dengan `paham`).
  Tanpa itu impor tetap berjalan tanpa AI.

Bukti tanpa menyentuh data asli: `npm run test:statement`.

### Saldo setelah impor

Saldo wallet adalah angka turunan: `opening_balance` + seluruh transaksi + trade investasi
(sumber view `account_balances`). Karena itu impor tidak "mengubah saldo" secara langsung; yang
disesuaikan adalah `opening_balance`.

Default-nya **rekonsiliasi ke saldo akhir statement**:

```
opening_balance baru = saldo akhir statement
                     − Σ efek semua transaksi & trade wallet itu
                       yang tanggalnya ≤ tanggal saldo akhir statement
```

Dengan rumus ini saldo wallet pada tanggal statement persis sama dengan bank, sementara transaksi
yang sudah tercatat setelah periode itu tetap dihitung di atasnya. Statement periode lampau tetap
aman. Pilihan lain di layar saldo: **isi saldo awal dari berkas** atau **jangan ubah saldo**.

Impor **tidak** tunduk pada aturan "saldo wallet tidak boleh minus". Baris statement adalah riwayat yang sudah
terjadi, dan saldo awal baru diatur sesudah semua baris masuk, jadi wallet bersaldo 0 akan selalu ditolak di
pengeluaran pertama. Migrasi `20261210120000_impor_transaksi.sql` menambahkan RPC `impor_transaksi` yang menyimpan
baris baru, transfer lama, dan saldo awal dalam satu transaksi database (gagal = tidak ada yang tersimpan), dan
memberi pemeriksa saldo wallet pengecualian `dompetku.impor` yang hanya berlaku di dalam panggilan itu. Pilihan
**jangan ubah saldo** karena itu boleh menghasilkan saldo minus; layar saldo tetap memperingatkannya. Selama migrasi
belum dijalankan, aplikasi kembali ke cara lama (per 200 baris, pemeriksa saldo aktif).

Kalau rekonsiliasi terasa meleset (mis. berkas hanya memuat sebagian riwayat), saldo wallet bisa
disetel manual dari **Pengaturan → Wallet dan kategori → Sesuaikan saldo**: masukkan saldo sebenarnya, aplikasi menghitung
`opening_balance` yang diperlukan.

Baris "transfer ke rekening sendiri" dideteksi dan ditawarkan sebagai pasangan: debit dan kredit
dengan nominal sama, tanggal ±1 hari, di wallet berbeda. Kalau pasangannya sudah tercatat sebagai
transaksi lama, transaksi itu diubah menjadi transfer; kalau pasangannya ada di berkas yang sama,
keduanya digabung menjadi satu transfer. Pasangan bisa dilepas sebelum menyimpan.

Logika pembacanya ada di `src/lib/impor/impor.js` (± fungsi murni: parser, rantai saldo, `sumWalletEffects`,
`planSaldo`, `findTransferPairs`), pembacaan XLSX di `src/lib/impor/imporXlsx.js`, layarnya di
`src/components/transaction/ImportTransactions.jsx`, dan panel saldo manual di `src/components/wallet/WalletBalance.jsx`.

Bukti tanpa menyentuh data asli: `npm run test:impor` untuk parser/rantai saldo/rekonsiliasi.
Probe CDP-nya sudah dihapus bersama folder `mockups/`.

## Scan struk

Menu **Scan struk** (tahan tombol **+** di HP, atau tombol **Scan** di laptop) membuka kamera dokumen di dalam app: bingkai panduan, garis
deteksi kertas, senter, zoom, dan ketuk-layar-untuk-fokus. Foto dipotong dan diratakan cahayanya di perangkat,
lalu dibaca lewat **dua jalur** sesuai saklar **Profil → Pengaturan → Avara AI**:

| Saklar | Jalur baca | Foto |
| --- | --- | --- |
| Mati | Library lokal: Tesseract + parser di HP (langkah 3 di bawah) | Tidak pernah dikirim; dibuang setelah dibaca |
| Menyala | Avara AI membaca foto sepenuhnya (keakuratan tinggi), tanpa OCR lokal | Dikirim ke Edge Function `baca-struk` dan diteruskan ke model; tidak disimpan |

Bila Avara AI menyala tetapi offline, gagal, lambat (45 dtk), atau keluarannya ditolak, scan jatuh ke jalur lokal dan
layar hasil memberi catatan.

Alurnya:

1. `src/lib/scan/camera.js` (`useDocCamera`) menyalakan `getUserMedia`, mendeteksi kertas tiap
   ±320 ms pada frame kecil 420 px, dan menjepret lewat `ImageCapture.takePhoto()`
   (resolusi penuh di Android Chrome; iOS memakai canvas ±1080p).
2. `src/lib/scan/scan.js` memotong kertas (`detectDocument` + `cropQuad`, ikut kemiringan),
   meratakan cahaya dengan membagi gambar terhadap versi blur-nya, meregangkan persentil,
   lalu unsharp ringan.
3. `src/lib/scan/ocr.js` menjalankan Tesseract `ind` dua lintasan: PSM 3 dulu, PSM 6 hanya bila
   lintasan pertama tidak menemukan nominal. Baris disusun ulang dari TSV (label dan angka
   yang terpisah disatukan), lalu `parseReceipt` memilih `Jumlah Transfer` di atas `Total`,
   membuang biaya/admin/PPN, dan menolak NPWP/NIK/nomor rekening.
4. Bila saklar **Profil → Pengaturan → Avara AI** menyala dan ada internet, langkah 3 dilewati:
   `toJpegDataUrl` (`scan.js`) mengekspor foto yang sudah dipotong/diratakan (maks 1600 px, JPEG) dan
   `readReceiptImage` (`receiptAi.js`) mengirimnya beserta daftar kategori ke Edge Function `baca-struk`
   (rahasia sama dengan `paham`). Hasilnya: pedagang yang rapi, daftar item (nama, jumlah,
   harga), subtotal/pajak/layanan/diskon, metode bayar, dan usulan kategori. Hasil itu mengisi kartu
   **Rincian** di layar hasil, dan catatan transaksi berisi pedagang + item.

Hal yang disengaja:

- Keluaran AI tidak dipercaya begitu saja. Jalur foto (`validateVisionReceipt`) tidak punya teks OCR untuk
  dicocokkan, jadi angkanya diuji silang: jumlah item (± pajak, layanan, diskon) atau subtotal harus
  menghasilkan total. Cocok → "Yakin"; selisih atau tanpa pembanding → "Perlu dicek" (selisih juga
  diperingatkan); total yang tak terbaca tidak diisikan otomatis. Id kategori dicek ke daftar pengguna.
  Jalur teks lama (`validateReceipt`, tetap ada untuk klien yang belum diperbarui) memakai aturan yang
  lebih ketat: angka hanya dipakai bila benar-benar tercetak di teks OCR.
- Salah baca **huruf** ditangani dua lapis. Kata berhuruf yang keyakinan Tesseract-nya < 65 ditandai
  `⟨…⟩` pada teks yang dikirim (`markedText`), dan prompt `baca-struk` menyuruh AI memperbaikinya dengan
  konteks toko/merek Indonesia, hanya huruf, tidak pernah angka. Lalu `src/lib/scan/letters.js`
  (`fixLetters`) menukar angka yang terselip di tengah kata huruf ("G0RENG" → GORENG, "ALF4MART") sebagai
  jaring pengaman; kata berformat ukuran (`600ML`, `3IN1`, `H2O`) tidak disentuh. Parser lokal ikut
  memakainya untuk nama pedagang.
- AI mati → jalur lokal sejak awal. AI offline, gagal, lambat, atau keluarannya ditolak → hasil baca di HP
  dipakai tanpa pesan galat, dengan catatan kecil di layar hasil. Dites lewat `npm run test:struk`.

- Foto yang kurang tajam (rasio Laplacian < `SHARP_WARN`) ditolak lebih dulu dengan
  tawaran "Foto ulang" — angka salah lebih berbahaya daripada tidak terbaca.
- Nominal yang tidak yakin **tidak** diisikan otomatis. Angka lain ditampilkan sebagai chip
  untuk dipilih sendiri, dan form transaksi tetap menjadi tempat terakhir sebelum simpan.
- Kamera hanya jalan di HTTPS (Vercel) atau `localhost`.
- Edge Function `baca-struk` harus dideploy ulang setelah versi ini: `supabase functions deploy baca-struk`.
  Mode foto memakai `AI_VISION_MODEL` (kosong = `AI_MODEL`), jadi modelnya harus bisa membaca gambar.
  Bila galatnya `bad_output` (jawaban kosong atau terpotong karena model menghabiskan token untuk "berpikir"),
  isi secret `AI_VISION_PARAMS` dengan JSON yang dimatikan mode berpikirnya, mis.
  `{"chat_template_kwargs":{"enable_thinking":false}}`. Alasan galat tampil di catatan layar hasil scan.
  Tanpa deploy atau model yang cocok, scan tetap jalan lewat jalur lokal.
- Nol salah baca pada nota termal (8/9/4/huruf) dipulihkan di jalur lokal dalam dua tahap: per kata di kelompok
  ribuan (`repairAmounts`), lalu hanya bila jumlah item = total dan bayar − kembali = total menjadi cocok
  (`reconcileLines`, `src/lib/scan/reconcile.js`). Nota dengan pajak/diskon/layanan atau yang sudah cocok tidak disentuh.
- Pemakaian pertama mengunduh mesin OCR ±4 MB; asetnya lalu di-cache service worker.

Korpus sintetis untuk mengukur deteksi dan perbaikan cahaya tanpa foto asli:

```bash
node scripts/scan-eval.mjs            # ringkas
node scripts/scan-eval.mjs --verbose  # tampilkan quad tiap kasus
```

## Kekayaan bersih, tujuan, dan siklus gajian

**Kekayaan bersih** = saldo wallet + investasi + bagian tabungan bersama + piutang berjalan − sisa
hutang. Angka besar di hero tetap **Total Kekayaan** (aset bruto); kekayaan bersih tampil sebagai
baris kedua dan di lembar **Rincian**. Riwayat grafik belum memuat utang dan piutang karena
`wealth_snapshots` hanya menyimpan saldo dan investasi — garis lama tetap berarti aset, bukan
kekayaan bersih.

**Tujuan tabungan pribadi** (Ringkasan → kartu Tujuan, atau Pengaturan → Tujuan tabungan) berbasis
**alokasi**. Uang sebuah tujuan adalah jumlah catatan alokasinya di tabel `savings_goal_entries`
(positif = disisihkan lewat **Tambah dana**, negatif = dilepas lewat **Tarik**). Alokasi hanya label di
atas saldo wallet: tidak ada transaksi dan Total Saldo tidak berubah, jadi tidak ada hitungan ganda.
Satu wallet boleh dipakai banyak tujuan, dan satu tujuan boleh bersumber dari beberapa wallet.
Aturannya, dalam `src/lib/finance/goals.js`:

- Menyisihkan dibatasi **saldo bebas** wallet = saldo wallet − total alokasi semua tujuan di wallet itu.
- Menarik dibatasi dana tujuan itu di wallet yang dipilih; progres tidak pernah negatif.
- Bila saldo wallet turun di bawah total alokasinya (mis. dipakai belanja), panel Tujuan menampilkan
  peringatan; alokasi tidak dipotong otomatis.
- Menghapus tujuan melepas alokasinya (kembali jadi saldo bebas); wallet yang dihapus meninggalkan
  alokasi tanpa wallet yang masih bisa ditarik.

Tujuan lama (kolom `account_id` terisi) tetap berjalan: progresnya seluruh saldo wallet itu sampai
pengguna menekan **Ubah ke alokasi**, yang mencatat saldo wallet saat ini sebagai alokasi awal. Saran
"Tujuan belum bertambah" membaca tanggal setoran terakhir tujuan alokasi. Jalankan migrasi
`20261208090000_savings_goal_allocations.sql` sebelum memasang versi ini; tabel baru ikut dalam cadangan.

Tujuan tabungan dan **Tabungan bersama** satu pintu di Pengaturan → **Tabungan**, dua tab (`TabunganTabs`,
pola yang sama dengan `SiklusTabs` dan `TagihanTabs`). Nilai tab tetap kunci panel lama `tujuan` dan
`bersama`, jadi kartu Ringkasan, saran, dan perintah suara tidak berubah; pindah tab tidak menambah
entri riwayat. Tab hanya tampil di layar daftar, bukan di form atau detail tabungan.

**Siklus gajian** diatur di Pengaturan → Preferensi → Tanggal gajian lewat kalender mengambang bergaya date picker (pilih tanggal 1–31; 1 berarti bulan kalender).
`src/lib/finance/budget.js` memotong siklus dari tanggal gajian terakhir sampai sehari sebelum gajian
berikutnya, dengan tanggal 29–31 dijepit ke akhir bulan pendek. Kartu anggaran memakai siklus itu
dan menambahkan **Aman sampai gajian**: sisa anggaran dibagi jumlah hari tersisa. Sumber datanya
tetap `budgets` dan transaksi pengeluaran; tidak ada tabel anggaran baru.

### Aturan kategori otomatis

Satu mesin dipakai oleh impor dan pencatat suara: `supabase/functions/_shared/chat/rules.js`.
Keterangan dinormalisasi menjadi token merchant (angka referensi, tanggal, dan kata mutasi bank
dibuang), lalu kategori yang dominan untuk merchant itu disarankan. Aturannya konservatif:

- minimal dua kemunculan sebelum dipakai (impor boleh memakai ambang lebih rendah untuk saran),
- kategori harus dominan (≥ 60%) dan tidak seri,
- kalau dua aturan sama kuat, hasilnya **tanpa kategori**.

Impor menandai baris hasil tebakan dengan chip **ditebak** dan tetap membuka kolom kategori untuk
diperiksa; nama kategori di berkas atau di keterangan selalu menang. Pencatat suara hanya
memakai aturan bila nama kategori tidak ditulis utuh.

## Saran dan perkiraan arus kas

**Saran** (`src/lib/finance/insights.js`) adalah mesin aturan, bukan model bahasa: setiap saran bisa dijawab
"kenapa muncul" dengan angka nyata. Sembilan aturannya memakai data yang sudah dimuat Dashboard —
tidak ada tabel atau query baru:

| Saran | Ambang |
|---|---|
| Anggaran hampir habis | terpakai ≥80%, sisa hari ≥3 |
| Belanja lebih cepat dari siklus | hari ke-3 dst, rasio belanja 15 poin di depan umur siklus |
| Kategori melonjak | ≥30% dan ≥Rp100rb di atas median 3 siklus (minimal 2 pembanding) |
| Tagihan dekat | `next_due` ≤3 hari; lewat tempo jadi `urgent` |
| Dua jadwal mirip | merchant sama, nominal ±10%, tanggal ±2 hari |
| Transaksi tanpa kategori | merchant sama ≥3× dalam 90 hari |
| Tujuan belum bertambah | tidak ada setoran 21 hari dan saldo < target |
| Dana darurat belum cukup | saldo < 3× median pengeluaran bulanan (minimal 3 siklus) |
| Anggaran sudah lewat | `safeToSpend().over` |

Kartu di Ringkasan menampilkan maksimal tiga saran; panel **Saran** menampilkan semuanya. Di Pengaturan → Kelola, Anggaran, Arus kas, dan Saran satu menu bertab (`SiklusTabs`); kunci panelnya tetap `anggaran`, `arus-kas`, `saran`.
**Sembunyikan** dicatat di `localStorage` (`avara:saran:<uid>`) bersama awal siklus saat
disembunyikan, jadi saran yang sama muncul lagi siklus berikutnya tanpa pembersihan manual.
Semua nominal memakai `maskedRupiah()`, ikut tersamar saat tombol mata di hero ditekan.

**Perkiraan arus kas** (`src/lib/finance/cashflow.js`) menghitung saldo sampai akhir siklus dari tiga aliran
yang tidak tumpang tindih:

1. **terjadwal** — transaksi berulang dua arah dan sisa hutang yang punya jatuh tempo;
2. **anggaran** — sisa anggaran kategori yang tidak punya jadwal berulang, dibagi rata;
3. **kebiasaan** — median belanja harian kategori yang tidak punya jadwal dan tidak punya anggaran.

Kategori berulang dikeluarkan dari aliran 2 dan 3; kategori beranggota anggaran dikeluarkan dari
aliran 3. Tanpa aturan itu, sewa bulanan akan terhitung dua kali. Transfer antar wallet tidak
dihitung karena hanya memindahkan uang terhadap total saldo. Angka besar di kartu memakai skenario
**dengan kebiasaan**; skenario **hanya tagihan** tetap tersedia sebagai pembanding di panel
**Arus kas**. Kartu tidak muncul bila belum ada data yang cukup.

## Keamanan

Pengaturan → **Aplikasi** → *Keamanan*: buat PIN 4 angka. PIN diminta setiap aplikasi dibuka dan
setelah ±1 menit di latar belakang. Baris **Hapus semua data** juga ada di halaman ini.

- PIN tidak pernah disimpan mentah — hanya hash PBKDF2-SHA256 + salt acak di perangkat ini
  (`avara:lock:<uid>`), tidak ikut tersinkron ke akun.
- Ini kunci tampilan, bukan enkripsi: cache offline di HP tetap ada. Jangan pakai PIN yang sama
  dengan akun penting lain.
- Lupa PIN → keluar akun lalu masuk lagi dengan Google. Catatan yang belum terkirim tidak dihapus.
- PIN salah 5 kali berturut-turut menunggu 30 detik.
- Perangkat yang masih memakai PIN 6 angka dari versi lama: PIN itu diterima sekali, lalu layar
  kunci langsung meminta PIN 4 angka baru sebelum aplikasi dibuka.

Kodenya di `src/lib/auth/lock.js`, `src/components/auth/LockScreen.jsx`, `LockSettings.jsx`, dan `PinPad.jsx`.
Pengaturan tampilan (mode, warna aksen, font beserta ukuran dan ketebalannya) serta suara sistem ada di Pengaturan → *Preferensi*. Suara AI ada di Pengaturan → *Avara AI*.
Suara sistem berupa berkas MP3 di `public/sounds/` (`success`, `info`, `warning`, `error`, `confirm`, `confirm_danger`, `boot`) yang diputar `src/lib/view/sfx.js`; volumenya sudah disamakan (dites `npm run test:sfx`) dan ikut tersimpan untuk offline.
Pilihan font berupa lembar bawah (`FontSheet.jsx`). Ukuran dan ketebalan disimpan sebagai `--fs` dan `--fw` di `<html>` (`src/lib/view/typo.js`);
`scripts/postcss-font-scale.mjs` membungkus semua `font-size` hasil Tailwind dengan `--fs` saat build, dan bobot Tailwind digeser `--fw` lewat `@theme` di `index.css`.
Aplikasi tidak membuat getaran sendiri (sakelar Getar dihapus karena bentrok dengan pengaturan getar Android).
Satu gaya permukaan saja: kartu opak dengan aksen tipis. Tidak ada lagi pemilih Gaya.

## Tema

Token warna, permukaan kartu, dan aturan yang tidak boleh dilanggar ada di
[`docs/tema.md`](docs/tema.md). Ringkasnya: warna latar dipasang di `html`, `body` harus transparan
(gradasi ada di `body::before`), kartu memakai kelas `.bg-white` / `.surface` global, dan navigasi
memakai dock melayang translusen tanpa blur (`.dock` + token `--dock-*`). Tema Kaca sudah dihapus
total; jangan menghidupkannya lagi tanpa permintaan pemilik.

Bilah progres punya dua varian di `ui/ProgressBar.jsx`: `flat` (bawaan, daftar dan kartu kecil) dan `wave`
(gaya Material 3 Expressive, SVG) untuk kartu fokus: tujuan tabungan, rincian hutang, Insights, dan pindai struk.
Gelombang mengalir pelan (`animate={false}` mematikannya) dan berhenti saat di luar layar atau tab tidak aktif. Simpangannya 0 di awal dan di 100%, dan bilah
merah (batas terlampaui) tetap lurus. Warna solid per nada lewat `data-tone` dan `--wc` di `index.css`.

## Ikon

Ikon PWA dihasilkan dari SVG sumber, bukan digambar manual:

- `public/favicon.svg` — logo bertile; geometrinya diduplikasi (bukan diimpor) di
  `src/components/ui/Logo.jsx`, jadi kalau bentuk huruf A diubah, ubah keduanya.
- `scripts/logo-bleed.svg` — versi latar penuh untuk ikon maskable dan Apple.

Ukuran huruf A sengaja dibuat besar (±71% lebar kanvas untuk ikon bertile, 0.92× di versi
maskable) supaya tidak terlihat kecil dengan ruang kosong di home screen HP. Versi maskable tetap
di dalam safe zone (lingkaran 80% kanvas) — jangan menaikkan skalanya tanpa menghitung ulang.

```bash
node scripts/icons.mjs   # butuh Chrome terpasang; hasil: public/*.png
```

Skrip ini me-render lewat Chrome headless lalu membaca balik PNG-nya untuk memastikan ukuran, transparansi, dan huruf A benar-benar tergambar.

## Harga emas dan grafik

Grafik harga dan isian total pembelian emas memakai riwayat harian GoldPedia
(`/charts/<merek>.js`, ±1 tahun). Berkas itu tidak mengirim header CORS, jadi browser tidak bisa
memanggilnya langsung: `/api/gold/<berkas>` diteruskan ke `goldpedia.org/charts/<berkas>` oleh
proxy Vite (`vite.config.js`, dev) dan rewrite Vercel (`vercel.json`, produksi). Hasilnya
disimpan di `localStorage` selama 3 jam (`avara:gold:v1:<merek>`), dan cache lama tetap dipakai
bila jaringan gagal.

Label `jual`/`beli` GoldPedia tidak konsisten: untuk semua merek digital labelnya terbalik
(mis. Treasury 9 Nov 2026 — "jual" 2.356.328, "beli" 2.436.841). `src/lib/pasar/gold.js` menormalkan
sebagai **angka lebih tinggi = harga beli, lebih rendah = buyback**, karena harga beli tidak
mungkin di bawah buyback. UBS tidak punya data grafik.

`npm run test:gold` menguji pembaca berkas itu tanpa browser.

Kartu grafik hanya muncul di tab **Emas** (atau saat portofolio cuma berisi emas), tidak lagi di
tab "Semua".

Kartu itu **informasi harga pasar, bukan nilai aset pengguna**. Sumber dipilih lewat satu tombol
(`Antam ▾`) yang membuka sheet **"Sumber harga"**: kelompok **Fisik** (Antam, Galeri24, Pegadaian)
dan **Digital** (Treasury, Indogold, LakuEmas, Pluang), lengkap dengan harga beli/buyback; sumber
yang sedang dipegang ditandai, dan tampilan awal mengikuti sumber dengan aset emas terbesar
(fallback Antam). Header menampilkan harga beli dan buyback sekaligus tanpa toggle. Sheet memuat
ketujuh sumber saat dibuka (cache dulu, sisanya menyusul) supaya harga bisa dibandingkan tanpa
menumpuk tombol di kartu.

Tujuh sumber itu bukan tujuh jenis logam: Antam/Galeri24 adalah merek fisik dan Galeri24 milik
Pegadaian, sedangkan Treasury/Indogold/LakuEmas/Pluang adalah platform emas digital yang logamnya
umumnya bersertifikat Antam. Selisih harga antar-baris berasal dari premi dan spread buyback
platform, bukan perbedaan kadar.

`Sheet` (`PanelParts.jsx`) memakai `z-[45]` — di atas dock (z-40) dan di bawah panel penuh (z-50) —
supaya lembar yang dirender di alur halaman biasa tidak tertutup dock. Selama lembar terbuka
`lockScroll`/`unlockScroll` (`src/lib/view/scrolllock.js`) memindahkan `body` ke `position: fixed` dan
mengembalikan posisi gulir persis seperti semula saat ditutup; backdrop-nya `touch-none`. Halaman
di belakang tidak bisa digulir, dan baris terakhir tetap utuh serta bisa diketuk.

Garis grafik (emas, saham, dan Total Kekayaan di Ringkasan) bisa di-scrub: ketuk atau geser
horizontal untuk membaca satu titik — harga/nilai dan tanggalnya menggantikan angka terbaru, dan
tombol **Terbaru** mengembalikannya. Kartu Total Kekayaan menyimpan pilihan sebagai tanggal, jadi
angka hidup yang berubah tidak menggeser hari yang sedang dibaca. `touch-action: pan-y` menjaga
scroll vertikal halaman tetap normal; grafik interaktif juga `data-no-swipe` supaya gestur tab tidak
merebut seretannya. Pemetaannya ada di `src/lib/pasar/chart.js` (`pickIndex`, `monthSeries`, `daySeries`) dan diuji lewat
`npm run test:chart`. Angka, tanggal, delta, dan masker hero ikut berubah saat titik dibaca,
dan probe CDP yang dulu membuktikannya sudah dihapus bersama folder `mockups/`.

Grafik **Total Kekayaan di Riwayat** memakai jalur interaksi yang sama, tetapi per bulan: pilihan
disimpan sebagai `month_start`, bulan tanpa snapshot investasi digambar putus-putus dan diberi
legenda **Perkiraan**, dan satu baris pembanding menampilkan arah pengeluaran terhadap bulan lalu.
Kartu Total Kekayaan di Ringkasan tetap per hari.

Garis **Nilai Portofolio di hero Investasi** (`src/components/invest/PortfolioLine.jsx`) punya dua mode.
**Harian** (bawaan; `daySeries`, 30 titik terakhir) untuk membaca nilai kemarin atau minggu lalu, dan
**Bulanan** (`monthSeries`): satu titik = snapshot investasi terakhir bulan itu, bulan berjalan memakai
angka hidup. Dua pil memilihnya selama keduanya punya >= 2 titik; kalau hanya satu yang cukup, mode itu
dipakai tanpa pil. Pilihan titik disimpan sebagai `day`/`month` (bukan indeks). Dulu hero pindah sendiri
ke bulanan begitu riwayat mencapai dua bulan sehingga pembacaan per hari hilang, dan sebelumnya
komponennya mengembalikan `null` sehingga grafiknya hilang sama sekali. Bulan nol sebelum investasi pertama dibuang supaya garis tidak rata di dasar,
tetapi **satu** bulan nol tepat sebelum bulan pertama yang bernilai disisakan: titik itulah yang
membuat garis punya dua ujung saat portofolio baru diisi bulan ini (mis. Oktober 0, November
terisi). Nol di tengah riwayat tetap digambar karena portofolionya memang kosong saat itu.
`PriceLine` menerima prop `height` (hero memakai 56 px) dan menghitung skala serta titik penanda
dari tinggi yang sama.

Pil rentang (1B/3B/6B/1T) dan chip kode emiten yang aktif memakai `.pill-on` (`src/styles/index.css`):
latar `--ink`, teks `--surface`. Jangan dikembalikan ke `bg-ink text-white` — di mode gelap `--ink`
terang, jadi teks putih tenggelam di atas latar terang.

## Harga saham

Kode saham di form Investasi dipilih dari daftar pencarian (`TickerPicker`), bukan diketik bebas —
kode dan nama perusahaan sama-sama bisa dicari, jadi "BBCA" tidak lagi bisa menjadi "BCAA".
Daftarnya ada di `src/data/saham.js` (838 emiten IDX, `[kode, nama]`, ikut di-commit supaya
pencarian jalan tanpa jaringan). Perbarui saat ada IPO baru:

```bash
npm run saham:refresh   # scripts/build-saham.mjs → src/data/saham.js
```

Skrip itu memakai screener Yahoo (`region = id`) dengan cookie + crumb, dan menolak menulis bila
hasilnya di bawah 700 emiten. Kode di luar daftar tetap boleh disimpan (emiten bisa delisting),
tetapi form menampilkan peringatan.

Harga dan grafik saham memakai `v8/finance/chart/<KODE>.JK` lewat `/api/quote/<KODE>.JK`
(proxy Vite + rewrite Vercel, rentang 1 tahun harian). Harga terakhir mengisi "Harga per lembar"
dan total pembelian otomatis; total yang diketik sendiri tidak pernah ditimpa. `meta.previousClose`
Yahoo tidak dipakai karena bisa tidak mencerminkan aksi korporasi — perubahan dihitung dari dua
titik riwayat terakhir. Cache `localStorage` 15 menit (`avara:saham:v1:<kode>`), cache lama tetap
dipakai saat jaringan gagal.

`npm run test:saham` menguji pembaca respons, pencarian, dan keutuhan daftar emiten.

## Tab Pasar (Investasi)

Halaman Investasi punya dua bagian di bawah judul: **Portofolio** (aset yang dimiliki, seperti
sebelumnya) dan **Pasar**. Grafik harga tidak lagi menunggu pengguna membeli sesuatu dulu.

- **Pasar**: kotak cari (kode atau nama: `BBCA`, `bank`, `antam`, `ihsg`), chip filter (Semua /
  Pantauan / Saham / Emas; pilihannya disimpan di `Investasi` seperti teks cari), IHSG langsung
  dengan grafik, rentang, dan ringkasannya (tanpa diketuk; `MarketDetail` dengan `flush`), lalu
  Pantauan, Saham populer, dan tujuh merek emas. Tiap baris: kode + nama, garis mini 1 bulan
  (`Spark`, disembunyikan di bawah 380 px), harga, dan perubahan harian berwarna.
- **Detail** (`MarketDetail.jsx`): satu kartu utama berisi harga besar, perubahan harian, grafik yang
  bisa di-scrub dengan rentang 1B–1T, dan tombol Beli/Jual; lalu Ringkasan (kotak angka dua kolom:
  perubahan rentang, harga 1 lot atau buyback + selisih, dan bilah posisi harga dalam rentang
  1 tahun) dan **Posisi kamu** bila aset itu sudah dimiliki. Bintang menambah saham ke Pantauan (disimpan di perangkat,
  `localStorage` `avara:pantau:v1`).
- **Beli** membuka form Tambah Investasi (`InvestmentForm` dengan prop `preset`) yang jenis, kode
  atau merek, dan bentuknya sudah terisi; pengguna tinggal mengisi jumlah, wallet, dan tanggal. Ini
  **mencatat** pembelian ke portofolio dan memotong wallet lewat RPC `add_investment` yang sama
  dengan + Tambah. Avara tidak terhubung ke sekuritas, jadi tidak ada order yang dikirim ke bursa.
  Bila aset itu sudah ada, form menawarkan gabung / posisi terpisah seperti biasa.
- Sumber data tidak bertambah kecuali IHSG: saham lewat `loadSaham`, emas lewat `loadGold`, IHSG
  lewat `/api/index/ihsg` → Yahoo `^JKSE` (proxy Vite + rewrite Vercel). Penyeragamannya ada di
  `src/lib/pasar/pasar.js` (`useQuote`, `quoteOf`, `searchPasar`, `positionOf`).
- Crypto: harga dari **Indodax** dalam rupiah (bukan Yahoo + kurs). Riwayat harian satu tahun dari
  `/tradingview/history_v2` lewat `/api/indodax/history?symbol=BTCIDR&tf=1D&from&to` (proxy Vite +
  rewrite Vercel, karena Indodax tanpa header CORS). Alamat dibulatkan per 10 menit supaya cache CDN
  terpakai. Daftar koin **tidak dibatasi**: `loadCoins` (`crypto.js`) mengambil semua pasangan rupiah dari
  `/api/indodax/pairs` + `/api/indodax/summaries` (cache 6 jam; populer dulu, sisanya menurut volume 24 jam).
  `src/data/crypto.js` (`[kode, nama, pasangan]`) hanya koin populer untuk urutan dan nama rapi; yang tak ada
  di Indodax disaring otomatis, `npm run kripto:cek` memeriksanya. Daftar tampil 30 koin per halaman dan
  hanya 3 riwayat diunduh bersamaan, karena batas publik Indodax 180 permintaan/menit.
- Reksa dana: NAV harian dari **reksadana.risanb.com** (`/api/funds.json`, gratis, tanpa kunci, CORS
  terbuka). Satu permintaan memuat semua produk rupiah sekaligus; salinan bersihnya (id, nama, alias,
  NAV, tanggal) disimpan di `localStorage` 6 jam. `reksadanaSync.js` menulis NAV ke aset yang dimiliki
  (`price_source` = `auto`, `price_updated_at` = tanggal NAV) dan melewati NAV yang lebih tua dari
  45 hari supaya produk tutup tidak menimpa harga manual. Nama produk dipilih dari daftar
  (`FundPicker`) agar cocok persis; nama di luar daftar tetap boleh dan harganya diisi manual.
- Bentuk emas di `EMAS_BENTUK` (`pasar.js`) harus sama dengan `EMAS_TILES` di `InvestmentForm.jsx`;
  kalau berbeda, beli dari Pasar membuat baris aset kembar karena kunci `investKey` memakai subtype
  + merek.

Posisi gulir: seluruh aplikasi menggulir `window`, jadi `Investasi.jsx` menyimpan gulir daftar
(per tab) sebelum membuka Detail / Riwayat jual, mereset ke atas untuk layar anak, dan memulihkannya
saat kembali (`useLayoutEffect` pada `view`). `history.scrollRestoration = 'manual'` di `main.jsx`
mematikan pemulihan bawaan browser yang berjalan sebelum React mengganti isi. Teks kotak cari Pasar
disimpan di `Investasi` supaya daftar hasil cari tidak berubah saat kembali dari detail.

Portofolio memakai pola yang sama: hero ringkas (nilai, untung/rugi, modal, terealisasi), chip
filter jenis, lalu satu baris per aset (nama, meta, nilai, untung/rugi). Mengetuk baris membuka
rincian (modal, rata-rata, harga sekarang, bunga deposito), tombol Beli/Jual/Riwayat/Ubah, dan
riwayat transaksi. Aset dengan harga lama (>30 hari, bukan otomatis) atau kode yang tidak ditemukan
diberi tanda "Cek harga" di barisnya, penjelasannya ada di rincian.

Jenis aset: **Emas**, **Saham**, **Deposito**, **Reksadana**, dan **Lainnya**. Reksadana memakai
satuan unit dengan NAV otomatis dari daftar harian; produk yang tidak ada di daftar memakai NAV
manual lewat "Perbarui harga".

`npm run test:pasar` menguji pembaca IHSG, perubahan harian, pencarian gabungan, bentuk emas, dan
penggabungan posisi. `npm run test:reksadana` menguji satuan unit, identitas, nilai saat NAV belum
diisi, pencocokan nama produk, dan penulisan NAV otomatis.

## Pembaruan aplikasi

PWA memakai `registerType: 'prompt'` (bukan `autoUpdate`): service worker baru **menunggu** sampai
halaman dimuat ulang, karena JS yang sedang berjalan tidak bisa diganti. Pembaruan dijalankan
**atas persetujuan pengguna**: begitu service worker baru ditemukan menunggu (peramban memeriksanya tiap
aplikasi dibuka, atau lewat tombol **Periksa** di Pengaturan → Pembaruan & catatan), muncul **modal pembaruan**
(`src/components/layout/UpdatePrompt.jsx`) berisi nomor build baru, catatan perubahannya, tautan **Lihat semua perubahan** (membuka Catatan perubahan di atasnya), dan dua tombol:
**Perbarui sekarang** (memasang lalu memuat ulang) dan **Ingatkan nanti**. Tidak ada pill dan tidak ada
pemeriksaan berkala.

- Info build baru datang dari `version.json`, ditulis saat build oleh plugin kecil di `vite.config.js`
  (versi `package.json` + 5 rilis teratas `CHANGELOG.md`). Aplikasi yang berjalan tidak tahu isi build
  baru, jadi berkas ini diambil dari jaringan (`no-store`) saat pembaruan ditemukan; tidak ikut precache.
  Kalau gagal diambil, modal tetap muncul dengan teks umum. Karena sumbernya `CHANGELOG.md`, catatan di
  modal otomatis sama dengan Pengaturan → Pembaruan & catatan.
- **Ingatkan nanti** (juga ketuk bagian gelap / Esc) menyimpan penundaan 6 jam di `localStorage`
  (`avara:update-snooze`, `SNOOZE_MS` di `pwa.js`). Build yang lebih baru lagi muncul segera; modal muncul
  lagi bila aplikasi kembali ke depan setelah jeda habis; pemeriksaan manual dari Pengaturan menghapus penundaan.
- Uji tampilan di mode dev (tanpa SW): panggil `avaraUjiUpdate()` di konsol peramban.
- Service worker **tetap** didaftarkan (`useRegisterSW` di `UpdatePrompt.jsx`) karena offline butuh SW.
  Yang dihapus hanya pemeriksaan berkala (15 menit + `visibilitychange`) dan pill "Versi baru tersedia".
- `injectRegister: null` wajib: pendaftaran SW hanya lewat `useRegisterSW`. Kalau dikembalikan ke
  `autoUpdate`, halaman yang sedang terbuka tetap menjalankan JS lama sampai aplikasi ditutup.
- Deploy pertama setelah perubahan mode ini belum menandai ada versi baru pada pengguna lama; SW lama
  harus berganti dulu.

Riwayat pembaruan (daftar rilis + seluruh commit) sudah dihapus dari Pengaturan. `package.json` tetap
`0.0.0`; tidak ada nomor versi yang ditampilkan ke pengguna, jadi tidak ada yang perlu dijaga saat
commit bertambah.

## Catat transaksi (teks dan suara)

Catatan teks dan ucapan dari mikrofon sama-sama melewati satu parser
(`supabase/functions/_shared/chat/parse.js`), jadi tidak ada dua sumber kebenaran.

```
+6000 gaji tunai        pemasukan
-2000 makan dana        pengeluaran
-5000 tunai makanan     wallet boleh di mana pun
pindah 50rb tunai>dana  transfer
```

Aturan yang disengaja:

- Transaksi **wajib** diawali `+`/`-`; angka telanjang ditolak dengan contoh format.
- Nominal: `6000`, `6.000`, `6rb`, `6k`, `2jt`, `1,5jt`. Titik = ribuan, koma = desimal.
- Nama wallet (termasuk alias seperti `dana`, `gopay`, `neo`) dikenali **di posisi mana pun** dan
  dikeluarkan dari catatan; `-5000 tunai makanan` dan `-5000 makanan tunai` sama-sama benar. Kalau
  tidak ada, dipakai wallet terakhir yang dipakai. Merek yang dikenal tetapi belum ada di akun
  **ditolak**, bukan dialihkan diam-diam; menyebut dua wallet berbeda juga ditolak.
- Kategori hanya diisi bila namanya muncul utuh di catatan dan cocok tunggal.

### Catat dengan suara (mikrofon Dashboard)

Mikrofon di kolom Cari Dashboard (Chrome Android) punya dua fungsi. Ucapan yang **diawali kata
perintah** (`tambah`, `catat`, `masukkan`, `input`, `tulis`, `buat`, `bikin`, boleh didahului
"tolong"/"coba") dicatat sebagai transaksi; ucapan lain tetap jadi kata kunci Cari seperti dulu.

```
tambah pemasukan gaji tunai 2 juta             pemasukan, wallet Tunai, kategori Gaji
catat pengeluaran makan siang dua puluh ribu   wallet terakhir dipakai bila tidak disebut
catat pindah 50 ribu dari tunai ke dana        transfer (asal harus disebut "dari ... ke ...")
catat pengeluaran bensin 20 ribu kemarin       tanggal sehari sebelumnya
```

Penerjemahnya (`src/lib/chat/voiceCapture.js`, dites `npm run test:suara`) hanya mengenali niat dan
nominal, lalu menyusun satu baris format bot dan menyerahkannya ke `parseChat`; wallet, kategori, dan
batas nominal jadi sama persis dengan parser catatan teks.

- Jenis (`pemasukan`/`pengeluaran`/`pindah`) **wajib** disebut; tanpa itu muncul pesan, bukan tebakan.
- Nominal terbaca dari `2 juta`, `2,5 juta`, `Rp2.000.000`, `2jt`, `25 ribu`, dan kata
  (`dua puluh lima ribu`, `setengah juta`). Angka di bawah 100 dianggap bukan uang, jadi
  "beli 2 kopi 50 ribu" bernominal 50.000.
- Hasilnya **tidak pernah langsung disimpan**: form Catat terbuka dengan isian lewat `prefill`
  (jalur yang sama dengan Duplikat) dan memuat teks yang terdengar, karena pengenal suara sering
  keliru di angka. Pengguna memeriksa lalu menekan Simpan.
- Wallet yang dikenal tetapi tidak ada di akun ditolak, sama seperti di chat.

### Layar pembuka (BootScreen)

Logo memantul masuk, kilau lewat di tile, cincin progres mengitari tile, huruf "Avara" naik satu per satu,
lalu **insight keuangan** bergantian. Saat data siap: cincin menutup, tile berdenyut, isi membesar sambil
memudar (±1,4 dtk total; durasi sengaja tidak dikejar). Gerak ada di `src/styles/index.css` (`.boot-*`),
murni CSS/SVG, dan mati bila `prefers-reduced-motion`.

Saat layar pembuka tampil, data server belum masuk, jadi insight **tidak dihitung saat itu**. Dashboard
menyimpan ringkasan kecil di perangkat (`avara:boot-insight:<uid>`) setiap data dimuat atau berubah, dan
layar pembuka berikutnya membacanya. Yang disimpan fakta mentah (kategori, persen, sisa, tanggal), bukan
kalimat, supaya hitung mundur selalu dari hari ini. Tiga jenis, maksimal tiga kalimat:

- **Tren**: kategori dengan selisih terbesar dibanding periode lalu (jendela hari yang sama; minimal 5 hari
  berjalan, periode lalu ≥ Rp 100.000, selisih ≥ 15%).
- **Anggaran**: yang paling terpakai tetapi belum habis (≥ 50%), dengan sisa hari siklus.
- **Gajian**: hitung mundur bila tanggal gajian diatur dan tinggal ≤ 10 hari.

Tren dan anggaran dibuang bila ringkasan lebih tua dari 3 hari atau siklus sudah berganti. Tanpa ringkasan
(pengguna baru) blok insight tidak tampil; tidak pernah ada angka karangan. Nominal memakai `maskedRupiah`,
jadi mengikuti "sembunyikan angka". Logika di `src/lib/view/bootInsight.js` (dites `npm run test:boot`).

### AvaraAI (tanpa kata pemanggil)

Bantuan AI untuk ucapan yang tidak mengikuti contoh perintah. Pengguna **tidak perlu menyebut kata
pemanggil**: semua ucapan diproses di HP lebih dulu, AI hanya cadangan. Alurnya:

1. Bila ucapan diawali `Hai Avara` (juga `hi`/`halo`; nama yang selisih satu huruf seperti `apara`,
   `afara`, `avarra`, atau terpecah `a vara` ikut diterima), kata itu dibuang, selalu, termasuk saat
   AvaraAI mati. Menyebutnya opsional: hanya membuat nominal tak wajib dan memunculkan pesan bila
   AvaraAI mati atau AI tidak bisa membantu.
2. Parser di HP berjalan lebih dulu (perintah catat, pertanyaan, hutang, pencarian), lalu pelajaran
   yang tersimpan, kebiasaan suara (`guessLocal` mode longgar: kata jenis di mana pun cukup bila ada
   nominal), dan kosakata bersama. Yang dikenali tidak pernah menyentuh AI.
3. Hanya bila **tidak dikenali**, ucapannya layak (`needsNiat`: ada nominal, perintah buat
   kategori/wallet/anggaran, atau kalimat hutang minimal 3 kata), dan saklar **Profil → Pengaturan →
   AvaraAI** menyala, ucapan dikirim ke Edge Function `paham`. Pencarian biasa tanpa nominal ("kopi")
   tidak memakai token. Saklar disimpan per perangkat (`avara:ai`, bawaan nyala).
4. AI gagal, mati, atau menjawab "belum bisa" → kembali ke pencarian. Tanpa "Hai Avara" ini diam-diam
   (pengguna tidak merasa memanggil AI); dengan "Hai Avara" tetap ada pesan.

Hasil AI tetap divalidasi ulang dan hanya mengisi form konfirmasi. Logika gerbang ada di
`src/lib/chat/voiceWake.js` (dites `npm run test:hai`).

#### Kebiasaan suara (belajar dari pengguna)

Supaya AI tidak dipanggil untuk kalimat yang sama berulang kali, hasil AvaraAI yang **sudah disimpan
pengguna** diingat sebagai pelajaran:

1. AvaraAI memahami kalimat → form Catat terbuka dengan pola kalimat terbawa di `prefill.learn`.
2. Saat form disimpan (`AddTransaction` → `onLearn`), nilai **akhir** form (jenis, wallet, tujuan,
   kategori, catatan; koreksi pengguna ikut) disimpan per perangkat di `avara:voice-learn:<uid>`.
3. Ucapan berikutnya yang tidak dikenali parser lokal dicek ke pelajaran **sebelum** gerbang AI.
   Cocok → form terisi di HP, tanpa AI, tanpa internet, juga saat saklar AvaraAI mati.

Pola = kata yang tersisa setelah nominal dan frasa tanggal dibuang, tanpa urutan dan tanpa kata
ganda (minimal 3 kata, supaya tidak terlalu umum). Nominal dan tanggal selalu dibaca dari ucapan
baru. Pelajaran dilewati bila wallet-nya sudah dihapus/diarsipkan, nominal tidak ada, atau frasa
tanggal bukan satu hari; nilai yang berbeda saat disimpan menimpa pelajaran lama. Maksimal 150
pola (yang tertua dibuang). Isinya bisa dilihat di **Pengaturan → Avara AI → Kebiasaan suara** (`VoiceMemory.jsx`,
baris dibentuk `src/lib/chat/voiceMemory.js`, dites `npm run test:memori`): kalimat yang diingat, kata yang dikenali, dan
koreksi nama. Tiap butir bisa dilupakan sendiri; **Lupakan semua** menghapus ketiganya.
Logika di `src/lib/chat/voiceLearn.js` (dites `npm run test:belajar`). Hutang/piutang belum dipelajari.

#### Belajar peran kata (kalimat berbeda tetap tanpa AI)

Menghafal kalimat saja tidak cukup: "beli kopi di Ferosa" dan "aku habis 20rb buat beli bensin" berbeda
kata. Yang membuat kalimat bebas butuh AI hanyalah penentuan **jenis** (pengeluaran/pemasukan) dan
**kategori**; nominal, tanggal, wallet, dan catatan sudah dibaca parser perintah. `guessLocal`
(`src/lib/chat/voiceWords.js`, `npm run test:kata`) menentukan jenis + kategori, lalu memanggil
`parseVoice("catat <jenis> <kalimat>")`:

- **Jenis**: kata kunci bawaan (beli, bayar, habis, jajan → pengeluaran; gaji, terima, bonus → pemasukan),
  kata yang ≥ 2 kali disimpan dengan jenis sama (≥ 90%), dan kosakata bersama. Harus tepat satu jenis;
  bertentangan atau tak ada → AI.
- **Kategori**: kata → kategori milik pengguna sejak simpanan pertama (`avara:voice-words:<uid>`, maks
  500 kata), lalu kosakata bersama, lalu aturan merchant yang sudah ada. Seri → dikosongkan.
- **Mode ketat** (bawaan modul) hanya menebak bila ada bukti yang diajarkan pengguna/kosakata bersama,
  atau kata jenisnya di awal kalimat. **Mode longgar** (`anywhere`) dipakai Dashboard untuk semua ucapan
  suara karena "Hai Avara" tidak lagi diperlukan: kata jenis di mana pun cukup, asalkan ada nominal dan
  tepat satu jenis. Form tetap hanya terbuka untuk diperiksa, tidak pernah langsung menyimpan.
- **Tetap ke AI** bila: tanpa nominal, ada kata pindah/transfer, tanggal bukan satu hari, atau parser menolak
  (mis. dua wallet disebut). Belajar hanya dari transaksi yang berasal dari ucapan (AI, tebakan, atau pola); yang diketik manual tidak ikut melatih.

#### Kosakata bersama (pengguna saling membantu)

Pelajaran di atas lokal. Agar pengguna B ikut untung dari yang dipakai pengguna A, ada kosakata
bersama berbentuk **kata → kategori umum** (mis. `kopi → makan minum`), bukan kalimat:

- **Kirim** (`kamus_suara_pilih`): setelah form hasil AI/tebakan disimpan, hanya kata kunci
  (tanpa nominal, tanggal, nama wallet, nama kontak hutang, kata pengisi; maks 8), jenis, dan nama
  kategori **bila termasuk daftar kategori umum** (`SHARED_CATEGORIES`) yang dikirim. Kategori buatan
  pengguna tidak pernah dikirim. Saklar: **Pengaturan → Bagikan kosakata anonim** (`avara:share`,
  bawaan nyala; ubah bawaannya di `src/lib/view/avaraAi.js`).
- **Server** (`supabase/migrations/20261204090000_kamus_suara.sql`): tabel `voice_votes` tertutup
  (hanya lewat fungsi), satu suara per pengguna per kata+jenis. `kamus_suara_baca` hanya memberi
  pasangan yang dipilih ≥ 5 pengguna berbeda dan ≥ 60% dari seluruh suara kata itu.
- **Pakai** (`src/lib/chat/voiceKamus.js`, `npm run test:kamus`): kosakata diunduh paling sering
  sehari sekali ke `avara:kamus` dan menjadi salah satu sumber `guessLocal`. Urutan untuk ucapan yang
  tidak dikenali parser: pola kalimat sendiri → peran kata (termasuk kosakata bersama) → AI. Kategori
  dari kosakata bersama hanya dipakai bila ada kategori pengguna yang namanya cocok.

Jalankan migrasi **sebelum** memasang aplikasi; tanpa migrasi, aplikasi tetap jalan dan kosakata kosong.

## Catatan data lokal

Aplikasi memakai key `localStorage`/event `avara:*`, IndexedDB `avara`, dan folder cadangan Google Drive `AvaraId`. Pemulihan cadangan (`lib/backup.js`) masih menerima berkas ber-penanda `dompetku` maupun `avara`.
