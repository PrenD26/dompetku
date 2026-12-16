# Redesign Ringkasan (gaya widget One UI)

Rencana kerja bertahap untuk mengubah halaman **Ringkasan** (HP) jadi kumpulan widget bergaya One UI.
Dokumen ini ditulis supaya AI atau orang lain bisa melanjutkan di tengah jalan tanpa bertanya ulang.

**Baca dulu `README.md` bagian "Layout aplikasi (HP)".** Header, bilah bawah, dan tombol melayang di dokumen ini
mengikuti README itu dan **tidak diubah** oleh proyek ini. Yang diubah hanya isi halaman Ringkasan.

Acuan visual: mockup "Ringkasan, One UI" (artifact claude.ai, canvas Avara, 390 × 1760 px, mode terang).
Semua ukuran dan warna di mockup dicatat ulang di bagian "Spesifikasi visual" supaya dokumen ini berdiri sendiri.
One UI hanya **referensi gaya** (angka besar, strip mini ala widget cuaca, kartu berwarna lembut). Avara tidak
meniru widget One UI yang tidak relevan.

## Status

Perbarui tabel ini di akhir tiap fase (satu baris per fase, tanggal dan versi saat selesai).

| Fase | Isi | Status |
| --- | --- | --- |
| 0 | Fondasi: token warna dan kelas widget | selesai (v3.3.7) |
| 1 | Mesin tata letak: tumpukan per ukuran, baris setengah | selesai (v3.3.7); pilihan ukuran dan urutan bawaan baru ikut Fase 3 |
| 2 | Widget inti: Siklus ini, Anggaran, Total Kekayaan | selesai (v3.3.8) |
| 3 | Widget lain: Hutang & piutang, Tujuan, Tabungan bersama, Transaksi terbaru, kartu Hari ini | selesai (bagian 1 v3.3.9: Hutang, Tujuan, Bersama, ukuran, urutan bawaan; bagian 2 v3.4.0: Transaksi terbaru, Hari ini) |
| 4 | Mode gelap, AMOLED, semua warna aksen | selesai (v3.4.1) |
| 5 | Mode atur (`RingkasanEditor`) menyesuaikan ukuran baru | selesai (v3.5.4: edit di tempat dengan widget asli, panel ukuran, lembar Tambah widget) |
| 6 | Gerak, aksesibilitas, tes, changelog, README | belum |

## Aturan kerja (berlaku di semua fase)

- Satu fase = satu rangkaian perubahan yang bisa dirilis sendiri. Aplikasi harus tetap jalan dan rapi di akhir tiap fase;
  jangan meninggalkan setengah widget lama dan setengah baru dalam satu kartu.
- **Hanya Ringkasan yang berubah.** Wallet, Kategori, Hutang, Rencana, Riwayat, Investasi sudah punya gaya sendiri. Jangan
  mengubah kelas global (`.bg-white`, `card` di `lib/view/ui.js`) yang dipakai halaman itu. Tambah kelas baru.
- Jangan menyentuh header, bilah bawah, tombol AI dan Catat. Jangan memunculkan lagi hal yang tercantum di README bagian
  "Yang sudah TIDAK ada".
- Logika murni (hitungan, pemilihan data) ditaruh di `src/lib/` dan dites dengan `tests/test-*.mjs`; komponen hanya menggambar.
- Setiap fase: tulis catatan di `CHANGELOG.md` bawah `## [Belum dirilis]` (bahasa awam, lihat aturan di berkasnya),
  perbarui README bila layout berubah, dan perbarui tabel Status di atas.
- Bila pemilik meminta patch: serahkan **satu file patch untuk `git apply`**, tanpa zip atau berkas tambahan.
- Angka uang selalu lewat helper yang sudah ada (`rupiah`, `maskedRupiah`) supaya mode sembunyikan saldo tetap bekerja.

## Spesifikasi visual (dari mockup, mode terang)

Umum: lebar HP 390 px; padding halaman 12 px; jarak antar kartu 12 px; sudut kartu **28 px**; padding kartu 16 px
(kartu lebar 18 px); **tanpa border**, tanpa bayangan di kartu. Font Inter (font aplikasi yang sudah ada tetap dipakai).
Latar `--base` `#F2F2F2`. Teks utama `#111827`, teks redup `#5B6472` (lulus kontras 4,5:1 di atas putih dan di atas tint).

