/* Ukuran huruf angka besar supaya nominal yang panjang tidak keluar dari kartunya.

   Nominal memakai spasi tak-terputus (\u00A0) setelah "Rp", jadi tidak bisa turun
   baris: kalau terlalu lebar, ia menembus tepi kartu. Ukurannya dihitung dari
   panjang teks dan lebar kartu itu sendiri (satuan `cqw`), jadi pas di layar
   sempit mana pun tanpa mengukur lewat JavaScript. Pembungkusnya harus
   `container-type: inline-size` (kelas `[container-type:inline-size]`).

   `em` = taksiran lebar rata-rata satu karakter angka tebal, dalam em. Sedikit
   dilebihkan supaya aman untuk font pilihan pengguna yang lebih lebar. */
export const FIT_EM = 0.6

export function fitFontSize(text, { max = '38px', min = 18, em = FIT_EM } = {}) {
  if (typeof text !== 'string') return max
  const len = Math.max(1, Array.from(text).length)
  return `clamp(${min}px, calc(100cqw / ${(len * em).toFixed(2)}), ${max})`
}
