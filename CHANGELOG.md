# Changelog

Catatan ini tampil untuk pengguna di **Profil → Catatan perubahan**, jadi tulis dengan bahasa awam:
apa yang berubah **bagi mereka** (fitur baru, yang jadi lebih baik, yang diperbaiki, yang dihapus).
Jangan menulis nama berkas, fungsi, atau istilah kode. Detail teknis cukup di pesan commit.

Cara kerjanya:
- Tulis catatan di bawah `## [Belum dirilis]`, dikelompokkan dengan judul `### Fitur baru`, `### Peningkatan`, `### Perbaikan`, atau `### Dihapus`.
- Saat `git commit`, hook menaikkan versi satu langkah dan memindahkan catatan itu ke judul versi baru beserta tanggalnya. Bila kosong, dibuatkan catatan "Penyempurnaan dan perbaikan kecil".
- Skema versi: 1.0.0, 1.0.1, … 1.0.9, lalu 1.1.0, … 1.9.9, lalu 2.0.0. Lewati sekali dengan `SKIP_BUMP=1 git commit …`.

## [Belum dirilis]

## [1.7.1] — 2026-12-05

### Peningkatan
- Semua suara aplikasi diganti dengan rekaman baru yang lebih halus: pembuka aplikasi, notifikasi sukses, info, peringatan, dan galat.
- Dialog konfirmasi kini punya bunyi sendiri: bunyi singkat untuk konfirmasi biasa dan bunyi yang lebih tegas untuk tindakan berbahaya seperti hapus.
- Volume semua suara disamakan, jadi tidak ada lagi yang terlalu pelan atau tiba-tiba keras. Suara pembuka sengaja sedikit lebih pelan dari yang lain.
- Jeda sunyi di ujung tiap suara dipotong, sehingga bunyi terasa lebih sigap dan rapi.
- Suara tersimpan di perangkat, jadi tetap terdengar saat offline.

## [1.7.0] — 2026-12-05

### Fitur baru
- Sakelar Getar di Preferensi untuk menyalakan atau mematikan getaran aplikasi, misalnya saat menahan tombol AI atau tombol Catat.
- Getaran halus kini terasa di banyak bagian aplikasi, tidak hanya saat menahan tombol AI atau Catat: mengetik PIN, papan angka Catat, berpindah menu, pindai struk, dan konfirmasi hapus. Semuanya ikut sakelar Getar di Preferensi.

### Peningkatan
- Pilihan font di Preferensi sekarang berupa lembar yang muncul dari bawah, tidak lagi membuka halaman baru. Beberapa font bisa dicoba berurutan sebelum ditutup.
- Di bawah tombol Font ada dua geseran baru: Ukuran font dan Ketebalan font, lengkap dengan pratinjau yang langsung berubah saat digeser.
- Tanggal gajian dipilih lewat kalender yang tampilannya sama dengan pemilih tanggal di tempat lain, bukan lagi deretan tombol 1, 5, 10, dan seterusnya.
- "Suara notifikasi" diganti nama menjadi "Suara sistem" dan "Suara jawaban" menjadi "Suara AI".
- Papan PIN memberi ketukan ringan di tiap angka, getar sukses saat aplikasi terbuka, dan getar berbeda saat PIN salah.
- Notifikasi dan pesan galat di formulir bergetar sesuai jenisnya: sukses, peringatan, atau galat masing-masing punya pola sendiri, jadi kamu bisa merasakan hasilnya tanpa melihat layar.
- Papan angka Catat bergetar halus di setiap tombol. Tombol Simpan terasa lebih mantap, dan menahan tombol hapus untuk mengosongkan nominal memberi getar kuat.
- Dialog konfirmasi bergetar saat muncul; tindakan berbahaya seperti hapus memberi getar peringatan dan getar kuat saat dikonfirmasi.
- Berpindah menu (ketuk atau geser), mengganti pilihan segmen, menyalakan sakelar, dan menggeser ukuran atau ketebalan font memberi ketukan halus.
- Pindai struk bergetar saat jepret, saat bingkai berubah hijau tanda struk siap, dan saat hasil terbaca. Foto yang terlalu buram memberi getar peringatan.
- Asisten suara bergetar saat ucapanmu ditangkap dan diproses.
- Getaran hanya terasa di perangkat yang mendukungnya, umumnya HP Android. iPhone belum mendukung getar dari aplikasi web.

## [1.6.9] — 2026-12-05

### Peningkatan
- Tampilan loading saat membuka aplikasi dibuat ulang: logo memantul masuk dengan kilau, cincin progres mengitari logo, dan saat siap layar membuka ke dasbor dengan halus.
- Selama menunggu, loading menampilkan insight keuanganmu, misalnya perubahan pengeluaran dibanding bulan lalu, sisa anggaran, atau hitung mundur gajian. Ringkasannya disimpan di perangkat dari pemakaian terakhir, jadi tampil tanpa internet.

## [1.6.8] — 2026-12-05

### Peningkatan
- Asisten suara tidak lagi perlu dipanggil dengan "Hai Avara". Cukup ucapkan langsung, misalnya "beli kopi 9000 pakai BCA": semua ucapan dipahami dulu di HP lewat perintah dan kebiasaan suaramu, dan AI baru membantu bila ucapannya belum dikenali.
- Bila AI dimatikan atau tidak bisa membantu, ucapan yang tidak dikenali langsung ditampilkan sebagai pencarian tanpa pesan tambahan.

## [1.6.7] — 2026-12-05

### Perbaikan
- Kembali ke Pengaturan dari Preferensi, Keamanan, atau Cadangan & data tetap di posisi gulir tadi, termasuk saat sudah mentok di bawah.

## [1.6.6] — 2026-12-05

### Perbaikan
- Membuka Wallet & kategori dari Pengaturan selalu mulai dari atas dengan judul besar, tidak lagi tertutup bilah.
- Kembali ke Pengaturan dari Wallet & kategori mengembalikan posisi gulir yang tadi tanpa judul melompat.
- Total saldo yang sangat panjang di Wallet & kategori mengecil otomatis, tidak terpotong ke dua baris.