| Widget | Ukuran | Bentuk |
| --- | --- | --- |
| Hari ini | penuh, sudut 24 | Pita kuning lembut `#FFF1D6`: ikon bulat putih, judul tebal (`#5C3300`), keterangan, tombol kapsul gelap di kanan ("Bayar"). Selalu paling atas, tidak bisa disembunyikan. |
| Siklus ini | penuh | Tab segmen (Arus kas \| Saran · n). Kiri atas: label kecil "Sisa siklus ini" dan **angka besar 44 px / 800** dengan satuan "jt" 22 px. Kanan atas: "Gajian {tanggal}" dan "{n} hari lagi" berwarna aksen. Di bawahnya **strip 12 batang** pengeluaran harian (tinggi 56, jarak 5, sudut 9, warna tint aksen; batang hari ini aksen penuh), keterangan kiri "{tgl awal}", tengah "Pengeluaran harian", kanan "Hari ini". Dua chip: Masuk (tint hijau) dan Keluar (tint merah). Tab Saran memakai isi `InsightCard` seperti sekarang. |
| Anggaran | setengah, tinggi 184 | Latar tint aksen. Judul kecil, **cincin tebal** (garis 13, trek putih, busur aksen), persen di tengah 24 px / 800, di bawah "Sisa Rp x jt". Warna busur tetap mengikuti ambang: aksen, kuning mulai 80%, merah mulai 100% (aturan `BudgetRing`). |
| Hutang & piutang | setengah, tinggi 184 | Latar putih. Dua angka 20 px: Piutang (hijau), Hutang (merah). Di dasar **bilah pembagi** setinggi 10 px berisi dua segmen sebanding nilainya, lalu "{n} catatan berjalan". |
| Total Kekayaan | penuh | **Satu-satunya kartu berwarna penuh** (`--a600`, teks putih). Baris atas: label dan pil perubahan bulan ini (putih 20%). Angka 36 px / 800. Grafik area halus (garis putih 3 px, isi putih 16%) dengan titik akhir. Bawah: tiga statistik (Saldo, Investasi, Tab. bersama) dengan garis pemisah atas. Ukuran "Ringkas" membuang grafik. |
| Tujuan tabungan | setengah, tinggi 172 | Latar tint hijau `#E4F3EA`. **Pengukur setengah lingkaran** dengan persen di tengah, nama tujuan di bawah, "Rp x dari y". |
| Tabungan bersama | setengah, tinggi 172 | Latar putih. Avatar anggota saling menumpuk, "Bagianmu", jumlah 20 px, bilah progres tipis. |
| Transaksi terbaru | penuh | Kartu putih: judul + "Lihat semua", lalu baris 60 px dengan ikon kategori bulat 44 px (tint sesuai jenis), nama, keterangan (tanggal · wallet/kategori), jumlah berwarna. |

Dua kartu setengah berurutan berbagi satu baris (grid 2 kolom). Kartu setengah yang sendirian tampil selebar baris,
jadi **tiap widget setengah harus punya tata letak dalam yang tetap bagus di lebar penuh**.

## Fase 0: Fondasi (selesai, v3.3.7)

**Tujuan:** menyiapkan token dan kelas untuk fase berikutnya. Tidak ada perubahan yang terlihat pengguna.

**Yang dibuat:**
- Token di `src/styles/index.css`: `--wgt-tint`, `--wgt-ink`, `--wgt-solid`, `--wgt-on-solid` (terang dan gelap; AMOLED ikut lewat `--surface`).
  Warna hijau, merah, kuning **memakai token yang sudah ada** (`--pos`, `--neg`, `--amber`); tidak ada token baru untuk itu.
- Kelas di akhir `index.css`: `.wgt`, `.wgt-tint`, `.wgt-ink`, `.wgt-solid`, `.wgt-pos`, `.wgt-neg`, `.wgt-warn`. Bukan `.bg-white`.
- `widget`, `widgetTint`, `widgetSolid` di `src/lib/view/ui.js`, di samping `card` yang tidak diubah.
- Bagian "Token widget Ringkasan" di `docs/tema.md`.

