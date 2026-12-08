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

/* Kolom ketik asisten (AskBar): dipakai pil yang terbuka dengan ketuk tombol AI dan kolom tanya
   lanjutan di kartu jawaban. Mik di kolom itu mendikte: kalimat yang terdengar ditampilkan langsung
   di belakang teks yang sudah diketik, dan baru menjadi isi kolom setelah dikte selesai. Kolom tidak
   pernah mengirim sendiri; hanya tombol kirim (atau Enter) yang mengirim. */
export const joinDraft = (...parts) => parts.map((p) => String(p ?? '').trim()).filter(Boolean).join(' ')
export const canSend = (text) => String(text ?? '').trim().length > 0
/* Isi kolom yang tampil: selama dikte, ketikan + kalimat yang sedang terdengar. */
export const askValue = ({ draft = '', heard = '', dictating = false } = {}) => (dictating ? joinDraft(draft, heard) : String(draft ?? ''))
export function askPlaceholder({ dictating = false, follow = false } = {}) {
  if (dictating) return 'Mendengarkan…'
  return follow ? 'Tanya lanjutan…' : 'Tanya atau catat…'
}
/* Contoh yang tampil di atas pil selama kolom masih kosong; mengetuknya mengisi kolom (belum mengirim). */
export const ASK_EXAMPLES = [
  { label: 'Pengeluaran bulan ini', text: 'pengeluaran bulan ini' },
  { label: 'Total kekayaan', text: 'total kekayaan' },
]

/* Waktu gerak pil: buka melambat di akhir, tutup sedikit lebih cepat (lihat VoicePill). */
export const PILL_OPEN_MS = 320
export const PILL_CLOSE_MS = 220
/* Waktu gerak pil di atas. Berikut waktu untuk perilaku suaranya:
   - TAP_GUARD: setelah tombol AI dilepas, ketukan yang "menyusul" (browser mengirim klik ke apa pun yang
     kini ada di bawah jari: tombol AI sudah hilang dan pil muncul persis di tempatnya) diabaikan selama
     ini, supaya pil tidak langsung menutup sendiri.
   - SILENCE: mode dengar-terus memproses ucapan setelah sekian lama tidak ada suara baru.
   - FLUSH: saat tombol dilepas sebelum teks sempat tertangkap, tunggu sebentar hasil terakhir pengenal suara.
   - HOLD: tekan ≥ ini = tahan (bicara selagi ditahan); lebih singkat = ketuk. */
export const VOICE_TAP_GUARD_MS = 600
export const VOICE_SILENCE_MS = 1500
export const VOICE_FLUSH_MS = 900
export const VOICE_HOLD_MS = 350
/* `until` = batas waktu penjagaan (Infinity selama tombol AI masih ditekan). true = klik penutup boleh bekerja. */
export const dismissAllowed = (now, until) => now >= until

/* Ruang ekstra di luar kotak pil untuk cahaya tepi (`voice-pill-glow` 2 px, blur `::before`
   ±17 px) dan bayangan lembut (±26 px). Tanpa ini lingkaran selesai tepat di tepi kotak,
   lalu clip-path dilepas dan cahaya di sisi terjauh muncul mendadak. */
export const PILL_HALO = 36

/* Geometri animasi buka/tutup: lingkaran tumbuh dari tombol AI (asal) sampai menutupi
   seluruh pil DAN cahaya di sekelilingnya. `origin` dan `rect` adalah hasil
   getBoundingClientRect (viewport). Pusat lingkaran boleh berada DI LUAR pil — tombol AI
   duduk di atas bilah menu, sedangkan pil menutupi bilah itu — jadi jarak terjauh dihitung
   dari nilai absolut. */
export function pillMorph(origin, rect) {
  if (!origin?.width || !origin?.height || !rect?.width || !rect?.height) return null
  const ox = origin.left + origin.width / 2 - rect.left
  const oy = origin.top + origin.height / 2 - rect.top
  const dx = Math.max(Math.abs(ox), Math.abs(rect.width - ox))
  const dy = Math.max(Math.abs(oy), Math.abs(rect.height - oy))
  return {
    ox,
    oy,
    r0: Math.min(origin.width, origin.height) / 2,
    r1: Math.hypot(dx + PILL_HALO, dy + PILL_HALO),
  }
}