## [1.6.5] — 2026-12-04

### Peningkatan
- Tampilan pembaruan dan catatan perubahan lebih ringkas dan mudah dibaca.

## [1.6.4] — 2026-12-04

### Perbaikan
- Tombol AI dan Catat saat menghilang tidak menutupi menu bawah.
- Buka Preferensi dari Pengaturan selalu mulai dari atas dengan judul besar.
- Kembali ke Pengaturan mengembalikan posisi gulir yang tadi.

## [1.6.3] — 2026-12-04

### Peningkatan
- Tombol AI dan Catat menghilang saat menggulir ke bawah, muncul lagi saat menggulir ke atas. Menu bawah tetap tampil.

## [1.6.2] — 2026-12-04

### Perbaikan
- Kembali dari Preferensi atau menu lain di Pengaturan tidak lagi meloncat ke paling atas.

## [1.6.1] — 2026-12-04

### Peningkatan
- Menu di Pengaturan lebih ringkas: tanpa status di kanan dan tanpa teks bantuan di bawah judul.

## [1.6.0] — 2026-12-04

### Fitur baru
- Menu **Avara AI** di Pengaturan (di bawah foto profil) untuk mengatur AI, kebiasaan suara, dan berbagi kosakata.

### Peningkatan
- Warna ikon di Pengaturan lebih cerah.
- Warna Tabungan bersama dibedakan dari Transaksi berulang.

## [1.5.9] — 2026-12-04

### Perbaikan
- Ucapan "buat kategori pemasukan hadiah" membuka kategori **pemasukan** bernama **Hadiah**, bukan nama yang salah.

## [1.5.8] — 2026-12-04

### Fitur baru
- Bisa buat kategori, wallet, atau anggaran lewat suara, misalnya "buat kategori kopi" atau "tambah anggaran makan 500 ribu". Formulir terbuka sudah terisi, siap diperiksa lalu disimpan.

## [1.5.7] — 2026-12-04

### Perbaikan
- Tombol AI tidak lagi menutup sendiri begitu diketuk sekali. Pil kini tetap terbuka sampai Anda mengetuk tiga batang suara, menggeser kembali, atau mengetuk area gelap di luar pil.
- Setelah mengetuk tombol AI lalu bicara, ucapan Anda diproses otomatis begitu Anda diam sekitar 1,5 detik. Selama belum ada suara, pil tetap menunggu.
- Tahan tombol AI bekerja seperti pesan suara WhatsApp: bicara selagi ditahan, pil tidak menutup sampai jari dilepas, lalu semua yang Anda ucapkan diproses. Kalau jari dilepas persis setelah selesai bicara, kata terakhir tetap ikut diproses.

## [1.5.6] — 2026-12-04

### Peningkatan
- Pil asisten suara sekarang tetap terbuka meski tidak ada suara, jadi tidak menutup sendiri saat Anda baru berpikir. Untuk menutupnya, ketuk tiga batang suara (ucapan langsung diproses), geser kembali, atau ketuk area gelap di sekitarnya.
- Tahan tombol AI untuk langsung bicara tanpa mengetuk dua kali: mikrofon menyala saat tombol ditahan, dan ucapan diproses begitu tombol dilepas. Bila belum ada ucapan, pil tetap terbuka dan siap mendengar.
- Ketuk singkat tombol AI untuk mode dengar terus; ucapan akan diproses saat Anda selesai berbicara.

## [1.5.5] — 2026-12-04

### Perbaikan
- Saat pil asisten suara selesai membuka, cahaya halus di tepinya tidak lagi muncul mendadak di sisi kiri. Cahaya dan bayangan lembutnya kini ikut menyebar halus sampai ujung pil, jadi tidak ada lompatan di akhir gerakan.

## [1.5.4] — 2026-12-04

### Peningkatan
- Pil asisten suara kini tumbuh dari tombol AI: lingkaran bintangnya melebar ke kiri dan turun sampai menjadi pil selebar layar, tulisan "Mendengarkan…" memudar masuk di tengah gerakan, lalu tiga batang suara naik berurutan. Saat ditutup, pil menyusut kembali ke tombol AI dan tombolnya memantul kecil. Gerak buka sekitar 0,3 detik dan tutup sekitar 0,2 detik, dengan gerak yang melambat di akhir.
- Bila gerak dikurangi di pengaturan HP, pil muncul dan hilang langsung tanpa animasi dan tombol AI tidak memantul.

## [1.5.3] — 2026-12-04

### Perbaikan
- Pada animasi pemberitahuan, sesekali satu huruf terlihat di dalam tetesan saat pemberitahuan mendekati kamera. Sekarang isi pemberitahuan baru muncul setelah tetesan mendarat dan sudah hilang sebelum pil menyusut jadi tetesan.

## [1.5.2] — 2026-12-04

### Peningkatan
- Pemberitahuan kini tampil di bagian atas layar, tepat di bawah kamera depan, tidak lagi di dasar layar di atas menu bawah. Jadi tidak pernah menutupi menu bawah atau tombol Simpan.
- Pemberitahuan muncul seperti setetes air yang menetes dari lubang kamera: titik kecil membesar, menggantung, jatuh, lalu melebar menjadi pil. Saat hilang, geraknya dibalik: pil menyusut jadi tetesan dan tertarik kembali ke lubang kamera.
- Bila ada dua pemberitahuan sekaligus, yang terbaru berada paling atas dan yang lama turun satu tingkat.
- Bila di pengaturan HP gerak dikurangi, pemberitahuan muncul langsung dan hilang dengan memudar saja.

## [1.5.1] — 2026-12-04

