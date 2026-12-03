/* Pembungkus `read-excel-file` untuk impor XLSX.
   Dimuat dinamis dari `impor.js`, jadi pustaka ini tidak ikut bundel awal.
   `read-excel-file` dipilih karena kecil, aktif dirawat, dan hanya membaca
   berkas di perangkat (tidak ada unggahan). */

/* Mengembalikan matriks sel mentah: string, angka, Date, atau null. */
export async function readXlsxMatrix(file) {
  const { default: readXlsxFile } = await import('read-excel-file')
  const rows = await readXlsxFile(file)
  return (rows || []).map((r) => (Array.isArray(r) ? r : []))
}
