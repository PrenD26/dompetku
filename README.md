# Avara

Pencatat keuangan pribadi dan tabungan bersama. React + Vite + Tailwind + Supabase, dipasang sebagai PWA.
Arah desain: iOS terbaru / Samsung One UI (latar abu lembut, kartu putih bersudut besar).

> **Untuk AI yang membuat mockup atau mengubah UI:** baca bagian "Layout aplikasi" dulu. Itu satu-satunya
> acuan layout yang berlaku. `CHANGELOG.md` hanya riwayat; isinya sering menyebut tombol atau menu yang sudah dihapus.
> Bila README dan kode berbeda, kode menang (file acuan disebut di tiap bagian), lalu perbarui README ini.

## Layout aplikasi (HP)

Satu layout untuk HP. Gaya bilah bawah bisa dipilih di Preferensi (Dock atau Klasik), tetapi **isi menunya sama**.
Laptop berbeda, lihat bagian terakhir.

### Lima menu

Urutan tetap: **Ringkasan · Riwayat · Rencana · Kekayaan · Investasi** (`components/layout/items.js`, `NAV_ITEMS_MOBILE`).
Bilah memakai **ikon saja, tanpa teks di bawahnya**. Menu aktif ditandai pil tonal di belakang ikon (ikon berisi),
menu lain ikon bergaris.

| Menu | Isi |
| --- | --- |
| Ringkasan | Widget yang bisa diatur (lihat di bawah). |
| Riwayat | Daftar transaksi per hari, filter, ringkasan, ekspor CSV. |
| Rencana | HP: dua tab **Anggaran \| Tujuan** (garis bawah) dan ikon gir untuk tanggal gajian dan pengingat. Anggaran memuat kartu **Akan datang** (tagihan berulang); Tujuan dipilah chip Pribadi, Bersama, Tahunan. Laptop: Anggaran, Tabungan, Tabungan bersama, dan Rutin tetap menu sidebar. Fitur lain (Cek kesehatan, Aman beli ini?, Kategori, dan seterusnya) ada di lembar **Semua fitur**, dibuka dari tombol kotak-kotak di kolom Cari; empat favoritnya tampil sebagai kartu **Pintasan** di Ringkasan. |
| Aset | Segmen **Wallet \| Hutang** (kunci tab `kekayaan`). Wallet = tumpukan kartu yang digeser atas-bawah; ketuk kartu untuk membalik dan melihat grafik saldo 30 hari. |
| Investasi | Segmen **Portofolio \| Pasar** (grafik harga, pantauan, saham, emas, kripto). |

### Gaya bilah (`lib/view/navStyle.js`, bawaan `dock`)

- **Dock**: kapsul melayang bulat penuh di dasar layar, dengan tab aktif berupa kapsul tonal. Tombol Catat bulat.
- **Klasik (Material 3)**: bilah penuh di dasar layar, penanda aktif pil 64 × 32 di belakang ikon. Tombol Catat persegi membulat 52 px.

### Tombol melayang di atas bilah (`components/layout/Dock.jsx`)

Dari kiri ke kanan, di atas bilah sisi kanan:

1. **Tombol AI** (lingkaran 44 px, ikon bintang berkilau). Ketuk = pil dengan kolom ketik. Tahan = mikrofon menyala, lepas = ucapan diproses.
2. **Tombol Catat (+)**. Ketuk = form Catat. Tahan ±0,4 detik = menu cepat: **Scan struk, Transfer, Pemasukan, Pengeluaran**.

Keduanya menyembunyikan diri saat halaman digulir turun. Tombol AI juga hilang selama pil AI terbuka.
Petunjuk "Tahan + untuk pilihan cepat" tampil sekali seumur perangkat.

### Header (`components/layout/OneHeader.jsx`)

- Judul besar gaya One UI (nama menu). Di Ringkasan ada subtitle sapaan: "Selamat pagi, {nama}".
- Baris aksi: **kanan = ikon Cari + foto profil** (tanpa foto: inisial di atas latar aksen lembut). Foto profil membuka **Pengaturan**.
  Kiri: tombol kembali bila sedang di layar kedua.