Belum dipakai komponen mana pun. **Catatan untuk fase berikut:** tint hijau/merah/kuning dicampur dengan `color-mix`, jadi warnanya sedikit
berbeda dari hex tetap di mockup; samakan secara visual bila perlu.

## Fase 1: Mesin tata letak (selesai, v3.3.7)

**Tujuan:** tata letak Ringkasan siap menampung kartu setengah lebar yang berpasangan dan tumpukan per ukuran. Isi kartu belum berubah.

**Yang dibuat** (`lib/finance/ringkasan.js`, `Dashboard.jsx`, `RingkasanEditor.jsx`, `tests/test-ringkasan.mjs`):
- `stackGroups(layout, avail)`: kartu `stackable` yang terlihat dikelompokkan menurut ukuran; tiap ukuran dengan dua anggota atau lebih jadi satu
  tumpukan (keputusan pemilik: tumpukan hanya untuk kartu **berukuran sama**). Kartu tanpa pilihan ukuran (Siklus ini) dianggap `full`.
- `plan()` menghasilkan item `{ kind: 'stack', ids, size }`; bisa ada lebih dari satu tumpukan (mis. satu penuh, satu setengah).
- `toRows()` memasangkan tumpukan setengah dengan kartu setengah di sebelahnya.
- `Dashboard.jsx`: tumpukan digambar dengan ukurannya dan boleh berada di baris setengah; `stackReady` memakai `stackGroups`.
- Teks saklar Tumpuk di editor menyebut "berukuran sama".
- Tes baru di `test-ringkasan.mjs` (28 pemeriksaan lulus; helper `withSizes` memasang ukuran sementara karena `sizes` belum ada di WIDGETS).

**Sengaja ditunda ke Fase 3:** pilihan ukuran `half/full` untuk Hutang, Tujuan, Bersama dan `DEFAULT_ORDER` baru
(`siklus, anggaran, hutang, kekayaan, tujuan, bersama, terbaru`). Kartu lama belum dirancang untuk setengah lebar, jadi membuka pilihannya
sekarang hanya membuatnya sempit. Saat widget barunya siap: tambahkan `sizes` (`[['half','Kecil'],['full','Lebar']]`, bawaan `half`) dan ubah
urutan bawaan; pengguna yang sudah mengatur urutan tidak terpengaruh (`sanitize` menjaga urutan tersimpan). Hapus `withSizes` dari tes bila `sizes` sudah ada.

## Fase 2: Widget inti (selesai, v3.3.8)

**Tujuan:** tiga widget yang paling terlihat berganti rupa.

1. **Siklus ini** (`components/budget/CycleCard.jsx`, isi arus kas di `CashflowCard.jsx` bagian `embedded`).
   Bangun hero angka besar + strip harian + dua chip. Data baru:
   modul murni **`src/lib/finance/harian.js`**, fungsi `spendByDay(txs, endDate, n = 12)` mengembalikan `[{date, total}]` untuk `n` hari
   terakhir (hanya pengeluaran, transfer antar wallet tidak dihitung, hari kosong = 0). Tes baru `tests/test-harian.mjs` + script `test:harian`.
   Tinggi batang = `total / max` (minimum 4 px bila > 0). Tab Saran tidak diubah selain pembungkus.
2. **Anggaran** (`components/budget/BudgetChart.jsx`, memakai `BudgetRing.jsx`). Tile tint aksen, cincin lebih tebal, keterangan "Sisa Rp x".
   `BudgetRing` dipakai halaman Anggaran juga, jadi tambahkan prop (mis. `thick`) alih-alih mengubah bawaannya.
3. **Total Kekayaan** (`components/wallet/WealthHero.jsx`). Kartu `.wgt-solid`, grafik area, tiga statistik. Pertahankan ukuran `compact`.
   Rincian (`WealthSources`) tetap dibuka lewat `onDetail`.

4. **Jarak antar baris**: samakan jadi 12 px (variabel `gap` di blok `rows.map` pada `Dashboard.jsx`; sekarang `mt-6` untuk Siklus/Kekayaan dan `mt-4` lainnya).

**Selesai bila:** ketiganya tampil sesuai spesifikasi di data kosong, data sedikit, dan data penuh; tab Saran dan tombol buka rincian tetap bekerja.

