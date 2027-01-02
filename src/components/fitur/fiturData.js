/* Katalog "Semua fitur": alat yang dipakai sesekali dan hasilnya berupa jawaban. Daftar hidup yang dilihat
   rutin (Tagihan berulang, Arus ke depan) ada di Rencana → Rutin, bukan di sini.
   Bentuk item: [kunci, label, ikon, warna]. Kunci dijalankan `Dashboard.runFitur`: `kategori` dan `cocok`
   membuka panelnya sendiri, sisanya tampil sebagai lembar di halaman yang sedang dibuka. */
export const GROUPS = [
  ['Pantau', [
    ['sehat', 'Cek kesehatan', 'av-check-circle', 'green'],
    ['rekap', 'Rekap siklus', 'chart', 'orange'],
    ['harga', 'Harga barang', 'receipt', 'blue'],
  ]],
  ['Rencanakan', [
    ['target', 'Target', 'trend', 'purple'],
    ['ingin', 'Daftar keinginan', 'av-tag', 'blue'],
    ['beli', 'Aman beli ini?', 'av-lightbulb', 'green'],
    ['proyeksi', 'Simulasi', 'av-calc', 'blue'],
    ['perjalanan', 'Perjalanan', 'trend', 'blue'],
  ]],
  ['Kelola', [
    ['kategori', 'Kategori', 'av-shapes', 'purple'],
    ['cocok', 'Cocokkan saldo', 'av-check-circle', 'teal'],
    ['label', 'Label acara', 'tag', 'purple'],
    ['zakat', 'Zakat & sedekah', 'av-cash', 'green'],
  ]],
]
export const ALL = GROUPS.flatMap(([, items]) => items)

export const DEFAULT_FAV = ['sehat', 'beli', 'proyeksi', 'cocok']
export const FAV_KEY = 'avara:alat-favorit'
export const MAX_FAV = 4

export const labelOf = (key, label, tahun) => (key === 'target' ? `Target ${tahun}` : label)

/* Favorit tersimpan: kunci yang sudah tidak ada dibuang (mis. Arus ke depan dan Tagihan berulang, yang
   pindah ke Rutin). Daftar kosong karena pengguna memang mengosongkannya dihormati; kosong karena semua
   kuncinya sudah tidak ada kembali ke bawaan. */
export function cleanFav(saved) {
  if (!Array.isArray(saved)) return DEFAULT_FAV
  const kept = saved.filter((k) => ALL.some(([key]) => key === k)).slice(0, MAX_FAV)
  return kept.length === 0 && saved.length > 0 ? DEFAULT_FAV : kept
}

/* Fitur yang tampil sebagai lembar di atas halaman yang sedang dibuka (`AlatSheet`). Kategori dan
   Cocokkan saldo punya panel sendiri. */
const VIEWS = { kesehatan: 'sehat', 'harga-barang': 'harga', 'target-tahun': 'target', perjalanan: 'perjalanan', 'label-acara': 'label' }
const MODALS = ['rekap', 'ingin', 'beli', 'proyeksi', 'zakat']

/* Kunci lembar untuk sebuah permintaan `openRencana` (widget, suara, Pengaturan), atau null bila permintaan
   itu memang milik halaman Rencana. */
export const alatDari = (req = {}) => VIEWS[req.view] ?? (MODALS.includes(req.modal) ? req.modal : null)
