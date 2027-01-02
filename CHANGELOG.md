# Changelog

Catatan ini tampil untuk pengguna di **Pengaturan → Catatan perubahan**, jadi tulis dengan bahasa awam:
apa yang berubah **bagi mereka**. Jangan menulis nama berkas, fungsi, atau istilah kode. Detail teknis cukup di pesan commit.

Aturan tulis:
- Satu butir = satu kalimat pendek, sekitar 12 kata. Tanpa analogi atau perumpamaan.
- Kelompok hanya tiga, dengan urutan ini: `### Baru` (fitur dan penyempurnaan), `### Diperbaiki`, `### Dihapus`.
- Butir yang hanya soal kerapian di balik layar tidak ditulis.

Cara kerjanya:
- Tulis catatan di bawah `## [Belum dirilis]`.
- Saat `git commit`, hook menaikkan versi satu langkah dan memindahkan catatan itu ke judul versi baru beserta tanggalnya. Bila kosong, dibuatkan catatan "Penyempurnaan dan perbaikan kecil".
- Skema versi: 1.0.0, 1.0.1, … 1.0.9, lalu 1.1.0, … 1.9.9, lalu 2.0.0. **Tiap angka maksimal 9**:
  setelah 3.3.9 langsung 3.4.0, tidak pernah 3.3.10. Lewati sekali dengan `SKIP_BUMP=1 git commit …`.

## [Belum dirilis]

## [6.6.6] — 2027-01-02

### Baru
- Uang aman dan prediksi saldo kini dua widget yang bisa diatur.
- Ketuk widgetnya untuk rincian, grafik, dan simulasi beli.

## [6.6.5] — 2027-01-02

### Baru
- Perjalanan, alarm harga, target, dan keinginan kini ikut dicadangkan.

### Diperbaiki
- Pemulihan cadangan tidak lagi membuat saldo Tabungan bersama tidak cocok.

## [6.6.4] — 2027-01-02

### Diperbaiki
- Fitur dari Semua fitur dan Pintasan kini terbuka sebagai lembar.
- Halaman di belakang lembar tidak lagi pindah ke Rencana.

## [6.6.3] — 2027-01-02

### Baru
- Tab Riwayat dan Wallet–Hutang seragam dengan menu lain; tab Hutang menghitung data belum lunas.
- Keterangan perkiraan saldo di halaman Anggaran tidak lagi terpotong.

## [6.6.2] — 2027-01-02

### Baru
- Halaman Anggaran lebih ringkas: cincin, terpakai, dan batas jadi satu kartu.
- Rentang siklus dan sisa hari tampil di kartu itu; ketuk untuk ubah tanggal gajian.
- Perkiraan akhir siklus dan saran kini satu kartu.

### Diperbaiki
- Istilah diseragamkan: tujuan pribadi kini disebut Tujuan di semua tempat, bukan Tabungan.

## [6.6.1] — 2027-01-02

### Baru
- Tujuan kini satu daftar: tujuan pribadi dan tabungan bersama tampil bersama.

### Diperbaiki
- Isi halaman tidak lagi terlihat menembus di atas tab, ikon gir, dan judul saat digulir.
- Tab Portofolio, Pasar, dan Riwayat di Investasi juga tidak lagi tembus teks saat digulir.

### Dihapus
- Pos tahunan di Tujuan, karena sudah tercakup di Transaksi berulang.

## [6.6.0] — 2027-01-02

### Baru
- Rencana di HP kini dua tab, Anggaran dan Tujuan, bergaya garis bawah.
- Kartu Akan datang di bawah Anggaran menampilkan tagihan berulang terdekat.
- Tab Tujuan dipilah lewat chip Pribadi, Bersama, dan Tahunan.
- Ikon gir di Rencana membuka tanggal gajian dan pengingat anggaran.
- Perlu dilihat di Anggaran menampilkan lima kategori, bukan tiga.

### Diperbaiki
- Tab menu Investasi tidak lagi bernama sama dengan menu Aset.

### Dihapus
- Tab Rutin di Rencana versi HP, isinya pindah ke kartu Akan datang.

## [6.5.9] — 2027-01-01

### Baru
- Tombol kotak-kotak di samping kolom Cari membuka Semua fitur.
- Ringkasan punya kartu Pintasan berisi empat fitur favoritmu.
- Rencana punya segmen Rutin untuk tagihan berulang dan arus ke depan.
- Menu Keuangan kini bernama Aset, dan menu Aset lama jadi Investasi.
- Sidebar laptop ikut punya Rutin dan Semua fitur.

### Dihapus
- Alat favorit dan Semua alat di halaman Anggaran.
- Tombol Tabungan bersama di menu Wallet.

## [6.5.8] — 2027-01-01

### Baru
- Alat di Rencana kini ringkas: empat favorit dan Semua alat.
- Semua alat dikelompokkan, bisa dicari, dan favoritnya bisa diganti.
- Avara Wrapped pindah dari Ringkasan ke halaman Profil.
- Kategori pindah ke Rencana, di dalam Semua alat.

## [6.5.7] — 2027-01-01

### Diperbaiki
- Animasi kenyal pil menu dan tab kini sama seperti Avara lama.
- Teks tombol di jendela pembaruan tidak lagi keluar dari tombol.
- Layar gelap tur panduan kini sampai ke status bar.

## [6.5.6] — 2027-01-01

### Baru
- Cek kesehatan menilai dana darurat, rasio menabung, cicilan, dan kekayaan.
- Skor kesehatan juga tampil sebagai kartu di Ringkasan.
- Target tahunan untuk tabungan, batas pengeluaran, dan kekayaan bersih.

## [6.5.5] — 2027-01-01

### Baru
- Zakat dan sedekah menghitung perkiraan zakat penghasilan dan zakat mal.
- Harga emas untuk nisab diambil otomatis dan bisa diisi sendiri.
- Pengingat haul tampil di Zakat dan sedekah dan berulang tiap tahun.
- Total zakat dan sedekah yang sudah dicatat tahun ini ikut ditampilkan.
- Simulasi jangka panjang menghitung nilai akhir tabungan dengan imbal hasil dan inflasi.
- Simulasi juga bisa menghitung tabungan bulanan untuk sebuah target.
- Target dari simulasi bisa langsung dibuat jadi tujuan tabungan.

## [6.5.4] — 2026-12-31

### Baru
- Daftar keinginan menunjukkan status aman, tunggu gajian, atau geser bulan depan.
- Status memakai perkiraan saldo dan uang aman yang sudah ada.
- Pengeluaran yang jauh di atas kebiasaan muncul sebagai peringatan di Saran.
- Dua transaksi mirip di hari yang sama diingatkan agar bisa diperiksa.

## [6.5.3] — 2026-12-31

### Baru
- Ada delapan desain kartu wallet baru yang mirip kartu asli.
- Pilih desainnya lewat Desain kartu di pengaturan wallet.

### Dihapus
- Desain kartu Monogram; wallet yang memakainya kembali ke desain otomatis.

## [6.5.2] — 2026-12-31