**Yang dibuat:**
- `lib/finance/harian.js`: `spendByDay`, `barHeights`, `cycleFlow`, `nextCycleStart`. `lib/util/ringkas.js`: nominal ringkas ("3,24 jt"; `maskedRingkas` di `format.js`).
  `lib/finance/area.js`: kurva area monoton. `monthChange` di `lib/finance/networth.js`. Semua dites di `tests/test-harian.mjs` (`npm run test:harian`).
- **Siklus ini** (`CycleCard`, `CashflowCard embedded`): kartu `.wgt wgt-wide`. **Angka besar = sisa siklus = masuk - keluar** sejak awal siklus
  (cocok dengan mockup: 8,5 jt - 5,26 jt = 3,24 jt), bukan perkiraan saldo akhir siklus. Perkiraan itu tetap ada di panel Arus kas, yang dibuka
  dengan mengetuk bagian atas kartu (hanya bila datanya cukup untuk diperkirakan). Strip 12 hari terakhir; hari kosong tetap menggambar nub 3 px.
  Teks kanan atas "Gajian {tgl}" bila tanggal gajian > 1, selain itu "Siklus baru {tgl}". Placeholder "Belum cukup data" dihapus: kartu kosong tampil Rp 0.
- **Anggaran** (`BudgetChart`): tile `.wgt-tint` setinggi 184 px, `Ring` dengan prop `thick` (garis 13, trek `.ring-track-wgt`). Tata letak mengikuti lebar kartu
  (container query `@min-[17rem]`): sempit = cincin di tengah, lebar = cincin kiri + "Sisa anggaran" kanan.
- **Total Kekayaan** (`WealthHero`): `.wgt-solid`, pil "{+x,x%} bulan ini" (dibanding akhir bulan lalu; hilang bila belum ada pembanding), grafik area dengan titik akhir,
  tiga statistik. Ikon mata (sembunyikan angka kartu) dipertahankan karena hanya ada di sini.
- Token baru `--wgt-bar` dan `--wgt-bar-on` (batang strip), kelas `.wgt-wide` dan `.ring-track-wgt`. Jarak antar baris Ringkasan kini 12 px (`mt-3`).

**Perubahan yang disengaja (mengikuti mockup, bisa dikembalikan bila pemilik keberatan):** grafik kekayaan tidak lagi bisa digeser untuk membaca satu hari;
daftar komposisi per sumber dan baris Kekayaan bersih tidak lagi di kartu (keduanya masih ada di rincian `WealthSources`).

## Fase 3: Widget lain dan kartu Hari ini

**Tujuan:** sisa widget dan kartu Hari ini.

- **Hutang & piutang**: fungsi `renderDebts()` di `Dashboard.jsx` (dan komponen yang dipanggilnya). Dua angka + bilah pembagi
  (`piutang / (piutang + hutang)` untuk lebar segmen; keduanya 0 berarti widget tidak tampil, seperti sekarang). Varian lebar: angka sejajar.
- **Tujuan tabungan**: `components/budget/GoalCard.jsx`. Tile hijau dengan pengukur setengah lingkaran untuk **satu tujuan pilihan pengguna**
  (keputusan pemilik: pengguna memilih sendiri. Simpan pilihannya di tata letak Ringkasan, mis. `layout.tujuanId`, dan bersihkan di `sanitize` bila
  tujuannya hilang; sebelum dipilih tampilkan tujuan belum tercapai yang paling dekat selesai). Ketuk membuka panel `tujuan`.
  Aksi transfer dana tetap tersedia lewat `onTransfer`. Varian lebar menampilkan sampai tiga tujuan.
- **Tabungan bersama**: saat ini tombol sebaris di `renderWidget` (`case 'bersama'`). Jadikan komponen sendiri di
  `components/group/` (mis. `BersamaTile.jsx`). Avatar anggota; **pakai inisial dulu** (keputusan pemilik: foto anggota menyusul lewat pembaruan di menu Bersama) dan jangan menambah query baru.
- **Transaksi terbaru**: pertahankan `TxRow` dan pengelompokan per hari; ubah pembungkus ke gaya widget dan beri varian ikon bulat bertint.
  Blok kartu Wallet di sebelahnya (`md:block`) hanya untuk layar lebar, jangan dihapus.
