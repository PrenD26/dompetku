/* Isi pil asisten suara (VoicePill). Dipisah dari komponennya supaya bisa diuji tanpa layar.

   - Menunggu mikrofon siap (`wait`): pil "Tanya Avara…" tanpa cahaya.
   - Mendengarkan (`listen`): tepi pil menyala. Sebelum pengguna bicara pil berisi "Mendengarkan…";
     begitu ada hasil sementara (`text`) tulisan itu diganti kalimat yang diucapkan, dan makin
     panjang kalimatnya makin tinggi pil (seperti One UI).
   Hasil akhir tidak ditampilkan di sini: setelah ucapan selesai pil hilang dan alur yang sudah ada
   (form Catat terisi, kartu jawaban, tinjau banyak transaksi) mengambil alih. */
export function pillState({ phase, text } = {}) {
  if (phase === 'listen') {
    const heard = String(text ?? '').trim()
    return { label: heard || 'Mendengarkan…', heard, glow: true }
  }
  return { label: 'Tanya Avara…', heard: '', glow: false }
}
