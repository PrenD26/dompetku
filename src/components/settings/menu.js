/* Menu utama Pengaturan. Satu sumber untuk tampilan HP (Settings.jsx) dan laptop
   (DesktopSettings.jsx), supaya ikon, warna, dan judul tidak berbeda lagi. */
export const MENU = {
  prefs: { icon: 'set-pref', tint: 'pink', title: 'Preferensi' },
  data: { icon: 'cloud', tint: 'blue', title: 'Data & Cadangan' },
  notifs: { icon: 'bell', tint: 'amber', title: 'Notifikasi' },
  lock: { icon: 'set-shield', tint: 'green', title: 'Keamanan & Privasi' },
  guide: { icon: 'set-guide', tint: 'amber', title: 'Panduan' },
  updates: { icon: 'set-update', tint: 'slate', title: 'Pembaruan' },
  wrapped: { icon: 'sparkles', tint: 'pink', title: 'Avara Wrapped' },
  avara: { icon: 'ai', tint: 'blue', title: 'Avara AI' },
}