### Peningkatan
- Tombol asisten AI di sebelah kiri tombol Catat kini punya ikon sendiri: satu bintang berkilau, menggantikan ikon kilat. Ikon yang sama tampil di pil asisten saat Avara mendengarkan.
- Warna tombol asisten AI dibuat berbeda dari latarnya, gelap di mode terang dan terang di mode gelap, jadi tidak lagi menyatu dengan menu bawah. Warna bintangnya mengikuti aksen pilihanmu.
- Saat asisten AI mendengarkan, layar di belakang pil digelapkan seperti saat menahan tombol Catat, dan halaman tidak bisa digulir selama itu.
- Ketuk bagian gelap di luar pil untuk berhenti mendengarkan. Gestur geser kembali (atau tombol kembali) juga menutup pil lebih dulu, tidak langsung keluar dari halaman.
- Saat menu cepat tombol Catat terbuka (setelah ditahan), halaman di belakangnya kini tidak bisa digulir lagi.
- Pita warna di dasar layar yang dulu menutupi menu bawah selama pil tampil diganti dengan latar gelap tadi, jadi tampilannya lebih rapi.

## [1.5.0] — 2026-12-04

### Peningkatan
- Asisten suara punya tombol sendiri (ikon kilat) di sebelah kiri tombol Catat. Mikrofon di kolom cari Beranda dihapus, jadi kolom cari kembali tampil sebagai pencarian biasa dan tidak lagi terlihat seperti dua pil.
- Pil asisten suara langsung bertuliskan "Mendengarkan…" begitu muncul, tidak lagi berkedip "Tanya Avara…" sesaat sebelum berganti.
- Tombol asisten suara hilang selama pil tampil; ketuk pil untuk berhenti.

## [1.4.9] — 2026-12-04

### Peningkatan
- Pil asisten suara kini lebih mirip One UI: sebelum kamu bicara pil bertuliskan "Mendengarkan…", lalu berganti menjadi kalimat yang kamu ucapkan. Makin panjang kalimatnya, makin tinggi pilnya, dan cahaya di tepinya ikut menyesuaikan.
- Kalimat yang kamu ucapkan tidak lagi tampil terpisah di atas pil.

## [1.4.8] — 2026-12-04

### Fitur baru
- Asisten suara kini tampil sebagai pil melayang di dasar layar, ala One UI. Ketuk mikrofon di kolom cari: pil muncul menggantikan menu bawah selama kamu bicara, dan tepinya menyala saat Avara mendengarkan.
- Di kanan pil ada tiga batang bulat kecil yang bergerak mengikuti suaramu, menggantikan ikon mikrofon.
- Kalimat yang kamu ucapkan tampil langsung di atas pil selagi kamu bicara, jadi kamu bisa memastikan Avara menangkapnya dengan benar.
- Ketuk pil kapan saja untuk berhenti. Warnanya mengikuti mode terang atau gelap dan warna aksen pilihanmu.

### Peningkatan
- Kolom cari tidak lagi berubah menjadi gelombang saat mikrofon aktif; tampilannya tetap, dan animasi suara pindah ke pil.

## [1.4.7] — 2026-12-04

### Peningkatan
- Pemberitahuan kini tampil sebagai bilah gelap berbentuk pil di bagian bawah layar, ala One UI, bukan lagi kartu di atas layar. Lebih ringkas: satu baris pesan dengan satu tombol aksi di kanan, misalnya "Urungkan" setelah menghapus transaksi.
- Bilah ini tepat di atas menu bawah, dan di menu Catat naik di atas tombol Simpan, jadi tidak menutupi tombol yang sedang kamu pakai.
- Pesan galat ditandai titik merah dan peringatan titik kuning; pesan lainnya tampil netral. Pesan yang panjang melipat jadi dua baris dan diberi tombol Tutup.
- Di mode gelap, bilahnya berwarna terang supaya tetap menonjol dan mudah dibaca.
- Bilah hilang sendiri setelah beberapa detik, dan hitungannya berhenti selama kamu menahan atau menunjuknya.

### Dihapus
- Ikon per jenis pesan, garis waktu di bawah pesan, dan tombol silang pada pemberitahuan dihapus.

## [1.4.6] — 2026-12-04

### Peningkatan
- Membuka tombol hitung (+ − × ÷ =) di menu Catat tidak lagi memanjangkan layar. Tombol angka mengecil sedikit selama baris itu terbuka, jadi semuanya tetap muat tanpa menggulir.

### Perbaikan
- Di Transfer, tombol tukar wallet (panah atas-bawah) tidak lagi menutupi angka saldo; posisinya dipindah ke ujung kanan.

## [1.4.5] — 2026-12-04

### Peningkatan
- Menu Catat lebih lega. Kategori kini satu baris pilihan cepat di bawah nominal (tombol Semua dan 6 kategori yang paling sering kamu pakai), jadi tidak lagi berdesakan dengan papan angka.
- Ketuk Semua untuk melihat seluruh kategori dalam kotak besar 4 kolom lengkap dengan pencarian. Nominal tetap terlihat di atas, dan setelah kamu memilih kategori, tampilan otomatis kembali ke papan angka.
- Tombol angka dibuat sedikit lebih besar.
- Pilihan Pengeluaran, Pemasukan, dan Transfer kini memakai tampilan segmen yang sama seperti bagian lain di aplikasi.

### Dihapus
- Geser kiri-kanan di area kategori untuk berpindah jenis transaksi dihapus; gunakan pilihan jenis di bagian atas.
- Keterangan sisa anggaran di menu Catat dihapus.

## [1.4.4] — 2026-12-04