- **Hari ini**: ubah gaya kartu tagihan jatuh tempo dan antrean offline (lihat `components/budget/DueCard.jsx` dan bagian antrean offline di `Dashboard.jsx`)
  menjadi pita kuning. Perilaku (tidak bisa disembunyikan, urutan paling atas) tidak berubah.

**Selesai bila:** semua widget memakai gaya baru; setengah dan lebar sama-sama rapi; tidak ada kartu gaya lama tersisa di Ringkasan.

## Fase 4: Mode gelap, AMOLED, warna aksen

**Tujuan:** memastikan gaya baru benar di semua kombinasi tema.

- Mode gelap navy dan AMOLED: tint dihitung dengan `color-mix` terhadap `--surface`, bukan hex terang. Teks di atas tint harus tetap 4,5:1.
- Kartu `.wgt-solid` memakai `--a600`. Periksa **semua aksen** (biru, hijau, kuning, lilac, oranye, merah, dan yang lain di `index.css`).
  Aksen kuning punya `--on-accent` gelap: teks kartu harus mengikuti `--on-accent`, jangan putih tetap.
- Cincin Anggaran dan pengukur Tujuan tetap terbaca di semua mode (trek tidak hilang di AMOLED).
- Catat pasangan token dan hasil kontras di `docs/tema.md`.

**Selesai bila:** setiap kombinasi mode × aksen dicek di HP asli atau emulator; tidak ada teks yang hilang atau kontras di bawah 4,5:1.

## Fase 5: Mode atur

**Tujuan:** pengguna bisa mengatur widget baru dengan benar.

- `components/budget/RingkasanEditor.jsx` (`EditList`, `EditStack`, `HiddenTray`): tampilkan pilihan ukuran Kecil/Lebar untuk widget yang mendukungnya,
  dan tunjukkan pasangan baris dengan jelas (dua kartu kecil berdampingan di daftar atur).
- Tombol Tumpuk: kartu bisa ditumpuk bila **ukurannya sama** (aturan dan teks penjelasnya sudah ada sejak Fase 1); pastikan daftar atur memperlihatkan kartu mana yang akan menyatu.
- "Atur ulang" kembali ke `DEFAULT_ORDER` baru (`writeLayout` menghapus kunci bila sama dengan bawaan).

**Selesai bila:** geser, ubah ukuran, sembunyikan, tumpuk, dan atur ulang semua bekerja; tata letak tersimpan lama tetap terbaca.

## Fase 6: Gerak, aksesibilitas, penutup

- Gerak: masuk bertahap (strip harian tumbuh dari bawah, cincin dan pengukur terisi) memakai pola gerak yang sudah ada
  (`lib/view/smooth`, `Reveal`); semuanya mati bila `prefers-reduced-motion`. Jangan memakai animasi yang menahan scroll.
- Aksesibilitas: tiap SVG punya `role="img"` dan `aria-label` berisi angkanya; tiap tile yang bisa diketuk adalah `<button>`;
  target sentuh minimal 44 px; warna tidak jadi satu-satunya pembeda (hijau/merah selalu disertai label).
- Tes: seluruh `npm run test:*` terkait harus lulus, ditambah `test:ringkasan` dan `test:harian`.
- Dokumen: perbarui README bagian Ringkasan, `docs/tema.md`, dan tabel Status di atas; tambahkan satu baris di README yang menunjuk dokumen ini.
- Uji di HP asli (Chrome Android): gulir cepat Ringkasan, pindah menu bolak-balik, ganti tema, mode sembunyikan saldo.

## Keputusan yang sudah diambil

- Gaya acuan One UI untuk widget, tetapi tanpa meniru widget yang tidak relevan.
- Header, bilah bawah (lima menu), tombol AI dan Catat mengikuti README; tidak diubah proyek ini.
- Satu-satunya kartu berwarna penuh adalah Total Kekayaan.
- Gaya baru hanya untuk Ringkasan; halaman lain tidak disentuh.
- Mockup hanya mode terang; mode gelap ditentukan di Fase 4.
- Tumpukan hanya untuk kartu berukuran sama (13 Des 2026).
- Tujuan tabungan: pengguna memilih sendiri tujuan yang ditampilkan.
- Tabungan bersama: inisial dulu; foto anggota menyusul lewat pembaruan menu Bersama.
- Strip harian: 12 hari terakhir tetap.
- Layout laptop: dikerjakan belakangan, bukan bagian proyek ini.

