/* Warna ikon One UI. Kunci sama dengan sebelumnya, jadi pemanggil lama
   (`TINTS[tint]`) tidak perlu berubah.

   Warnanya FLAT dan diredam (satu warna per kunci, `--tc` di index.css), bukan
   gradasi jenuh: bentuk squircle One UI tetap, tapi tidak ramai di mata.
   Kelas ini dipakai untuk dua gaya: solid (ikon menu) dan tonal via
   `<IconTile soft>` (ikon data berulang seperti riwayat dan kategori).
   `accent` mengikuti warna aksen pilihan pengguna; sisanya TETAP supaya daftar
   tetap berwarna-warni saat aksen diganti. */
export const TINTS = {
  accent: 'oui-tone oui-accent',
  orange: 'oui-tone oui-orange',
  green: 'oui-tone oui-green',
  purple: 'oui-tone oui-purple',
  slate: 'oui-tone oui-slate',
  blue: 'oui-tone oui-blue',
  teal: 'oui-tone oui-teal',
  pink: 'oui-tone oui-pink',
  red: 'oui-tone oui-red',
  amber: 'oui-tone oui-amber',
}