### Fitur baru
- AvaraAI kini belajar dari kebiasaanmu, bukan hanya menghafal kalimat. Setelah kamu menyimpan "Hai Avara, beli kopi di Ferosa pakai BCA 12 ribu", kalimat yang berbeda seperti "aku beli eskrim Momoyo 25 ribu pakai BCA" atau "aku habis 20rb buat beli bensin pakai tunai" langsung terisi di HP tanpa memanggil AI dan tanpa internet: kata seperti "beli", "habis", dan "gaji" menentukan pengeluaran atau pemasukan, kata seperti "kopi" dan "bensin" menentukan kategori yang kamu pakai, sedangkan nominal, tanggal, wallet, dan catatan dibaca seperti biasa.
- Kalimat yang persis serupa dengan yang pernah kamu simpan juga langsung diisi lengkap dengan wallet, kategori, dan catatannya.
- Kosakata bersama: yang dipelajari banyak pengguna ikut membantu semua orang. Bila banyak pengguna mengategorikan "kopi" sebagai Makan & Minum, kata itu dikenali di semua HP. Yang dibagikan hanya kata kunci dan kategori umum, tanpa nama, nominal, catatan, wallet, atau kalimat utuh, dan baru dipakai bersama bila sedikitnya 5 pengguna sepakat.
- Ada pengaturan Kebiasaan suara dan Bagikan kosakata anonim di Profil → Pengaturan. Kamu bisa melihat berapa pola dan kata yang diingat, melupakan semuanya dengan satu ketukan, atau berhenti membagikan kosakata kapan saja.

### Peningkatan
- Bila kamu mengubah isian formulir sebelum menyimpan, perubahan itu yang diingat, jadi AvaraAI makin cocok dengan caramu mencatat.
- Kebiasaan suara dan kosakata bersama tetap bekerja walau AvaraAI dimatikan, karena dipahami sepenuhnya di HP. Formulir tetap terbuka untuk diperiksa; tidak ada yang disimpan otomatis.
- AvaraAI tetap dipanggil bila belum jelas pengeluaran atau pemasukan, nominal tidak disebut, kalimatnya tentang memindahkan saldo, waktunya berupa rentang seperti "minggu lalu", atau dua wallet disebut sekaligus.
- Tanpa "Hai Avara", kalimat hanya diisi otomatis bila kata kunci jenisnya ada di awal kalimat atau kata-katanya pernah kamu ajarkan, supaya pencarian suara biasa tidak tiba-tiba membuka formulir.
- Kategori buatanmu sendiri tidak pernah dibagikan; hanya kategori umum seperti Makan & Minum atau Transportasi.

## [1.4.3] — 2026-12-04

### Perbaikan
- "Hai Avara" kini tetap dikenali walau terdengar sedikit berbeda, misalnya "Hai Apara", "Hai Afara", atau "Hai A vara".
- Nominal yang diucapkan dengan titik ribuan, seperti "9.000", kini dipahami dengan benar oleh AvaraAI. Sebelumnya bisa terbaca sebagai 9 sehingga kalimatnya jatuh ke pencarian.

### Peningkatan
- Bila AvaraAI tidak berhasil memahami kalimat, muncul pemberitahuan singkat sebelum hasil pencarian ditampilkan.

## [1.4.2] — 2026-12-04

### Fitur baru
- AvaraAI kini dipanggil dengan kata pembuka. Awali ucapan dengan "Hai Avara", misalnya "Hai Avara, kemarin beli kopi 9000 di Ferosa pakai BCA", maka AvaraAI membantu memahami kalimat yang berantakan. Tanpa "Hai Avara", semua ucapan diproses di HP seperti biasa, tanpa AI dan tanpa internet.
- Ada saklar AvaraAI di Profil → Pengaturan. Bila dimatikan, ucapan tidak pernah dikirim ke AI; kata "Hai Avara" tetap dibuang dari kalimat dan perintah yang dikenali tetap berjalan.

### Peningkatan
- Hanya mengucapkan "Hai Avara" menampilkan contoh kalimat yang bisa dilanjutkan.
- Pertanyaan di luar keuangan yang diawali "Hai Avara" dijawab dengan penjelasan singkat bahwa AvaraAI hanya membantu mencatat transaksi, hutang, dan piutang, tidak lagi membuka pencarian.
- Dengan "Hai Avara", nominal tidak lagi wajib disebut, misalnya untuk melunasi hutang seluruhnya.

## [1.4.1] — 2026-12-04

### Fitur baru
- Kalimat sehari-hari yang tidak mengikuti contoh perintah kini bisa dicatat. "aku kemarin beli kopi 9000 pake tunai di kafe ferosa" terbaca sebagai pengeluaran Rp9.000, wallet Tunai, kategori Makan & Minum, tanggal kemarin, dan catatan "Kafe Ferosa". Form tetap terbuka untuk diperiksa sebelum disimpan.
- Hutang dan piutang yang diucapkan tidak baku juga diisi ke formulir yang sama.

### Peningkatan
- Kalimat yang sudah dikenali tetap diproses di HP, tanpa internet dan tanpa AI. AI hanya dipanggil saat ucapan tidak dikenali tetapi menyebut nominal; bila gagal, pencarian berjalan seperti biasa.
- Pertanyaan di luar keuangan tidak dijawab. Nominal, wallet, kategori, dan tanggal hasil AI diperiksa ulang; yang tidak cocok dikosongkan, bukan ditebak.

## [1.4.0] — 2026-12-04

### Fitur baru
- Hutang dan piutang bisa dicatat lewat suara. Ucapkan "catat hutang 500 ribu ke Budi", "catat piutang 300 ribu ke Sari", "aku pinjam 200 ribu dari Sari", atau "aku pinjamkan 200 ribu ke Budi"; formulir Hutang & Piutang terbuka dengan jenis, nama, nominal, dan wallet sudah terisi untuk diperiksa.
- Pelunasan juga bisa lewat suara: "bayar hutang Budi 200 ribu" membuka rincian catatan yang cocok dengan lembar "Catat pelunasan" sudah terisi. "Lunasi hutang Budi" mengisi seluruh sisa.

