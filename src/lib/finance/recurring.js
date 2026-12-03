// Tanggal jatuh tempo di suatu bulan; tanggal 29-31 menyesuaikan bulan yang lebih pendek
export const occurrence = (year, month0, day) => {
  const last = new Date(year, month0 + 1, 0).getDate()
  return new Date(year, month0, Math.min(day, last)).toLocaleDateString('en-CA')
}

// Jatuh tempo pertama: bulan ini kalau tanggalnya belum lewat, kalau sudah lewat bulan depan
export const firstDue = (day, from = new Date()) => {
  const thisMonth = occurrence(from.getFullYear(), from.getMonth(), day)
  const today = from.toLocaleDateString('en-CA')
  return thisMonth >= today ? thisMonth : occurrence(from.getFullYear(), from.getMonth() + 1, day)
}