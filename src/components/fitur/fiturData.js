/* Katalog "Semua fitur": alat yang dipakai sesekali dan hasilnya berupa jawaban. Daftar hidup yang dilihat
   rutin (Tagihan berulang, Arus ke depan) ada di Rencana → Rutin, bukan di sini.
   Bentuk item: [kunci, label, ikon, warna]. Kunci dijalankan `Dashboard.runFitur`: `kategori` dan `cocok`
   membuka panelnya sendiri, sisanya lewat `toolRequest` menjadi permintaan ke Rencana (layar kedua atau lembar). */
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

const VIEWS = { sehat: 'kesehatan', harga: 'harga-barang', target: 'target-tahun', perjalanan: 'perjalanan', label: 'label-acara' }

/* Permintaan untuk `openRencana`: layar kedua (`view`) atau lembar (`modal`) milik Rencana. */
export const toolRequest = (key) => (VIEWS[key] ? { view: VIEWS[key] } : { modal: key })
