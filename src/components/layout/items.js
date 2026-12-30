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
  ['investasi', 'Aset', 'invest'],
]

/* Menu utama HP, sama untuk kedua gaya bilah (Preferensi → Tampilan → Navigasi: Dock One UI atau
   Klasik Material 3; keduanya hanya beda tampilan bilah, isi menunya identik). Lima tujuan menurut
   maksud pengguna: Rencana = anggaran dan tabungan, Keuangan = wallet, hutang dan piutang,
   Aset = halaman investasi dan aset fisik. Pengaturan tidak jadi tab: ia dibuka dari foto profil di
   header. */
export const NAV_ITEMS_MOBILE = [
  ['ringkasan', 'Ringkasan', 'home'],
  ['riwayat', 'Riwayat', 'receipt'],
  ['rencana', 'Rencana', 'plan'],
  ['kekayaan', 'Keuangan', 'wallet'],
  ['investasi', 'Aset', 'invest'],
]

/* Sidebar laptop: isi Rencana dan Keuangan jadi menu langsung, dikelompokkan. Tab-nya tetap sama dengan HP;
   `sub` = segmen halaman itu (`rencSub` / `kekSub` di Dashboard). Grup ber-`tab` memakai penanda
   `data-nav-item` dan "Bagian <judul>" + `data-seg`, supaya tur Guide menemukan menunya seperti di HP. */
export const RAIL_GROUPS = [
  { items: [
    { key: 'ringkasan', label: 'Ringkasan', icon: 'home', tab: 'ringkasan' },
    { key: 'riwayat', label: 'Riwayat', icon: 'receipt', tab: 'riwayat' },
  ] },
  { title: 'Rencana', tab: 'rencana', items: [
    { key: 'anggaran', label: 'Anggaran', icon: 'plan', tab: 'rencana', sub: 'anggaran' },
    { key: 'tabungan', label: 'Tabungan', icon: 'av-piggy', tab: 'rencana', sub: 'tabungan' },
    { key: 'bersama', label: 'Tabungan bersama', icon: 'users', tab: 'rencana', sub: 'bersama' },
  ] },
  { title: 'Keuangan', tab: 'kekayaan', items: [
    { key: 'wallet', label: 'Wallet', icon: 'wallet', tab: 'kekayaan', sub: 'wallet' },
    { key: 'hutang', label: 'Hutang & piutang', icon: 'av-loan', tab: 'kekayaan', sub: 'hutang' },
  ] },
  { title: 'Aset', items: [
    { key: 'investasi', label: 'Aset', icon: 'invest', tab: 'investasi' },
  ] },
  { title: 'Kelola', items: [
    { key: 'kategori', label: 'Kategori', icon: 'av-shapes', tab: 'kekayaan', sub: 'kategori' },
  ] },
]

/* Menu sidebar yang sedang aktif. */
export const railActive = (tab, rencSub, kekSub) => RAIL_GROUPS.flatMap((g) => g.items)
  .find((i) => i.tab === tab && (!i.sub || i.sub === (tab === 'rencana' ? rencSub : kekSub))) ?? null
