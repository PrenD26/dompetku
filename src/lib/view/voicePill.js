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
