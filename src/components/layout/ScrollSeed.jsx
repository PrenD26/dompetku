import { useLayoutEffect, useRef } from 'react'

/* Menetapkan posisi gulir scroller panel SEBELUM OneHeader di bawahnya terpasang.

   Pengaturan, Wallet & kategori, Anggaran, dst. semuanya berbagi SATU scroller (isi Modal
   hanya ditukar). Tanpa ini halaman baru mewarisi gulir halaman sebelumnya: OneHeader membaca
   gulir > 8 px saat dipasang, langsung menutup jadi kecil, dan isi bagian atas (tab
   Wallet/Kategori, awal daftar) terselip di balik bilah.

   Pasang SEBELUM isi panel (saudara yang lebih dulu): layout effect berjalan berurutan menurut
   pohon, jadi efek ini selesai lebih dulu daripada efek OneHeader di saudara sesudahnya.
   `key` = panel aktif, supaya jalan lagi tiap panel berganti. `y` = posisi awal (0 untuk
   panel baru; posisi tersimpan saat kembali ke Pengaturan). */
export default function ScrollSeed({ y = 0 }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    for (let p = ref.current?.parentElement; p; p = p.parentElement) {
      const o = getComputedStyle(p).overflowY
      if (o === 'auto' || o === 'scroll') {
        if (p.scrollTop !== y) p.scrollTop = y
        return
      }
    }
  }, [])
  return <span ref={ref} hidden aria-hidden="true" />
}