## Widget tambahan (v3.4.5)

Enam widget dari mockup "Usulan widget tambahan": `tagihan`, `kategori`, `bulanan`, `minggu`, `portofolio`, `catat`. Hitungan murni di
`lib/finance/widgetData.js` (`npm run test:widget`), gambar di `components/ringkasan/Tiles.jsx`. Urutan bawaan: setelah Tabungan bersama,
sebelum Transaksi terbaru.

- **Bulan = bulan kalender**, bukan siklus gajian. Pengeluaran bulan ini dibanding bulan lalu pada **rentang tanggal yang sama** (bukan seluruh bulan lalu).
- **Tagihan mendatang** hanya memuat yang jatuh tempo setelah hari ini sampai 14 hari (jadwal berulang pengeluaran + hutang). Yang hari ini atau lewat sudah di kartu "Hari ini".
- **Investasi**: perubahan dibanding snapshot harian terakhir sebelum hari ini; bila snapshot itu bukan kemarin, tertulis "sejak {tanggal}". Id widgetnya `portofolio`, bukan `investasi`, karena `investasi` pernah dipakai kartu lama dan mungkin masih tersimpan di tata letak pengguna.
- **Rajin mencatat**: jenis catatan apa pun dihitung; hari ini yang belum dicatat tidak memutus rentetan.
- Ukuran: Tagihan, Kategori, Minggu, Investasi bisa Kecil/Lebar; Pengeluaran bulan ini dan Rajin mencatat selalu selebar baris.
- Ketuk: Tagihan membuka Transaksi berulang, Kategori/Bulan/Minggu membuka Riwayat, Investasi membuka menu Investasi, Rajin mencatat membuka Catat.
- Catatan: `tests/test-ringkasan.mjs` sudah usang sejak kartu Saran (urutan bawaan di tes belum memuatnya); belum diperbaiki di patch ini.

## Widget usulan (v3.4.8)

Lima widget dari mockup "Ringkasan, widget usulan": `jatah`, `cepat`, `rasio`, `langganan`, `boros`. Hitungan murni di
`lib/finance/widgetData.js` (`npm run test:widget`), gambar di `components/ringkasan/Tiles.jsx`. Semuanya dari data yang sudah dimuat, tanpa query baru.

- **Jatah harian** (lebar penuh, di bawah Siklus ini): `safeToSpend` (sisa anggaran / hari tersisa). Lencana: **Aman** bila jatah per hari masih >= 75% dari jatah awal siklus (anggaran / lama siklus), **Hati-hati** di bawahnya, **Lewat batas** bila anggaran habis. Bilah = sisa anggaran dari total. Tanpa anggaran, widget tidak tampil. Ketuk membuka Anggaran.
- **Catat cepat** (lebar penuh, di bawah Saran): pengeluaran dengan nama (catatan, atau nama kategori bila kosong) dan nominal yang sama minimal dua kali dalam 90 hari, maksimal empat, satu per nama. Ketuk membuka form Catat yang sudah terisi (`prefill`, tidak pernah langsung menyimpan). Kategori dan wallet diambil dari catatan terbaru; yang sudah dihapus dilewati.
- **Rasio menabung** (Kecil/Lebar): (masuk - keluar) / masuk pada **siklus gajian** berjalan; selisih poin dibanding siklus sebelumnya. Belum ada pemasukan di siklus ini = widget tidak tampil. Ketuk membuka Arus kas.
- **Langganan bulanan** (Kecil/Lebar): jumlah jadwal berulang pengeluaran yang aktif (jadwal berulang Avara selalu bulanan), tiga terbesar. Ketuk membuka Transaksi berulang.
- **Hari paling boros** (lebar penuh): rata-rata pengeluaran per hari dalam sepekan selama 8 pekan terakhir; pembagi = jumlah kemunculan hari itu sejak pengeluaran pertama di rentang itu. Kurang dari lima hari berbeda yang punya pengeluaran = tidak tampil. Ketuk membuka Riwayat.
- Urutan bawaan: Jatah harian setelah Siklus ini, Catat cepat setelah Saran, Rasio + Langganan + Hari paling boros sebelum Rajin mencatat. Pengguna lama tidak berubah urutannya; widget baru disisipkan lewat `after`.

