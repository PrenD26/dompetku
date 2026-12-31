/* Daftar keinginan, disimpan di metadata akun (`avara_ingin`): [{ id, name, price, since }].
   `since` = tanggal terakhir ditanya (YYYY-MM-DD). Setelah 7 hari barangnya ditanyakan lagi. Fungsi murni. */
export const MAKS_INGIN = 30
export const HARI_TUNGGU = 7

export const hariIni = (d = new Date()) => d.toLocaleDateString('en-CA')

export const bersihkanIngin = (v) => (Array.isArray(v) ? v : [])
  .filter((x) => x && x.id && x.name && Number(x.price) > 0 && x.since)

export const umur = (item, today = hariIni()) =>
  Math.round((new Date(today + 'T00:00:00') - new Date(item.since + 'T00:00:00')) / 86400000)

export const perluDitanya = (list, today = hariIni()) =>
  bersihkanIngin(list).filter((x) => umur(x, today) >= HARI_TUNGGU)
