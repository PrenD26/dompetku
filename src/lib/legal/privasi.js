/* Isi Kebijakan Privasi Avara: satu sumber untuk dua tempat.
   1) Profil → Kebijakan privasi (components/settings/PrivasiPage.jsx).
   2) `/privasi.html`, halaman publik tanpa login (dibuat saat build oleh plugin di vite.config.js).
      Alamat ini yang dipasang di layar persetujuan Google dan di layar masuk.
   Data murni (tanpa JSX/impor) supaya bisa dibaca Node saat build. Ubah teks HANYA di sini, lalu
   perbarui PRIVASI_DIPERBARUI. KONTAK_EMAIL = email yang dipantau; bila dikosongkan, bagian Kontak
   memakai kalimat umum. */
export const PRIVASI_JUDUL = 'Kebijakan Privasi Avara'
export const PRIVASI_DIPERBARUI = '16 Desember 2026'
export const KONTAK_EMAIL = 'frendyrahma26@gmail.com'

export const PRIVASI_PEMBUKA = 'Avara adalah aplikasi pencatat keuangan pribadi dan tabungan bersama. Halaman ini menjelaskan data apa yang dipakai Avara, untuk apa, dan apa yang bisa kamu lakukan dengan data itu. Kami menulisnya sesingkat dan sejelas mungkin.'

/* Tiap bagian: h = judul, p = paragraf, li = butir (opsional, tampil setelah paragraf). */
export const PRIVASI = [
  {
    h: 'Data yang kami simpan',
    p: ['Avara hanya menyimpan apa yang kamu masukkan sendiri atau yang diperlukan agar akunmu berfungsi:'],
    li: [
      'Akun: alamat email, nama, dan foto profil dari akun Google yang kamu pakai untuk masuk. Pengguna mode tamu memakai ID anonim tanpa email.',
      'Data keuangan: transaksi, wallet, kategori, anggaran, tujuan dan tabungan bersama, hutang dan piutang, investasi, transaksi berulang, serta catatan kebiasaan suara.',
      'Pengaturan aplikasi seperti tema, font, dan pilihan keamanan. Sebagian disimpan hanya di perangkatmu.',
    ],
  },
  {
    h: 'Untuk apa data dipakai',
    p: ['Data dipakai semata-mata untuk menjalankan fitur Avara bagimu: menampilkan ringkasan, grafik, dan anggaran, menyinkronkan data antar perangkat, serta memulihkan cadangan. Kami tidak menjual datamu dan tidak memakainya untuk iklan.'],
  },
  {
    h: 'Tempat penyimpanan dan penyedia layanan',
    p: ['Avara memakai beberapa layanan pihak ketiga agar bisa berjalan. Server mereka bisa berada di luar Indonesia, sehingga datamu dapat diproses di sana.'],
    li: [
      'Supabase: menyimpan akun dan data keuanganmu di basis data. Tiap pengguna hanya dapat membaca data miliknya sendiri.',
      'Google: untuk masuk dengan akun Google, dan untuk cadangan ke Google Drive bila kamu mengaktifkannya.',
      'Penyedia model AI (Qwen): hanya dipakai bila Avara AI kamu nyalakan (lihat bagian berikutnya).',
    ],
  },
  {
    h: 'Avara AI dan foto struk',
    p: [
      'Avara AI bersifat pilihan. Saat menyala, foto struk atau dokumen yang kamu pindai, atau pertanyaan yang kamu ketik atau ucapkan, dikirim lewat server kami ke penyedia model AI Qwen untuk dibaca dan dijawab. Isi yang dikirim hanya yang diperlukan untuk permintaan itu.',
      'Saat Avara AI mati, foto struk dibaca langsung di perangkatmu dan tidak diunggah. Avara tidak menyimpan foto struk di servernya.',
    ],
  },
  {
    h: 'Kamera, galeri, dan suara',
    p: ['Kamera dipakai hanya saat kamu membuka Pindai Struk, dan galeri hanya saat kamu memilih foto sendiri. Fitur suara memakai pengenalan suara bawaan peramban atau sistem perangkatmu, yang bisa memproses suara lewat penyedianya (misalnya Google atau Apple). Izin kamera dan mikrofon bisa kamu cabut kapan saja lewat pengaturan perangkat.'],
  },
  {
    h: 'Cadangan Google Drive',
    p: ['Bila kamu mengaktifkan cadangan, Avara meminta izin Google Drive terbatas (drive.file). Avara hanya bisa melihat dan mengelola berkas yang dibuatnya sendiri, tidak bisa membaca berkas lain di Drive-mu. Cadangan itu ada di akun Drive-mu dan bisa kamu hapus dari sana atau dari Avara.'],
  },
  {
    h: 'Berapa lama data disimpan',
    p: ['Data disimpan selama akunmu aktif. Kamu bisa menghapus seluruh data keuanganmu kapan saja lewat Profil → Data & Cadangan → Hapus semua data. Data akun tamu tidak bisa dipulihkan setelah tamu keluar dari sesinya, dan dapat kami hapus dari server.'],
  },
  {
    h: 'Hak dan pilihanmu',
    p: ['Kamu bisa mengekspor transaksi ke CSV, memulihkan atau menghapus cadangan Drive, mematikan Avara AI, mengunci aplikasi dengan PIN, dan menghapus semua data dari dalam aplikasi. Untuk menghapus akun sepenuhnya atau menanyakan data yang kami pegang, hubungi kami lewat bagian Kontak.'],
  },
  {
    h: 'Keamanan',
    p: ['Data dikirim lewat koneksi terenkripsi (HTTPS) dan dipisahkan per pengguna di basis data. Tidak ada sistem yang sepenuhnya bebas risiko, jadi jaga akun Google dan PIN aplikasimu.'],
  },
  {
    h: 'Anak-anak',
    p: ['Avara tidak ditujukan untuk anak di bawah 13 tahun, dan kami tidak dengan sengaja mengumpulkan data mereka.'],
  },
  {
    h: 'Perubahan kebijakan',
    p: ['Bila kebijakan ini berubah, tanggal pembaruan di atas ikut diperbarui, dan perubahan penting kami sampaikan lewat catatan perubahan aplikasi.'],
  },
]

export const KONTAK_TEKS = KONTAK_EMAIL
  ? `Pertanyaan soal privasi atau permintaan penghapusan akun dapat dikirim ke ${KONTAK_EMAIL}.`
  : 'Pertanyaan soal privasi atau permintaan penghapusan akun dapat disampaikan langsung kepada pengembang Avara, yaitu orang yang membagikan aplikasi ini kepadamu.'
