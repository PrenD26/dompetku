/* Isi pil asisten suara (VoicePill). Dipisah dari komponennya supaya bisa diuji tanpa layar.

   Sejak pil muncul (menunggu mikrofon siap maupun sudah mendengarkan) isinya "Mendengarkan…" dan
   tepinya menyala, jadi tidak ada tulisan yang berganti sesaat. Begitu ada hasil sementara (`text`)
   tulisan itu diganti kalimat yang diucapkan, dan makin panjang kalimatnya makin tinggi pil
   (seperti One UI).
   Hasil akhir tidak ditampilkan di sini: setelah ucapan selesai pil hilang dan alur yang sudah ada
   (form Catat terisi, kartu jawaban, tinjau banyak transaksi) mengambil alih. */
export function pillState({ text } = {}) {
  const heard = String(text ?? '').trim()
  return { label: heard || 'Mendengarkan…', heard }
}

/* Waktu gerak pil: buka melambat di akhir, tutup sedikit lebih cepat (lihat VoicePill). */
export const PILL_OPEN_MS = 320
export const PILL_CLOSE_MS = 220

/* Geometri animasi buka/tutup: lingkaran tumbuh dari tombol AI (asal) sampai menutupi
   seluruh pil. `origin` dan `rect` adalah hasil getBoundingClientRect (viewport).
   Pusat lingkaran boleh berada DI LUAR pil — tombol AI duduk di atas bilah menu,
   sedangkan pil menutupi bilah itu — jadi jarak terjauh dihitung dari nilai absolut. */
export function pillMorph(origin, rect) {
  if (!origin?.width || !origin?.height || !rect?.width || !rect?.height) return null
  const ox = origin.left + origin.width / 2 - rect.left
  const oy = origin.top + origin.height / 2 - rect.top
  const dx = Math.max(Math.abs(ox), Math.abs(rect.width - ox))
  const dy = Math.max(Math.abs(oy), Math.abs(rect.height - oy))
  return { ox, oy, r0: Math.min(origin.width, origin.height) / 2, r1: Math.hypot(dx, dy) }
}
