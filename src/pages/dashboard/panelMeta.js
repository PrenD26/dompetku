/* Pengaturan (kunci panel `menu`: profil + menu Kelola) dan semua halaman yang dibuka darinya
   tampil sebagai panel layar penuh (bukan lembar dari bawah), lewat `KelolaFrame`. `cari` dan
   `scan` ikut: halaman penuh berlatar `--base` dengan kartu putih besar (gaya
   One UI / iOS), bukan lembar putih. `menu` sendiri tidak dibungkus `KelolaFrame` karena
   `Settings` memegang bingkainya sendiri (lihat `KelolaFrame on=` di render panel). */
export const KELOLA_FULL = new Set(['menu', 'kelola', 'hutang-piutang', 'impor', 'kekayaan', 'wallets', 'cari', 'scan'])

/* Nama dialog untuk pembaca layar. Satu peta di sini supaya `aria-label` panel
   tidak perlu ditulis ulang di setiap cabang render, dan panel baru otomatis
   punya nama wajar. */
export const PANEL_LABEL = {
  cari: 'Cari transaksi',
  edit: 'Edit Transaksi',
  kekayaan: 'Total Kekayaan',
  wallets: 'Total Saldo',
  menu: 'Pengaturan',
  wallet: 'Tambah wallet',
  kategori: 'Tambah kategori',
  scan: 'Pindai struk',
  batch: 'Tinjau transaksi',
  transaksi: 'Transaksi Baru',
  impor: 'Impor transaksi',
  saldo: 'Sesuaikan saldo',
  'cocok-saldo': 'Cocokkan saldo',
  kelola: 'Wallet dan kategori',
  'hutang-piutang': 'Hutang & piutang',
  konfirmasi: 'Konfirmasi tagihan',
}
