/* Satu sumber kebenaran menu utama untuk dock (HP) dan rail (laptop).
   Bentuknya [key, label, ikon]:
   - `key`   = nilai tab yang dipakai Dashboard (jangan diganti)
   - `label` = teks yang tampil
   - `ikon`  = nama di PATHS pada ../Icon.jsx (jangan menambah nama baru di sini)

   Daftar ini satu-satunya sumber menu; tampilan dock/rail cukup membacanya —
   jangan menyalin ulang daftarnya di komponen. */
export const NAV_ITEMS = [
  ['ringkasan', 'Ringkasan', 'home'],
  ['riwayat', 'Riwayat', 'chart'],
  ['bersama', 'Bersama', 'users'],
  ['investasi', 'Investasi', 'trend'],
]

/* Tombol Catat di tengah dock memisahkan dua kelompok ini. */
export const NAV_LEFT = NAV_ITEMS.slice(0, 2)
export const NAV_RIGHT = NAV_ITEMS.slice(2)