### Peningkatan
- Nama orang pada pelunasan harus cocok dengan catatan aktif yang sudah ada — nama lengkap atau satu kata namanya. Bila tidak ada yang cocok, atau ada lebih dari satu catatan dengan nama itu, muncul pesan yang menjelaskan; tidak ada yang ditebak.
- Perintah pengeluaran/pemasukan tidak direbut: "catat pengeluaran bayar hutang 100 ribu" tetap dicatat sebagai transaksi biasa.
- Pelunasan tanpa nominal hanya berlaku untuk "lunasi", dan nominal yang melebihi sisa ditolak dengan pesan.

## [1.3.9] — 2026-12-04

### Fitur baru
- Perintah suara untuk mencatat kini memahami berbagai cara menyebut tanggal: "kemarin", "kemarin lusa", "tanggal 12", "12 Desember", "1 Des 2025", dan "12/11/2026". Tanggal langsung terisi di formulir Catat dan kata tanggalnya tidak ikut masuk ke catatan.

### Peningkatan
- Tanggal tanpa bulan ("tanggal 12") diambil kemunculan terakhir yang tidak melewati hari ini, karena transaksi adalah catatan yang sudah terjadi. Bila tanggal itu belum lewat bulan ini, dipakai bulan sebelumnya.
- Frasa yang bukan satu hari — "minggu lalu", "bulan lalu", "bulan Desember" — ditolak dengan pesan yang meminta satu tanggal, bukan diam-diam disimpan sebagai catatan.
- Saat mencatat beberapa transaksi sekaligus, tiap bagian boleh punya tanggalnya sendiri.

## [1.3.8] — 2026-12-04

### Fitur baru
- Beberapa transaksi bisa dicatat dalam satu ucapan, misalnya "catat makan 25 ribu tunai dan bensin 50 ribu tunai". Sebelum disimpan, muncul daftar tinjauan berisi tiap baris dan totalnya; baris yang salah bisa dibuang, lalu simpan semuanya sekaligus.
- Jenis transaksi tidak perlu diulang di tiap baris: "catat pengeluaran makan 25 ribu dan parkir 5 ribu" mengikuti jenis baris pertama.
- Bila satu bagian ucapan ambigu atau tidak dikenali, seluruh daftar ditahan dan pesan menyebut bagian mana yang perlu diperbaiki. Tidak ada yang tersimpan setengah jadi.

### Peningkatan
- Ucapan dipisah hanya pada "dan", "lalu", "terus", "serta", "&", atau koma daftar, dan hanya bila tiap bagian punya nominal sendiri. "Makan dan minum 25 ribu" tetap satu transaksi, dan koma desimal seperti "2,5 juta" tidak memecah ucapan.
- Satu ucapan dibatasi maksimal 10 transaksi.

## [1.3.7] — 2026-12-04

### Fitur baru
- Asisten suara bisa menjawab pertanyaan soal keuangan tanpa membuka pencarian: "berapa saldo BCA", "kategori apa yang paling besar bulan ini", "bandingkan pengeluaran bulan ini dengan bulan lalu", "sisa anggaran makan berapa", dan "berapa pengeluaran bulan ini". Jawaban tampil di kartu kecil dan dibacakan.
- Suara jawaban bisa dimatikan di Profil → Preferensi → Suara jawaban. Bawaannya menyala.
- Kalau nama wallet atau kategori tidak jelas atau salah didengar, muncul pilihan untuk dikoreksi. Pilihan yang diketuk diingat, jadi ucapan berikutnya langsung dikenali.
- Ucapkan "buat kategori kopi" untuk membuka formulir kategori dengan nama yang sudah terisi.

### Peningkatan
- Pada jawaban suara, "bulan ini" mengikuti siklus gajian — sama dengan kartu Anggaran — bukan selalu tanggal 1 sampai akhir bulan.

## [1.3.6] — 2026-12-04

### Perbaikan
- Perintah suara untuk memindahkan saldo kini dipahami. Ucapkan "transfer saldo BRI ke BCA 5 juta", "pindah saldo BRI ke BCA 5 juta", atau "pindahkan 5 juta dari BRI ke BCA" (tanpa harus diawali "catat"), lalu formulir Catat terbuka sebagai transfer dengan wallet asal, wallet tujuan, dan nominal sudah terisi. Kata "saldo" tidak lagi masuk ke catatan. Bila wallet tidak dikenal atau asal dan tujuan sama, muncul pesan yang menjelaskan, bukan ditebak.

### Peningkatan
- Pencarian kini mengerti batas nominal, baik diucapkan maupun diketik: "di atas 1 juta", "kurang dari 50 ribu", "minimal 500 rb", "maksimal 2 juta", atau "antara 100 ribu sampai 1 juta". Bisa digabung dengan kata lain, misalnya "pengeluaran di atas 1 juta bulan lalu".
- Hasil pencarian kini menampilkan jumlah total pengeluaran dan pemasukan dari semua transaksi yang cocok, sehingga pertanyaan seperti "berapa pengeluaran bulan ini" langsung terjawab. Transfer dan investasi tidak ikut dihitung.

## [1.3.5] — 2026-12-04

### Peningkatan
- Mikrofon di kolom Cari kini lebih terasa seperti asisten suara. Pertanyaan biasa dipahami maksudnya: "apa ada transaksi hari ini?" langsung menampilkan transaksi hari ini, begitu juga "ada transaksi kemarin nggak" atau "transaksi bulan lalu apa saja". Kata tanya dan kata perintah diabaikan.
- Nominal yang diucapkan kini dicari sesuai nilainya. "Cari transaksi 20 juta", "20juta", atau "dua puluh juta" menampilkan transaksi bernominal Rp20.000.000, begitu juga "lima puluh ribu" atau "5 rb".

### Perbaikan
- Saat mencatat lewat suara, kategori yang namanya sama kini terisi otomatis. "Catat pengeluaran 5000 tunai makan dan minum" sekarang memakai kategori **Makan & Minum**, tidak lagi dibiarkan Tanpa kategori. Kata "dan" dan tanda & tidak mengganggu, dan urutan kata bebas.
- Bila hanya sebagian nama kategori yang disebut (misalnya "makan siang" untuk Makan & Minum) dan hanya ada satu kategori yang cocok, kategori itu terisi. Bila lebih dari satu cocok atau tidak ada yang cocok, kategori dibiarkan kosong supaya tidak salah tebak.
- Kategori yang sudah diarsipkan tidak lagi terpilih dari catatan suara.