## Saran ringkas (v3.4.9)

Kartu Saran dan halaman Saran memakai tampilan ringkas dari mockup "Avara – Saran ringkas". Isinya **template tetap** dari `buildStatus`
(`lib/finance/insights.js`: `badge`, `headline`, `sub`, `chips`, `act`), bukan AI. Aturan:

- `headline` = satu kalimat pendek (sekitar 9 kata) dengan satu angka utama. Angka lewat `opts.short` (ringkas, ikut mode sembunyikan saldo).
- Lencana: **Sehat**, **Waspada**, **Boros**, atau **Lewat batas** (anggaran habis; nadanya tetap `boros`). Warna kartu: `.wgt-saran-ok/warn/bad` (tint, ikut mode gelap).
- Ilustrasi di `components/budget/SaranArt.jsx`: tunas, pengukur, segitiga peringatan.
- Widget: seluruh kartu membuka halaman Saran; daftar saran dan tombol aksinya hanya di halaman itu. Ukuran Kecil tidak berubah.
- Halaman Saran: kartu status, laju anggaran, Langkah hari ini, lalu tombol **Kenapa begini?** yang membuka narasi AI (atau `body` bila AI tidak tersedia). Kartu "Aman sampai gajian" dihapus (isinya sudah di kalimat status).

## Pertanyaan terbuka

Tidak ada. Semua pertanyaan awal sudah dijawab pemilik (lihat "Keputusan yang sudah diambil").

## Tumpukan buatan pengguna (v3.9.2)

Menggantikan saklar tunggal "Tumpuk kartu seukuran" (Fase 1). Yang berubah:
- Tata letak menyimpan `stacks: [[id...]...]` (bukan `stack: boolean`). Jumlah tumpukan bebas; satu widget hanya di satu tumpukan.
- Semua widget boleh ditumpuk dengan widget **selebar sama** (setengah baris, atau selebar baris), kecuali Transaksi terbaru (`solo`).
- Dibuat dari panel widget (**Tumpuk dengan…**), bukan otomatis. Panel tumpukan: tambah kartu, keluarkan, naik/turun, pisahkan.
- Anggota tumpukan selalu bersebelahan di `order` (`gather`), jadi satu tumpukan bergerak utuh di `moveWidget`/`moveTo`.
- Menyembunyikan atau mengganti ukuran sehingga lebarnya beda mengeluarkan widget dari tumpukannya; sisa satu anggota = tumpukan bubar.
- Tampil sebagai satu kartu juga di mode atur. `plan(layout, avail)` tidak lagi punya argumen `editing`.
- Migrasi: `stack: true` lama diubah jadi tumpukan Siklus/Hutang/Tujuan yang seukuran, jadi tampilan pengguna lama tidak berubah.

## Tata letak desktop (lg ke atas)

Di desktop widget dipasang ke grid 12 kolom (jarak 16 px) oleh `desktopRows()` di `lib/finance/ringkasan.js`; HP tetap memakai `toRows()`.
Urutan pengguna tetap jadi acuan, tidak ada urutan desktop terpisah.

- Lebar (`spanOf`) **tetap**, mengikuti ukuran bawaan widget; pilihan ukuran pengguna diabaikan di desktop dan pengaturan ukuran
  disembunyikan di mode atur desktop (gabung dan pindah tetap ada). Siklus ini 8 kolom, Transaksi terbaru 12 (satu baris penuh),
  Total Kekayaan 4, kartu Kecil 3 (empat sebaris), kartu lebar bawaan 4.
- Siklus ini selalu disandingkan dengan Total Kekayaan. Tiap baris diisi item berikutnya (jendela 8 item) yang pas menutup 12 kolom.
- Siklus ini tanpa Total Kekayaan mendapat kolom samping berisi sampai dua kartu 4 kolom bertumpuk; bila sendirian ia melebar jadi 12.
- Kartu Kecil yang tersisa di baris terakhir tidak ditarik melebar.
- Mode atur tidak berubah. Tes: `npm run test:ringkasan-desktop`.
