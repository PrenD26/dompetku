/* Isi pil asisten suara (VoicePill). Dipisah dari komponennya supaya bisa diuji tanpa layar.

   - Menunggu mikrofon siap (`wait`): pil "Tanya Avara…" tanpa cahaya.
   - Mendengarkan (`listen`): "Mendengarkan…", tepi pil menyala, dan teks yang sedang didengar
     (`text`, hasil sementara) tampil di atas pil.
   Hasil akhir tidak ditampilkan di sini: setelah ucapan selesai pil hilang dan alur yang sudah ada
   (form Catat terisi, kartu jawaban, tinjau banyak transaksi) mengambil alih. */
export function pillState({ phase, text } = {}) {
  if (phase === 'listen') return { label: 'Mendengarkan…', heard: String(text ?? '').trim(), glow: true }
  return { label: 'Tanya Avara…', heard: '', glow: false }
}