## [1.3.4] — 2026-12-04

### Perbaikan
- Perintah suara untuk mencari kini dipahami maksudnya. Misalnya "cari transaksi tanggal 12" menampilkan transaksi bertanggal 12, bukan mencari tulisan "cari transaksi tanggal 12" yang tidak pernah ada. Kata "cari" dan "transaksi" di awal diabaikan.
- Kolom Cari juga mengerti kata tanggal saat diketik: "tanggal 12 desember", "12/11/2026", "kemarin", "minggu lalu", "bulan lalu", dan "tahun 2025". Bisa digabung dengan kata lain, misalnya "kopi bulan lalu".
- Gelombang suara kini menyesuaikan lebar kolom Cari sehingga tidak lagi terpotong di tepinya, dan kedua ujungnya memudar halus.

### Peningkatan
- Tombol mikrofon tidak lagi berdenyut saat mendengarkan. Gelombang suara tetap tampil, dan tombol hanya berubah warna.

## [1.3.3] — 2026-12-04

### Perbaikan
- Gelombang suara kini langsung bergerak begitu kamu mulai bicara, tidak lagi tertahan berupa titik-titik. Saat mikrofon siap, gelombang berkedip sekali sebagai tanda boleh mulai bicara, dan selama menunggu mikrofon siap batangnya bergerak pelan.
- Menekan tombol mikrofon saat sedang mendengarkan kini langsung mematikannya, dan menekannya lagi langsung menyalakannya kembali. Sebelumnya mikrofon baru berhenti beberapa saat kemudian.

## [1.3.2] — 2026-12-04

### Perbaikan
- Perintah suara di kolom Cari (mencari maupun mencatat, misalnya "catat pemasukan gaji BCA 2 juta") kembali direspons. Setelah gelombang suara ditambahkan, di sebagian HP perintah bisa tidak bereaksi sama sekali.

## [1.3.1] — 2026-12-04

### Peningkatan
- Saat tombol mikrofon ditekan, kolom Cari berubah menjadi gelombang suara yang bergerak mengikuti suaramu dan diam saat kamu diam. Tombol mikrofon ikut berdenyut selama mendengarkan.

## [1.3.0] — 2026-12-04

### Fitur baru
- Tombol mikrofon di kolom Cari kini bisa mencatat transaksi. Ucapkan misalnya "tambah pemasukan gaji tunai 2 juta", "catat pengeluaran makan siang 25 ribu", atau "catat pindah 50 ribu dari tunai ke dana", lalu formulir Catat terbuka dengan jenis, nominal, wallet, kategori, dan catatan sudah terisi. Periksa dulu, lalu tekan Simpan.
- Bisa juga menyebut "kemarin" untuk mencatat di tanggal sehari sebelumnya.

### Peningkatan
- Ucapan yang tidak diawali "tambah" atau "catat" tetap dipakai untuk mencari, seperti sebelumnya.
- Bila wallet tidak disebut, dipakai wallet yang terakhir kamu pakai. Bila ucapan kurang lengkap (misalnya tanpa jenis atau nominal), muncul pesan berisi contoh yang benar.

## [1.2.9] — 2026-12-04

### Perbaikan
- Saat judul sudah kecil lalu halaman digulir ke atas sampai mentok, judul besar kini langsung terbuka, tidak lagi tertahan menunggu jari dilepas.

## [1.2.8] — 2026-12-04

### Perbaikan
- Pratinjau tema di Preferensi kini menggambar layar Pengaturan dengan benar: foto profil di kartu akun berada di kiri, sama seperti di aplikasi.

## [1.2.7] — 2026-12-04

### Perbaikan
- Tulisan di menu bawah (Ringkasan, Riwayat, Investasi, Pengaturan) tidak lagi terpotong di bagian bawah huruf.
- Saat Pengaturan dibuka, foto profil kini bergerak di atas daftar Kelola keuangan, tidak lagi lewat di belakangnya.
- Pratinjau tema di Preferensi digambar ulang mengikuti tata letak sekarang: lingkaran di kolom Cari adalah tombol mikrofon, dan foto profil ada di menu bawah.

## [1.2.6] — 2026-12-04

### Peningkatan
- Profil dan menu Kelola kini digabung menjadi satu menu **Pengaturan**. Tombolnya ada di bilah bawah, menggantikan Kelola, dan berupa foto profilmu.
- Pengaturan terbuka dengan gerakan yang sama seperti Profil sebelumnya: menyebar dari foto di bilah bawah, lalu menyusut kembali ke sana saat ditutup.
- Isi Pengaturan dirapikan: kartu akun di atas, lalu **Kelola keuangan** (Saran, Anggaran, Tujuan tabungan, Tabungan bersama, Wallet dan kategori, Hutang & Piutang, Transaksi berulang, Impor transaksi), lalu **Aplikasi** (Cadangan & data, Preferensi, Keamanan, Catat lewat chat, Perbarui aplikasi, Catatan perubahan).
- Ketuk kartu akun untuk membuka halaman **Profil** yang kini terpisah: foto dengan tombol kamera, nama, email, jumlah transaksi dan wallet, serta tombol Keluar.
- Tombol tutup di Pengaturan kini berbentuk X, dan ikon Wallet dan kategori diganti ikon dompet supaya tidak sama dengan Preferensi.

### Dihapus
- Tombol Kelola di bilah bawah dan di bagian atas layar laptop, serta foto profil di pojok kiri atas halaman utama. Semuanya kini lewat Pengaturan (di laptop: baris profil di panel kiri).

## [1.2.5] — 2026-12-04

