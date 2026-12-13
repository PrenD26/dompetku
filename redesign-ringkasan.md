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
| 0 | Fondasi: token warna dan kelas widget | belum |
| 1 | Mesin tata letak: ukuran setengah/penuh, urutan bawaan | belum |
| 2 | Widget inti: Siklus ini, Anggaran, Total Kekayaan | belum |
| 3 | Widget lain: Hutang & piutang, Tujuan, Tabungan bersama, Transaksi terbaru, kartu Hari ini | belum |
| 4 | Mode gelap, AMOLED, semua warna aksen | belum |
| 5 | Mode atur (`RingkasanEditor`) menyesuaikan ukuran baru | selesai (3.4.2, 2026-12-14) |
| 6 | Gerak, aksesibilitas, tes, changelog, README | selesai (3.4.3, 2026-12-14) |
| 7 | Saran jadi widget sendiri (kuning, ikon lampu), tinggi Hutang disamakan | selesai (3.4.4, 2026-12-14) |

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

## Fase 0: Fondasi

**Tujuan:** menyiapkan token dan kelas yang dipakai fase berikutnya. Tidak ada perubahan yang terlihat pengguna.

**Dibuat:**
- Token di `src/styles/index.css` (terang, gelap navy, AMOLED), semua diturunkan dari token yang ada supaya ikut warna aksen:
  `--wgt-tint` (tint aksen, dari `--a100`), `--wgt-solid` (`--a600`), serta tint semantik `--wgt-pos`, `--wgt-neg`, `--wgt-warn`, `--wgt-ok`
  dan teks pasangannya. Di mode gelap pakai `color-mix` dengan `--atd`, bukan hex terang.
- Kelas `.wgt` (sudut 28, padding 16, latar `--surface`, tanpa border) dan varian `.wgt-tint`, `.wgt-solid`, `.wgt-warn`.
  **Bukan** `.bg-white`: kelas itu global dan dipakai di mana-mana.
- Helper kelas `widget` di `src/lib/view/ui.js` di samping `card` (jangan mengubah `card`).
- Catatan token baru di `docs/tema.md`.

**Selesai bila:** `npm run build` dan `npm run lint` lulus, tampilan aplikasi identik dengan sebelumnya.

## Fase 1: Mesin tata letak

**Tujuan:** Ringkasan bisa menampilkan kartu setengah berpasangan seperti mockup. Isi kartu masih gaya lama.

**Sudah ada:** `lib/finance/ringkasan.js` (`WIDGETS`, `DEFAULT_ORDER`, `sanitize`, `plan`, `toRows`) dan `toRows` sudah memasangkan dua kartu
`half`. Hanya Anggaran yang memakainya sekarang.

**Diubah:**
- `WIDGETS`: beri `sizes` setengah/penuh untuk `anggaran`, `hutang`, `tujuan`, `bersama` (label "Kecil" dan "Lebar"), bawaan `half`.
  `siklus`, `kekayaan`, `terbaru` tetap penuh.
- `DEFAULT_ORDER` baru: `siklus, anggaran, hutang, kekayaan, tujuan, bersama, terbaru`
  (supaya Anggaran + Hutang sebaris, Tujuan + Bersama sebaris, Kekayaan di antaranya).
  Pengguna yang sudah mengatur urutan tidak terpengaruh: `sanitize` menjaga urutan tersimpan dan hanya menyisipkan widget baru.
- Tumpukan (`stack`): hanya widget yang **sedang berukuran penuh** yang boleh masuk `CardStack`. Ubah filter di `plan()`.
  Hati-hati: `CardStack` membutuhkan tinggi kartu yang hampir sama.
- `Dashboard.jsx` (blok `rows.map`, sekitar baris 1920-1950): jarak antar baris disamakan 12 px (`mt-3`); gap `mt-6` khusus Siklus/Kekayaan dihapus.
- Perbarui `tests/test-ringkasan.mjs`: pemasangan setengah, setengah sendirian jadi penuh, migrasi urutan lama, tumpukan hanya untuk yang penuh.

**Selesai bila:** `npm run test:ringkasan` lulus; di HP Anggaran + Hutang berbagi baris, dan bila Hutang kosong Anggaran tampil penuh tanpa rusak.

## Fase 2: Widget inti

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

**Selesai bila:** ketiganya tampil sesuai spesifikasi di data kosong, data sedikit, dan data penuh; tab Saran dan tombol buka rincian tetap bekerja.

## Fase 3: Widget lain dan kartu Hari ini

**Tujuan:** sisa widget dan kartu Hari ini.

- **Hutang & piutang**: fungsi `renderDebts()` di `Dashboard.jsx` (dan komponen yang dipanggilnya). Dua angka + bilah pembagi
  (`piutang / (piutang + hutang)` untuk lebar segmen; keduanya 0 berarti widget tidak tampil, seperti sekarang). Varian lebar: angka sejajar.
- **Tujuan tabungan**: `components/budget/GoalCard.jsx`. Tile hijau dengan pengukur setengah lingkaran untuk **satu tujuan utama**
  (usulan aturan, lihat pertanyaan terbuka 1: tujuan belum tercapai yang paling dekat selesai). Ketuk membuka panel `tujuan`.
  Aksi transfer dana tetap tersedia lewat `onTransfer`. Varian lebar menampilkan sampai tiga tujuan.
- **Tabungan bersama**: saat ini tombol sebaris di `renderWidget` (`case 'bersama'`). Jadikan komponen sendiri di
  `components/group/` (mis. `BersamaTile.jsx`). Avatar anggota; **bila foto anggota tidak tersedia di data yang sudah dimuat,
  pakai inisial** dan jangan menambah query baru.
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
- Tombol Tumpuk: jelaskan bahwa hanya kartu berukuran **Lebar** yang bisa ditumpuk; nonaktifkan bila kurang dari dua kartu lebar.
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

## Pertanyaan terbuka (tanyakan ke pemilik sebelum fase terkait)

1. **Tujuan tabungan** (Fase 3): satu tujuan utama dipilih otomatis, atau pengguna memilih sendiri tujuan yang ditampilkan?
2. **Tabungan bersama** (Fase 3): apakah foto/nama anggota sudah ada di data yang dimuat Dashboard, atau cukup inisial?
3. **Tumpukan** (Fase 1 dan 5): setelah Hutang dan Tujuan jadi setengah lebar secara bawaan, apakah fitur tumpukan masih penting dipertahankan seperti sekarang?
4. **Strip harian** (Fase 2): 12 hari terakhir tetap, atau mengikuti panjang siklus gajian?
5. **Laptop**: redesign ini hanya untuk HP; apakah Ringkasan di laptop perlu mengikuti nanti?