- Di bawah judul ada **kolom Cari** (pil putih tinggi 56 px): ikon cari, teks "Cari transaksi", dan ikon kamera di ujung kanan (= Scan struk). Hanya itu isinya.
- Header hanya punya dua keadaan: besar dan kecil. Selalu mulai **kecil**; saat kecil, kolom Cari terlipat dan ikon Cari muncul di baris aksi.
  Tarik ke bawah di paling atas untuk membesarkannya. Aturannya di `lib/view/headerSnap.js`.

### Guide (panduan untuk pengguna awam)

Pengaturan → **Guide** (baris pertama bagian Aplikasi, berlencana "Baru" sampai dibuka) berisi kartu **tur singkat** (±1 menit) dan 11 topik dalam
tiga kelompok: *Mulai dari sini* (Ringkasan, tombol +), *Praktik langsung* (mengisi transaksi, menambah wallet, membuat kategori, anggaran, tujuan
tabungan, hutang dan piutang) dan *Lebih jauh* (menu Rencana, Investasi, Suara dan Avara AI). Tiap topik bisa diulang dan diberi centang setelah selesai.
Mengetuk topik menutup Pengaturan, lalu tur menyorot elemen aslinya di layar, lengkap dengan ilustrasi.

- **Panduan praktik** menunjukkan jalur aslinya dulu: menyorot menu (Kekayaan, Rencana, atau tombol +), segmen, dan tombol Tambah, baru mengetuk tombol itu
  (`via`) agar formnya terbuka, lalu menyorot kolomnya satu per satu. Panel (`open`: `transaksi`, `wallet`, `kategori`, `anggaran`, `tujuan`, `hutang-piutang`)
  hanya dibuka sebagai cadangan bila tombolnya tidak ada (mis. laptop tanpa Dock, atau belum punya wallet). **Tidak ada yang disimpan**; form ditutup lagi saat tur selesai atau dilewati.
  Kolom yang disorot ditandai `data-guide="..."` di form (atau memakai `aria-label`/`id` yang sudah ada). Kalau form berubah, `npm run test:guide` memberi tahu
  bila penanda hilang.
- Isi dan kemajuan: `lib/view/guide.js` (satu sumber; kemajuan per pengguna di `avara:guide:<uid>`). Mulai dari mana saja dengan `startGuide('mulai')` atau `startGuide('<id topik>')`.
- Tampilan: `components/guide/` (`GuidePage` daftar topik, `GuideTour` sorotan, `GuideHost` pemasang di Dashboard, `GuideArt` ilustrasi SVG yang ikut aksen dan mode gelap).
- Tur yang dimulai dari Pengaturan → Guide memakai `startGuide(id, { back: 'guide' })`: saat selesai atau dilewati, Pengaturan dibuka lagi di halaman Guide supaya topik lain bisa dilanjutkan.
- Dashboard memberi `GuideHost` tiga aksi: `open(kunci)` (cadangan buka form lewat panel, tanpa isian awal), `close()` (menutup lembar yang dibuka tur lewat riwayat, lalu panelnya bila ada), dan `openGuide()` (membuka Pengaturan → Guide).
- Pengguna baru (belum punya transaksi) mendapat lembar sambutan sekali: Mulai tur atau Nanti saja. Pengguna lama tidak diganggu.
- Menambah langkah: tambah objek `{ tab, via, open, click, target, art, title, text }` di `lib/view/guide.js`. Tanpa `target` (atau elemennya tidak ada, mis. laptop tanpa Dock) kartu tampil di tengah. Ilustrasi baru = satu entri di `GuideArt.jsx`.
- Tes: `npm run test:guide`.

### Ringkasan (`pages/Dashboard.jsx`, isi tab di `pages/dashboard/HomeTab.jsx`, tata letak di `lib/finance/ringkasan.js`)

Kartu **Hari ini** selalu paling atas dan tidak bisa disembunyikan: tagihan jatuh tempo dan antrean offline.
Di bawahnya widget, urutan bawaan:

1. **Siklus ini**: sisa siklus = masuk - keluar, strip pengeluaran 12 hari, chip Masuk/Keluar (bisa ditumpuk)
2. **Saran** (`SaranCard`): kartu kuning berikon lampu, saran teratas + "Lihat N saran lagi"; ukuran Lebar atau Kecil
3. **Anggaran**: cincin pemakaian, setengah lebar
4. **Hutang & piutang** (bisa ditumpuk), tinggi tetap 184 px seperti Anggaran
5. **Total Kekayaan**: kartu berwarna penuh, grafik area (atau ringkas tanpa grafik) dan tiga statistik (saldo, investasi, tabungan bersama)
6. **Tujuan tabungan** (bisa ditumpuk)
7. **Tabungan bersama**
8. **Tagihan mendatang**, **Kategori teratas**, **Pengeluaran bulan ini** (lebar penuh), **Minggu ini**, **Investasi**, **Rajin mencatat** (lebar penuh): widget One UI tambahan, data di `lib/finance/widgetData.js`, komponen di `components/ringkasan/Tiles.jsx`
9. **Transaksi terbaru**: 3, 5, atau 10 baris

Widget usulan (v3.4.8): **Jatah harian** (di bawah Siklus ini), **Catat cepat** (di bawah Saran), **Rasio menabung**, **Langganan bulanan**, dan **Hari paling boros** (sebelum Rajin mencatat). Aturannya di `docs/redesign-ringkasan.md`.

Pengguna bisa mengurutkan, menyembunyikan, mengubah ukuran, dan menumpuk widget (`RingkasanEditor`). Tata letak disimpan di perangkat.

Mode atur (tahan lama sebuah widget, atau tombol "Atur tampilan" di bawah daftar) mengedit **di tempat**: halaman tetap menampilkan widget asli dengan datamu,
lengkap dengan garis putus-putus, tombol − (sembunyikan), dan pegangan seret di tepi atas. Ketuk widget membuka panel bawah (ukuran, Naik/Turun, Sembunyikan).
"Tambah widget" membuka lembar berisi widget asli yang belum terpasang. Selama mode atur, bilah bawah diganti tombol **Tambah widget** dan **Selesai**.

Rencana dan keputusan redesign gaya widget ada di `redesign-ringkasan.md`. Gerak masuk widget (batang harian, cincin Anggaran, pengukur Tujuan) memakai kelas `anim-wgt-*` di `index.css` dan mati di level gerak Mati serta saat OS meminta gerak dikurangi (di Halus ia tetap jalan, hanya lebih singkat).

### Yang sudah TIDAK ada (jangan dipakai di mockup)

- Dock dengan empat menu (tanpa Investasi), atau dock dengan **label teks** di bawah ikon.
- Kapsul tiga tombol di header (cari, kamera, kelola) dan tombol **Kelola** di header.
- Tombol Pengaturan sebagai item bilah bawah.
- Investasi sebagai bagian dari Kekayaan. Ia menu sendiri.
- Kartu Total Saldo dan Total Investasi terpisah di Ringkasan (sudah masuk Total Kekayaan).
- Tombol "Catatan Transaksi" dan "Scan" di header HP. Itu hanya laptop.
- Tema Kaca (kartu translusen). Satu gaya permukaan saja.

### Laptop

Bilah samping **Rail** dengan menu `NAV_ITEMS` (Ringkasan, Riwayat, Investasi). Baris profil di Rail membuka Pengaturan.
Header laptop statis: sapaan + nama, lalu tombol Cari, Scan, dan "Catatan Transaksi".

## Tampilan

Token warna, permukaan kartu, dan aturan yang tidak boleh dilanggar ada di [`docs/tema.md`](docs/tema.md). Intinya:

- Latar `--base` terang `#F2F2F2` (gelap `#0f1528`), dipasang di `html`; `body` tetap transparan.
- Kartu memakai kelas global `.bg-white` / `.surface`: putih rata di mode terang, tanpa gradasi.
- Warna aksen dipilih pengguna (bawaan biru), lewat token `--a100…--a600`, `--atd` untuk mode gelap.
- Mode: Terang / Sistem / Gelap. Bilah progres: `flat` (bawaan) atau `wave` (kartu fokus) di `ui/ProgressBar.jsx`.

## Menjalankan

```bash
npm install
npm run dev       # server lokal
npm run build     # bundle produksi ke dist/
npm run preview   # cek hasil build
npm run lint      # oxlint
npm run test:<nama>   # uji berbasis node di tests/; daftar nama ada di package.json
```

Buat `.env.local`:

```
VITE_SUPABASE_URL=...
VITE_SUPABASE_KEY=...
VITE_GOOGLE_CLIENT_ID=...   # opsional, untuk cadangan ke Google Drive
```

## Versi dan changelog

Versi di `package.json` (tampil di Pengaturan sebagai "Build v…") naik satu langkah tiap commit lewat hook
`.githooks/pre-commit`. **Tiap angka maksimal 9**: setelah `3.3.9` langsung `3.4.0`. Lewati sekali dengan `SKIP_BUMP=1 git commit …`.

Tulis catatan di `CHANGELOG.md` di bawah `## [Belum dirilis]` sebelum commit; hook memindahkannya ke judul versi baru.
Pembacanya pengguna biasa: bahasa awam, tanpa nama berkas atau istilah kode, satu butir = satu kalimat pendek,
kelompok `### Baru`, `### Diperbaiki`, `### Dihapus`.

## Peta fitur dan kode

Detail ada di komentar kepala tiap berkas; tabel ini hanya penunjuk dan aturan yang mudah terlewat.

| Fitur | Di mana | Catatan penting |
| --- | --- | --- |
| Catat teks dan suara | `supabase/functions/_shared/chat/parse.js`, `lib/chat/` | Teks dan suara memakai satu parser. Ucapan yang diawali kata perintah (tambah, catat, …) dicatat; ucapan lain jadi kata kunci Cari. |
| Avara AI | Edge Function, saklar di Pengaturan → Avara AI | Hanya cadangan setelah parser lokal. Pemanggil seperti "Hai Avara" tidak wajib. Hasil yang disimpan pengguna dipelajari agar AI tidak dipanggil berulang. |
| Impor e-statement | Pengaturan → Data & Cadangan → Impor transaksi; `lib/impor/` | CSV, XLSX, PDF dibaca di perangkat. Alur: pilih berkas → periksa baris → atur saldo → simpan (RPC `impor_transaksi`). Wallet baru dibuat saat menyimpan, bukan saat memilih. |
| Patungan | Ubah transaksi pengeluaran → Patungan; `components/transaction/PatunganSheet.jsx`, `lib/finance/patungan.js` | Nominal transaksi turun jadi bagian sendiri, teman jadi piutang + kas keluar, saldo tetap (RPC `patungan_buat`). Butuh internet dan migrasi `patungan`. Bisa dibatalkan (RPC `patungan_batal`, migrasi `patungan_batal`) selama belum ada pelunasan. Teman tersimpan dan tagihan gabungan diturunkan dari `debts`. Uji: `test:patungan`. |
| Scan struk | Tahan **+** di HP, tombol Scan di laptop; `lib/scan/` | Dipotong dan diratakan di perangkat; jalur baca mengikuti saklar Avara AI. |
| Tren Total Kekayaan | `components/wallet/WealthTrend.jsx`, `lib/finance/trenKekayaan.js` | Di rincian Total Kekayaan: perubahan 3 bulan, 6 bulan, 1 tahun dari `wealth_snapshots` (saldo + investasi), plus penyumbangnya. Tabungan bersama memakai nilai sekarang, piutang dan hutang tidak ikut (bukan kekayaan bersih). Uji: `test:tren`. |
| Kekayaan bersih | `lib/finance/networth.js` | Saldo wallet + investasi + bagian tabungan bersama + piutang − sisa hutang (pokok + bunga); piutang tak tertagih tidak dihitung. Angka besar di hero tetap Total Kekayaan (aset bruto). |
| Tujuan dan siklus gajian | `lib/finance/goals.js`, `budget.js` | Siklus ikut tanggal gajian pengguna. |
| Paylater | `lib/finance/paylater.js`, Kelola → wallet → Tagihan & limit | Saldo minus = tagihan. Tanggal jatuh tempo (opsional) memasukkan tagihan ke prakiraan arus kas dan saran; butuh migrasi `paylater_tagihan`. Uji: `test:paylater`. |
| Jadwal berulang | `lib/finance/recurring.js`, `gaji.js`, Kelola → Transaksi berulang | Mingguan, dua mingguan, bulanan, kuartalan, tahunan (kolom `freq` dan `interval`; baris lama = bulanan). Prakiraan hanya memakai jadwal berulang untuk pemasukan; gaji yang rutin di riwayat ditawarkan jadi jadwal. Butuh migrasi `jadwal_frekuensi`. Uji: `test:berulang`. |
| Pos tahunan | `components/budget/PosTahunan.jsx`, `lib/finance/posTahunan.js` | Di halaman Tabungan. Jadwal pengeluaran tahunan dikaitkan ke tujuan; kaitannya di metadata akun (`avara_pos`), tanpa migrasi. Uang aman tidak menghitung dana pos dua kali. Uji: `test:pos`. |
| Target porsi | `components/invest/TargetPorsi.jsx`, `lib/finance/porsi.js` | Di Aset → Portofolio (saringan Semua). Metadata akun `avara_porsi`; aset fisik tidak ikut. Uji: `test:pos`. |
| Alarm harga | `components/invest/AlarmHarga.jsx`, `lib/pasar/alarm.js`, `useCekAlarm.js` | Metadata akun `avara_alarm`. Dicek saat aplikasi dibuka atau kembali ke depan, tidak saat tertutup. Saran beli bulanan ada di kartu Target porsi (`saranBeli`). Uji: `test:pos`. |
| Catatan ganda | `lib/finance/ganda.js`, `AddTransaction.jsx` | Hanya form Catat (termasuk usulan notifikasi), bukan catat massal atau impor. Uji: `test:ganda`. |
| Daftar keinginan | `components/budget/InginSheet.jsx`, `lib/finance/ingin.js` | Rencana → Anggaran → Lainnya. Metadata akun `avara_ingin`; diingatkan saat aplikasi dibuka. Uji: `test:ganda`. |
| Zakat dan sedekah | `components/budget/ZakatSheet.jsx`, `lib/finance/zakat.js` | Rencana → Anggaran → Lainnya. Zakat penghasilan (nisab bulanan = nisab/12) dan zakat mal (nisab 85 gram emas, kadar 2,5%); harga emas dari Antam (`useGoldLatest`) atau diisi sendiri. Harta = kas + investasi + piutang - hutang; aset fisik dan perhiasan tidak ikut. Haul di metadata akun `avara_zakat` (juga di cache offline). Ringkasan zakat/sedekah tahun ini dari kategori atau catatan bertanda zakat, sedekah, infaq, donasi, amal. Alat bantu hitung, bukan fatwa. Uji: `test:zakat`. |
| Simulasi jangka panjang | `components/budget/ProyeksiSheet.jsx`, `lib/finance/proyeksi.js` | Rencana → Anggaran → Lainnya. Dua arah: nilai akhir dari setoran bulanan, atau setoran bulanan yang perlu untuk target (opsional disesuaikan inflasi). Imbal dan inflasi dianggap efektif per tahun, setoran di akhir bulan, maksimal 50 tahun; nilai riil = nominal / (1 + inflasi)^tahun. Bisa dibuat jadi tujuan tabungan. Uji: `test:proyeksi`. |
| Saran dan arus kas | `lib/finance/insights.js`, `cashflow.js` | Mesin aturan (bukan model bahasa): tiap saran bisa dijelaskan dengan angka nyata. Tes: `test:insights`, `test:cashflow`. |
| Dividen, bunga deposito, kurs asing | `lib/finance/investasi.js`, `TradePanel.jsx` (mode dividen), `InvestmentForm.jsx`, chip Kurs di `AddTransaction.jsx` | Catatan `dividen` menambah saldo tanpa mengubah unit dan ikut Terealisasi. Deposito: bunga berjalan dan pajak bunga opsional (bawaan tetap saat jatuh tempo, tanpa pajak). Kurs asing = catatan per transaksi; saldo tetap rupiah. Butuh migrasi `dividen_bunga_kurs`. Uji: `test:dividen`. |
| Offline lebih tahan | `lib/data/offline.js`, `project.js`, migrasi `hutang_atomik` | Operasi hutang (catat, lunasi, ubah, hapus) berjalan sebagai satu transaksi database lewat RPC. Ubah dan hapus transaksi bisa diantre saat offline; bentrok dengan perangkat lain dideteksi lewat `updated_at` dan dipilih pengguna (timpa atau buang). Keluar akun menawarkan kirim dulu. Antrean punya salinan di IndexedDB (`antreanSimpan.js`): tulis yang gagal dilaporkan, bukan ditelan, dan antrean dipulihkan bila localStorage hilang. Transfer + biaya admin disimpan sebagai satu catatan (`transfer_fee`, `antreanTransfer.js`) dan hapus/urungkan/ganti kategori massal berjalan sebagai satu transaksi database (`txMassal.js`); butuh migrasi `transaksi_atomik`, tanpa itu klien mundur ke cara lama yang tidak atomik. Uji: `test:antrean`, `test:simpan`, `test:atomik`. |
| Aturan saldo di server | `supabase/snapshot/`, `docs/aturan-saldo.md` | Salinan kebijakan RLS, constraint, dan fungsi saldo produksi beserta hasil audit. Uji: `test:skema`. |
| Biaya admin dan anggaran bergulir | `lib/finance/budget.js` (`withCarry`), `anggaranAlert.js`, `lib/data/offline.js` (`saveTransfer`) | Chip Biaya di form Transfer mencatat pengeluaran "Biaya admin" (kolom `fee_of`). Sakelar Bawa sisa membawa sisa atau kelebihan satu siklus (`rollover_since`). Peringatan 80% dan 100% sekali per kategori per siklus (toast, plus notifikasi sistem bila diizinkan). Butuh migrasi `biaya_admin_bergulir`. Uji: `test:anggaran`. |
| Pasar dan investasi | `pages/Investasi.jsx`, `lib/pasar/`, `components/invest/` | Daftar emiten di `src/data/saham.js` (perbarui lewat `scripts/build-saham.mjs`). |
| Harga emas | `/api/gold/<berkas>` | Diteruskan ke GoldPedia oleh proxy Vite (dev) dan rewrite Vercel (`vercel.json`), karena sumbernya tanpa header CORS. Cache 3 jam di `localStorage`. |
| Keamanan | Pengaturan → Aplikasi → Keamanan | PIN 4 angka, disimpan sebagai hash PBKDF2 di perangkat. Ini kunci tampilan, bukan enkripsi. Tiap 5 PIN salah berturut-turut memberi jeda yang makin lama (30 detik sampai 30 menit), dan hitungannya tersimpan di perangkat (`lib/auth/lock.js`, uji `test:kunci`). |
| Pembaruan PWA | `components/layout/UpdatePrompt.jsx` | `registerType: 'prompt'`: pembaruan hanya dipasang atas persetujuan pengguna lewat modal pembaruan. |
| Layar pembuka | `components/layout/BootScreen.jsx`, kelas `.boot-*` | Murni CSS/SVG, mati bila `prefers-reduced-motion`. |
| Ikon PWA | `scripts/icons.mjs`, `public/favicon.svg` | Dihasilkan dari SVG; geometri logo diduplikasi di `ui/Logo.jsx`, ubah keduanya. |
| Widget beranda Android | `scripts/android-native/AvaraWidget*.java`, `scripts/android-widget/res/`, `src/lib/view/widgetPayload.js`, `widgetAndroid.js` | Enam widget: Ringkasan (4x2), Kekayaan (2x2), Anggaran (4x2), Tujuan (4x2), Bulan ini (2x2), Catat cepat (4x1). Teks diformat di JS lalu disimpan plugin `AvaraWidget` (prefs per jenis) dan digambar provider masing-masing; Anggaran menggambar cincin lewat `ringBitmap`. Tombol memakai tautan `catat` dan `ai`; mode samar dan tema ikut aplikasi. Tes: `test:widget-apk`. |

## Struktur folder

```
src/
  pages/        Dashboard (kerangka semua menu), Riwayat, Rencana, Kekayaan, Investasi, Bersama
  components/   ui, layout (Dock, OneHeader, Rail, Kelola*), auth, wallet, transaction, category,
                budget, debt, invest, group, settings
  lib/          logika murni: auth data finance impor scan pasar chat view util
  data/         daftar emiten
  styles/       index.css, depth.css
tests/          uji node        scripts/   alat sekali jalan
supabase/       edge functions, migrasi        docs/   tema.md, catatan desain
```

## Data lokal

Aplikasi memakai key `localStorage` / event `avara:*`, IndexedDB `avara`, dan folder cadangan Google Drive `AvaraId`.
Pemulihan cadangan masih menerima berkas ber-penanda `dompetku` maupun `avara`.