### Perbaikan
- Nomor build dan changelog di Catatan perubahan dirapikan.

## [1.2.4] — 2026-12-04

### Peningkatan
- Kolom Cari di Ringkasan kini meluncur naik ke balik baris atas sambil mengecil, dan meluncur turun kembali saat judul membesar.

### Perbaikan
- Saat halaman digulir dengan jari masih menempel, kolom Cari tidak lagi tiba-tiba lenyap di tempat. Ia ikut bergulir naik bersama isi halaman seperti biasa, dan baru menutup setelah jari dilepas.

## [1.2.3] — 2026-12-04

### Peningkatan
- Saat judul mengecil, kolom Cari di Ringkasan kini ikut menghilang dan digantikan ikon cari di kanan atas, sejajar foto profil.
- Judul kecil di samping foto profil kini diberi jarak yang lebih lega, tidak lagi terlalu mepet.

### Perbaikan
- Saat halaman digulir naik cepat sampai ke paling atas, judul kecil di kiri atas dan judul besar di tengah tidak lagi tampil bersamaan sehingga terlihat seperti satu judul yang berpindah.

## [1.2.2] — 2026-12-03

### Perbaikan
- Judul yang membesar dari kecil ke besar kini lebih mulus dan tidak lagi tersendat di semua menu.

## [1.2.1] — 2026-12-03

### Peningkatan
- Setiap pindah menu (Ringkasan, Riwayat, Investasi), halaman kini selalu dimulai dengan header besar, tidak lagi mengikuti ukuran judul di menu sebelumnya.
- Bila judul sedang kecil lalu kamu pindah menu, judul membesar dengan halus, Pindah menu lagi di tengah gerakan tetap berlanjut mulus.
- Posisi gulir tiap menu tidak lagi diingat saat pindah menu; setiap menu dibuka dari awal.

## [1.2.0] — 2026-12-03

### Peningkatan
- Menu utama di bawah kini lebih ringkas: Ringkasan, Riwayat, Investasi, dan Kelola. Tabungan bersama tetap bisa dibuka lewat Kelola.
- Di Ringkasan kini ada kartu Tabungan bersama yang menampilkan total bagianmu. Ketuk kartunya untuk langsung masuk ke tabungan bersama.

## [1.1.9] — 2026-12-03

### Peningkatan
- Saat pindah antar menu (Ringkasan, Riwayat, Investasi, dan lainnya), judul di bagian atas kini mengikuti keadaan terakhir.
- Menu yang belum pernah digulir kini bisa langsung tampil dengan judul kecil. Judul membesar lagi saat halaman ditarik ke bawah di paling atas lalu dilepas.

## [1.1.8] — 2026-12-03

### Peningkatan
- Saat halaman digulir dengan jari masih menempel, judul besar kini memudar pelan lalu judul kecil muncul mengikuti gulir, dan berbalik saat digulir naik lagi. Pergantiannya tidak lagi tiba-tiba.
- Gerakan judul menutup dan membuka setelah jari dilepas kini lebih halus: mulai landai, tanpa sentakan di awal, dan isi halaman bergerak serempak dengan judul.
- Bila layar disentuh lagi di tengah gerakan judul, gerakan berhenti dan mengikuti jari, lalu dilanjutkan setelah jari lepas.

## [1.1.7] — 2026-12-03

### Perbaikan
- Judul di bagian atas halaman tidak lagi langsung melompat saat layar disentuh dan digeser sedikit. Selama jari masih menempel, judul dan isi halaman bergulir biasa mengikuti jari; begitu jari dilepas, judul baru menutup (atau membuka) dengan halus.
- Saat judul menutup setelah halaman digulir cukup jauh, isi halaman kini tetap diam di tempatnya, tidak ikut tersentak naik.

## [1.1.6] — 2026-12-03

### Peningkatan
- Gerakan judul di bagian atas halaman dan ikon cari kini lebih halus, mengikuti gaya gerak Material 3.

## [1.1.5] — 2026-12-03

### Peningkatan
- Judul di bagian atas halaman kini bergerak seperti One UI: begitu halaman digulir sedikit saja, judul besar langsung menutup dan berganti judul kecil dalam satu gerakan, tanpa bisa berhenti di tengah-tengah. Judul besar baru muncul lagi setelah isi halaman kembali ke paling atas.
- Ikon cari di bagian atas Ringkasan kini muncul dengan gerakan membesar dan meluncur halus saat kolom Cari tergulir ke balik, tidak lagi tiba-tiba.

### Perbaikan
- Judul besar dan judul kecil tidak lagi tampil menumpuk saat digulir, dan judul kecil kini sejajar dengan foto profil atau tombol kembali.
- Sapaan di bawah judul Ringkasan (mis. "Selamat sore, …") tidak lagi terpotong.

## [1.1.4] — 2026-12-03

### Perbaikan
- Jendela pembaruan kini muncul di atas halaman Profil, tidak lagi tertutup.
- Saat pembaruan sudah siap, baris **Pembaruan tersedia** di Profil → Aplikasi kini membuka jendela pembaruan lengkap dengan catatan perubahannya, tidak lagi langsung memuat ulang aplikasi.

## [1.1.3] — 2026-12-03

### Peningkatan
- Layar **Catat** dirancang ulang agar lebih lega dan rapi, dengan gaya One UI dan Material 3. Pilihan Pengeluaran, Pemasukan, dan Transfer kini berupa tombol berpilihan dengan tanda centang, serta wallet, tanggal, dan catatan tampil sebagai pil yang lebih ringan.
- Kategori kini satu baris yang digeser ke samping, jadi nama kategori yang panjang tidak lagi terpotong.
- Papan angka lebih besar dan lebih mudah diketuk. Tombol operator hitung (+ − × ÷) disimpan di balik tombol di samping nominal dan terbuka sendiri saat dibutuhkan. Hapus angka kini ada di papan angka (ketuk untuk hapus satu angka, tahan untuk hapus semua).
- Tulisan di layar Catat tidak lagi tebal semua, hanya nominal, judul, dan pilihan aktif yang ditebalkan.
- Lembar Semua kategori, Pilih wallet, Tanggal, dan Catatan ikut bergaya One UI: judul di tengah, isi dalam kartu, dan daftar wallet dengan pemisah halus.