### Baru
- Label acara (#lebaran, #renovasi) di catatan menjumlahkan pengeluaran lintas kategori.
- Rincian label acara menampilkan kategori, wallet, bulan, dan transaksi terkait.
- Lembar catatan transaksi menawarkan label acara yang pernah dipakai.
- Cocokkan saldo mingguan menanyakan saldo asli tiap wallet sekaligus.
- Selisih cocokkan saldo dicatat sebagai transaksi penyesuaian saldo biasa.
- Pengingat cocokkan saldo bisa dinyalakan di Pengaturan, Notifikasi.

## [6.5.1] — 2026-12-31

### Baru
- Patungan bisa dibatalkan selama belum ada teman yang membayar.
- Nama teman yang pernah dipakai tinggal dipilih saat patungan.
- Semua piutang satu orang bisa ditagih dalam satu pesan WhatsApp.

## [6.5.0] — 2026-12-31

### Baru
- Patungan: bagi satu pengeluaran dengan teman, rata atau per barang.
- Bagian teman otomatis menjadi piutang, anggaran hanya menghitung bagianmu.
- Kirim tagihan ke teman lewat WhatsApp.

## [6.4.9] — 2026-12-31

### Baru
- Menu Harga barang melacak harga belanjaan dari struk yang dipindai.
- Lihat toko termurah dan riwayat harga tiap barang.
- Nama barang yang beda di tiap toko bisa digabungkan.

## [6.4.8] — 2026-12-31

### Diperbaiki
- Animasi kenyal pil menu dan tab kembali seperti sebelumnya.

## [6.4.7] — 2026-12-31

### Diperbaiki
- Animasi pil menu dan tab kini memulur jelas ke arah tujuan.
- Pil menu dan tab langsung muncul di posisinya saat pertama dibuka.

## [6.4.6] — 2026-12-31

### Diperbaiki
- Animasi pil menu dan tab kini lebih halus dan seragam.

### Dihapus
- Cahaya di titik ketuk menu dan tab.

## [6.4.5] — 2026-12-31

### Baru
- Aset fisik bisa menyimpan foto dan nomor dokumen penting.
- Tanggal pajak kendaraan dan PBB diingatkan lewat notifikasi tahunan.
- Aset bisa ditautkan ke catatan hutang untuk melihat sisa cicilan dan nilai bersihnya.

## [6.4.4] — 2026-12-31

### Baru
- Menu bawah dan tab kini melar kenyal ke arah tujuan saat diketuk.
- Titik yang diketuk di menu dan tab bercahaya sebentar.
- Mengetuk menu dan tab memberi getar halus.
- Ikon menu Keuangan kini berupa dompet.

### Dihapus
- Subjudul di bawah menu utama Pengaturan.

## [6.4.3] — 2026-12-31

### Diperbaiki
- Pil tab dan menu paling kanan tidak lagi keluar dari batasnya saat berpindah.
- Tombol di lembar Tambah dana, Tujuan, dan Tabungan bersama menempel rata di dasar tanpa daftar tembus di baliknya.

## [6.4.2] — 2026-12-31

### Baru
- Struk yang dipindai kini menyimpan daftar barangnya, bukan sekadar satu kalimat keterangan.
- Isi struk bisa dilihat dan diubah dari layar ubah transaksi.
- Transaksi dari struk punya tanda jumlah barang di Riwayat.
- Pencarian bisa menemukan transaksi lewat nama barang di struknya.

### Diperbaiki
- Keterangan struk kini singkat dan rapi, tidak terpotong lagi pada belanja besar.

## [6.4.1] — 2026-12-31

### Baru
- Avara bertanya dulu bila catatan yang sama baru saja disimpan.
- Simpan barang incaran di Daftar keinginan.
- Setelah 7 hari Avara bertanya apakah masih mau.
- Barang incaran bisa dijadikan tujuan tabungan.

## [6.4.0] — 2026-12-31

### Baru
- Isi dana bulanan, Avara membaginya sesuai target porsi.
- Pasang alarm harga saham, emas, dan crypto di Pasar.
- Alarm dicek setiap kali Avara dibuka.

## [6.3.9] — 2026-12-31

### Baru
- Tagihan tahunan bisa dicicil lewat Pos tahunan di Tabungan.
- Uang aman tidak lagi mengurangi dana pos tahunan dua kali.
- Pasang target porsi investasi di menu Aset.
- Terlihat jenis aset mana yang kurang atau lebih dari target.

## [6.3.8] — 2026-12-31

### Baru
- Menu Perjalanan tampil baru dengan kartu besar untuk perjalanan yang sedang berjalan.
- Rincian perjalanan punya cincin budget dan kategori berikon.
- Memilih transaksi perjalanan kini dikelompokkan per hari.

## [6.3.7] — 2026-12-31

### Baru
- Selesaikan perjalanan untuk melihat rekap bergaya Wrapped.
- Rekap memuat total biaya, hari paling boros, dan kategori terbesar.
- Rekap juga menunjukkan selisih dari budget, dan bisa dibagikan sebagai gambar.

## [6.3.6] — 2026-12-31

### Baru
- Buat perjalanan dengan tujuan, tanggal, dan budget khusus.
- Foto tujuan tampil otomatis jika tersedia.
- Lihat pengeluaran perjalanan dan rincian biaya per kategori.
- Pisahkan total biaya bersama dari pengeluaran yang menjadi tanggunganmu.
- Selesaikan perjalanan dan buka kembali riwayatnya kapan saja.

## [6.3.5] — 2026-12-31

### Baru
- Lihat perkiraan uang yang aman dibelanjakan setelah kebutuhan dan tagihan.
- Pantau prediksi saldo hingga siklus gajian berikutnya.
- Simulasikan dampak pembelian sebelum mengeluarkan uang.

## [6.3.4] — 2026-12-31

### Baru
- Salah impor statement? Kini bisa dibatalkan sekali ketuk.
- Tombol Batalkan ada di layar selesai dan di daftar impor terakhir.
- Pembatalan menghapus transaksi dari impor itu dan mengembalikan saldo awal wallet.

## [6.3.3] — 2026-12-31

### Baru
- Tiap kartu Wrapped punya ilustrasi bergerak dengan logo Avara.
- Perpindahan kartu memakai sapuan berbentuk logo, plus konfeti di puncak.
- Ilustrasi ikut tampil pada gambar yang dibagikan.

## [6.3.2] — 2026-12-30

### Baru
- Avara Wrapped tampil baru dengan latar pendar bergerak dan animasi.
- Kartu Wrapped berpindah sendiri, bisa diketuk, dan ditahan untuk jeda.
- Nominal di Wrapped bisa disamarkan sebelum dibagikan.

### Diperbaiki
- Angka Avara Wrapped kini terisi sesuai catatanmu, tidak lagi nol.
- Tombol bagikan gambar Wrapped kini berfungsi di web dan APK.

## [6.3.1] — 2026-12-30

### Diperbaiki
- Menampilkan kartu Avara Wrapped langsung di halaman Ringkasan agar bisa dibuka dari web dan APK.

## [6.3.0] — 2026-12-30

### Baru
- Tambah fitur Avara Wrapped untuk kilas balik keuangan dalam tampilan kartu geser.
- Bisa dibuka dari Dashboard, notifikasi pengingat, atau menu Profil.
- Menampilkan kategori tersering, rekor hari mencatat, hari terboros, dan bulan terhemat.
- Setiap kartu rekap bisa langsung dibagikan sebagai gambar PNG ke media sosial.

## [6.2.9] — 2026-12-30

### Baru
- Menu Kekayaan kini bernama Keuangan, dan menu Investasi kini bernama Aset.
- Halaman Aset bisa mencatat aset fisik: properti, kendaraan, dan barang berharga.
- Properti, kendaraan, barang berharga, dan perhiasan emas tampil satu kelompok.
- Nilai aset fisik diisi dan diperbarui sendiri tanpa mengikuti harga pasar.
- Di laptop, menu Keuangan dan menu Aset kini punya kelompok sendiri.

### Diperbaiki
- Aset yang baru dicatat langsung menampilkan nilainya, tidak lagi Rp 0.

## [6.2.8] — 2026-12-30

### Baru
- Rincian Total Kekayaan kini punya grafik perubahan 3 bulan, 6 bulan, dan 1 tahun.
- Terlihat berapa kenaikan atau penurunan dari saldo wallet dan dari investasi.

## [6.2.7] — 2026-12-30

### Baru
- Layar Arus kas kini bernama Arus ke depan, dengan tampilan baru.
- Jadwal tampil urut waktu, dipisah sebelum dan sesudah gajian.
- Setiap tanggal menampilkan perkiraan sisa saldo.
- Perkiraan kini menjangkau sedikitnya 30 hari ke depan.

## [6.2.6] — 2026-12-30

### Baru
- Widget Anggaran kini punya dompet yang berubah ekspresi sesuai kondisi.
- Widget Tujuan kini punya toples yang terisi koin sesuai progres.

## [6.2.5] — 2026-12-30

### Diperbaiki
- Widget layar utama kini menampilkan angka, bukan terus "Buka Avara".
- Garis gulir di sisi layar aplikasi Android sudah dihilangkan.

## [6.2.4] — 2026-12-30

### Baru
- Daftar wallet yang diarsipkan kini terbuka sebagai lembar.
- Tombol tambah di Tabungan kini seragam dengan Wallet.
- Saran nama di Tambah wallet tampil tanpa label Populer.

### Diperbaiki
- Tab Bulanan dan Tahunan tidak lagi menembus judul Laporan saat digulir.

## [6.2.3] — 2026-12-30

### Baru
- Laporan kini satu halaman penuh yang lebih lapang dan rapi.
- Pilihan PDF dan CSV dikumpulkan di tombol Unduh.

### Diperbaiki
- Tombol CSV di laporan bulanan kini berfungsi.

## [6.2.2] — 2026-12-30

### Baru
- Widget layar utama tampil lebih bersih, dengan huruf dan angka lebih besar.
- Warna enam widget kini seragam dan lebih tenang.

### Diperbaiki
- Angka panjang di widget kecil tidak lagi terpotong.

## [6.2.1] — 2026-12-30

### Baru
- Data di Riwayat dan Tabungan bersama bergerak halus mengikuti gulir.

## [6.2.0] — 2026-12-30

### Baru
- Langganan yang tagihannya naik ditampilkan di halaman Anggaran.
- Tagihan berulang di riwayat ditawarkan jadi jadwal otomatis.
- Avara AI bisa menjawab laporan tahunan dan bulan paling boros.

## [6.1.9] — 2026-12-30

### Baru
- Laporan keuangan bisa dilihat per tahun, lengkap dengan grafik tiap bulan.
- Anggaran kini menampilkan ringkasan per grup kategori.

## [6.1.8] — 2026-12-30

### Baru
- Tombol laporan di Riwayat membuka laporan bulanan siap baca.
- Laporan menampilkan pemasukan, pengeluaran, tabungan, dan pembanding bulan lalu.
- Ada sorotan anggaran, tujuan tercapai, kategori terbesar, dan kenaikan terbesar.
- Laporan bulanan bisa dibagikan sebagai gambar, diunduh sebagai PDF, atau diekspor ke CSV.

## [6.1.7] — 2026-12-29

### Baru
- Ada enam widget layar utama Android: Ringkasan, Kekayaan, Anggaran, Tujuan, Bulan ini, Catat cepat.
- Tiap widget punya warna, bentuk, dan ukuran sendiri supaya mudah dibedakan di layar utama.
- Widget Anggaran menampilkan cincin pemakaian, sisa uang, dan jatah harian.
- Widget Tujuan menampilkan progres tujuan tabungan yang paling dekat selesai.
- Pengaturan → Widget beranda kini berisi pilihan widget yang bisa dipasang.

## [6.1.6] — 2026-12-29

### Baru
- Widget layar utama Android menampilkan Total Kekayaan dan sisa anggaran.
- Tombol Catat dan Tanya AI di widget langsung membuka form masing-masing.
- Widget mengikuti tema terang, gelap, dan penyamaran angka di aplikasi.
- Pengaturan punya tombol "Widget beranda" untuk memasang widget.

## [6.1.5] — 2026-12-29

### Diperbaiki
- Tombol "Nanti saja" kini di kiri dan "Perbarui sekarang" di kanan.
- Ikon Catat otomatis dibedakan dari ikon Notifikasi di Pengaturan.

## [6.1.4] — 2026-12-29

### Baru
- Tombol pembaruan kini berdampingan: perbarui di kiri, nanti di kanan.
- Avara memberi tahu versi aplikasi Android baru walau aplikasi sedang ditutup.
- Halaman Notifikasi mengatur izin dan saklar pengingat, pembaruan, serta catat cepat.
- Pengingat jatuh tempo kini diatur dari halaman Notifikasi.
- Mengetuk notifikasi pembaruan langsung membuka lembar pembaruan.

## [6.1.3] — 2026-12-29

### Baru
- Simulasi pelunasan hutang membandingkan bunga tertinggi dan saldo terkecil.
- Perkiraan lunas, total bunga, dan urutan pelunasan tampil dalam simulasi.

## [6.1.2] — 2026-12-29

### Diperbaiki
- Panel geser kini bergerak mulus dan seragam di seluruh aplikasi.
- Latar gelap ikut meredup saat panel ditarik ke bawah.
- Tarikan panel mengikuti pilihan Animasi, termasuk saat dimatikan.
- Dialog konfirmasi menahan fokus dan menutup sehalus dialog lain.

## [6.1.1] — 2026-12-28

### Baru
- Rekap siklus lalu bisa dilihat dan dibagikan sebagai gambar.
- Cek dulu dampak belanja lewat “Aman gak kalau beli ini?”.
- Avara AI menjawab “aman gak kalau beli sepatu 600rb?”.
- Pengingat jatuh tempo di HP, khusus aplikasi Android.

### Diperbaiki
- Ubah hutang atau piutang kini bisa disimpan tanpa galat.
- Impor beberapa berkas tidak lagi galat saat menampilkan berkas berikutnya.
- Daftar impor tidak lagi galat pada baris yang sudah tersimpan.

## [6.1.0] — 2026-12-26

### Baru
- Di laptop, semua menu kini selebar dan sesejajar dengan Ringkasan.

### Diperbaiki
- Layar tidak lagi kosong saat pilihan Animasi diset Mati.

## [6.0.9] — 2026-12-25

### Baru
- Ikon menu bawah bergerak khas saat dipilih.

## [6.0.8] — 2026-12-25

### Diperbaiki
- Judul dan foto profil tidak berkedip saat pindah tab Investasi.
- Mode Pilih di Riwayat tidak lagi membuat layar berkedip.

## [6.0.7] — 2026-12-25

### Baru
- Semua aset investasi tampil langsung dalam satu halaman.
- Saring Saham, Emas, Reksadana, atau Crypto dengan satu ketukan.
- Pasar dan Riwayat investasi kini berupa tab tersendiri.

### Diperbaiki
- Garis waktu di catatan perubahan tidak lagi menimpa tombol.
- Masuk dan keluar mode Pilih di Riwayat kini beranimasi halus.

## [6.0.6] — 2026-12-25

### Baru
- Di laptop, menu samping kini berkelompok dan lebih lengkap.
- Anggaran, Tabungan bersama, Wallet, Hutang, dan Kategori bisa dibuka langsung.
- Halaman Hutang di laptop menampilkan jatuh tempo terdekat.

## [6.0.5] — 2026-12-25

### Baru
- Gambar, PDF, CSV, dan Excel bisa dibagikan ke Avara.

## [6.0.4] — 2026-12-25

### Baru
- Ikon ubin Catat dan Tanya AI kini berlogo Avara.
- Ikon notifikasi Catat cepat di status bar kini logo Avara.

## [6.0.3] — 2026-12-25

### Baru
- Screenshot kini dibaca dua sekaligus, jadi tidak selama dulu.

## [6.0.2] — 2026-12-25

### Baru
- Hasil periksa impor bisa disimpan sebagai draf dan dilanjutkan.
- Kategori yang diganti bisa diterapkan ke baris serupa.
- Saldo e-wallet bisa dicek saat impor screenshot.
- Menambah screenshot tidak lagi menghapus editanmu.

### Diperbaiki
- Tombol kembali tidak lagi langsung membuang hasil impor.
- Saldo setelah impor screenshot kini ikut dihitung.

## [6.0.1] — 2026-12-25

### Baru
- Screenshot atau berkas bisa ditambah saat memeriksa impor.

### Diperbaiki
- Screenshot yang gagal dibaca kini dicoba lagi otomatis.
- Pesan gagal baca screenshot kini menyebut penyebabnya.
- Tombol Simpan impor tidak lagi terangkat saat digulir mentok.

## [6.0.0] — 2026-12-25

### Baru
- Impor riwayat dari beberapa screenshot sekaligus, misalnya ShopeePay.
- Transaksi gagal di screenshot tidak ikut dicatat.
- Isi saldo dari wallet sendiri dicatat sebagai transfer.

## [5.9.9] — 2026-12-25

### Baru
- Pilihan tabungan baru tampil dua kartu bergambar.
- Gabung pakai kode kini lewat kartu Tabungan bersama.

### Diperbaiki
- Tombol hitung di Catat kini memakai ikon buatan Avara.
- Angka di Catat mengecil halus saat kalkulator dibuka.

## [5.9.8] — 2026-12-25

### Baru
- Ikon kategori dan tujuan kini berwarna, buatan Avara sendiri.
- Tampilan ikon sekarang sama di semua perangkat.

### Dihapus
- Emoji bawaan perangkat pada ikon kategori dan tujuan.

## [5.9.7] — 2026-12-25

### Baru
- Ikon transfer, pensil, dompet, celengan, dan hutang piutang diperbarui.

## [5.9.6] — 2026-12-25

### Baru
- Ikon widget, sesuaikan, opsi, animasi, dan navigasi diperbarui.
- Ikon saran, impor, notifikasi singkat, pencarian, dan pilihan diperbarui.
- Ikon pintasan dan ubin Android kini senada dengan aplikasi.

### Diperbaiki
- Menu Pengaturan di laptop kini memakai ikon dan nama yang sama dengan HP.

## [5.9.5] — 2026-12-24

### Baru
- Ikon layar Catat dan menu wallet tampil lebih padat.
- Ikon transfer, headphone, hapus angka, dan tutup diperbarui.
- Tombol kalkulator punya ikon baru yang berisi saat aktif.
- Ikon hapus, peringatan, dompet, tag, centang, dan panah diperbarui.
- Pilihan yang aktif kini ditandai centang bulat.
- Ikon arsip, unduh, unggah, salin, keluar, dan lainnya diperbarui.
- Ikon info, gembok, mata, tren, grafik, dan lainnya diperbarui.
- Tombol Pindai struk kini memakai ikon pindai.
- Ikon di Pengaturan, dokumen, dan bantuan diperbarui.

## [5.9.4] — 2026-12-24

### Baru
- Ikon tombol kini padat, seperti kamera, kirim, dan unduh.
- Menu Pengaturan punya ikon baru yang senada.
- Tombol atur widget dan atur ulang memakai ikon baru.

## [5.9.3] — 2026-12-24

### Baru
- Ikon tombol dan Pindai struk kini senada dengan ikon menu.
- Halaman Avara AI memakai ikon baru.
- Unduh laporan punya ikon dokumen yang lebih jelas.
- Saham, emas, crypto, deposito, dan reksadana punya ikon sendiri.

## [5.9.2] — 2026-12-24

### Baru
- Ikon menu utama dan Cari punya desain baru khas Avara.

## [5.9.1] — 2026-12-23

### Baru
- Teks di widget Ringkasan bergaya Ilustrasi kini lebih besar.

### Diperbaiki
- Nominal di layar Catat tidak lagi bergeser saat mengetik catatan.

## [5.9.0] — 2026-12-23

### Baru
- Kolom widget di PC bisa digulir sendiri.
- Judul, kotak cari, dan tombol Atur widget tetap di atas.

### Diperbaiki
- Ringkasan di PC kini mengisi seluruh lebar layar.

## [5.8.9] — 2026-12-23

### Baru
- Ringkasan di PC kini punya konten utama dan kolom widget.
- Total kekayaan dan transaksi terbaru di PC selalu tampil di tengah.
- Kotak cari di PC kini lebih lebar.

### Diperbaiki
- Tagihan berulang yang jatuh tempo tidak lagi muncul dua kali.

## [5.8.8] — 2026-12-23

### Baru
- Transaksi berulang bulanan kini memilih tanggal lewat kalender.
- Kalender bisa digeser kiri atau kanan untuk ganti bulan.
- Kalender jatuh tempo hutang punya pilihan sampai 1 tahun.
- Judul Riwayat kini menampilkan tanggal yang kamu pilih.
- Gerak buka tutup lembar di Catat kini sama dengan Anggaran.

### Diperbaiki
- Teks Simpan cepat tidak lagi keluar dari tombolnya.
- Lembar di Catat kini bisa ditarik ke bawah untuk menutup.

### Dihapus
- Tombol pilihan jatuh tempo di form hutang dan piutang.
- Ikon kalender di judul bulan Riwayat.

## [5.8.7] — 2026-12-23

### Baru
- Widget bertumpuk kini kenyal saat digeser, seperti kartu wallet.

### Diperbaiki
- Nominal di Catat tidak lagi turun saat menulis catatan.

## [5.8.6] — 2026-12-23

### Baru
- Animasi Halus kini sedikit lebih cepat saja dan memakai blur.

### Diperbaiki
- Notifikasi tetesan air kini jatuh dan naik lebih pelan.
- Di animasi Halus, notifikasi tetesan bergerak sama seperti mode Penuh.

## [5.8.5] — 2026-12-23

### Diperbaiki
- Semua form berbentuk kartu tidak lagi berubah ukuran saat keyboard muncul.
- Tombol Simpan di form tersebut tidak lagi ikut naik di atas keyboard.
- Halaman Catat tidak lagi ikut bergeser saat menulis catatan.
- Membuka tombol + − di Catat hanya mengecilkan papan angka.

## [5.8.4] — 2026-12-23

### Diperbaiki
- Form investasi tidak lagi turun sedikit saat keyboard muncul.

## [5.8.3] — 2026-12-23

### Diperbaiki
- Tombol Simpan investasi tidak lagi ikut naik di atas keyboard.
- Pemilih jam tanpa kotak gelap, serasi dengan kalender.
- Posisi roda jam tidak lagi bergeser saat jam dipilih.

## [5.8.2] — 2026-12-23

### Diperbaiki
- Form investasi tidak lagi berkedip saat keyboard muncul.
- Layar cari saham dan reksa dana kini tingginya tetap.
- Tombol tutup dan kembali tidak lagi dilingkari garis biru.
- Angka tanggal terpilih kini lingkaran bulat, tidak lonjong.
- Kalender di Tanggal & waktu lebih lega, tanpa kotak gelap.

## [5.8.1] — 2026-12-23

### Diperbaiki
- Lembar pilihan di transaksi berulang, investasi, dan harga emas kini melayang.
- Lembar Tambah widget dan tumpukan di Ringkasan kini bergaya sama.

## [5.8.0] — 2026-12-23

### Diperbaiki
- Pilih wallet di form Hutang dan Piutang kini lembar melayang; Escape atau geser hanya menutup lembar itu, bukan form.
- Pemilih jam di transaksi baru kini punya satu tombol, Sekarang, bukan dua tombol yang artinya sama.

## [5.7.9] — 2026-12-23

### Baru

- Kategori di Catat kini dipilih dari lembar, tanpa pindah halaman.
- Semua lembar di Catat tampil seragam dengan gaya baru.

## [5.7.8] — 2026-12-23

### Baru

- Geseran volume dan font kini bertombol bergaris warna aksen.
- Kalender tampil lebih bersih, hari Minggu berwarna merah.
- Roda jam menampilkan angka terpilih lebih besar.
- Pilihan tanggal baru tersimpan setelah menekan Selesai.
- Lembar tanggal dan waktu kini punya tombol Batal.
- Tombol Sekarang selalu ada di bagian Waktu.

## [5.7.7] — 2026-12-22

### Diperbaiki
- Anggaran, transaksi berulang, arus kas, tujuan, dan tabungan bersama kini selalu terbuka di halaman Rencana.
- Tombol cepat, perintah suara, saran, Pengaturan, dan panduan semuanya menuju tampilan Rencana yang baru.

## [5.7.6] — 2026-12-22

### Diperbaiki
- Tombol cepat tetap tersembunyi setelah lembar ditutup saat halaman digulir.
- Setor dan tarik tabungan bersama dari daftar tidak membuka detail di belakangnya.

## [5.7.5] — 2026-12-22

### Diperbaiki
- Tombol kembali menutup lembar bertumpuk dengan animasi yang benar.
- Lembar tambah dana tidak lagi melompat saat isinya berubah.
- Lembar pilih gaya widget, animasi, dan navigasi tidak lagi tersendat.

## [5.7.4] — 2026-12-22

### Diperbaiki
- Lembar tambah dan ubah tidak lagi tersendat saat dibuka di HP.

## [5.7.3] — 2026-12-22

### Baru
- Tambah, beli, jual, dan ubah investasi tampil sebagai lembar.
- Produk emas, sekuritas, dan tenor bisa dipilih langsung.
- Jumlah aset bisa diatur dengan tombol tambah dan kurang.
- Nominal reksadana dan deposito bisa ditambah lewat tombol cepat.
- Tambah deposito menampilkan perkiraan uang saat jatuh tempo.

## [5.7.2] — 2026-12-22

### Baru
- Form setor, pengeluaran, dan tarik dana bersama tampil lebih rapi.
- Pengaturan tabungan bersama ditata ulang, dengan target besar di atas.
- Keterangan di bawah nominal menunjukkan saldo setelah transaksi.

## [5.7.1] — 2026-12-22

### Baru
- Form tabungan bersama tampil lebih rapi, dengan target besar di atas.
- Ada pilihan cepat tanggal target dan perkiraan setoran per bulan.

## [5.7.0] — 2026-12-22

### Baru
- Form tujuan tabungan tampil lebih rapi, dengan target besar di atas.
- Saat mengubah tujuan, dana terkumpul langsung terlihat.
- Tombol hapus tujuan kini berupa ikon di atas.

## [5.6.9] — 2026-12-22

### Baru
- Ketuk jadwal berulang langsung membuka form ubahnya.
- Baris Lihat semua jadwal ditambahkan di bawah kartu Berulang.
- Isi jendela anggaran dan jadwal kini berpindah dengan halus.

### Diperbaiki
- Tombol Tambah di kartu Berulang kini langsung membuka form baru.
- Tombol kembali saat memilih kategori tidak lagi menutup form.

## [5.6.8] — 2026-12-22

### Baru
- Form anggaran tampil lebih rapi, dengan nominal besar di tengah.
- Daftar semua kategori dipisah antara yang sudah dan belum terpakai.
- Form transaksi berulang lebih ringkas, jenisnya dipilih lewat satu baris.
- Tombol hapus anggaran dan jadwal kini berupa ikon di atas.
- Menghapus batas anggaran kini meminta konfirmasi dulu.

## [5.6.7] — 2026-12-22

### Diperbaiki
- Lembar Buat baru / Gabung kode kini tumbuh dan menyusut dengan halus saat berganti tab, tidak lagi melompat.

## [5.6.6] — 2026-12-22

### Baru
- Halaman Anggaran kini menampilkan tiga transaksi berulang terdekat, lengkap dengan tanggal dan nominalnya.
- Kartu tabungan bersama kini punya tombol Tarik di samping Setor.

### Diperbaiki
- Tombol + di halaman Tabungan yang kosong tidak lagi mepet dengan kartu di bawahnya.

### Dihapus
- Baris Lainnya di halaman Anggaran, diganti blok Berulang.

## [5.6.5] — 2026-12-22

### Baru
- Kartu wallet kini memantul kenyal halus saat digeser dan kembali.
- Pilihan filter di halaman pencarian kini meluncur dan memantul kenyal.
- Kalender kini bergerak halus saat berpindah bulan dan tahun.
- Menu pilih dan filter di Riwayat kini punya transisi halus.

### Diperbaiki
- Halaman pencarian ditata ulang agar jarak dan kartunya lebih rapi.

## [5.6.4] — 2026-12-22

### Baru
- Rincian di bawah kartu wallet kini berganti halus saat kartu digeser.
- Pil tab dan menu navigasi memantul kenyal saat pilihan diganti.

## [5.6.3] — 2026-12-22

### Diperbaiki
- Menyeret widget lebih mulus dan widget lain meluncur ke tempat barunya.
- Tampilan mode atur widget dirapikan.
- Layar tidak lagi hitam setelah widget dilepas.
- Kamera scan struk kini memenuhi layar.

## [5.6.2] — 2026-12-22

### Diperbaiki
- Latar tab tidak lagi meleset saat lembar dibuka.
- Teks tab dan pilihan rentang grafik kini lebih pas di tengah.
- Kartu tabungan bersama tidak lagi jatuh dari atas saat kembali.
- Lembar tidak lagi naik sampai menutupi bilah status.

## [5.6.1] — 2026-12-22

### Baru
- Grafik Riwayat kini tumbuh halus saat tampil.
- Ada perayaan kecil saat tujuan tercapai atau hutang lunas.
- Bar progres berkilau dan tab bergeser lebih kenyal.
- Angka tujuan dan hutang berjalan saat nilainya berubah.

## [5.6.0] — 2026-12-22

### Baru
- Lembar kini membesar sambil naik, isinya muncul berurutan.
- Dialog konfirmasi muncul membesar dari tengah.

## [5.5.9] — 2026-12-22

### Baru
- Lembar dan dialog konfirmasi tampil dengan gaya baru.
- Garis di atas lembar pilihan kini bisa ditarik untuk menutup.

## [5.5.8] — 2026-12-22

### Baru

- Notifikasi tampil beda untuk tambah, ubah, hapus, arsip, dan pulihkan.
- Ikon notifikasi kini bergerak, dengan percikan dan cincin sisa waktu.

### Diperbaiki

- Tambah, ubah, hapus tujuan tabungan dan jadwal berulang kini memberi konfirmasi.
- Catatan tabungan bersama, investasi, pantauan, dan pemulihan arsip juga memberi konfirmasi.
- Urungkan, lewati jadwal, dan hapus semua data kini memberi konfirmasi.
- Cahaya di sekitar kamera kini sewarna dengan notifikasinya.

## [5.5.7] — 2026-12-22

### Baru

- Grup kategori (Kebutuhan, Keinginan, dst.) di Kekayaan; kategori bawaan terisi otomatis, bisa diubah.
- Kartu Per kategori di Statistik bisa beralih ke tampilan Per grup.

## [5.5.6] — 2026-12-22

### Baru
- Tabungan bersama kini tampil langsung di halaman Tabungan, di bawah Tujuan.
- Tombol + di atas halaman Tabungan untuk membuat tujuan, tabungan bersama, atau gabung kode.
- Setiap tabungan bersama punya tombol Setor langsung di daftar.
- Detail tabungan bersama langsung menampilkan riwayat; anggota dibuka dengan mengetuk deretan avatar.
- Halaman Tabungan yang kosong kini satu kartu dengan pilihan tujuan pribadi, tabungan bersama, atau gabung.
- Pengeluaran tabungan bersama kini memakai kategori bawaan aplikasi, lengkap dengan ikon emoji.
- Ikon tujuan kini emoji di wadah berwarna, dengan pilihan lebih banyak.

### Dihapus
- Menu Lainnya di halaman Tabungan, tab Riwayat | Anggota, dan kategori buatan sendiri di tabungan bersama.

## [5.5.5] — 2026-12-21

### Diperbaiki

- Tombol Periksa pembaruan di APK tidak lagi keliru bilang perlu internet.
- Tombol AI di samping Catat kini ikut berkaca buram seperti dock.

## [5.5.4] — 2026-12-21

### Diperbaiki

- Animasi buka Pengaturan di APK kembali lancar.
- Animasi buka Total Kekayaan kini naik dari bawah.

## [5.5.3] — 2026-12-21

### Baru

- Animasi buka Pengaturan di APK kini sama dengan versi web.
- Gelombang tepi Avara AI langsung muncul bersama animasi halaman.

### Diperbaiki

- Cahaya di belakang logo Avara AI kini tidak lagi terlihat bergeser.
- Tampilan Avara AI tidak bergeser saat petunjuk diam untuk mengirim muncul.
- Suara saat mematikan mikrofon sekarang terdengar sedikit lebih keras.

## [5.5.2] — 2026-12-21

### Baru

- Catat otomatis kini punya menu sendiri di Pengaturan.
- Panduan dan Pembaruan bisa dibuka langsung dari Pengaturan.
- Font kini dipilih dari lembar bawah dengan semua pilihan terlihat.
- Efek suara lebih kencang, terutama saat volume HP tidak penuh.

## [5.5.1] — 2026-12-21

### Diperbaiki

- Urungkan hapus kini ikut mengembalikan biaya admin transfer.
- Hapus dan ubah kategori banyak transaksi memberi tahu bila sebagian sudah tidak ada.

## [5.5.0] — 2026-12-21

### Baru

- Penyempurnaan dan perbaikan kecil.

## [5.4.9] — 2026-12-21

### Baru

- Volume suara sistem kini bisa diatur di Preferensi.
- Tampilan Pengaturan dan Profil dirancang ulang agar lebih ringkas.
- Ubah nama kini lewat lembar kecil di halaman Profil.

### Diperbaiki

- Foto profil kini sejajar dengan tombol kamera.

## [5.4.8] — 2026-12-21

### Baru

- PDF e-statement yang dikunci password kini bisa dibuka lewat kolom password.
- Sebelum memulihkan cadangan, jumlah datamu sekarang dibandingkan dengan isi cadangan.
- Salinan data saat ini bisa diunduh dulu sebelum cadangan dipulihkan.
- Berkas cadangan yang rusak atau sudah berubah ditolak sebelum menimpa datamu.
- Daftar pantauan saham ikut tercadang dan ikut dipulihkan.
- Cadangan Google Drive disimpan lebih lama: harian, lalu mingguan, lalu bulanan.
- Cadangan otomatis dilewati bila jumlah transaksi tiba-tiba turun jauh.
- Impor menolak berkas lebih dari 25 MB atau PDF lebih dari 250 halaman, dengan pesan jelas.

### Diperbaiki

- Dua transaksi kembar dalam satu e-statement tidak lagi dianggap duplikat.
- Kategori yang ditebak dari keterangan tidak lagi salah untuk nama kategori yang sangat pendek.
- Bagian pemulihan yang gagal, seperti aturan kategori, kini diberitahukan, tidak dibiarkan diam.
- Aturan kategori lama dikembalikan bila pemulihan aturan dari cadangan gagal.

## [5.4.7] — 2026-12-21

### Diperbaiki

- Wallet Paylater yang tagihannya belum lunas tidak bisa diarsipkan, supaya tagihan tidak hilang dari total.
- Wallet yang masih bersaldo positif tidak bisa dijadikan Paylater sebelum saldonya dipindahkan.

## [5.4.6] — 2026-12-21

### Baru

- Membuat kantong dan mengganti nama wallet beserta kantongnya kini selesai sekaligus, atau batal semuanya.

### Diperbaiki

- Dividen, kupon, dan bunga yang dicairkan ke wallet kini menambah saldo wallet itu.
- Mencatat atau mengubah pengeluaran di wallet Paylater tidak lagi ditolak dengan pesan saldo tidak mencukupi.

## [5.4.5] — 2026-12-21

### Baru

- Aturan kategori bisa diterapkan ke transaksi lama yang cocok, dengan tombol Urungkan.
- Avara AI bisa memindah kategori banyak transaksi sekaligus: "pindahkan semua gojek ke transportasi".
- Layar Dipelajari otomatis menampilkan aturan hasil belajar Avara; bisa dijadikan aturan tetap atau dikoreksi.

## [5.4.4] — 2026-12-21

### Baru

- Bunyi notifikasi dan konfirmasi diganti dengan nada lembut yang lebih senada.
- Layar kunci kini berbunyi saat PIN benar dan saat PIN salah.
- Mikrofon berbunyi kecil saat mulai dan selesai mendengarkan.
- Tujuan tabungan yang tercapai kini dirayakan dengan bunyi khusus.
- Anggaran yang melewati batas dan catatan cepat yang masuk kini punya bunyi sendiri.

## [5.4.3] — 2026-12-21

### Baru

- Daftar pantauan kini tersimpan di akunmu dan ikut muncul di HP lain.
- Bintang yang diketuk saat offline tetap tersimpan dan dikirim saat internet kembali.

## [5.4.2] — 2026-12-21

### Baru

- Tiap aset kini menampilkan porsinya dari seluruh portofolio.
- Emas digital dan batangan menampilkan nilainya bila dijual hari ini.

### Diperbaiki

- Harga otomatis yang berhenti bergerak lebih dari 10 hari kini diberi tanda Cek harga.

## [5.4.1] — 2026-12-21

### Diperbaiki

- Pengamanan fungsi di server diperketat agar tidak bisa dipanggil tanpa masuk akun.

## [5.4.0] — 2026-12-21

### Baru

- Catatan yang dibuat saat offline kini punya salinan cadangan di HP, jadi lebih sulit hilang.
- Bila catatan offline hilang atau rusak, Avara memulihkannya dari cadangan saat dibuka lagi.
- Avara meminta HP menjaga datanya agar tidak dibuang saat ruang penyimpanan menipis.
- Transfer dan biaya adminnya kini tersimpan bersama, termasuk saat dicatat offline.
- Hapus, urungkan, dan ganti kategori banyak transaksi sekaligus kini selesai semua atau tidak sama sekali.

### Diperbaiki

- Saat memori HP penuh, Avara tidak lagi bilang "tersimpan" padahal catatan offline gagal disimpan.
- Bila penyimpanan utama penuh, catatan offline tetap diselamatkan ke cadangan dan kamu diberi tahu.
- Biaya admin transfer yang dicatat offline kini masuk kategori Biaya admin, tidak lagi tanpa kategori.
- Transfer tidak lagi bisa tersimpan tanpa biaya adminnya bila biaya gagal tercatat.

## [5.3.9] — 2026-12-21

### Diperbaiki

- Grafik saldo dan ringkasan bulan di kartu wallet kini ikut menghitung beli, jual, dan dividen investasi.
- Bila saldo gagal dipindah saat menambah kantong, kamu diberi tahu kalau kantongnya sudah terbuat.

## [5.3.8] — 2026-12-21

### Baru

- Daftar kategori di Kekayaan menampilkan kapan terakhir dipakai dan menyarankan mengarsipkan yang 3 bulan menganggur.
- Kartu Per kategori di Statistik memberi catatan saat "Lainnya" sudah mencapai 25% atau lebih.
- Aturan kategori buatan sendiri (kata di catatan → kategori), didahulukan dari yang dipelajari otomatis.

## [5.3.7] — 2026-12-20

### Diperbaiki

- Garis tepi halaman Avara AI kini masuk bergeser dari tepi, tidak memudar tiba-tiba.
- Dikte di Avara AI langsung terkirim setelah pengguna diam sebentar.
- Tombol kirim Avara AI kini memakai ikon pesawat kertas.

## [5.3.6] — 2026-12-20

### Diperbaiki

- Ikon Avara AI di Pengaturan kini memakai tanda Avara seperti tombol AI.
- Keterangan "Usulan transaksi dari ShopeePay" di menu Catat dari notifikasi dihapus.

## [5.3.5] — 2026-12-20

### Diperbaiki

- Warna cincin kamera depan kini mengikuti warna notifikasi, dengan cahaya lembut di sekitarnya.

## [5.3.4] — 2026-12-20

### Diperbaiki

- Ikon dan warna latar kategori kini seragam di Ringkasan, Riwayat, dan daftar lain.

## [5.3.3] — 2026-12-20

### Baru

- Daftar kategori di Kekayaan menampilkan jumlah transaksi dan urut dari yang paling sering dipakai.
- Ikon kategori kini satu warna di semua menu, sama seperti di form Catat.

## [5.3.2] — 2026-12-20

### Baru

- Form Catat menyarankan kategori dari catatan yang pernah kamu pakai.
- Cadangan kini menyimpan kategori bawaan yang kamu sembunyikan atau ganti ikonnya.

## [5.3.1] — 2026-12-20

### Diperbaiki

- Menu "Masuk dan keluar" di Statistik tidak lagi punya dua panah bertumpuk.
- Mengetuk latar buram di luar lembar atau dialog kini menutupnya.

## [5.3.0] — 2026-12-20

### Diperbaiki

- Logo di layar pembuka tidak lagi bergeser turun sesaat setelah muncul.

## [5.2.9] — 2026-12-20

### Baru

- Layar pembuka tampil lebih singkat, dan bunyi pembukanya diganti yang lebih lembut.

### Diperbaiki

- Garis kecil logo kini tergambar penuh, tidak lagi terpotong saat aplikasi terbuka.
- Huruf Avara tidak lagi melompat sendiri sesaat sebelum aplikasi terbuka.

## [5.2.8] — 2026-12-20

### Baru

- Layar pembuka tampil baru: logo menggambar dua garis hurufnya sendiri.
- Layar pembuka kini punya tampilan terang, dengan logo yang ikut terang.
- Huruf judul Avara di layar pembuka memantul satu per satu.
- Slogan baru di layar pembuka: Atur hari ini, tenang nanti.
- Insight keuangan di layar pembuka kini ada di kartu bagian bawah.

### Dihapus

- Ilustrasi koin dan tunas di layar pembuka diganti desain baru.

## [5.2.7] — 2026-12-20

### Baru

- Tombol Avara AI kini bergaya sama dengan dock: solid di klasik, kaca buram di dock kaca.
- Ikon bintang AI diganti logo Avara di tombol dan halaman Avara AI.
- Layar kosong dan jawaban Avara AI kini memakai logo Avara.

## [5.2.6] — 2026-12-20

### Baru

- Logo Avara baru: tile gelap dengan huruf A dari dua garis bertumpuk.
- Warna logo ikut aksen pilihanmu, di layar pembuka, layar kunci, dan menu samping.
- Ikon aplikasi di layar utama HP juga memakai logo baru.

## [5.2.5] — 2026-12-20

### Baru

- Buka Avara AI dengan suara dari ubin pengaturan cepat, ikon aplikasi, atau notifikasi.

## [5.2.4] — 2026-12-20

### Diperbaiki

- Suara jawaban Avara AI kini terdengar di aplikasi Android.

## [5.2.3] — 2026-12-20

### Baru

- Latar gelap di atas tombol navigasi Android kini muncul dan hilang bersama gerak Profil.

### Diperbaiki

- Warna latar menu utama kini ikut berganti setelah ganti tema.

## [5.2.2] — 2026-12-20

### Diperbaiki

- Menu utama tidak lagi rusak setelah ganti tema di Profil.

## [5.2.1] — 2026-12-20

### Baru

- Latar gelap di atas tombol navigasi Android kini memudar perlahan saat Profil ditutup.
- Halaman Profil punya ruang kosong di bawah, jadi menu terakhir tidak tertutup.

### Diperbaiki

- Tampilan Ringkasan tidak lagi rusak setelah ganti tema di Profil.

## [5.2.0] — 2026-12-20

### Baru

- Foto profil di header sedikit diperbesar.

### Diperbaiki

- Ikon cari kecil tidak lagi muncul bersamaan dengan kolom Cari besar.

## [5.1.9] — 2026-12-20

### Baru

- Judul kini memudar mengikuti gulir jari, tanpa gerak otomatis yang patah-patah.
- Deskripsi transaksi dari usulan ShopeePay terisi kembali.

### Dihapus

- Keterangan di bawah "Belum ada usulan" pada Catat dari notifikasi.

## [5.1.8] — 2026-12-20

### Baru

- Bagian bawah Pengaturan kini memudar, tidak menabrak tombol navigasi Android.
- Keterangan di Catat dari notifikasi dibuat lebih singkat.

### Diperbaiki

- Judul yang mengecil dan membesar saat digulir tidak lagi patah-patah.

### Dihapus

- Usulan dari ShopeePay tidak lagi mengisi deskripsi transaksi.

## [5.1.7] — 2026-12-20

### Diperbaiki

- Halaman Avara AI terbuka lebih lancar, tidak patah-patah.

## [5.1.6] — 2026-12-20

### Diperbaiki

- Layar saat membuka aplikasi kini satu warna dengan tema, tidak lagi hitam.

## [5.1.5] — 2026-12-20

### Diperbaiki

- Gerak halaman saat judul mengecil dan membesar kini lebih mulus.

## [5.1.4] — 2026-12-20

### Diperbaiki

- Judul di Rencana dan Investasi langsung mengecil begitu digulir sedikit.
- Header tidak lagi rusak saat akun masih kosong.

## [5.1.3] — 2026-12-20

### Diperbaiki

- Header di Rencana dan Investasi kini ikut mengecil saat digulir.
- Garis tepi pilihan Dock dan Klasik tidak lagi terpotong.

### Dihapus

- Lingkaran di bawah pilihan gaya widget, animasi, dan navigasi.

## [5.1.2] — 2026-12-20

### Baru

- Gaya widget kini dipilih lewat lembar di bagian Antarmuka.
- Pilihan gaya widget, animasi, dan navigasi kini tanpa keterangan tambahan.

### Diperbaiki

- Tombol kembali di halaman Font tidak lagi naik turun saat daftar dibuka.

## [5.1.1] — 2026-12-20

### Baru

- Pilihan Navigasi kini berupa kartu dengan gambar Dock dan Klasik.
- Pilihan Animasi kini berupa kartu dengan gambar Mati, Halus, dan Penuh.

## [5.1.0] — 2026-12-20

### Baru

- Pilihan font di Preferensi kini berupa daftar turun yang menampilkan tiap font.
- Gaya widget kini dipilih lewat kartu dengan pratinjau Bersih dan Ilustrasi.

## [5.0.9] — 2026-12-20

### Baru

- Gelembung obrolan dengan Avara AI kini muncul dengan gerakan halus.

## [5.0.8] — 2026-12-20

### Diperbaiki

- Kolom cari kini langsung tampil saat aplikasi dibuka, tidak muncul tiba-tiba.

## [5.0.7] — 2026-12-20

### Diperbaiki

- Bilah navigasi bawah kini naik lebih perlahan dan halus saat aplikasi dibuka.

## [5.0.6] — 2026-12-20

### Diperbaiki

- Bilah navigasi bawah kini menyusul naik setelah halaman tampil, kacanya langsung buram.

## [5.0.5] — 2026-12-20

### Diperbaiki

- Pembuatan aplikasi Android di GitHub lebih cepat dan tidak mudah kehabisan waktu.

## [5.0.4] — 2026-12-20

### Diperbaiki

- Ringkasan tidak lagi tampil sekilas lalu melompat saat aplikasi selesai dimuat.

## [5.0.3] — 2026-12-20

### Baru

- Pengaturan teks pindah ke halaman Font sendiri, lengkap dengan pratinjau.
- Pilihan font kini berupa deretan yang digeser ke samping.
- Menu Preferensi dikelompokkan dan dibuat lebih ringkas.
- Pengaturan Dock kaca kini ada di dalam pilihan Navigasi.

## [5.0.2] — 2026-12-20

### Diperbaiki

- Tombol kembali tidak lagi tersangkut setelah aplikasi dibuka ulang.

## [5.0.1] — 2026-12-20

### Baru

- Halaman Avara AI kini terbuka dari bawah layar dan turun lagi saat ditutup.

### Diperbaiki

- Aplikasi Android: animasi halaman Avara AI kini tampil sampai status bar.

## [5.0.0] — 2026-12-20

### Baru

- Pemberitahuan singkat kini bergerak lebih cair saat muncul dan berganti.

### Diperbaiki

- Aplikasi Android: latar gelap dan buram kini ikut menutup status bar.
- Aplikasi Android: halaman Avara AI tidak lagi terpotong status bar.

## [4.9.9] — 2026-12-20

### Baru

- Kabut dan gelombang tipis berwarna kini mengelilingi layar Avara AI.
- Gerakan kabut suara saat berbicara ke Avara AI kini lebih halus dan mengalir.
- Pemberitahuan unduhan pembaruan aplikasi kini punya tautan ke lokasi berkasnya.

## [4.9.8] — 2026-12-20

### Baru

- Saat kamu berbicara ke Avara AI, kabut berwarna naik dari bawah mengikuti suaramu.
- Tepi kolom bicara ikut berpendar lebih terang saat suaramu makin keras.

## [4.9.7] — 2026-12-19

### Baru

- Sapaan Avara AI kini diketik satu per satu saat halaman percakapan dibuka.
- Saat aplikasi dibuka, semua bagian halaman naik pelan dari bawah ke tempatnya.

## [4.9.6] — 2026-12-19

### Baru

- Lembar yang digulir sampai ujung atas atau bawah kini memantul pelan.
- Tombol AI yang ditahan menampilkan cincin waktu dan pil suara yang lebih hidup.
- Tombol di aplikasi terasa lebih responsif dan memantul halus saat ditekan.

### Diperbaiki

- Animasi buka tutup lembar dan panel kini lebih mengalir dan halus.

## [4.9.5] — 2026-12-19

### Baru

- Avara AI kini satu halaman percakapan, jawabannya tidak lagi melayang.
- Pertanyaan dan jawaban sebelumnya tetap terlihat dan bisa digulir.
- Pilihan, hasil cari, dan saran lanjutan tampil di dalam percakapan.
- Kolom tanya menempel di bawah, ada tombol percakapan baru di kanan atas.
- Layar awal Avara AI memberi contoh pertanyaan yang bisa langsung diketuk.
- Mendikte lewat mik kini langsung terkirim saat tombol berhenti diketuk.

## [4.9.4] — 2026-12-19

### Baru

- Catat cepat lewat notifikasi kini paham ketikan bebas, misalnya kemarin beli kopi 2rb tunai.
- Tanggal lampau dari ketikan ikut terbaca dan ditandai di daftar usulan.

## [4.9.3] — 2026-12-19

### Baru

- Teks notifikasi Catat cepat dipersingkat.

### Diperbaiki

- Di gaya notifikasi Klasik Xiaomi, mengetuk Catat cepat kini membuka form Catat.

## [4.9.2] — 2026-12-19

### Baru

- Catat cepat lewat balasan notifikasi di Android, misalnya -5000 kopi tunai. Hasilnya diperiksa dulu sebelum tersimpan.
- Pemberitahuan di aplikasi saat ada catatan cepat yang menunggu dicek.

## [4.9.1] — 2026-12-19

### Baru

- Ubin Catat Avara di panel pengaturan cepat Android untuk membuka form Catat.
- Tahan ikon Avara untuk langsung mencatat pengeluaran atau pemasukan.

## [4.9.0] — 2026-12-19

### Diperbaiki

- Layar putih saat membuka aplikasi sudah diperbaiki.

## [4.8.9] — 2026-12-19

### Diperbaiki

- Grafik dan harga saham, emas, crypto, indeks, dan reksa dana kini muncul di aplikasi Android.

## [4.8.8] — 2026-12-19

### Baru
- Penyempurnaan dan perbaikan kecil.

## [4.8.7] — 2026-12-19

### Diperbaiki
- Kode undangan yang salah berkali-kali kini ditahan sementara sebelum bisa dicoba lagi.

## [4.8.6] — 2026-12-19

### Diperbaiki
- Jadwal berulang otomatis kini mengikuti frekuensinya: mingguan, dua mingguan, kuartalan, atau tahunan.

## [4.8.5] — 2026-12-19

### Diperbaiki
- "Hapus semua data" kini juga menghapus riwayat statement dan preferensi kategori.
- Impor ulang statement setelah hapus data tidak lagi menganggap barisnya sudah dicocokkan.
- Keamanan akses ke data di server diperketat.

## [4.8.4] — 2026-12-18

### Baru
- "Sesuaikan saldo" kini dicatat sebagai transaksi "Penyesuaian saldo".
- Transaksi penyesuaian saldo tampil di Riwayat, bisa dibatalkan, dan tidak ikut anggaran.

### Diperbaiki
- Di APK, posisi cahaya di lubang kamera diturunkan sedikit.

## [4.8.3] — 2026-12-18

### Baru
- Ada tiga desain kartu wallet baru: Gelombang, Pesawat, dan Monogram.
- Desain kartu Blu berganti nama menjadi Gelombang dan kini bernada dua.

## [4.8.2] — 2026-12-18

### Baru
- Kategori bawaan kini bisa disembunyikan, lalu dipulihkan dari Diarsipkan.
- Ikon kategori bawaan kini bisa diganti sesukamu.
- Filter kategori di Riwayat tetap menampilkan kategori yang diarsipkan.

### Diperbaiki
- Kategori yang diarsipkan tidak lagi memunculkan peringatan anggaran.

## [4.8.1] — 2026-12-18

### Baru
- Kategori bisa digabung ke kategori sejenis; semua transaksinya ikut pindah.
- Kategori bisa diarsipkan, disembunyikan dari pilihan tanpa menghapus riwayatnya, lalu dipulihkan.
- Lembar opsi kategori menampilkan statistik: jumlah transaksi dan total bulan ini.
- Kategori bisa dibuka daftar transaksinya langsung dari halaman Kelola.

## [4.8.0] — 2026-12-18

### Baru
- Ada 45 pilihan ikon kategori baru, dari parkir, laundry, hingga rumah ibadah.
- Panah pemasukan dan pengeluaran kini bergambar baru yang lebih tebal dan lembut.
- Pilihan ikon kini punya kelompok Pemasukan yang terpisah dari Uang.
- Mengetik nama kategori seperti Parkir atau Arisan langsung menyarankan ikon yang cocok.

### Diperbaiki
- Pemasukan kini selalu berpanah bawah dan pengeluaran berpanah atas di semua menu.
- Persen naik atau turun dari bulan lalu kini berupa segitiga, tidak sama dengan panah uang.

## [4.7.9] — 2026-12-18

### Baru
- Ikon kategori kini berupa emoji di dalam kotak berwarna.
- Pilihan ikon saat membuat kategori juga tampil sebagai emoji.

## [4.7.8] — 2026-12-18

### Baru
- Notifikasi yang ditimpa notifikasi lain kini hancur jadi debu.

### Diperbaiki
- Notifikasi berhasil tidak lagi langsung tertimpa sebelum sempat terbaca.
- Angka hitungan pada notifikasi beruntun dihilangkan.
- Posisi cahaya di lubang kamera dinaikkan.

## [4.7.7] — 2026-12-18

### Baru
- Notifikasi mode gelap kini bergaya kaca buram, tidak lagi putih polos.
- Notifikasi beruntun berganti di tempat dengan hentakan dan hitungan.
- Di APK, cahaya mengitari lubang kamera saat notifikasi muncul dan pergi.

### Diperbaiki
- Notifikasi tidak lagi mendadak hilang saat muncul beruntun.
- Notifikasi kini terlihat sampai masuk ke lubang kamera saat ditutup.

## [4.7.6] — 2026-12-18

### Baru
- Kunci aplikasi di APK kini bisa dibuka dengan sidik jari.
- Setelah sidik jari gagal tiga kali, Avara meminta PIN lagi.

## [4.7.5] — 2026-12-18

### Baru
- Menu Catat dari notifikasi mengusulkan transaksi dari pembayaran ShopeePay di APK.
- Di menu itu ada pintasan Mulai otomatis dan Tanpa pembatasan baterai.

## [4.7.4] — 2026-12-18

### Baru
- Penyempurnaan dan perbaikan kecil.

## [4.7.3] — 2026-12-18

### Baru
- Penyempurnaan dan perbaikan kecil.

## [4.7.2] — 2026-12-17

### Baru
- Penyempurnaan dan perbaikan kecil.

## [4.7.1] — 2026-12-17

### Baru
- Laporan mutasi bank kini dicocokkan dengan catatan yang sudah ada sebelum disimpan.
- Baris mutasi yang sudah cocok atau diabaikan tidak ditanyakan lagi saat diimpor ulang.
- Pembelian investasi dan transfer antar wallet dikenali agar tidak tercatat dua kali.
- Keterangan transaksi lama hanya berubah ke keterangan bank bila kamu setujui.

## [4.7.0] – 2026-12-17

### Baru
- Penyempurnaan dan perbaikan kecil.

## [4.6.9] — 2026-12-17

### Diperbaiki
- Beberapa keterangan di Pengaturan dihapus agar tampilannya lebih ringkas.

## [4.6.8] — 2026-12-17

### Diperbaiki
- Tampilan submenu kini langsung muncul saat dibuka dan kembali.
- Aplikasi Android: animasi buka profil lebih lancar.
- Banyak teks penjelasan dibuat lebih singkat dan mudah dipahami.

## [4.6.7] — 2026-12-17

### Diperbaiki
- Aplikasi Android: sorotan Guide meluncur lagi saat memakai animasi Penuh.

## [4.6.6] — 2026-12-17

### Diperbaiki
- Aplikasi Android: layar pembuka kini penuh sampai ke status bar.

## [4.6.5] — 2026-12-17

### Diperbaiki
- Aplikasi Android: ilustrasi Guide bergerak lagi saat memakai animasi Penuh.

## [4.6.4] — 2026-12-17

### Diperbaiki
- Aplikasi Android: sorotan Guide kini pindah langsung agar tidak tersendat.
- Aplikasi Android: gambar di kartu Guide kini diam.

## [4.6.3] — 2026-12-17

### Baru
- Keamanan dan Kebijakan privasi kini satu menu: Keamanan & Privasi.
- Menu Pengaturan lebih ringkas dan dikelompokkan lebih rapi.

## [4.6.2] — 2026-12-17

### Diperbaiki
- Aplikasi Android: tur Guide kini berjalan lebih ringan dan mulus.

## [4.6.1] — 2026-12-17

### Diperbaiki
- Menjalankan Guide kini lebih lancar, sorotan tidak lagi tersendat.

## [4.6.0] — 2026-12-17

### Baru
- Bilah navigasi Klasik kini sedikit lebih tinggi dari dasar layar.

### Diperbaiki
- Aplikasi Android: latar buram saat membuka lembar muncul seketika.
- Aplikasi Android: menggulir Pengaturan kini lebih mulus.
- Aplikasi Android: halaman Guide dan tur tidak lagi tersendat.

## [4.5.9] — 2026-12-17

### Diperbaiki
- Pindai Struk: tombol jepret muncul lagi.
- Pindai Struk: pilihan 1× dan 2× tersedia lagi.
- Aplikasi Android: layar Pindai Struk tidak lagi terpotong status bar.

## [4.5.8] — 2026-12-17

### Diperbaiki
- Aplikasi Android: buka Profil dan Pengaturan kini lebih mulus.
- Aplikasi Android: lembar pilihan naik lebih lancar.
- Notifikasi selalu tampil paling depan, termasuk saat ada pembaruan.
- Aplikasi Android: notifikasi kini menetes dari arah kamera depan.

## [4.5.7] — 2026-12-17

### Baru
- Aplikasi Android: cadangan dan pemulihan lewat Google Drive kini bisa dipakai.

## [4.5.6] — 2026-12-17

### Diperbaiki
- Aplikasi Android: catatan pembaruan kini tampil di halaman unduhan.

## [4.5.5] — 2026-12-17

### Baru
- Aplikasi Android: mikrofon dan perintah suara kini bisa dipakai.

### Diperbaiki
- Aplikasi Android: ikon kini memakai logo Avara.

## [4.5.4] — 2026-12-17

### Baru
- Aplikasi Android bisa diperbarui langsung dari dalam aplikasi.

## [4.5.3] — 2026-12-17

### Diperbaiki
- Aplikasi Android: masuk dengan Google kini kembali ke aplikasi.

## [4.5.2] — 2026-12-17

### Baru
- Aplikasi Android: pembaruan berikutnya bisa dipasang tanpa hapus aplikasi.

## [4.5.1] — 2026-12-17

### Diperbaiki
- Aplikasi Android: tombol kembali kini mundur satu langkah.
- Aplikasi Android: kamera Pindai Struk bisa dipakai.
- Aplikasi Android: isi layar tidak lagi tembus ke status bar.

## [4.5.0] — 2026-12-17

### Baru
- Penyempurnaan dan perbaikan kecil.

## [4.4.9] — 2026-12-17

### Baru
- Aplikasi Android percobaan mulai disiapkan.

## [4.4.8] — 2026-12-17

### Baru
- Ucapan suara kini tampil ringkas; ketuk untuk melihat hasil bacaannya.

### Diperbaiki
- Jam yang diucapkan sekarang masuk ke waktu, bukan ke catatan.
- Tampilan Catat tidak lagi bertumpuk saat diisi lewat suara.

## [4.4.7] — 2026-12-17

### Baru
- Ubin ikon, tombol, dan kotak kecil kini bersudut lebih bulat.

## [4.4.6] — 2026-12-17

### Baru
- Lembar pilihan kini menutup dengan geseran halus sebelum kembali.
- Panel kategori di Catat transaksi bergeser halus saat dibuka dan ditutup.
- Ubin kategori berdenyut singkat saat dipilih.
- Isi kartu Catat transaksi bergeser halus saat jenis transaksi berganti.
- Menu titik tiga kini muncul dan hilang dengan halus.
- Tombol simpan menampilkan tanda centang singkat sebelum selesai.

## [4.4.5] — 2026-12-17

### Diperbaiki
- Garis tab aktif tidak lagi melompat dari atas saat kembali ke halaman.
- Tombol Perbarui di Catatan perubahan tidak lagi membuka jendela bertumpuk.
- Tombol kembali kini menutup lapisan yang sedang terbuka dengan benar.

## [4.4.4] — 2026-12-17

### Baru
- Beli dan Jual kini satu layar, pilih di bagian atas.
- Tampilan Beli, Jual, dan Ubah pembelian lebih bersih dan lega.
- Jumlah, harga, biaya, dan tanggal diisi dengan mengetuk barisnya.
- Tombol 25%, 50%, dan Semua mempercepat pengisian jumlah jual.
- Rata-rata baru dan perkiraan untung tampil di bawah angka besar.

## [4.4.3] — 2026-12-17

### Diperbaiki
- Angka total di Tambah investasi kini besar dan sejajar.
- Daftar saham, koin, dan reksa dana tidak lagi tertutup keyboard.

## [4.4.2] — 2026-12-17

### Baru
- Tampilan Tambah investasi lebih bersih, jenisnya dipilih dari pojok atas.

## [4.4.1] — 2026-12-17

### Baru
- Pemilih kategori menampilkan 8 yang sering dipakai, lalu semua kategori.
- Nama kategori yang kembar ditolak, yang mirip diberi peringatan.
- Pulihkan cadangan menggabungkan kategori yang namanya sama.

## [4.4.0] — 2026-12-17

### Diperbaiki
- Jumlah uang di Catat transaksi kini di tengah ruang yang lega.
- Tombol titik tiga, wallet, dan kalkulator lebih dekat ke kartu pilihan.
- Nama wallet tidak lagi terpotong saat saldonya panjang.

## [4.3.9] — 2026-12-17

### Baru
- Kategori di Catat transaksi kini satu baris, ketuk untuk membuka daftar lengkap.

### Diperbaiki
- Halaman Transfer lebih pendek, jadi tombol Simpan tidak lagi terpotong.

## [4.3.8] — 2026-12-17

### Baru
- Layar Catat transaksi bisa digeser kiri atau kanan untuk ganti jenis.
- Pilihan jenis kini bernama Keluar, Masuk, dan Transfer, dengan ruang lebih lega.
- Tombol titik tiga ada di kiri wallet, dan kalkulator di kanannya.

## [4.3.7] — 2026-12-17

### Baru
- Layar Catat transaksi lebih lega, dengan jenis transaksi di bagian atas.
- Wallet dan saldo kini satu tombol di bawah jumlah uang.
- Kategori, tanggal, dan catatan dikumpulkan dalam satu kartu.
- Papan angka tampil polos tanpa kotak putih.
- Kurs asing dan biaya admin pindah ke menu titik tiga.

## [4.3.6] — 2026-12-17

### Baru
- Jawaban Avara AI kini punya ukuran dan posisi yang sama.
- Avara AI punya wajah dan ilustrasi sesuai jenis jawaban.

## [4.3.5] — 2026-12-17

### Baru
- Layar PIN punya maskot gembok yang bereaksi saat kamu mengetik PIN.
- Tombol angka lebih besar dan titik PIN lebih jelas.

## [4.3.4] — 2026-12-17

### Baru
- Catatan perubahan tampil sebagai linimasa dengan ilustrasi bergerak.
- Layar pembaruan punya ilustrasi baru yang bergerak.
- Kebijakan privasi lebih ringkas dibaca, dengan ringkasan dan bagian buka-tutup.

## [4.3.3] — 2026-12-16

### Baru
- Di komputer, halaman Riwayat kini sejajar dengan halaman lain dan lebih rapi.
- Di komputer, bilah bulan dan tombol unduh tidak lagi melebar penuh.
- Di komputer, pilihan filter tersusun beberapa baris tanpa geser ke samping.
- Di komputer, rincian kategori, rincian bulan, dan pilihan kategori aksi massal lebih lebar.

## [4.3.2] — 2026-12-16

### Baru
- Di komputer, panel Kelola dan semua sub-halamannya kini tampil lebih lega.
- Di komputer, formulir catat transaksi menaruh kategori di kiri dan papan angka di kanan.
- Di komputer, rincian anggaran, arus kas, dan kekayaan kini tampil dua kolom.
- Di komputer, halaman tabungan bersama menampilkan ringkasan dan riwayat berdampingan.
- Di komputer, daftar tujuan tabungan kini tersusun dalam dua kolom yang rapi.
- Di komputer, pilihan tab di dalam panel kini lebih ringkas dan terpusat.
- Di komputer, halaman pencarian dan pindai struk kini lebih nyaman dibaca.
- Di komputer, pengelolaan wallet mandiri kini memakai tampilan kartu wallet.
- Di komputer, formulir investasi dan transaksi aset kini punya ruang lebih lega.

## [4.3.1] — 2026-12-16

### Baru
- Di komputer, ringkasan investasi dan daftar jenis aset kini tampil berdampingan.
- Di komputer, daftar aset dan grafik harga kini tersusun dua kolom.
- Di komputer, daftar harga pasar kini tampil dalam dua kolom yang rapi.
- Di komputer, detail pasar menampilkan grafik dan ringkasan berdampingan.
- Di komputer, riwayat penjualan dan ringkasan hasilnya kini dua kolom.

## [4.3.0] — 2026-12-16

### Baru
- Di komputer, halaman Wallet menampilkan kartu wallet dalam grid yang rapi.
- Di komputer, rincian wallet dan komposisi kekayaan kini tampil berdampingan.
- Di komputer, ringkasan hutang dan daftar hutang piutang kini dua kolom.
- Di komputer, kategori pengeluaran dan pemasukan kini tampil berdampingan.
- Di komputer, pilihan Wallet, Hutang, dan Kategori kini lebih ringkas.

## [4.2.9] — 2026-12-16

### Baru
- Di komputer, halaman Anggaran dan Tabungan kini tersusun dua kolom.
- Di komputer, pilihan Anggaran dan Tabungan kini lebih ringkas.

## [4.2.8] — 2026-12-16

### Diperbaiki
- Di komputer, posisi isi Pengaturan kini sama di semua halaman.
- Akun tamu kini diberi keterangan di baris email.

## [4.2.7] — 2026-12-16

### Baru
- Di komputer, Pengaturan kini dua panel dengan daftar menu di kiri.
- Di komputer, pengaturan bisa dicari lewat kolom pencarian.
- Pilihan animasi dan gaya widget kini tampil langsung di komputer.

### Dihapus
- Di komputer, menu Kelola keuangan di Pengaturan sudah tidak ada.

## [4.2.6] — 2026-12-16

### Baru
- Di komputer, ukuran widget kini tetap; widget tetap bisa dipindah dan digabung.

### Diperbaiki
- Grafik Total Kekayaan kini tampil walau riwayatnya belum ada.
- Transaksi terbaru kini satu baris penuh di tampilan komputer.

## [4.2.5] — 2026-12-16

### Diperbaiki
- Kartu Ringkasan di komputer kini mengisi lebar kolomnya, tanpa ruang kosong.

## [4.2.4] — 2026-12-16

### Baru
- Ringkasan di komputer kini tertata rapi dalam kolom.
- Siklus ini dan Total Kekayaan selalu sebaris di bagian atas.
- Widget kecil tampil empat sebaris di layar komputer.

## [4.2.3] — 2026-12-16

### Baru
- Tampilan komputer baru: menu samping berupa kartu melayang.
- Kolom cari di atas punya saran, filter jenis, dan pencarian terakhir.
- Tombol Catat dan asisten AI kini melayang di kanan bawah.
- Rencana dan Kekayaan kini jadi menu di tampilan komputer.

## [4.2.2] — 2026-12-16

### Baru
- Halaman masuk kini memenuhi layar komputer dengan tata letak melebar.
- Layar pembuka di komputer lebih besar dan menampilkan semua insight.

## [4.2.1] — 2026-12-16

### Baru
- Layar kosong kini punya ilustrasi dan ajakan yang jelas.

## [4.2.0] — 2026-12-16

### Baru
- Gaya Ilustrasi kini mencakup widget Ringkasan lainnya.

## [4.1.9] — 2026-12-16

### Baru
- Pilihan Gaya widget di Preferensi: Bersih atau Ilustrasi.
- Delapan widget Ringkasan kini bisa tampil berwarna dengan gambar.

## [4.1.8] — 2026-12-16

### Baru
- Muncul pemberitahuan saat laporan PDF selesai diunduh.
- Tombol Pilih di hasil pencarian kini langsung terlihat.

### Dihapus
- Ekspor CSV dihapus dari menu unduh di Riwayat.
- Ekspor CSV dihapus dari hasil pencarian.

## [4.1.7] — 2026-12-16

### Baru
- Laporan PDF kini lebih rapi dengan pita judul dan tabel berwarna.
- Angka masuk berwarna hijau dan angka keluar merah di laporan PDF.
- Halaman lanjutan laporan PDF punya kop sendiri.

### Diperbaiki
- Baris investasi lewat wallet kini tampil benar di ringkasan laporan PDF.

## [4.1.6] — 2026-12-16

### Diperbaiki
- Widget bertumpuk kini berlapis, dengan tepi widget belakang terlihat.
- Saat digeser, widget depan mundur dan widget belakang maju.

## [4.1.5] — 2026-12-16

### Baru
- Widget Ringkasan kini punya ilustrasi kecil sesuai isinya.
- Widget bertumpuk menampilkan lapisan di pojok belakang kartu.

## [4.1.4] — 2026-12-16

### Baru
- Hutang piutang beserta pembayarannya kini ikut dicadangkan.
- Warna, desain, limit, dan kantong wallet kini ikut dicadangkan.

### Diperbaiki
- Jam transaksi dan ikon kategori tidak lagi hilang setelah dipulihkan.
- Frekuensi jadwal berulang, bunga investasi, dan kurs valas ikut dipulihkan.
- Pemulihan yang gagal di tengah jalan tidak lagi mengubah data.

## [4.1.3] — 2026-12-16

### Baru
- Impor transaksi kini bisa memilih beberapa berkas e-statement sekaligus.
- Berkas dibaca bergantian, dan tiap berkas diperiksa dan disimpan sendiri.
- Berkas yang tidak perlu bisa dilewati, dan ringkasan semua berkas tampil di akhir.

## [4.1.2] — 2026-12-16

### Baru
- Menu Data & Cadangan dirapikan: Cadangkan dan Pulihkan kini menanyakan Drive atau file.
- Penjelasan singkat ditambahkan di tiap pilihan supaya tidak tertukar dengan impor transaksi.

### Dihapus
- Ekspor CSV di menu Data & Cadangan dihapus; ekspor tetap ada di Riwayat.

## [4.1.1] — 2026-12-16

### Baru
- Pilihan Pengeluaran dan Pemasukan di impor transaksi kini berupa tab geser.

### Diperbaiki
- Tombol jam di impor transaksi tidak lagi menempel pada kolom tanggal.

## [4.1.0] — 2026-12-16

### Baru
- Impor transaksi kini membaca jam dari berkas dan jamnya bisa diubah sebelum disimpan.
- Jam transaksi bisa diisi saat mencatat banyak transaksi sekaligus dan saat memulihkan cadangan.

### Diperbaiki
- Transaksi dari hutang, piutang, dan pelunasannya kini menyimpan jam.

## [4.0.9] — 2026-12-16

### Baru
- Logo wallet tampil di pratinjau dan pilihan wallet saat memulihkan cadangan.

## [4.0.8] — 2026-12-16

### Baru
- Isi transaksi di pratinjau pemulihan cadangan kini bisa diubah sebelum dipulihkan.

## [4.0.7] — 2026-12-16

### Baru
- Pemulihan cadangan kini menampilkan isi data sebelum dikonfirmasi.

### Diperbaiki
- Ikon toast ekspor dan impor kini sesuai arah panahnya.

### Dihapus
- Pilihan urutan tanggal hari/bulan di pratinjau impor dihapus.

## [4.0.6] — 2026-12-16

### Baru
- Profil punya halaman Kebijakan privasi.
- Layar masuk menautkan Kebijakan privasi yang bisa dibuka tanpa login.

### Diperbaiki
- Penjelasan data mode tamu kini sesuai kenyataan.

## [4.0.5] — 2026-12-16

### Baru
- Tombol kamera di kolom cari kini berlatar lingkaran.
- Layar Pindai Struk memenuhi seluruh layar tanpa garis hitam di samping.
- Tombol galeri pindah ke layar kamera, senter ada di kanan atas.

### Dihapus
- Layar pilihan kamera atau galeri sebelum memindai struk.

## [4.0.4] — 2026-12-16

### Baru
- Lembar filter Wallet menampilkan logo tiap wallet.

### Diperbaiki
- Menggeser baris filter di Riwayat tidak lagi pindah menu.

## [4.0.3] — 2026-12-16

### Baru
- Riwayat punya tombol filter sendiri: Jenis, Kategori, Wallet, Tanggal, dan Nominal.
- Tiap tombol membuka lembar pendek yang hanya berisi pilihannya.
- Tombol filter yang aktif langsung menampilkan pilihanmu.
- Kategori punya kolom cari, ikon, dan jumlah transaksi.
- Tanggal punya pilihan cepat: bulan ini, 7 hari, dan 30 hari.
- Nominal punya pilihan cepat selain isian sendiri.
- Pilihan investasi sebagai arus kas pindah ke lembar Jenis.

### Dihapus
- Panel filter yang panjang dan baris chip filter aktif.

## [4.0.2] — 2026-12-16

### Baru
- Halaman Cari tampil lebih bersih, dengan kolom cari berbentuk pil.
- Filter jenis transaksi menjadi satu bilah yang rapi.
- Pencarian terakhir tampil sebagai daftar, bukan deretan chip.
- Total keluar dan masuk tampil besar di atas hasil.
- Ekspor CSV dan Pilih dipindah ke tombol titik tiga.
- Kata yang dicari disorot pada hasil.

## [4.0.1] — 2026-12-16

### Baru
- Mode atur Ringkasan punya satu bilah: Batal, Atur ulang, Tambah, Selesai.
- Tombol Batal mengembalikan susunan widget seperti sebelum diatur.
- Bilah atur dan tombol AI ikut kaca buram saat Dock kaca aktif.

### Dihapus
- Judul, petunjuk, dan tombol Selesai di atas mode atur.

## [4.0.0] — 2026-12-16

### Baru
- Setiap langkah Guide kini menyorot bagian yang dibahas.

### Diperbaiki
- Sorotan Guide pas pada tombol, menu, dan isian form.
- Kartu Guide tidak lagi keluar layar atau menutupi sorotan.
- Lapisan kotak di sudut kartu Guide dihilangkan.
- Gambar catat suara dirapikan, angka dan gelombang tidak bertabrakan.

## [3.9.9] — 2026-12-16

### Baru
- Panduan praktik kini menyorot menu dan tombol Tambah sebelum form terbuka.

### Diperbaiki
- Selesai atau melewati tur dari Pengaturan, daftar topik Guide terbuka lagi.

## [3.9.8] — 2026-12-16

### Baru
- Guide kini mengajarkan cara mengisi form transaksi, wallet, dan kategori.
- Ada panduan praktik membuat anggaran, tujuan tabungan, dan hutang.
- Panduan praktik hanya menyorot form dan tidak menyimpan apa pun.
- Topik Guide dikelompokkan jadi dasar, praktik langsung, dan lanjutan.

## [3.9.7] — 2026-12-15

### Baru
- Guide baru di Pengaturan: tur singkat untuk mengenal Avara.
- Enam topik panduan bergambar, bisa diulang kapan saja.
- Pengguna baru ditawari tur satu menit, hanya sekali.
- Topik yang sudah selesai ditandai centang.

## [3.9.6] — 2026-12-15

### Baru
- Notifikasi kini berona sesuai jenisnya, dengan ikon berwarna di kiri.
- Ikon notifikasi menyesuaikan kejadian, misalnya tempat sampah, awan, atau gembok.
- Centang notifikasi tergambar sendiri, galat bergetar, dan peringatan bergoyang.

## [3.9.5] — 2026-12-15

### Baru
- Tombol AI kini berwarna aksen lembut, tidak lagi berbalik gelap dan terang.

## [3.9.4] — 2026-12-15

### Diperbaiki
- Semua widget kecil di Ringkasan kini setinggi sama, termasuk saat ditumpuk.

## [3.9.3] — 2026-12-15

### Diperbaiki
- Tumpukan widget kecil di Ringkasan tidak lagi melebar dan menimpa kartu di sebelahnya.

### Dihapus
- Titik penanda di bawah widget bertumpuk, supaya Ringkasan lebih pendek.

## [3.9.2] — 2026-12-15

### Baru
- Widget seukuran di Ringkasan kini bisa ditumpuk sebanyak yang kamu mau.
- Tombol Tumpuk dengan ada di panel pengaturan tiap widget.
- Tumpukan bisa ditambah, dikurangi, atau dipisah kapan saja.

### Dihapus
- Saklar Tumpuk kartu seukuran.

## [3.9.1] — 2026-12-15

### Baru
- Penanda tempat muncul saat menyeret widget di Ringkasan.

### Diperbaiki
- Widget kini bisa dilepas di ruang kosong, tidak kembali ke tempat awal.

## [3.9.0] — 2026-12-15

### Baru
- Tombol Tambah widget dan Selesai kini ikut tampilan kaca dock.

## [3.8.9] — 2026-12-15

### Baru
- Mode pilih di Riwayat kini memakai header besar yang mengecil saat digulir.
- Jumlah dan total transaksi terpilih tampil di judul header.
- Tombol keluar dan Pilih semua kini ada di baris aksi header.

## [3.8.8] — 2026-12-15

### Baru
- Tombol kembali dan geser kembali kini keluar dari mode pilih di Riwayat.
- Dock kaca memakai blur dan transparan yang sudah pas.

### Dihapus
- Pengaturan tingkat blur dan transparan dock kaca.

## [3.8.7] — 2026-12-15

### Baru
- Bilah aksi di Riwayat (duplikat, kategori, hapus) kini ikut tampilan kaca dock.
- Tingkat blur dan transparan dock kaca bisa diatur di Pengaturan.
- Dock kaca kini lebih bening, tidak lagi terlihat solid.
- Layar pembuka punya satu koin tambahan agar tidak terlihat kosong.

## [3.8.6] — 2026-12-15

### Baru
- Memilih transaksi di Riwayat kini lebih rapi, dengan satu bilah aksi di bawah.
- Saat memilih, tampil jumlah dan total transaksi yang terpilih.

### Diperbaiki
- Tombol AI dan tambah tidak lagi menumpuk di atas bilah aksi saat memilih.
- Teks "Semua jenis" tidak lagi terpotong jadi dua baris.

## [3.8.5] — 2026-12-15

### Diperbaiki
- Gambar di layar pembuka kini lebih besar dan pas di tengah.

## [3.8.4] — 2026-12-15

### Baru
- Dividen, bunga cair, dan bagi hasil bisa dicatat di tiap investasi.
- Dividen yang dicatat menambah saldo wallet dan ikut hasil investasi.
- Deposito bisa menghitung bunga berjalan setiap hari.
- Pajak bunga deposito bisa diisi sendiri, nilai dan bunga tampil bersih.
- Transaksi bisa mencatat jumlah dalam mata uang asing beserta kursnya.

### Diperbaiki
- Bunga deposito yang sudah dicairkan tidak lagi dihitung dua kali di nilai.

## [3.8.3] — 2026-12-15

### Baru
- Transaksi yang sudah tersimpan kini bisa diubah saat offline.
- Transaksi yang sudah tersimpan kini bisa dihapus saat offline.
- Saat keluar akun, catatan yang belum terkirim bisa dikirim dulu.
- Catatan yang bentrok dengan perubahan di perangkat lain bisa ditimpa atau dibuang.

### Diperbaiki
- Mencatat, melunasi, mengubah, dan menghapus hutang kini tersimpan utuh atau tidak sama sekali.
- Hutang tidak lagi tersimpan setengah jadi bila internet putus di tengah proses.

## [3.8.2] — 2026-12-15

### Baru
- Transfer antar wallet kini bisa diberi biaya admin, tercatat sebagai pengeluaran.
- Anggaran bisa membawa sisa atau kelebihan ke siklus berikutnya.
- Peringatan muncul saat anggaran sebuah kategori mencapai 80% dan 100%.
- Notifikasi peringatan anggaran bisa dinyalakan dari halaman Anggaran.

### Diperbaiki
- Saldo wallet asal kini dicek bersama biaya admin sebelum transfer disimpan.

## [3.8.1] — 2026-12-15

### Baru
- Hutang dan piutang kini bisa punya cicilan bulanan dengan tanggal cicilan pertama.
- Cicilan hutang masuk perkiraan arus kas dan pengingat di Ringkasan.
- Bunga per bulan bisa diisi, dan sisa yang harus dibayar ikut naik.
- Pelunasan membayar bunga lebih dulu, lalu sisa pokok.
- Piutang yang sulit ditagih bisa ditandai tak tertagih tanpa dihapus.

### Diperbaiki
- Piutang tak tertagih tidak lagi dihitung di kekayaan bersih dan widget hutang.
- Perkiraan arus kas kini memakai sisa hutang beserta bunganya.

## [3.8.0] — 2026-12-15

### Baru
- Jadwal berulang kini bisa mingguan, dua mingguan, bulanan, kuartalan, atau tahunan.
- Gaji yang rutin masuk di riwayat ditawarkan jadi jadwal dengan satu ketukan.
- Perkiraan arus kas menyebut jelas bila pemasukan atau kebiasaan belanja belum terbaca.
- Total tagihan dan langganan per bulan ikut menghitung jadwal mingguan sampai tahunan.

### Diperbaiki
- Jadwal yang dijeda tidak lagi ikut dihitung di perkiraan arus kas.
- Dua jadwal dengan frekuensi berbeda tidak lagi dianggap langganan ganda.

## [3.7.9] — 2026-12-15

### Baru
- Wallet paylater kini bisa diisi tanggal jatuh tempo, tanggal cetak tagihan, dan limit.
- Tagihan paylater masuk perkiraan arus kas pada tanggal jatuh tempo.
- Muncul saran saat tagihan paylater jatuh tempo dalam tiga hari.
- Daftar tagihan paylater menampilkan jatuh tempo dan sisa limit.

### Diperbaiki
- Perkiraan arus kas tidak lagi terlalu longgar saat ada tagihan paylater.

## [3.7.8] — 2026-12-15

### Baru
- Jeda PIN salah kini makin lama: 30 detik, 2 menit, 10 menit, lalu 30 menit.
- Mengganti atau mematikan PIN di Pengaturan memakai batas percobaan yang sama.

### Diperbaiki
- Menutup lalu membuka aplikasi tidak lagi mengembalikan lima percobaan PIN.
- Layar kunci yang dibuka saat jeda masih berjalan langsung terkunci dengan sisa waktunya.

## [3.7.7] — 2026-12-15

### Baru
- Animasi kini punya tiga pilihan: Mati, Halus, dan Penuh.
- Halus mempercepat animasi tanpa menghapus gerak maupun suara.
- Mati hanya mematikan animasi; suara sistem tetap berbunyi.
- Blur di belakang lembar dan menu Catat hanya ada di Penuh.
- Di Halus dan Mati, latar kembali berupa layar semi gelap.

### Diperbaiki
- Suara pembuka kini tetap berbunyi saat animasi Mati atau Halus.

### Dihapus
- Pilihan animasi Sedang dihapus; pemakainya dipindah ke Halus.

## [3.7.6] — 2026-12-15

### Diperbaiki
- Insight di layar pembuka kini tampil langsung tanpa kotak di belakangnya.

## [3.7.5] — 2026-12-15

### Diperbaiki
- Lembar tambah anggaran, investasi, dan hutang kini menutup seluruh layar.
- Latar gelap di belakang lembar tidak lagi menutupi separuh layar saja.
- Catatan perubahan tidak lagi berkedip sesaat saat dibuka dari Pengaturan.

## [3.7.4] — 2026-12-15

### Baru
- Kartu di Beranda, Pengaturan, dan menu lain muncul berurutan saat dibuka.
- Kartu dan tombol sedikit terangkat saat ditunjuk dengan tetikus.
- Garis tab aktif bergeser halus saat tab diganti di halaman Investasi.

## [3.7.3] — 2026-12-15

### Baru
- Preferensi punya opsi dock kaca beku dengan latar transparan dan blur.
- Ikon di dock kaca tetap jelas terbaca di halaman mana pun.
- Opsi dock kaca redup saat Navigasi memakai gaya Klasik.

## [3.7.2] — 2026-12-15

### Baru
- Layar pembuka kini punya ilustrasi koin yang menumpuk dan tunas yang tumbuh.
- Layar pembuka menampilkan status memuat dan tanda centang saat data siap.
- Insight di layar pembuka kini tampil dalam kartu.

## [3.7.1] — 2026-12-15

### Diperbaiki
- Chip persentase di layar masuk kini terbaca jelas.
- Bintang dan koin di ilustrasi layar masuk tidak lagi terpotong.

## [3.7.0] — 2026-12-15

### Baru
- Layar masuk punya ilustrasi baru: kartu kekayaan, koin, dan tunas.
- Ilustrasi bergerak pelan dan mengikuti pilihan tingkat animasi.
- Latar layar masuk kini berwarna lembut sesuai warna aksen.

## [3.6.9] — 2026-12-15

### Baru
- Animasi dan Navigasi kini berupa baris yang membuka lembar pilihan.
- Pilihan Navigasi langsung berlaku dan lembarnya menutup sendiri.

### Dihapus
- Daftar pilihan dan tombol Terapkan di dalam baris Animasi dihapus.

## [3.6.8] — 2026-12-15

### Baru
- Preferensi ditata ulang jadi tiga kartu: tema, warna dan teks, lalu lainnya.
- Hitam AMOLED selalu terlihat dan redup saat mode Terang.
- Warna aksen kini punya ikon dan tampil rapi di bawah judulnya.
- Animasi, navigasi, dan suara digabung dalam satu kartu.

## [3.6.7] — 2026-12-15

### Baru
- Daftar tabungan bersama kini menampilkan bagianmu sebagai angka utama.
- Detail tabungan merangkum saldo, progres, dan anggota dalam satu kartu.
- Form setor dan tarik kini berpusat pada nominal besar dengan tombol nominal cepat.
- Roda jam di form setor dan tarik muncul saat tombol jam diketuk.
- Form buat tabungan dan gabung dengan kode dibuat lebih sederhana.
- Pengaturan tabungan bersama ditata ulang menjadi bagian yang lebih jelas.

## [3.6.6] — 2026-12-14

### Baru
- Riwayat lebih ringkas: jenis dan kategori ada di satu baris tombol.
- Jenis transaksi kini dipilih lewat lembar filter.
- Grafik masuk dan keluar kini berupa dua garis dengan skala nilai di kanan.
- Total masuk, keluar, dan selisih bulan terpilih tampil di atas grafik.
- Jenis statistik dan rentang grafik kini berupa tombol kecil di dalam kartu.

### Dihapus
- Kolom cari di Riwayat dihapus karena sama dengan pencarian global.
- Tombol kamera di Riwayat dihapus; scan struk tetap ada di tombol +.

## [3.6.5] — 2026-12-14

### Baru
- Beli, jual, dan ubah investasi kini memakai satu tampilan yang sama.
- Total beli atau jual tampil besar di atas dan langsung ikut berubah.
- Harga pasar bisa dipakai lewat satu ketukan pada tombol "Pakai harga ini".
- Tersedia tombol "Jual semua" dan "Setengah" untuk mengisi jumlah jual.
- Wallet, tanggal, jam, dan biaya kini berupa baris ringkas yang dibuka saat diketuk.
- Ringkasan uang masuk atau keluar dari wallet tampil di dekat tombol Simpan.

## [3.6.4] — 2026-12-14

### Baru
- Wallet paylater kini punya jenis sendiri dan dicatat sebagai tagihan, bukan saldo.
- Belanja lewat paylater tidak lagi memotong saldo uang yang kamu pegang.
- Membayar tagihan paylater dicatat sebagai transfer, jadi tidak terhitung dua kali.
- Total Kekayaan menampilkan tagihan paylater di barisnya sendiri.
- Wallet lama seperti SPayLater bisa diubah jenisnya lewat Opsi wallet.

## [3.6.3] — 2026-12-14

### Diperbaiki
- Tombol tutup di panel pencarian, rincian kekayaan, dan pengaturan kembali menutup panelnya.
- Perintah suara untuk membuka Pengaturan kini berjalan tanpa gagal.

## [3.6.2] — 2026-12-14

### Baru
- Pindah menu di bilah bawah kini diikuti pil yang meluncur ke menu tujuan.
- Ikon menu yang baru dipilih memantul kecil saat dibuka.

## [3.6.1] — 2026-12-14

### Baru
- Judul besar kini tampil di paling atas semua halaman, lalu mengecil saat digulir.
- Halaman pendek dan panjang kini memakai tampilan judul yang sama.

## [3.6.0] — 2026-12-14

### Baru
- Pindah menu kini lebih mulus, judul di atas tidak bergerak naik-turun.

### Diperbaiki
- Kembali dari submenu Rencana kini tetap di posisi gulir semula.
- Pindah menu lalu kembali kini mendarat di posisi gulir terakhir.

## [3.5.9] — 2026-12-14

### Baru
- Halaman Investasi kini jadi pintu masuk, ketuk jenis aset untuk membukanya.
- Hasil terealisasi di kartu portofolio bisa diketuk untuk melihat semua penjualan.

### Dihapus
- Daftar jenis aset yang bisa dibuka di tempat, beserta tombol kecilnya.

## [3.5.8] — 2026-12-14

### Baru
- Halaman tiap jenis aset kini lebih ringkas, nilai tampil tanpa kartu besar.
- Tab Dimiliki, Jelajahi, dan Riwayat menempel di atas saat digulir.
- Riwayat jual kini terbuka langsung di tab Riwayat.
- Tombol tambah aset kini jadi baris terakhir daftar.
- Setiap aset kini punya ubin kode di barisnya.

## [3.5.7] — 2026-12-14

### Baru
- Ringkasan Investasi kini muat satu layar, jenis aset terbuka di tempat.
- Bilah komposisi menunjukkan porsi tiap jenis aset sekilas.
- Tombol tambah investasi kini ada di kartu nilai portofolio.
- Aset yang perlu dicek kini ringkas dalam satu baris.

### Dihapus
- Grafik portofolio yang bisa digeser diganti grafik mini.

## [3.5.6] — 2026-12-14

### Baru
- Tombol tambah kini seragam di semua halaman, tanpa latar chip.

## [3.5.5] — 2026-12-14

### Baru
- Widget Ringkasan kini bergerak halus: cincin bernapas dan batang progres berkilau.

## [3.5.4] — 2026-12-14

### Baru
- Mode atur kini menampilkan widget asli dengan datamu, bukan daftar baris.
- Ketuk widget untuk mengubah ukuran, memindah, atau menyembunyikannya.
- Seret pegangan di atas widget untuk mengubah urutan.
- Tambah widget memperlihatkan tampilan aslinya sebelum dipasang.
- Tombol Tambah widget dan Selesai kini selalu ada di bawah layar.

### Dihapus
- Pratinjau gambar-gambaran dan daftar baris panjang di mode atur.

## [3.5.3] — 2026-12-14

### Baru
- Mode atur menampilkan pratinjau widget seperti daftar widget di HP.
- Widget tersembunyi dipilih dari gallery Tambahkan widget.
- Baris atur widget tidak lagi saling menimpa.

### Diperbaiki
- Tombol hapus dan pengaturan ukuran dipisah agar tidak bertumpuk.

## [3.5.2] — 2026-12-14

### Diperbaiki
- Modal Saran memakai kepala kecil dengan tombol tutup, bukan header besar.

## [3.5.1] — 2026-12-14

### Baru
- Tahan lama kartu Ringkasan untuk masuk mode atur tampilan.
- Di mode atur, seret seluruh kartu untuk mengubah urutan.
- Handle sudut kanan bawah mengubah ukuran Kecil atau Lebar.
- Tombol × di pojok kartu menghapus widget dari Ringkasan.

## [3.5.0] — 2026-12-14

### Diperbaiki
- Ketuk Saran kini membuka modal isi saran saja, bukan empat tab.
- Tab Anggaran, Berulang, dan Arus kas tidak lagi menampilkan tab Saran.

### Dihapus
- Halaman empat tab Anggaran–Berulang–Arus kas–Saran yang sempat muncul dari kartu Saran.

## [3.4.9] — 2026-12-14

### Baru
- Kartu Saran kini berwarna sesuai kondisi: hijau, kuning, atau merah.
- Kartu Saran punya ilustrasi status dan satu kalimat pendek.
- Kartu Saran menampilkan dua chip ringkas dan satu baris langkah.
- Halaman Saran menampilkan Masuk, Keluar, dan Sisa sebagai kotak kecil.
- Penjelasan AI di halaman Saran dipindah ke tombol Kenapa begini.

### Dihapus
- Kartu Aman sampai gajian di halaman Saran, karena sudah ada di bagian atas.

## [3.4.8] — 2026-12-14

### Baru
- Ringkasan punya widget Jatah harian: batas aman belanja per hari sampai gajian.
- Ringkasan punya widget Catat cepat berisi pengeluaran yang sering kamu ulang.
- Ketuk satu pilihan di Catat cepat untuk membuka form Catat yang sudah terisi.
- Ringkasan punya widget Rasio menabung, lengkap dengan naik atau turunnya dari siklus lalu.
- Ringkasan punya widget Langganan bulanan yang menjumlahkan semua tagihan berulang.
- Ringkasan punya widget Hari paling boros beserta rata-rata pengeluarannya.
- Kelima widget baru bisa diatur, disembunyikan, dan diubah ukurannya seperti widget lain.

## [3.4.7] — 2026-12-14

### Baru
- Halaman Saran kini memisahkan kesimpulan satu kalimat dan kotak Langkah hari ini.

### Diperbaiki
- Kesimpulan dari AI kini cukup satu kalimat pendek.
- Langkah hari ini selalu ada, bahkan saat AI sedang tidak tersedia.

## [3.4.6] — 2026-12-14

### Baru
- Kartu Saran kini punya lencana status dan dua bilah laju anggaran.
- Bilah laju membandingkan anggaran terpakai dengan siklus yang sudah berjalan.

### Diperbaiki
- Kalimat di kartu Saran dipersingkat dan tidak lagi berlapis-lapis.
- Penjelasan panjang dari AI kini hanya tampil di halaman Saran.
- Narasi AI di halaman Saran dibatasi satu sampai dua kalimat.

## [3.4.5] — 2026-12-14

### Baru
- Widget Tagihan mendatang menampilkan tiga tagihan terdekat dalam dua minggu.
- Widget Kategori teratas menunjukkan tiga kategori pengeluaran terbesar bulan ini.
- Widget Pengeluaran bulan ini membandingkan dengan bulan lalu pada tanggal yang sama.
- Widget Minggu ini menampilkan pengeluaran harian dari Senin sampai Minggu.
- Widget Investasi menampilkan nilai portofolio dan perubahannya hari ini.
- Widget Rajin mencatat menghitung hari berturut-turut kamu mencatat transaksi.
- Semua widget baru bisa diurutkan, disembunyikan, dan diubah ukurannya di Atur tampilan.

## [3.4.4] — 2026-12-14

### Baru
- Saran kini punya kartu sendiri berwarna kuning dengan ikon lampu.
- Kartu Saran bisa dibuat Kecil atau Lebar di Atur tampilan.
- Kartu Siklus ini kini khusus menampilkan arus kas, tanpa tab.

### Diperbaiki
- Kartu Hutang & piutang kini sama tinggi dengan kartu Anggaran.

## [3.4.3] — 2026-12-14

### Baru
- Batang pengeluaran harian tumbuh dari bawah saat kartu Siklus ini muncul.
- Cincin Anggaran dan pengukur Tujuan terisi perlahan saat kartu muncul.
- Gerak ini mati otomatis bila animasi dikurangi atau dimatikan.

## [3.4.2] — 2026-12-14

### Baru
- Atur tampilan kini bergaya sama dengan kartu Ringkasan yang baru.
- Kartu Kecil di Atur tampilan menunjukkan pasangan yang tampil sebaris dengannya.
- Pengaturan Tumpuk kartu menyebut kartu mana yang akan ditumpuk.

### Diperbaiki
- Sakelar Tumpuk kartu nonaktif bila belum ada dua kartu berukuran sama.

## [3.4.1] — 2026-12-14

### Diperbaiki
- Teks di kartu Ringkasan kini lebih jelas di mode gelap dan semua warna aksen.
- Kartu Total Kekayaan berwarna kuning lebih mudah dibaca.
- Lintasan cincin Anggaran dan pengukur Tujuan tetap terlihat di mode gelap.

## [3.4.0] — 2026-12-14

### Baru
- Transaksi terbaru memakai ikon bulat berwarna dan baris yang lebih lega.
- Tagihan jatuh tempo dan catatan yang belum terkirim tampil sebagai pita kuning lembut.
- Tombol Catat, Lewati, dan Lunasi di pita kuning lebih jelas dan mudah ditekan.

## [3.3.9] — 2026-12-14

### Baru
- Kartu Hutang & piutang kini menampilkan dua angka dan bilah perbandingan.
- Kartu Tujuan tabungan memakai pengukur setengah lingkaran dan tombol sisihkan cepat.
- Tujuan yang tampil di Ringkasan bisa dipilih di Atur tampilan.
- Kartu Tabungan bersama menampilkan bagianmu dengan bilah perbandingan.
- Anggaran dan Hutang kini sebaris, begitu juga Tujuan dan Tabungan bersama.
- Kartu Hutang, Tujuan, dan Tabungan bersama bisa diubah jadi Kecil atau Lebar.

## [3.3.8] — 2026-12-13

### Baru
- Kartu Siklus ini kini menampilkan sisa uang siklus dan pengeluaran harian.
- Kartu Siklus ini punya kotak Masuk dan Keluar yang lebih jelas.
- Kartu Anggaran berwarna lembut dengan cincin yang lebih tebal.
- Kartu Total Kekayaan berwarna penuh dan menunjukkan perubahan bulan ini.
- Grafik kekayaan lebih halus, dengan saldo, investasi, dan tabungan bersama di bawahnya.

### Dihapus
- Grafik kekayaan tidak lagi bisa digeser untuk melihat hari lain.
- Rincian per sumber dan kekayaan bersih tidak lagi tampil di kartu.

## [3.3.7] — 2026-12-13

### Baru
- Kartu Ringkasan yang berukuran sama kini bisa ditumpuk jadi satu kartu yang digeser.

## [3.3.6] — 2026-12-13

### Baru
- Angka jumlah di form hutang kini besar dan mudah dibaca.
- Pilihan hutang atau piutang lebih ringkas dan tidak memakan tempat.

## [3.3.5] — 2026-12-13

### Baru
- Catat, ubah, dan lunasi hutang kini tampil sebagai jendela kecil.
- Form hutang lebih ringkas, dengan pilihan cepat untuk jatuh tempo.
- Memilih wallet kini terjadi di jendela yang sama.

## [3.3.4] — 2026-12-13

### Baru
- Menu Hutang lebih bersih: filter di atas daftar dihapus.
- Ringkasan hutang dan piutang digabung jadi satu kartu dengan bilah perbandingan.
- Hutang yang sudah lunas dilipat di bagian bawah daftar.
- Hutang yang lewat jatuh tempo muncul paling atas dengan keterangan merah.
- Tombol catat hutang atau piutang pindah ke atas daftar.

## [3.3.3] — 2026-12-13

### Baru
- Animasi setiap komponen sekarang lebih konsisten

## [3.3.2] — 2026-12-13

### Baru
- Jendela, daftar lipat, dan saran pencarian kini muncul dan menutup dengan gerakan halus.
- Kategori bawaan, kantong wallet, dan rincian aset terbuka dan tertutup tanpa melompat.
- Kalender dan pemilih tanggal gajian menutup dengan lembut setelah tanggal dipilih.
- Bagian lipat lain ikut halus: tips struk, catatan berkas impor, warna aksen, dan cara menghitung arus kas.

## [3.3.1] — 2026-12-13

### Baru
- Daftar kategori kini satu halaman, Pengeluaran dan Pemasukan tampil bersama.
- Kategori bawaan terbuka ke bawah tanpa pindah halaman.
- Tombol Tambah kategori ada di tiap bagian.

### Diperbaiki
- Semua kategori bawaan kini punya ikon, tidak lagi berupa huruf.

### Dihapus
- Pilihan Pengeluaran dan Pemasukan di atas daftar kategori.

## [3.3.0] — 2026-12-13

### Baru
- Tambah dana dan Tarik dana kini terbuka sebagai jendela dari bawah, bukan halaman baru.
- Tambah dana dan Tarik dana jadi satu jendela dengan dua tab di dalamnya.
- Pilihan wallet di Tambah dan Tarik dana kini menampilkan logo wallet.
- Jumlah dana tampil besar di tengah, dengan pintasan Semua dan Sisa target.

### Diperbaiki
- Tab Anggaran dan Tabungan tidak lagi tertinggal di atas form dana.

## [3.2.9] — 2026-12-13

### Baru
- Buat tujuan dan Ubah tujuan kini terbuka sebagai jendela dari bawah, bukan halaman baru.
- Form tujuan lebih bersih: ikon besar di tengah, ikon dan warna dibuka lewat satu ketukan.
- Tombol Simpan di form tujuan selalu terlihat di dasar jendela.

### Diperbaiki
- Tab Anggaran dan Tabungan tidak lagi muncul di atas form Tambah atau Tarik dana.

## [3.2.8] — 2026-12-13

### Baru
- Daftar Transaksi berulang lebih bersih: tanggal jatuh tempo tampil sebagai blok di kiri.
- Ringkasan masuk dan keluar per bulan kini satu baris di atas daftar.
- Form jadwal berulang: nominal besar di tengah, ikon baris polos dan lebih tenang.
- Catat otomatis kini berupa sakelar satu baris, bukan dua kartu pilihan.
- Jadwal berulang bisa dijeda atau diaktifkan lewat sakelar Aktif di form Edit.

### Dihapus
- Sakelar jeda di setiap baris daftar Transaksi berulang di HP.
- Kartu Berikutnya di daftar Transaksi berulang di HP.

## [3.2.7] — 2026-12-13

### Baru
- Semua kategori di Anggaran kini terbuka sebagai jendela, bukan halaman baru.
- Kolom cari muncul di Semua kategori bila kategorinya banyak.
- Form jadwal berulang lebih ringkas, pilihan jenis ada di kartu nominal.
- Nominal di form jadwal berulang berwarna merah atau hijau sesuai jenisnya.
- Ikon di form jadwal berulang dibuat lebih kecil dan rapi.

### Dihapus
- Tombol tambah di Semua kategori, karena Tambah sudah ada di halaman Anggaran.

## [3.2.6] — 2026-12-13

### Baru
- Hutang dan piutang kini punya tab sendiri di menu Kekayaan.
- Halaman Anggaran menampilkan perkiraan akhir siklus dan satu saran teratas.

### Diperbaiki
- Membuka menu Rencana tidak lagi memunculkan jendela Transaksi berulang yang tak bisa ditutup.

### Dihapus
- Baris Hutang & piutang di Pengaturan HP, karena sudah pindah ke Kekayaan.
- Ubin Arus kas dan Saran di bagian Lainnya menu Rencana.

## [3.2.5] — 2026-12-13

### Baru
- Transaksi berulang kini terbuka sebagai jendela di atas halaman Rencana.
- Tambah dan ubah jadwal berulang tampil di jendela yang sama.
- Jadwal berulang diurut dari yang paling dekat jatuh tempo.
- Pilihan cara mencatat jadi dua kartu berdampingan.

## [3.2.4] — 2026-12-13

### Baru
- Tombol Tambah di halaman Anggaran untuk membuat anggaran baru langsung.

## [3.2.3] — 2026-12-13

### Diperbaiki
- Gradasi logo Avara kembali gelap di kanan bawah dan makin terang ke atas.

## [3.2.2] — 2026-12-13

### Baru
- Kartu wallet punya tiga desain baru: Blu, Pita, dan Kaca.
- Logo Avara kini ikut warna aksen yang dipilih di pengaturan.
- Bintang tombol AI memakai warna aksen tua dan muda.

### Diperbaiki
- Tulisan panjang di kartu wallet dan grafiknya tidak keluar dari kartu.

## [3.2.1] — 2026-12-13

### Baru
- Kartu wallet punya lima desain yang bisa dipilih di opsi wallet.
- Sisi grafik kartu memakai desain yang sama dengan sisi depan.

### Diperbaiki
- Kartu di belakang tetap terlihat saat kartu depan dibalik.

## [3.2.0] — 2026-12-13

### Baru
- Bintang tombol AI bergradasi dua biru yang bergerak tak beraturan.
- Ikon AI di pil asisten muncul dengan animasi, bukan mendadak.

### Diperbaiki
- Judul menu kini sama dengan judul halaman yang dibuka.
- Lepas tombol AI tanpa bicara kini langsung menutup pil.

## [3.1.9] — 2026-12-13

### Baru
- Form Tambah anggaran lebih rapi, kategori tampil sebagai ubin berikon.
- Kategori yang banyak bisa dicari lewat ubin "Semua".
- Tombol "Pas terpakai" mengisi batas sama dengan pemakaian siklus ini.

## [3.1.8] — 2026-12-13

### Diperbaiki
- Mengetuk kartu wallet kembali memutar kartu seperti dibalik, bukan memudar.

## [3.1.7] — 2026-12-13

### Baru
- Latar gelap di belakang lembar dan dialog kini lebih tipis.
- Foto yang dibuka juga punya latar buram.

## [3.1.6] — 2026-12-13

### Baru
- Latar di belakang menu catat, lembar, dan dialog kini sedikit buram.

## [3.1.5] — 2026-12-13

### Diperbaiki
- Mengetuk kartu wallet tidak lagi memunculkan garis vertikal di tengah layar.
- Saat lembar terbuka, geser kiri atau kanan di latar tidak lagi pindah menu.

## [3.1.4] — 2026-12-13

### Diperbaiki
- Kartu wallet tidak lagi menutupi menu profil dan tombol Catat.
- Saat "Tampilkan semua" terbuka, latar kini gelap dan tidak bisa digulir.

## [3.1.3] — 2026-12-13

### Baru
- Tombol "Tampilkan semua" di bawah kartu wallet, muncul bila wallet lebih dari tiga.
- Semua wallet tampil sebagai kartu kecil berjajar dalam satu layar.
- Ketuk kartu kecil untuk membawanya ke depan tumpukan kartu.

## [3.1.2] — 2026-12-12

### Baru
- Warna kartu wallet bisa diganti lewat Opsi wallet, atau dibiarkan otomatis mengikuti merek.
- Impor e-statement mengisi 4 digit terakhir wallet bila tercantum di statement dan isiannya masih kosong.

## [3.1.1] — 2026-12-12

### Baru
- Kartu wallet kini bergaya kartu debit: ada chip, label DEBIT, dan 4 digit terakhir untuk wallet bank.
- Kartu e-wallet dan tunai punya gaya sendiri, dan warnanya mengikuti merek wallet.

### Diperbaiki
- Saldo di kartu wallet dan grafiknya kini ikut tersamar saat angka disembunyikan.

## [3.1.0] — 2026-12-12

### Baru
- Wallet bank dan e-wallet bisa diberi 4 digit terakhir lewat Opsi wallet.
- Tambah wallet punya isian 4 digit terakhir yang boleh dikosongkan.

## [3.0.9] — 2026-12-12

### Baru
- Tumpukan kartu wallet kini mengintip ke atas, bukan ke bawah.
- Kartu wallet berpindah depan dan belakang dengan gerak yang mengalir dan selalu terlihat.

### Diperbaiki
- Menggeser kartu wallet tidak lagi ikut menggulir halaman atau pindah menu.

### Dihapus
- Total kekayaan di atas wallet, karena sudah ada di Beranda.

## [3.0.8] — 2026-12-12

### Baru
- Kartu wallet bergerak lebih hidup: terbang keluar, menyelip ke belakang, dan masuk dengan pegas.

### Dihapus
- Titik penanda jumlah wallet di bawah kartu.

## [3.0.7] — 2026-12-12

### Diperbaiki
- Rincian di bawah kartu wallet tidak lagi berkedip saat kartu digeser.

## [3.0.6] — 2026-12-12

### Baru
- Kartu wallet kini digeser ke kiri atau kanan, supaya tidak ikut menggulir halaman.
- Kartu wallet menampilkan nama wallet, misalnya BCA atau GOPAY, bukan sekadar jenisnya.
- Ikon menu Rencana kini berbentuk bohlam.

## [3.0.5] — 2026-12-12

### Baru
- Wallet di Kekayaan kini berupa tumpukan kartu yang digeser ke atas atau bawah.
- Ketuk kartu wallet untuk membaliknya dan melihat grafik saldo 30 hari.
- Di bawah kartu ada aksi cepat, masuk dan keluar bulan ini, kantong, dan transaksi terakhir.
- Kekayaan kini punya tab Wallet dan Kategori.

### Dihapus
- Tab Hutang di Kekayaan, hutang dan piutang sementara dibuka dari Profil.

## [3.0.4] — 2026-12-12

### Baru
- Investasi kini punya tombol sendiri di menu bawah, jadi ada lima menu.

### Diperbaiki
- Menu bawah mode Dock lebih ramping dan mode Material 3 lebih lega.
- Ikon Rencana kini bergaris saat tidak dipilih dan berisi saat dipilih.

### Dihapus
- Bagian Investasi di dalam Kekayaan, karena sudah punya menu sendiri.

## [3.0.3] — 2026-12-12

### Baru
- Kartu wallet di Kekayaan lebih besar dan berhenti tepat di tengah layar.

### Diperbaiki
- Tombol tambah wallet dan hutang kini berupa tautan kecil, bukan tombol bulat.

## [3.0.2] — 2026-12-12

### Baru
- Wallet di Kekayaan kini berupa kartu yang bisa digeser ke samping.
- Total kekayaan tampil lebih lega, lengkap dengan selisih dari hari sebelumnya.
- Hutang dan piutang kini menampilkan kemajuan pelunasan serta selisihnya.

## [3.0.1] — 2026-12-12

### Diperbaiki
- Kartu dan daftar di Semua kategori, Transaksi berulang, Arus kas, dan Saran lebih rapi.
- Peringatan anggaran hampir penuh kini tampil sebagai pita berwarna.

## [3.0.0] — 2026-12-12

### Diperbaiki
- Ikon Rencana dan Kekayaan kini bergaris biasa, berisi saat dipilih.
- Menu bawah kini hanya menampilkan ikon tanpa judul.

## [2.9.9] — 2026-12-12

### Baru
- Kartu anggaran di Ringkasan kini menampilkan sisa anggaran.
- Judul header mengikuti submenu yang dibuka, misalnya Arus kas.

### Diperbaiki
- Bilah progres kini tampil lurus di semua halaman.

## [2.9.8] — 2026-12-12

### Baru
- Daftar anggaran terpakai kini menampilkan persen, progres, dan sisa.
- Ringkasan punya kartu kotak berisi cincin pemakaian anggaran.

### Dihapus
- Tab Anggaran di kartu Siklus ini, diganti kartu cincin tersendiri.

## [2.9.7] — 2026-12-12

### Baru
- Menu Rencana kini berkartu: cincin sisa bulan ini, kotak terpakai dan batas anggaran.
- Kategori yang perlu perhatian tampil dengan ikon dan keterangan sisa atau kelebihannya.
- Tujuan tabungan tampil dengan ikon, persen, progres berwarna, dan sisa hari.
- Tagihan berulang, arus kas, dan saran kini berupa tiga kotak di Lainnya.

### Diperbaiki
- Isi menu Rencana dan Kekayaan kini berjarak seperti Ringkasan, tidak ikut pudar di bawah header.

## [2.9.6] — 2026-12-12

### Baru
- Menu Rencana kini ringkas: satu angka sisa bulan ini, lalu tiga kategori yang perlu dilihat.
- Tab Tabungan menampilkan total terkumpul dan tiga tujuan dengan progresnya.
- Tagihan berulang, arus kas, saran, dan tabungan bersama pindah ke bagian Lainnya.
- Lihat semua kategori dan tujuan membuka daftar lengkap dengan tombol kembali.

## [2.9.5] — 2026-12-12

### Baru
- Gaya Klasik kini memakai menu yang sama dengan Dock: Ringkasan, Riwayat, Rencana, Kekayaan.
- Di gaya Klasik, foto profil kini di kanan atas dan membuka Pengaturan.
- Menu Rencana dan Kekayaan kini tampil langsung juga di gaya Klasik.

### Diperbaiki
- Pilihan Dock atau Klasik kini hanya mengubah bentuk bilah, bukan isi menunya.

### Dihapus
- Tombol Pengaturan dan menu Investasi terpisah di bilah gaya Klasik.

## [2.9.4] — 2026-12-12

### Baru
- Menu Rencana kini menampilkan anggaran, arus kas, dan tabungan langsung di halamannya.
- Menu Kekayaan kini menampilkan wallet, kategori, investasi, serta hutang dan piutang langsung.
- Pindah menu saat formulir masih terbuka kini menutup formulirnya dulu, jadi tombol kembali tetap benar.

### Dihapus
- Baris anggaran, tabungan, wallet, serta hutang dan piutang di Pengaturan, bila memakai Dock.

## [2.9.3] — 2026-12-12

### Baru
- Di Preferensi, pilih gaya navigasi: Dock atau Klasik (Material 3).
- Dock berupa bilah melayang dengan empat menu: Ringkasan, Riwayat, Rencana, Kekayaan.
- Menu Rencana mengumpulkan anggaran, arus kas, dan tabungan dalam satu ketukan.
- Menu Kekayaan mengumpulkan total kekayaan, wallet, investasi, serta hutang dan piutang.
- Di Dock, foto profil pindah ke kanan atas dan membuka Pengaturan.

## [2.9.2] — 2026-12-11

### Diperbaiki
- Kelompok kantong lama kini otomatis punya wallet utama.

### Dihapus
- Pilihan memilih wallet utama untuk kelompok lama, karena sudah otomatis.

## [2.9.1] — 2026-12-11

### Baru
- Setiap wallet, termasuk dompet tunai, bisa diberi kantong sendiri.
- Saat membuat kantong, sebagian saldo wallet utama bisa langsung dipindahkan.
- Kantong bisa diganti nama, dilepas dari induknya, atau diarsipkan.
- Sisa saldo kantong yang diarsipkan ditawarkan pindah ke wallet induknya.
- Wallet yang masih punya kantong tidak bisa diarsipkan atau dihapus.
- Wallet biasa bisa dijadikan kantong dari wallet lain.
- Wallet baru bisa langsung ditambahkan sebagai kantong wallet lain.
- Kelompok kantong lama bisa memilih wallet utamanya.

## [2.9.0] — 2026-12-11

### Baru
- Rincian Total Saldo menampilkan wallet berkantong dalam satu baris yang bisa dibuka.
- Daftar wallet di dashboard menampilkan wallet berkantong dengan total gabungan.
- Nama kantong tampil lengkap, seperti "BCA · Liburan", di hutang, tujuan, dan investasi.
- Pilihan wallet di semua form mengurutkan kantong tepat di bawah wallet utamanya.

## [2.8.9] — 2026-12-11

### Baru
- Pemilih wallet mengelompokkan kantong di bawah wallet utamanya.
- Riwayat dan detail transaksi menampilkan kantong sebagai "BCA · Liburan".
- Transfer antar kantong satu wallet tampil sebagai "Pindah kantong".
- Wallet berkantong di Total Kekayaan bisa dibuka untuk melihat tiap kantong.

### Diperbaiki
- Keterangan di bawah Kekayaan bersih kini tampil rapi, tidak lagi berupa kode.

## [2.8.8] — 2026-12-11

### Diperbaiki
- Pembaruan kantong wallet kini bisa dipasang di semua database.

## [2.8.7] — 2026-12-11

### Baru
- Kantong kini menempel pada wallet utamanya, termasuk dompet tunai.
- Daftar wallet menampilkan wallet utama dan kantongnya dalam satu kelompok.
- Impor statement berkantong langsung mengelompokkan kantong di bawah rekening utama.

## [2.8.6] — 2026-12-11

### Baru
- Kantong satu bank, seperti kantong Krom, tampil dalam satu kartu dengan total gabungan.
- Total Kekayaan menampilkan kantong satu bank sebagai satu baris.
- Kantong satu bank berdampingan di daftar pilihan wallet saat transfer.
- Impor statement Krom otomatis menaruh tiap kantong di bawah nama banknya.

## [2.8.5] — 2026-12-11

### Baru
- Impor statement Krom memisahkan tiap kantong menjadi wallet sendiri.
- Pemindahan saldo antar kantong dicatat sebagai satu transfer, bukan pemasukan dan pengeluaran.
- Saldo awal tiap kantong diisi otomatis dari statement.

### Diperbaiki
- Impor ulang statement berkantong tidak lagi membuat transfer ganda.

## [2.8.4] — 2026-12-11

### Baru
- Impor transaksi kini menampilkan pemberitahuan saat berhasil.

### Diperbaiki
- Tombol Selesai di akhir impor tetap di dasar layar saat digulir.

## [2.8.3] — 2026-12-11

### Baru
- Layar membaca berkas, menyimpan, dan impor selesai tampil dengan gaya yang sama dengan layar periksa.
- Tiga langkah impor kini terlihat di setiap layar, dari berkas sampai selesai.
- Layar selesai merinci pemasukan, pengeluaran, transfer, dan perubahan saldo wallet.

## [2.8.2] — 2026-12-11

### Baru
- Halaman Impor transaksi tampil lebih bersih, hanya memuat kartu pilih berkas.
- Mengetuk transaksi kini membuka lembar dari bawah, tidak lagi melebar di daftar.
- Kategori dan wallet di lembar ubah transaksi kini tampil dengan ikonnya.
- Ganti wallet tujuan kini lewat daftar berlogo, termasuk membuat wallet baru.
- Tombol Simpan impor kini menempel di dasar layar saat daftar digulir.
- Pilihan cara mencocokkan saldo kini lebih ringkas.

## [2.8.1] — 2026-12-11

### Baru
- Menu Impor, ekspor & cadangan kini bernama Data & Cadangan.

### Diperbaiki
- Kembali dari Impor transaksi kini mendarat di menu Data & Cadangan.

## [2.8.0] — 2026-12-11

### Baru
- Menu impor, ekspor, dan cadangan ditata ulang menjadi tiga kelompok.
- Daftar cadangan Google Drive kini dibuka dari halaman sendiri, tidak langsung tampil.
- Pemulihan data kini memakai lembar bawah dengan ringkasan isi cadangan.

### Diperbaiki
- Ikon impor dan ekspor tidak lagi tertukar.

## [2.7.9] — 2026-12-11

### Baru
- E-statement dari bank yang belum dikenal kini bisa dibaca Avara AI.
- Hasil bacaan Avara AI dicocokkan dulu dengan saldo dan ringkasan bank.
- Susunan bank yang berhasil dibaca diingat, impor berikutnya tanpa AI.

## [2.7.8] — 2026-12-11

### Diperbaiki
- E-statement PDF dari blu by BCA Digital kini bisa diimpor.
- Setoran tanpa tanda minus di e-statement kini tercatat sebagai pemasukan.
- Wallet hasil impor tidak lagi tertebak dari nama merchant di daftar transaksi.

## [2.7.7] — 2026-12-11

### Baru
- Notifikasi pendek kini lebih ringkas, lebarnya mengikuti panjang teksnya.

### Diperbaiki
- Notifikasi yang digeser ke atas kini menutup dengan animasi tetes yang sama.

## [2.7.6] — 2026-12-11

### Diperbaiki
- Scan struk lewat Avara AI tidak lagi gagal karena model terlalu lama berpikir.

## [2.7.5] — 2026-12-11

### Baru
- Layar membaca struk dirombak, dengan garis pindai dan tiga tahap yang jelas.
- Hasil scan kini menonjolkan total, pedagang, tanggal, kategori, dan cara bayar.
- Foto struk asli tampil kecil di hasil, ketuk untuk memperbesarnya.
- Daftar angka lain yang terbaca dilipat, dan terbuka sendiri bila total gagal terbaca.

### Diperbaiki
- Avara AI kini lebih cepat memahami catatan dan merapikan impor e-statement.

## [2.7.4] — 2026-12-11

### Diperbaiki
- Angka nol yang salah baca di nota termal dipulihkan lewat total dan kembalian.
- Avara AI tetap bisa membaca bila model menaruh jawabannya di tempat tak biasa.

## [2.7.3] — 2026-12-11

### Diperbaiki
- Nota dengan angka nol bergaris, seperti struk apotek, kini terbaca benar di HP.
- Bila Avara AI gagal membaca struk, alasannya kini tampil di layar hasil.
- Avara AI lebih tahan terhadap jawaban model yang tidak rapi.

## [2.7.2] — 2026-12-11

### Diperbaiki
- Nota yang dipegang tangan tidak lagi terpotong sampai nominalnya hilang.
- Avara AI kini membaca foto utuh, jadi sisi struk tidak ikut terbuang.

## [2.7.1] — 2026-12-11

### Baru
- Avara AI menyala: foto struk kini dibaca langsung oleh AI, hasilnya lebih akurat.
- Bila Avara AI offline atau gagal, struk otomatis dibaca di HP.

### Diperbaiki
- Keterangan scan struk kini jujur: foto dikirim hanya saat Avara AI menyala.

## [2.7.0] — 2026-12-10

### Diperbaiki
- Foto struk dari HP tidak lagi sering ditolak sebagai kurang tajam.
- Total belanja dipilih, bukan nominal "Bayar" yang sudah termasuk kembalian.

## [2.6.9] — 2026-12-10

### Baru
- Scan struk punya dua jalur jelas: baca lokal, atau Avara AI penuh.
- Bila Avara AI menyala, struk diproses Avara AI untuk keakuratan tinggi.

### Dihapus
- Janji bahwa foto struk tidak pernah meninggalkan perangkat.

## [2.6.8] — 2026-12-10

### Baru
- Panel Saran dan kartu Ringkasan kini memberi vonis: boros, perlu dijaga, atau sehat.
- Saran ditulis Avara AI seperti teman yang paham angka, bukan daftar peringatan.

## [2.6.7] — 2026-12-10

### Diperbaiki
- "Wallet mana yang saldonya paling banyak" kini dijawab dengan wallet dan nominalnya.
- Pertanyaan keuangan yang tidak cocok pola lama dijawab dari data, bukan "tidak ketemu".
- Bila Avara AI balik bertanya, jawaban dicoba dulu dari data di HP sebelum menyerah.

## [2.6.6] — 2026-12-10

### Diperbaiki
- Pertanyaan dengan nama bulan, seperti "transaksi terakhir di bulan November", kini dijawab.
- Bila Avara belum paham periodenya, jawaban tetap tampil memakai semua waktu dan diberi catatan.

## [2.6.5] — 2026-12-10

### Baru
- Avara AI kini memahami pertanyaan spontan, termasuk lanjutan seperti "itu beneran terbesar?".
- Avara AI mengingat beberapa pertanyaan terakhir, jadi "yang kedua?" dan "kalau di BCA?" nyambung.
- Satu pertanyaan bisa meminta beberapa transaksi, seperti tiga terbesar atau pengeluaran per kategori.

### Diperbaiki
- Kata percakapan seperti "beneran" tidak lagi dianggap nama transaksi, jadi hasil tidak kosong.

## [2.6.4] — 2026-12-10

### Baru
- Kartu jawaban suara menampilkan apa yang didengar dan bagaimana Avara memahaminya.
- Nama wallet yang salah dengar, seperti "bisi" untuk BCA, kini ditawarkan sebagai pilihan.
- Kata yang salah dengar bisa kamu betulkan dengan satu ketukan, dan Avara mengingatnya.
- Bila tidak ada hasil, Avara menawarkan kata mirip atau "Semua waktu".

### Diperbaiki
- Salah ucap kecil pada kata perintah, seperti "transaksih", kini dipahami.

## [2.6.3] — 2026-12-10

### Diperbaiki
- Pertanyaan suara seperti "transaksiku bulan kemarin" kini dijawab, bukan "tidak ada transaksi".
- Kata "ke" yang salah terdengar sebelum "bulan lalu" tidak lagi merusak pencarian.

## [2.6.2] — 2026-12-10

### Baru
- Layar impor kini satu halaman: wallet, cara saldo, dan daftar transaksi.
- Tiga cara mencocokkan saldo jadi tombol, dan saldo setelah impor langsung berubah.
- Transaksi impor dikelompokkan per tanggal dengan ikon kategori dan label status.
- Form ubah baris impor lebih rapi, dengan pilihan jenis dan kategori lewat tombol.

### Dihapus
- Langkah "Cocokkan saldo" yang terpisah tidak ada lagi.

## [2.6.1] — 2026-12-10

### Baru
- Layar membaca berkas kini menampilkan langkah, jumlah baris, dan bank yang dikenali.
- Baris hasil impor bisa langsung diperiksa sambil Avara AI merapikan keterangan.
- Merapikan dengan Avara AI bisa dilewati kapan saja.

### Diperbaiki
- Keterangan yang sudah kamu ubah tidak ditimpa hasil Avara AI.

## [2.6.0] — 2026-12-10

### Diperbaiki
- Impor e-statement ke wallet bersaldo 0 tidak lagi gagal "saldo tidak mencukupi".
- Impor kini tersimpan utuh atau tidak sama sekali, tidak berhenti di tengah.
- Pilihan "jangan ubah saldo" saat impor boleh membuat saldo wallet minus.

## [2.5.9] — 2026-12-10

### Baru
- Impor e-statement mengenali bank atau e-wallet dari berkas dan menyiapkan wallet-nya.
- Wallet baru bisa dibuat langsung dari daftar wallet di layar impor.
- Wallet baru dengan saldo 0 kini bisa langsung dipakai untuk impor.
- Avara AI merapikan keterangan transaksi dan mengisi kategori yang masih kosong.
- Keterangan asli dari bank bisa dikembalikan dengan satu ketukan.

### Diperbaiki
- Mengganti wallet tujuan saat impor kini memindahkan semua baris yang belum punya wallet.

## [2.5.8] - 2026-12-10

### Diperbaiki
- Asisten suara lebih paham ucapan sehari-hari dan perintah tanpa nominal.
- Lebih banyak kata belanja, top up, dan transfer dikenali tanpa AI.

## [2.5.7] - 2026-12-10

### Diperbaiki
- Scan struk kini mengenali diskon per barang dan voucher.
- Rincian belanja grosir (banyak pcs + harga satuan) lebih akurat.

## [2.5.6] - 2026-12-10

### Diperbaiki
- Avara AI kini memakai model yang lebih baik memahami struk dan ucapan.

## [2.5.5] — 2026-12-10

### Baru
- Scan struk kini membaca jam transaksi dan mengisinya ke form.
- Scan struk kini menampilkan alamat toko dan nomor struk.
- Rincian belanja kini menampilkan jumlah pcs dan harga satuan tiap barang.
- Rincian barang tetap terbaca walau Avara AI sedang mati.

### Diperbaiki
- Tombol Riwayat di halaman Investasi kini membuka riwayat penjualan.

## [2.5.4] — 2026-12-10

### Diperbaiki
- Gradasi bintang Avara AI kini berputar mulus, tanpa garis saat mengulang.

## [2.5.3] — 2026-12-10

### Baru
- Tombol kamera pindah ke kolom cari di atas kartu, dan ada juga di Riwayat.
- Gradasi bergerak kini hanya pada bintang di tombol Avara AI.

### Dihapus
- Tombol kamera di dalam halaman Cari, karena sudah ada di kolom cari.

## [2.5.2] — 2026-12-10

### Baru
- Kolom cari kini punya tombol kamera untuk langsung memindai struk.
- Notifikasi bisa ditutup dengan menggesernya ke atas.
- Tombol Avara AI kini bergradasi warna yang bergerak pelan.
- Tepi gelembung jawaban dan pil Avara AI menyala lembut saat dibuka.

## [2.5.1] — 2026-12-10

### Diperbaiki
- Header Ringkasan kini sudah ringkas sejak aplikasi dibuka, tanpa sempat membesar.

## [2.5.0] — 2026-12-10

### Diperbaiki
- Judul besar tidak lagi terbuka di halaman yang isinya muat, jadi header tidak buka-tutup.

## [2.4.9] — 2026-12-10

### Diperbaiki
- Header kini tetap ringkas saat data masih kosong atau sedikit, termasuk setelah pindah tab.

## [2.4.8] — 2026-12-10

### Diperbaiki
- Header ringkas kini langsung tampil saat aplikasi dibuka, tanpa sempat membesar.
- Hapus semua data kini benar-benar mengosongkan catatan, wallet, hutang, tabungan, dan pengaturan.

## [2.4.7] — 2026-12-09

### Diperbaiki
- Header kini ringkas secara bawaan, jadi menu dan tombol penting langsung terlihat.

## [2.4.6] — 2026-12-09

### Baru
- Riwayat kini dibuka di tab Daftar dengan kolom cari di atasnya.
- Pencarian mencakup nama, kategori, wallet, dan nominal di semua bulan.
- Filter yang aktif tampil sebagai chip yang bisa dilepas satu per satu.
- Tab Analisis kini bernama Statistik dan memakai grafik donat per kategori.
- Pilihan Pengeluaran atau Pemasukan berlaku untuk seluruh tab Statistik.

### Dihapus
- Kartu Saldo Bersih di atas Riwayat, karena selisihnya ada di Statistik.

## [2.4.5] — 2026-12-09

### Baru
- Harga reksa dana kini diperbarui otomatis dari daftar NAB harian.
- Nama reksa dana dipilih dari daftar, jadi harga produk tidak tertukar.

## [2.4.4] — 2026-12-09

### Baru
- Tingkat animasi kini dipilih dari daftar, lalu diterapkan dengan satu tombol.
- Aplikasi dimuat ulang setelah diterapkan supaya pilihan langsung terasa.

## [2.4.3] — 2026-12-09

### Baru
- Preferensi → Tampilan punya pengatur animasi: Mati, Halus, Sedang, atau Penuh.
- Pilih Mati atau Halus di HP lama supaya aplikasi terasa lebih ringan.

## [2.4.2] — 2026-12-09

### Baru
- Pembelian crypto, saham, emas, dan reksa dana kini bisa diisi jamnya.
- Jam pembelian terisi otomatis dan bisa diubah atau dikosongkan.

## [2.4.1] — 2026-12-09

### Baru
- Crypto kini bisa dicatat: tambah koin, beli lagi, dan jual.
- Jumlah koin bisa sampai 8 angka di belakang koma.
- Harga beli dan jual terisi dari harga Indodax, tetap bisa diubah.
- Harga crypto yang kamu miliki diperbarui otomatis dari Indodax.
- Nilai dan untung rugi crypto ikut tampil di Investasi dan Total Kekayaan.
- Detail tiap koin punya tombol Beli dan Jual, lengkap dengan posisi kamu.
- Halaman Crypto kini punya bagian Dimiliki, Jelajahi, dan Riwayat.

## [2.4.0] — 2026-12-09

### Baru
- Harga crypto kini diambil dari Indodax, langsung dalam rupiah.
- Harga di Avara sama dengan yang tampil di Indodax, tanpa kurs dolar.
- Semua koin rupiah di Indodax kini bisa dicari dan dibuka, tidak hanya 24 koin populer.
- Daftar crypto menampilkan 30 koin dulu, lalu bisa dibuka lagi bertahap.

### Dihapus
- Kotak harga dolar dan kurs di halaman detail crypto.

## [2.3.9] — 2026-12-09

### Baru
- Halaman Crypto kini menampilkan harga 24 koin populer dalam rupiah.
- Ketuk koin untuk melihat grafik, perubahan harian, dan rentang satu tahun.
- Crypto bisa dicari dari nama atau kodenya.

## [2.3.8] — 2026-12-09

### Baru
- Halaman Investasi kini berupa ringkasan dengan satu kartu untuk tiap jenis aset.
- Tiap jenis aset punya halaman sendiri berisi Dimiliki, Jelajahi, dan Riwayat.
- Tombol Tambah investasi meminta jenis dipilih dulu, lalu isian formulir menyesuaikan.
- Bagian Perlu dicek di ringkasan menampilkan aset yang harganya belum diperbarui.

### Dihapus
- Tab Pasar dan Crypto di atas halaman Investasi, serta filter jenis di daftar aset.

## [2.3.7] — 2026-12-09

### Baru
- Tab Crypto disiapkan di halaman Investasi, isinya menyusul.

## [2.3.6] — 2026-12-09

### Baru
- Jenis investasi Reksa Dana tersedia dengan jumlah unit dan NAV yang diisi sendiri.

## [2.3.5] — 2026-12-08

### Diperbaiki
- Nama pengguna tampil di profil dan kolom ubah nama tidak lagi kosong.

## [2.3.4] — 2026-12-08

### Baru
- Kelompok di rincian kekayaan terbuka dan tertutup dengan halus.
- Saran yang disembunyikan hilang dengan halus tanpa melompat.
- Pindah bulan atau tahun di kalender bergeser mengikuti arah panah.
- Titik PIN bergetar dan membesar saat angka diketik atau PIN salah.

## [2.3.3] — 2026-12-08

### Baru
- Membuka menu cadangan tidak lagi memunculkan kedipan login Google.
- Daftar cadangan Drive dimuat saat tombolnya ditekan, atau langsung bila izin masih aktif.
- Cadangan otomatis tidak mengganggu bila Drive belum pernah dihubungkan.

### Diperbaiki
- Kedipan login Google saat aplikasi dibuka kini paling banyak sekali sehari.

## [2.3.2] — 2026-12-08

### Baru
- Jawaban AI muncul dan tertutup dengan gerakan yang halus.

## [2.3.1] — 2026-12-08

### Diperbaiki
- Halaman di belakang jawaban AI tidak lagi ikut tergeser.

## [2.3.0] — 2026-12-08

### Baru
- Kalimat yang sudah jelas langsung dipahami tanpa menunggu AI.
- Waktu tunggu AI paling lama dipangkas menjadi 4 detik.

## [2.2.9] — 2026-12-08

### Baru
- Avara AI kini merapikan ucapan dan ketikan sebelum dipahami.
- Kalimat yang pernah dirapikan langsung dipahami tanpa AI.
- Pertanyaan lanjutan tetap nyambung saat tombol AI ditekan lagi.
- Kalimat yang dirapikan bisa dilihat dan dilupakan di Kebiasaan suara.

### Diperbaiki
- Kata seperti "kalau" tidak lagi dicari sebagai nama transaksi.

## [2.2.8] — 2026-12-08

### Baru
- Ketuk tombol AI sekali untuk mengetik pertanyaan atau perintah ke Avara.
- Kolom ketik punya tombol mik untuk mendikte dan tombol kirim.
- Contoh pertanyaan muncul di atas kolom ketik selagi masih kosong.
- Menahan tombol AI tetap berbicara langsung, lalu lepas untuk mengirim.
- Jawaban AI kini tampil di atas latar gelap dan lebih mudah dibedakan dari halaman.
- Pertanyaan lanjutan di bawah jawaban memakai kolom ketik yang sama.

### Diperbaiki
- Mikrofon tidak lagi menyala sesaat ketika tombol AI hanya diketuk.

## [2.2.7] — 2026-12-08

### Baru
- Transaksi berulang kini jadi tab di Anggaran, bersama Arus kas dan Saran.
- Tanggal gajian kini diatur di halaman Anggaran dan langsung tersimpan.
- Menu Hutang & tagihan berganti nama menjadi Hutang & piutang.

## [2.2.6] — 2026-12-08

### Baru
- Gelombang pada bilah progres kini bergerak pelan, dan berhenti saat tidak terlihat.

## [2.2.5] — 2026-12-08

### Baru
- Pembaruan aplikasi dan catatan perubahan kini satu menu: Pembaruan & catatan.
- Suara AI pindah dari Preferensi ke halaman Avara AI.
- Kebiasaan suara kini bisa dibuka untuk melihat kalimat, kata, dan koreksi nama yang diingat Avara.
- Setiap kebiasaan bisa dilupakan satu per satu, tidak hanya semuanya.

## [2.2.4] — 2026-12-08

### Baru
- Bilah progres tujuan tabungan dan hutang kini bergelombang, mengikuti gaya Material 3.
- Bilah progres Insights ikut bergelombang selama batas belanja belum terlampaui.
- Bilah progres pindai struk bergerak selama struk dibaca.
- Gelombang menjadi lurus saat tujuan tercapai.

## [2.2.3] — 2026-12-08

### Baru
- Tujuan tabungan dan Tabungan bersama kini satu menu bernama Tabungan, dengan dua tab.

## [2.2.2] — 2026-12-08

### Baru
- Tujuan tabungan kini berbasis alokasi, jadi satu wallet bisa untuk beberapa tujuan.
- Dana tujuan bisa disisihkan dari beberapa wallet dan ditarik kembali kapan saja.
- Riwayat setoran dan penarikan tampil di setiap tujuan.
- Tujuan lama bisa diubah ke alokasi dengan satu ketukan.
- Muncul peringatan bila saldo wallet kurang dari dana yang dialokasikan.

## [2.2.1] — 2026-12-08

### Baru
- Pencarian kini bisa menyaring transfer, memilih banyak transaksi, dan mengekspor hasil.
- Menu Tagihan & jadwal berganti nama menjadi Hutang & tagihan.

### Dihapus
- Kolom cari di Riwayat; gunakan tombol Cari di bagian atas.
- Laporan PDF di Pengaturan; unduh laporan lewat halaman Riwayat.

## [2.2.0] — 2026-12-08

### Baru
- Mengurutkan kartu Ringkasan kini lebih halus, dan halaman ikut bergulir saat kartu dibawa ke tepi layar.

## [2.1.9] — 2026-12-08

### Baru
- Rincian kekayaan, tujuan tabungan, dan tabungan bersama terbuka dari kartu yang diketuk.

## [2.1.8] — 2026-12-08

### Baru
- Garis grafik kini tergambar halus saat pertama kali tampil.

## [2.1.7] — 2026-12-07

### Baru
- Angka saldo dan nilai investasi bergerak halus ke nilai barunya setelah data berubah.

## [2.1.6] — 2026-12-07

### Baru
- Daftar wallet, tujuan tabungan, dan anggota tabungan bersama kini bergeser halus saat isinya berubah.

## [2.1.5] — 2026-12-07

### Baru
- Jam pencatatan kini bisa diatur saat mencatat setoran atau penarikan tabungan bersama.

## [2.1.4] — 2026-12-07

### Baru
- Jam pencatatan kini bisa diatur saat membeli atau menjual investasi.

## [2.1.3] — 2026-12-07

### Baru
- Saat mengonfirmasi transaksi berulang, jam pencatatan kini bisa diatur.

## [2.1.2] — 2026-12-07

### Diperbaiki
- Urungkan hapus mengembalikan jam transaksi, bukan hanya tanggalnya.
- Ekspor CSV kini menyertakan kolom Jam.

## [2.1.1] — 2026-12-07

### Diperbaiki
- Panel Catat kini terbuka lebih mulus dan tidak terasa tersendat.

## [2.1.0] — 2026-12-07

### Baru
- Anggaran, Arus kas, dan Saran digabung jadi satu menu dengan tiga tab.
- Hutang & Piutang dan Transaksi berulang digabung jadi satu menu "Tagihan & jadwal" dengan dua tab.

## [2.0.9] — 2026-12-07

### Diperbaiki
- Tombol Cadangkan di pengingat cadangan harian kini berfungsi.

## [2.0.8] — 2026-12-07

### Dihapus
- Catat lewat Telegram dihapus, termasuk menu Catat lewat chat di Pengaturan.
- Catat cepat dari notifikasi dihapus.

## [2.0.7] — 2026-12-07

### Baru
- Impor, ekspor, dan cadangan kini ada di satu menu Pengaturan.
- Semua transaksi bisa diekspor ke CSV atau PDF dari menu itu.

### Dihapus
- Kartu Total Kekayaan dihapus dari tab Analisis; kekayaan tetap ada di Ringkasan.

## [2.0.6] — 2026-12-07

### Baru
- Tab Kategori dan Tren digabung jadi satu tab Analisis.
- Grafik garis menunjukkan tiap kategori dari bulan ke bulan.
- Ketuk kategori untuk menyorot garisnya, ketuk lagi untuk melihat rinciannya.
- Menggeser grafik kategori ikut memindah bulan di seluruh tab Analisis.

### Dihapus
- Grafik donat di kartu kategori diganti grafik garis.

## [2.0.5] — 2026-12-07

### Diperbaiki
- Ikon Riwayat di menu bawah kini hanya garis saat tidak aktif.

## [2.0.4] — 2026-12-07

### Baru
- Ikon menu bawah berisi saat aktif dan hanya garis saat tidak aktif.

### Diperbaiki
- Wallet atau aset yang sendirian di rincian Total Kekayaan tampil langsung, tanpa dropdown.

## [2.0.3] — 2026-12-07

### Baru
- Kartu Total Kekayaan kini menjabarkan saldo, investasi, dan tabungan bersama.
- Rincian Total Kekayaan lebih ringkas: wallet dan investasi dikelompokkan, bisa dibuka-tutup.
- Rincian Total Kekayaan menampilkan logo wallet dan aset, bukan lagi inisial.

### Diperbaiki
- Nominal panjang di Total Kekayaan mengecil, tidak lagi keluar dari kartu.

### Dihapus
- Kartu Total Saldo dan Total Investasi di Ringkasan, sudah tercakup Total Kekayaan.

## [2.0.2] — 2026-12-06

### Baru
- Daftar transaksi di Riwayat dan Bersama muncul dengan gerak halus saat digulir.

## [2.0.1] — 2026-12-06

### Diperbaiki
- Tombol Catat dan lembar dari bawah tampil lagi, halaman tidak lagi macet.

## [2.0.0] — 2026-12-06

### Baru
- Lembar dari bawah kini naik dengan gerak pegas yang lebih halus.
- Lembar bisa ditarik turun lewat pegangannya untuk menutup, latar ikut menyesuaikan.
- Judul besar di header ikut bergerak halus saat halaman digulir.

## [1.9.9] — 2026-12-06

### Diperbaiki
- Pil saran wallet tidak lagi menempel dengan daftar di bawahnya.

## [1.9.8] — 2026-12-06

### Baru
- Saat mengetik nama wallet, muncul saran nama bank atau e-wallet yang cocok.
- Wallet yang sudah ada tetap muncul di saran, bertanda "Sudah ada".

### Diperbaiki
- Daftar wallet yang panjang kini menggulir sendiri, tidak lagi tertutup keyboard.
- Tombol tambah wallet tetap terlihat saat banyak wallet diketik sekaligus.

## [1.9.7] — 2026-12-06

### Baru
- Pilihan wallet di tabungan bersama kini berupa daftar berlogo.
- Pilihan wallet saat beli atau jual investasi juga berlogo.

### Diperbaiki
- Logo wallet kini tampil di form hutang dan piutang.
- Logo wallet kini tampil saat mengubah catatan beli atau jual investasi.

## [1.9.6] — 2026-12-06

### Baru
- Beberapa wallet bisa ditambah sekaligus, cukup tulis namanya dipisah koma.
- Jenis wallet, bank atau e-wallet, kini dikenali otomatis dari namanya.
- Saldo awal bisa ditulis di belakang nama, misalnya OVO 150rb.

### Diperbaiki
- Logo bank dan e-wallet kini tampil di pilihan wallet pada layar Catat.
- Logo wallet juga tampil di form transaksi berulang.

## [1.9.5] — 2026-12-06

### Baru
- Jawaban Avara bisa dilanjutkan dengan suara, bukan hanya lewat ketikan.

## [1.9.4] — 2026-12-06

### Baru
- Transaksi bisa dihapus lewat suara dengan konfirmasi dan pembatalan.
- Nominal, kategori, dompet, tanggal, dan catatan bisa diubah lewat suara.

## [1.9.3] — 2026-12-06

### Baru
- Avara kini memahami rentang waktu seperti tiga bulan terakhir dan kuartal ini.
- Rincian pengeluaran bisa ditanyakan per kategori atau per dompet.
- Pemasukan dan pengeluaran bisa ditanyakan sekaligus beserta selisihnya.
- Tren pengeluaran beberapa bulan terakhir tampil dalam satu jawaban.

### Diperbaiki
- Ucapan "kopi" yang salah dikenali sebagai "copy" kini dipahami dengan benar.

## [1.9.2] — 2026-12-06

### Baru
- Pilihan wallet saat mencatat kini menampilkan logo bank dan e-wallet.

## [1.9.1] — 2026-12-06

### Diperbaiki
- Logo bank dan e-wallet kini benar-benar tampil, tidak lagi dua huruf.

## [1.9.0] — 2026-12-06

### Baru
- Bank atau e-wallet yang kamu tambahkan kini otomatis dapat logonya.

## [1.8.9] — 2026-12-06

### Baru
- Ikon bank dan e-wallet kini memakai logo resmi mereknya, bukan lagi dua huruf.

## [1.8.8] — 2026-12-06

### Baru
- Pilihan font ditambah enam gaya teks dan tiga gaya skrip.

## [1.8.7] — 2026-12-06

### Baru
- Ukuran dan ketebalan font kini bergeser lebih halus saat diatur.
- Area geser ukuran dan ketebalan font dibuat lebih nyaman disentuh.

### Dihapus
- Pratinjau teks di pengaturan font dihapus.

## [1.8.6] — 2026-12-06

### Baru
- Kalender pemilih tanggal dibuat lebih ringkas agar tidak memenuhi layar.

## [1.8.5] — 2026-12-06

### Baru
- Tanggal dan jam kini dipilih dalam satu lembar: kalender di atas, jam di bawah.
- Tanggal di kalender tampil lebih besar dan semua pilihan muat satu layar.

### Dihapus
- Tombol Hari ini dan Kemarin dihapus dari pemilih tanggal.

## [1.8.4] — 2026-12-06

### Baru
- Transaksi kini bisa diberi jam dengan pilihan format 24 jam.
- Tanpa memilih jam, transaksi memakai jam perangkat saat disimpan.
- Riwayat menampilkan jam transaksi dan mengurutkannya dalam hari yang sama.

## [1.8.3] — 2026-12-06

### Baru
- Catatan dan keterangan kini bisa diisi beberapa baris.
- Catatan transaksi dibuka lewat jendela di tengah layar agar lebih lega.

## [1.8.2] — 2026-12-06

### Baru
- Transaksi dari suara bisa diketuk dan diperbaiki sebelum disimpan, tidak hanya dibuang.
- Baris yang salah dengar bisa diucapkan ulang, tanpa mengulang semua transaksi.
- Nominal yang terlalu besar diberi tanda, lengkap dengan usulan nilai yang mungkin dimaksud.
- Catatan yang salah dengar diberi usulan perbaikan satu ketukan.
- Baris yang terhapus bisa diurungkan, dan transaksi baru bisa ditambah dari daftar.

### Diperbaiki
- Saldo kurang kini menyebut wallet, selisih, dan baris penyebabnya.

## [1.8.1] — 2026-12-05

### Baru
- Avara AI diberi tahu kata struk yang ragu dibaca, lalu memperbaikinya dengan konteks toko dan barang.

### Diperbaiki
- Huruf yang tertukar angka di nama toko dan barang kini dibetulkan otomatis.
- Ukuran seperti 600ML tidak ikut diubah, dan nominal tidak pernah tersentuh.

## [1.8.0] — 2026-12-05

### Baru
- Scan struk bisa menyusun rincian item, pajak, dan metode bayar lewat Avara AI.
- Kategori dan catatan transaksi dari scan struk terisi otomatis bila Avara AI menyala.
- Rincian item dicocokkan dengan total, dan selisihnya diberi peringatan.
- Angka yang tidak tercetak di struk tidak pernah dipakai dari hasil AI.
- Foto struk tetap tidak pernah dikirim, hanya teks hasil bacanya.

## [1.7.9] — 2026-12-05

### Baru
- Jawaban Avara AI tampil lebih rapi, dengan logo, tombol salin, dan batang perbandingan.
- Jawaban Avara AI bisa dilanjutkan lewat saran pertanyaan atau kolom ketik di bawahnya.
- Saat mengetik pertanyaan lanjutan, kartu jawaban naik di atas keyboard.

## [1.7.8] — 2026-12-05

### Baru
- Asisten suara memahami pertanyaan lanjutan seperti "kalau bulan lalu" atau "yang kopi berapa".
- Asisten suara menjawab kekayaan, investasi, hutang-piutang, tujuan tabungan, dan tagihan berulang.

## [1.7.7] — 2026-12-05

### Baru
- Asisten suara menjawab pertanyaan transaksi: yang terbesar, jumlah, dan total per kata kunci.

### Diperbaiki
- Ringkasan hasil pencarian suara memakai nominal terbesar dari semua yang cocok.

## [1.7.6] — 2026-12-05

### Baru
- Mencari lewat suara kini menampilkan ringkasan dan tiga hasil teratas.
- Pesan "periksa dulu" di form Catat kini berupa notifikasi singkat.
- Ucapanmu tampil di kartu nominal, dan wallet dari suara diberi tanda.

### Diperbaiki
- Penulisan nama asisten diseragamkan menjadi Avara AI.

## [1.7.5] — 2026-12-05

### Baru
- Asisten suara bisa membuka menu, halaman, dan panel lewat ucapan "buka menu …".

## [1.7.4] — 2026-12-05

### Diperbaiki
- Kembali dari catatan perubahan pembaruan kini kembali ke jendela pembaruan.
- Kembali dari jendela pembaruan menutup jendelanya, bukan keluar dari aplikasi.

## [1.7.3] — 2026-12-05

### Dihapus
- Sakelar Getar dan getaran buatan aplikasi, karena bentrok dengan pengaturan getar Android.

## [1.7.2] — 2026-12-05

### Baru
- Jendela pembaruan lebih ringkas, dengan tombol "Lihat semua perubahan".
- Catatan perubahan menampilkan tiga versi terbaru, sisanya di balik "Tampilkan versi lama".
- Seluruh catatan perubahan ditulis ulang agar lebih singkat dan mudah dipahami.

## [1.7.1] — 2026-12-05

### Baru
- Semua suara aplikasi diganti dengan nada baru.
- Dialog konfirmasi kini punya bunyi sendiri.
- Volume semua suara disamakan.

## [1.7.0] — 2026-12-05

### Baru
- Pengaturan Getar untuk menyalakan atau mematikan getaran.
- Getaran halus di PIN, papan angka, pindah menu, pindai struk, dan konfirmasi hapus.
- Pilihan font berupa lembar dari bawah, dengan geseran ukuran dan ketebalan font.
- Tanggal gajian dipilih lewat kalender.
- "Suara notifikasi" menjadi "Suara sistem", dan "Suara jawaban" menjadi "Suara AI".
- Getar hanya terasa di HP yang mendukungnya, umumnya Android.

## [1.6.9] — 2026-12-05

### Baru
- Layar pembuka dibuat ulang dengan animasi baru.
- Saat menunggu, tampil ringkasan keuanganmu, juga tanpa internet.

## [1.6.8] — 2026-12-05

### Baru
- Asisten suara tidak perlu lagi dipanggil dengan "Hai Avara".
- Ucapan yang tidak dikenali langsung menjadi pencarian.

## [1.6.7] — 2026-12-05

### Diperbaiki
- Kembali dari Preferensi, Keamanan, atau Cadangan tetap di posisi gulir semula.

## [1.6.6] — 2026-12-05

### Diperbaiki
- Wallet & kategori selalu mulai dari atas.
- Kembali ke Pengaturan mengembalikan posisi gulir semula.
- Total saldo yang panjang mengecil otomatis, tidak terpotong.

## [1.6.5] — 2026-12-04

### Baru
- Jendela pembaruan dan catatan perubahan lebih ringkas.

## [1.6.4] — 2026-12-04

### Diperbaiki
- Tombol AI dan Catat tidak lagi menutupi menu bawah saat menghilang.
- Preferensi selalu mulai dari atas.
- Kembali ke Pengaturan mengembalikan posisi gulir semula.

## [1.6.3] — 2026-12-04

### Baru
- Tombol AI dan Catat menghilang saat menggulir ke bawah, dan muncul lagi saat menggulir ke atas.

## [1.6.2] — 2026-12-04

### Diperbaiki
- Kembali dari Preferensi atau menu Pengaturan lain tidak lagi meloncat ke atas.

## [1.6.1] — 2026-12-04

### Baru
- Menu Pengaturan lebih ringkas, tanpa status di kanan dan teks bantuan.

## [1.6.0] — 2026-12-04

### Baru
- Menu Avara AI di Pengaturan untuk mengatur AI, kebiasaan suara, dan berbagi kosakata.
- Warna ikon Pengaturan lebih cerah.
- Warna Tabungan bersama dibedakan dari Transaksi berulang.

## [1.5.9] — 2026-12-04

### Diperbaiki
- "Buat kategori pemasukan hadiah" kini membuat kategori pemasukan bernama Hadiah.

## [1.5.8] — 2026-12-04

### Baru
- Buat kategori, wallet, atau anggaran lewat suara. Formulir terbuka sudah terisi.

## [1.5.7] — 2026-12-04

### Diperbaiki
- Tombol AI tidak lagi menutup sendiri setelah diketuk sekali.
- Ucapan diproses otomatis setelah kamu diam sekitar 1,5 detik.
- Saat tombol AI ditahan, ucapan diproses begitu jari dilepas.

## [1.5.6] — 2026-12-04

### Baru
- Pil asisten suara tetap terbuka walau belum ada suara.
- Tahan tombol AI untuk langsung bicara.
- Ketuk singkat tombol AI agar terus mendengarkan.

## [1.5.5] — 2026-12-04

### Diperbaiki
- Cahaya di tepi pil asisten suara tidak lagi muncul mendadak saat pil selesai membuka.

## [1.5.4] — 2026-12-04

### Baru
- Pil asisten suara tumbuh dari tombol AI dan menyusut kembali saat ditutup.
- Bila gerak dikurangi di pengaturan HP, pil muncul tanpa animasi.

## [1.5.3] — 2026-12-04

### Diperbaiki
- Huruf tidak lagi sempat terlihat di dalam tetesan pemberitahuan.

## [1.5.2] — 2026-12-04

### Baru
- Pemberitahuan tampil di atas layar, tidak lagi menutupi menu bawah atau tombol Simpan.
- Pemberitahuan muncul dengan animasi tetesan dari kamera depan.
- Bila ada dua pemberitahuan, yang terbaru berada di atas.
- Bila gerak dikurangi di pengaturan HP, pemberitahuan muncul tanpa animasi.

## [1.5.1] — 2026-12-04

### Baru
- Tombol asisten AI punya ikon bintang berkilau sendiri.
- Warna tombol asisten AI dibedakan dari latarnya.
- Layar digelapkan saat asisten mendengarkan, dan halaman tidak bisa digulir.
- Ketuk area gelap atau geser kembali untuk menutup pil asisten.
- Halaman tidak bisa digulir saat menu cepat tombol Catat terbuka.

## [1.5.0] — 2026-12-04

### Baru
- Asisten suara punya tombol sendiri di sebelah kiri tombol Catat.
- Pil asisten langsung bertuliskan "Mendengarkan…".

### Dihapus
- Mikrofon di kolom cari Beranda.

## [1.4.9] — 2026-12-04

### Baru
- Pil asisten suara bertuliskan "Mendengarkan…", lalu berganti menjadi kalimat yang kamu ucapkan.
- Pil makin tinggi bila kalimatnya makin panjang.

## [1.4.8] — 2026-12-04

### Baru
- Asisten suara tampil sebagai pil melayang di dasar layar.
- Tiga batang kecil bergerak mengikuti suaramu.
- Kalimat yang kamu ucapkan tampil langsung saat bicara.
- Ketuk pil kapan saja untuk berhenti.
- Kolom cari tidak lagi berubah menjadi gelombang saat mikrofon aktif.

## [1.4.7] — 2026-12-04

### Baru
- Pemberitahuan tampil sebagai bilah gelap ringkas di bawah layar, dengan satu tombol aksi seperti "Urungkan".
- Bilah tidak menutupi menu bawah atau tombol Simpan.
- Galat ditandai titik merah dan peringatan titik kuning.
- Bilah hilang sendiri setelah beberapa detik.

### Dihapus
- Ikon per jenis pesan, garis waktu, dan tombol silang pada pemberitahuan.

## [1.4.6] — 2026-12-04

### Baru
- Membuka tombol hitung di menu Catat tidak lagi memanjangkan layar.

### Diperbaiki
- Di Transfer, tombol tukar wallet tidak lagi menutupi angka saldo.

## [1.4.5] — 2026-12-04

### Baru
- Menu Catat lebih lega: kategori menjadi satu baris pilihan cepat di bawah nominal.
- Ketuk Semua untuk melihat seluruh kategori, lengkap dengan pencarian.
- Tombol angka sedikit lebih besar.
- Pilihan Pengeluaran, Pemasukan, dan Transfer memakai tampilan segmen yang sama seperti bagian lain.

### Dihapus
- Geser kiri-kanan untuk berpindah jenis transaksi.
- Keterangan sisa anggaran di menu Catat.

## [1.4.4] — 2026-12-04

### Baru
- AvaraAI belajar dari kebiasaan mencatatmu, bukan hanya menghafal kalimat.
- Kalimat serupa langsung terisi di HP, tanpa internet.
- Kosakata bersama: kata umum yang disepakati banyak pengguna dikenali di semua HP.
- Pengaturan Kebiasaan suara dan Bagikan kosakata anonim di Pengaturan.
- Yang dibagikan hanya kata kunci dan kategori umum, tanpa data pribadi.

## [1.4.3] — 2026-12-04

### Baru
- Pemberitahuan singkat muncul bila AvaraAI gagal memahami kalimat.

### Diperbaiki
- "Hai Avara" tetap dikenali walau terdengar sedikit berbeda.
- Nominal seperti "9.000" kini dipahami dengan benar.

## [1.4.2] — 2026-12-04

### Baru
- Panggil AvaraAI dengan "Hai Avara" untuk memahami kalimat yang berantakan.
- Saklar AvaraAI di Pengaturan.
- Mengucapkan "Hai Avara" saja menampilkan contoh kalimat.
- Pertanyaan di luar keuangan dijawab dengan penjelasan singkat.
- Dengan "Hai Avara", nominal tidak wajib disebut.

## [1.4.1] — 2026-12-04

### Baru
- Kalimat sehari-hari seperti "aku kemarin beli kopi 9000 pake tunai di kafe ferosa" kini bisa dicatat.
- Hutang dan piutang yang diucapkan tidak baku ikut diisi ke formulir.
- Kalimat yang dikenali tetap diproses di HP, tanpa internet.
- Hasil AI yang tidak cocok dikosongkan, bukan ditebak.

## [1.4.0] — 2026-12-04

### Baru
- Hutang dan piutang bisa dicatat lewat suara.
- Pelunasan juga bisa lewat suara, misalnya "bayar hutang Budi 200 ribu".
- Nama orang harus cocok dengan catatan yang ada. Bila tidak, muncul pesan.

## [1.3.9] — 2026-12-04

### Baru
- Perintah suara memahami tanggal: "kemarin", "tanggal 12", "12 Desember", dan "12/11/2026".
- "Minggu lalu" atau "bulan lalu" ditolak dengan pesan yang meminta satu tanggal.
- Tiap transaksi boleh punya tanggal sendiri saat mencatat beberapa sekaligus.

## [1.3.8] — 2026-12-04

### Baru
- Beberapa transaksi bisa dicatat dalam satu ucapan, maksimal 10.
- Daftar tinjauan muncul sebelum disimpan, dan baris yang salah bisa dibuang.
- Bila ada bagian yang tidak jelas, tidak ada yang tersimpan dan pesan menyebut bagian mana.

## [1.3.7] — 2026-12-04

### Baru
- Asisten suara menjawab pertanyaan keuangan, seperti "berapa saldo BCA".
- Jawaban tampil di kartu kecil dan dibacakan.
- Suara jawaban bisa dimatikan di Preferensi.
- Pilihan koreksi muncul bila nama wallet atau kategori tidak jelas.
- "Buat kategori kopi" membuka formulir kategori yang sudah terisi.
- "Bulan ini" pada jawaban mengikuti siklus gajian.

## [1.3.6] — 2026-12-04

### Baru
- "Transfer saldo BRI ke BCA 5 juta" membuka formulir transfer yang sudah terisi.
- Pencarian mengerti batas nominal, seperti "di atas 1 juta" dan "antara 100 ribu sampai 1 juta".
- Hasil pencarian menampilkan total pengeluaran dan pemasukan yang cocok.

## [1.3.5] — 2026-12-04

### Baru
- Pertanyaan seperti "apa ada transaksi hari ini?" dipahami maksudnya.
- Nominal yang diucapkan dicari sesuai nilainya, misalnya "dua puluh juta".

### Diperbaiki
- Kategori bernama sama terisi otomatis saat mencatat lewat suara.
- Bila lebih dari satu kategori cocok, kategori dibiarkan kosong.
- Kategori yang sudah diarsipkan tidak lagi terpilih.

## [1.3.4] — 2026-12-04

### Baru
- Kolom Cari mengerti kata tanggal seperti "kemarin", "bulan lalu", dan "tahun 2025".
- Tombol mikrofon tidak lagi berdenyut saat mendengarkan.

### Diperbaiki
- "Cari transaksi tanggal 12" kini menampilkan transaksi bertanggal 12.
- Gelombang suara tidak lagi terpotong di tepi kolom Cari.

## [1.3.3] — 2026-12-04

### Diperbaiki
- Gelombang suara langsung bergerak begitu kamu bicara.
- Menekan tombol mikrofon saat mendengarkan langsung mematikannya.

## [1.3.2] — 2026-12-04

### Diperbaiki
- Perintah suara di kolom Cari kembali direspons di semua HP.

## [1.3.1] — 2026-12-04

### Baru
- Saat mikrofon aktif, kolom Cari berubah menjadi gelombang suara yang mengikuti suaramu.

## [1.3.0] — 2026-12-04

### Baru
- Tombol mikrofon di kolom Cari bisa mencatat transaksi, misalnya "catat pengeluaran makan siang 25 ribu".
- Formulir Catat terbuka sudah terisi untuk diperiksa.
- Sebut "kemarin" untuk mencatat di tanggal sehari sebelumnya.
- Bila wallet tidak disebut, dipakai wallet yang terakhir kamu pakai.

## [1.2.9] — 2026-12-04

### Diperbaiki
- Judul besar langsung terbuka saat halaman digulir ke atas sampai mentok.

## [1.2.8] — 2026-12-04

### Diperbaiki
- Pratinjau tema di Preferensi menampilkan layar Pengaturan dengan benar.

## [1.2.7] — 2026-12-04

### Diperbaiki
- Tulisan menu bawah tidak lagi terpotong.
- Foto profil bergerak di atas daftar saat Pengaturan dibuka.
- Pratinjau tema di Preferensi mengikuti tata letak terbaru.

## [1.2.6] — 2026-12-04

### Baru
- Profil dan Kelola digabung menjadi menu Pengaturan, dengan foto profilmu di bilah bawah.
- Pengaturan terbuka dari foto profil dan menutup kembali ke sana.
- Isi Pengaturan dirapikan: kartu akun, Kelola keuangan, lalu Aplikasi.
- Ketuk kartu akun untuk membuka halaman Profil.

### Dihapus
- Tombol Kelola di bilah bawah dan foto profil di pojok kiri atas halaman utama.

## [1.2.5] — 2026-12-04

### Diperbaiki
- Nomor versi dan catatan perubahan lebih rapi.

## [1.2.4] — 2026-12-04

### Baru
- Kolom Cari di Ringkasan meluncur naik sambil mengecil, dan turun kembali saat judul membesar.

### Diperbaiki
- Kolom Cari tidak lagi lenyap mendadak saat halaman digulir dengan jari menempel.

## [1.2.3] — 2026-12-04

### Baru
- Saat judul mengecil, kolom Cari berganti ikon cari di kanan atas.
- Judul kecil diberi jarak yang lebih lega.

### Diperbaiki
- Judul kecil dan judul besar tidak lagi tampil bersamaan saat digulir cepat ke atas.

## [1.2.2] — 2026-12-03

### Diperbaiki
- Judul membesar dengan lebih mulus di semua menu.

## [1.2.1] — 2026-12-03

### Baru
- Setiap pindah menu, halaman dimulai dengan judul besar.
- Judul yang kecil membesar dengan halus saat pindah menu.
- Posisi gulir tidak lagi diingat saat pindah menu.

## [1.2.0] — 2026-12-03

### Baru
- Menu utama lebih ringkas: Ringkasan, Riwayat, Investasi, dan Kelola.
- Ringkasan punya kartu Tabungan bersama yang menampilkan total bagianmu.

## [1.1.9] — 2026-12-03

### Baru
- Judul di bagian atas mengikuti keadaan terakhir saat pindah menu.
- Menu yang belum pernah digulir bisa langsung tampil dengan judul kecil.

## [1.1.8] — 2026-12-03

### Baru
- Judul besar memudar pelan, lalu judul kecil muncul mengikuti gulir.
- Gerakan judul menutup dan membuka lebih halus.
- Menyentuh layar di tengah gerakan menghentikannya dan mengikuti jari.

## [1.1.7] — 2026-12-03

### Diperbaiki
- Judul tidak lagi langsung melompat saat layar disentuh dan digeser sedikit.
- Isi halaman tidak tersentak saat judul menutup.

## [1.1.6] — 2026-12-03

### Baru
- Gerakan judul dan ikon cari lebih halus.

## [1.1.5] — 2026-12-03

### Baru
- Judul besar langsung berganti judul kecil begitu halaman digulir sedikit.
- Ikon cari muncul dengan gerakan halus.

### Diperbaiki
- Judul besar dan kecil tidak lagi menumpuk.
- Sapaan di bawah judul Ringkasan tidak lagi terpotong.

## [1.1.4] — 2026-12-03

### Diperbaiki
- Jendela pembaruan muncul di atas halaman Profil.
- Baris "Pembaruan tersedia" di Profil membuka jendela pembaruan, tidak langsung memuat ulang aplikasi.

## [1.1.3] — 2026-12-03

### Baru
- Layar Catat dirancang ulang agar lebih lega dan rapi.
- Kategori menjadi satu baris yang digeser ke samping.
- Papan angka lebih besar.
- Tombol hitung (+ − × ÷) disimpan di balik satu tombol.
- Lembar Semua kategori, Pilih wallet, Tanggal, dan Catatan ikut tampilan baru.

## [1.1.2] — 2026-12-03

### Baru
- Judul besar dicetak tebal.

### Diperbaiki
- Judul tidak lagi sempat menghilang saat digulir.

## [1.1.1] — 2026-12-03

### Baru
- Pilihan tema berupa dua pratinjau layar, Terang dan Gelap.
- Saklar "Ikuti pengaturan sistem" menggantikan pilihan Sistem.

## [1.1.0] — 2026-12-03

### Baru
- Judul kecil dicetak tebal.

### Diperbaiki
- Judul besar dan kecil bergantian dengan mulus saat digulir.

## [1.0.9] — 2026-12-03

### Baru
- Menu bawah sedikit lebih besar.
- Ikon Investasi diganti grafik lilin.
- Ikon kamera di kolom Cari diganti mikrofon.

### Dihapus
- Tombol scan struk di kolom Cari. Scan struk tetap bisa dibuka dengan menahan tombol +.

## [1.0.8] — 2026-12-03

### Baru
- Jendela pembaruan menampilkan nomor versi terbaru dan daftar perubahannya.
- Pilih "Perbarui sekarang" atau "Ingatkan nanti".
- Pilihan cepat tombol + turun kembali sambil memudar saat ditutup.

## [1.0.7] — 2026-12-03

### Baru
- Petunjuk "Tahan + untuk pilihan cepat", tampil satu kali.
- Kolom Cari berubah menjadi ikon cari saat halaman digulir.
- Menu bawah dan tombol + sedikit lebih kecil.
- Tombol kembali menutup pilihan cepat lebih dulu.

## [1.0.6] — 2026-12-03

### Baru
- Tahan tombol + untuk pilihan cepat: Pengeluaran, Pemasukan, Transfer, dan Scan struk.
- Kolom Cari ada di bawah foto profil.
- Bagian atas layar lebih lega.
- Menu bawah berupa bilah penuh dengan lima menu.

## [1.0.5] — 2026-12-03

### Diperbaiki
- Warna bilah status berubah mulus bersama tema.
- Warna bilah status sudah sesuai tema sejak aplikasi dibuka.

## [1.0.4] — 2026-12-03

### Baru
- Warna bilah status mengikuti tema.

## [1.0.3] — 2026-12-03

### Baru
- Isi halaman memudar perlahan saat tergulir ke bawah bilah atas.

### Diperbaiki
- Tanda panah kembali berada di belakang foto saat Profil dibuka.

## [1.0.2] — 2026-12-03

### Baru
- Pilihan font bertambah: DM Sans, Manrope, Nunito, Poppins, Outfit, dan Sora.
- Daftar font lebih ringkas.

## [1.0.1] — 2026-12-03

### Baru
- Catatan perubahan di Profil.

### Diperbaiki
- Bilah atas tidak lagi menghilang sesaat saat Catat dibuka.
- Setelah menu ditutup, halaman kembali ke posisi gulir semula.
- Posisi judul halaman sama di semua menu.

## [1.0.0] — 2026-12-03

### Baru
- Nomor versi aplikasi tampil di Profil.
- Aplikasi dirapikan agar tetap ringan dan stabil.
### Baru
- Tujuan tabungan dan Tabungan bersama digabung jadi satu menu Tabungan dengan dua tab.
