/* Satu sumber kebenaran menu utama untuk dock (HP) dan rail (laptop).
   Bentuknya [key, label, ikon]:
   - `key`   = nilai tab yang dipakai Dashboard (jangan diganti)
   - `label` = teks yang tampil
   - `ikon`  = nama di PATHS pada ../Icon.jsx (jangan menambah nama baru di sini)

   Daftar ini satu-satunya sumber menu; tampilan dock/rail cukup membacanya —
   jangan menyalin ulang daftarnya di komponen. */
export const NAV_ITEMS = [
  ['ringkasan', 'Ringkasan', 'home'],
  ['riwayat', 'Riwayat', 'receipt'],
  ['investasi', 'Investasi', 'invest'],
]

/* Menu utama HP, sama untuk kedua gaya bilah (Preferensi → Tampilan → Navigasi: Dock One UI atau
   Klasik Material 3; keduanya hanya beda tampilan bilah, isi menunya identik). Lima tujuan menurut
   maksud pengguna: Rencana = anggaran dan tabungan, Kekayaan = wallet, hutang dan piutang,
   Investasi = halaman investasi utuh. Pengaturan tidak jadi tab: ia dibuka dari foto profil di
   header. Laptop tetap memakai `NAV_ITEMS`. */
export const NAV_ITEMS_MOBILE = [
  ['ringkasan', 'Ringkasan', 'home'],
  ['riwayat', 'Riwayat', 'receipt'],
  ['rencana', 'Rencana', 'plan'],
  ['kekayaan', 'Kekayaan', 'wallet'],
  ['investasi', 'Investasi', 'invest'],
]