## [1.1.2] — 2026-12-03

### Perbaikan
- Judul di bagian atas halaman tidak lagi sempat menghilang saat digulir.

### Peningkatan
- Judul besar di bagian atas halaman kini dicetak tebal, sama seperti judul kecilnya.

## [1.1.1] — 2026-12-03

### Peningkatan
- Pilihan tema di Pengaturan → Tampilan kini berupa dua pratinjau layar, Terang dan Gelap, berdampingan dengan tombol pilih di bawahnya.
- Pilihan **Sistem** pindah menjadi saklar **Ikuti pengaturan sistem** di bawah pratinjau. Saat menyala, tema otomatis mengikuti perangkat; mengetuk salah satu pratinjau mematikan saklar.

## [1.1.0] — 2026-12-03

### Perbaikan
- Judul di bagian atas halaman kini bergantian dengan mulus saat digulir: judul besar memudar habis lebih dulu, baru judul kecil di samping tombol kembali memudar masuk. Keduanya tidak lagi tampil menumpuk, termasuk di layar pendek.

### Peningkatan
- Judul kecil di bagian atas kini dicetak tebal agar lebih jelas terbaca.

## [1.0.9] — 2026-12-03

### Peningkatan
- Menu bawah dibuat sedikit lebih besar: ikon, nama menu, dan pil penanda menu aktif kini lebih mudah dilihat dan diketuk.
- Ikon menu Investasi diganti menjadi ikon grafik lilin yang solid.
- Ikon kamera di kolom Cari diganti mikrofon: ketuk, ucapkan kata kunci, dan hasil pencarian langsung terbuka.

### Dihapus
- Tombol scan struk di kolom Cari. Scan struk tetap bisa dibuka dengan menahan tombol + lalu memilih **Scan struk**.

## [1.0.8] — 2026-12-03

### Fitur baru
- Saat ada pembaruan aplikasi, kini muncul jendela yang menampilkan nomor build terbaru beserta daftar perubahannya. Pilih **Perbarui sekarang** untuk langsung memasang, atau **Ingatkan nanti** dan jendela ini muncul lagi beberapa jam kemudian.

### Peningkatan
- Pilihan cepat tombol + kini turun kembali ke tombolnya sambil memudar saat ditutup, tidak lagi menghilang begitu saja.

## [1.0.7] — 2026-12-03

### Fitur baru
- Muncul petunjuk singkat "Tahan + untuk pilihan cepat" di dekat tombol +. Ia hanya tampil satu kali.

### Peningkatan
- Saat halaman digulir dan bagian atas mengecil, kolom Cari berubah menjadi ikon cari di kanan atas.
- Menu bawah dan tombol + dibuat sedikit lebih kecil supaya isi halaman lebih luas.
- Tombol kembali dan gestur geser kembali kini menutup pilihan cepat tombol + lebih dulu.

## [1.0.6] — 2026-12-03

### Fitur baru
- Tombol + di bawah kini bisa ditahan: muncul pilihan cepat Pengeluaran, Pemasukan, Transfer, dan Scan struk. Ketuk biasa tetap membuka form Catat seperti sebelumnya.
- Kolom Cari kini ada di bawah foto profil.

### Peningkatan
- Bagian atas layar lebih lega: hanya foto profil, tanpa deretan tombol.
- Menu bawah kini berupa bilah penuh dengan lima menu dan nama yang selalu terlihat. Kelola pindah ke sana, dan menu yang sedang dibuka ditandai dengan pil.

## [1.0.5] — 2026-12-03

### Perbaikan
- Saat mengganti tema terang atau gelap, warna bilah status di atas layar kini berubah mulus bersamaan dengan isi halaman, tidak lagi berganti lebih dulu.
- Warna bilah status sudah sesuai tema sejak aplikasi pertama dibuka, tanpa sempat tampil warna lain.

## [1.0.4] — 2026-12-03

### Peningkatan
- Warna bilah status di atas layar kini mengikuti tema (terang, gelap, atau hitam pekat), tidak lagi selalu biru tua.

## [1.0.3] — 2026-12-03

### Peningkatan
- Isi halaman kini memudar perlahan saat tergulir ke bawah bilah atas, tidak lagi terpotong lurus.

### Perbaikan
- Saat Profil dibuka, tanda panah kembali kini berada di belakang foto, bukan menimpanya.

## [1.0.2] — 2026-12-03

### Peningkatan
- Penyempurnaan dan perbaikan kecil.
- Pilihan font di Pengaturan bertambah: DM Sans, Manrope, Nunito, Poppins, Outfit, dan Sora. Keterangan di bawah nama font dan catatan unduhan font juga dihapus supaya daftarnya lebih ringkas.

## [1.0.1] — 2026-12-03

### Fitur baru
- **Catatan perubahan** di Profil: lihat apa saja yang baru di setiap versi aplikasi, lengkap dengan tanggalnya.

### Perbaikan
- Bilah atas (foto profil, judul, cari, kamera, kelola) tidak lagi menghilang sesaat ketika Catat atau menu lain dibuka; bilah tetap di tempatnya sampai tertutup penuh oleh menu yang muncul.
- Setelah Profil atau menu lain ditutup, halaman kembali persis ke posisi gulir semula, tidak lagi setengah tergeser.
- Posisi judul halaman kini sama di semua menu, termasuk Profil yang tadinya sedikit lebih tinggi.

## [1.0.0] — 2026-12-03

### Fitur baru
- Nomor versi aplikasi kini tampil di Profil.

### Peningkatan
- Aplikasi dibersihkan dan dirapikan di balik layar supaya tetap ringan dan stabil.
