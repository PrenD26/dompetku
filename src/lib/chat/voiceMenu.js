/* Perintah "buka menu …" lewat suara. Murni (tanpa React/DOM/jaringan) dan hanya
   mengenali nama menu yang benar-benar ada di aplikasi, jadi ucapan lain tetap
   jatuh ke parser catat/cari seperti biasa.

   Menu yang bisa dibuka: tiga tab utama, panel Kelola milik Dashboard, dan
   sub-halaman Pengaturan. Halaman Pengaturan dibuka lewat panel `menu` dengan
   `page` awal; Dashboard yang mendorong entri riwayatnya (lihat `initialPage`
   di Settings).

   Contoh: "buka menu preferensi", "tampilkan riwayat", "menu anggaran". */

import { NAV_ITEMS } from '../../components/layout/items.js'

const norm = (s) => String(s ?? '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()

/* Menu Investasi (dulu bernama Aset): "portofolio" ikut membukanya. */
const EXTRA_ALIAS = { investasi: ['portofolio'] }

const TARGETS = [
  ...NAV_ITEMS.map(([key, label]) => ({
    aliases: key === 'ringkasan' ? [label, 'beranda', 'home', 'halaman utama'] : [label, ...(EXTRA_ALIAS[key] ?? [])],
    tab: key,
    label,
  })),
  /* Menu Aset (dulu Keuangan, dan sebelumnya Kekayaan, di bilah bawah). Ucapan "kekayaan" tanpa "menu"
     tetap diarahkan ke rincian Total Kekayaan di bawah. */
  { aliases: ['aset', 'keuangan'], tab: 'kekayaan', label: 'Aset' },
  /* Pengaturan (panel `menu`). */
  { aliases: ['pengaturan'], panel: 'menu', label: 'Pengaturan' },
  { aliases: ['profil'], panel: 'menu', page: 'profile', label: 'Profil' },
  { aliases: ['preferensi', 'tampilan', 'tema', 'font', 'ukuran font'], panel: 'menu', page: 'prefs', label: 'Preferensi' },
  { aliases: ['avara ai', 'avara', 'ai'], panel: 'menu', page: 'avara', label: 'Avara AI' },
  { aliases: ['kebiasaan suara', 'memori avara', 'memori ai'], panel: 'menu', page: 'memori', label: 'Kebiasaan suara' },
  { aliases: ['cadangan', 'cadangan data', 'cadangan dan data', 'backup', 'ekspor', 'ekspor data'], panel: 'menu', page: 'data', label: 'Data & Cadangan' },
  { aliases: ['keamanan', 'keamanan dan privasi', 'privasi', 'pin', 'kunci aplikasi'], panel: 'menu', page: 'lock', label: 'Keamanan & Privasi' },
  { aliases: ['hapus data', 'hapus semua data'], panel: 'menu', page: 'wipe', label: 'Hapus semua data' },
  /* Panel Kelola milik Dashboard. */
  { aliases: ['wallet dan kategori', 'kelola', 'kelola keuangan', 'wallet', 'dompet'], panel: 'kelola', label: 'Wallet dan kategori' },
  { aliases: ['kategori', 'daftar kategori'], panel: 'kelola', kelolaTab: 'kategori', label: 'Kategori' },
  { aliases: ['saran'], tab: 'rencana', modal: 'saran', label: 'Saran' },
  { aliases: ['anggaran', 'budget', 'siklus', 'siklus keuangan'], tab: 'rencana', rencSub: 'anggaran', label: 'Anggaran' },
  { aliases: ['tujuan tabungan', 'tujuan', 'tabungan'], tab: 'rencana', rencSub: 'tabungan', label: 'Tabungan' },
  { aliases: ['tabungan bersama', 'bersama'], tab: 'rencana', rencSub: 'tabungan', shared: true, label: 'Tabungan bersama' },
  { aliases: ['hutang piutang', 'hutang', 'utang', 'piutang', 'tagihan', 'tagihan jadwal', 'tagihan dan jadwal'], panel: 'hutang-piutang', label: 'Hutang & piutang' },
  { aliases: ['transaksi berulang', 'berulang', 'langganan'], tab: 'rencana', rencSub: 'rutin', modal: 'recur', label: 'Transaksi berulang' },
  { aliases: ['impor transaksi', 'impor'], panel: 'impor', label: 'Impor transaksi' },
  { aliases: ['rincian kekayaan', 'kekayaan'], panel: 'kekayaan', label: 'Total Kekayaan' },
  { aliases: ['arus kas', 'arus ke depan'], tab: 'rencana', view: 'arus-kas', label: 'Arus ke depan' },
  { aliases: ['daftar wallet', 'pilih wallet'], panel: 'wallets', label: 'Total Saldo' },
  { aliases: ['catat transaksi', 'tambah transaksi', 'catat'], panel: 'transaksi', label: 'Catat transaksi' },
  { aliases: ['cari transaksi', 'pencarian', 'cari'], panel: 'cari', label: 'Cari transaksi' },
]

const BY_ALIAS = new Map()
for (const target of TARGETS) for (const alias of target.aliases) BY_ALIAS.set(norm(alias), target)

const LEAD = /^(?:(?:tolong|coba|ayo|mau|saya|aku|dong|bisa|silakan)\s+)*(?:buka(?:kan)?|tampilkan|tampilin|tunjukkan|tunjukin)\s+(?:(?:menu|halaman|tab|panel|layar)\s+)?(.+)$/i
const MENU_ONLY = /^(?:(?:tolong|coba|ayo|mau|saya|aku|dong|bisa|silakan)\s+)*menu\s+(.+)$/i
const TRAILING = /(?:\s+(?:dong|ya|sih|deh|aja|saja|sekarang|please))+$/i

/** Ucapan → `{ kind:'menu', tab, rencSub?, view?, modal? }` atau `{ kind:'menu', panel, page?, kelolaTab?, label }`; null bila bukan perintah buka menu. */
export function parseMenuVoice(text) {
  const raw = String(text ?? '').trim()
  if (!raw) return null
  const hit = LEAD.exec(raw) || MENU_ONLY.exec(raw)
  if (!hit) return null
  const key = norm(hit[1]).replace(TRAILING, '').trim()
  const target = BY_ALIAS.get(key)
  if (!target) return null
  return {
    kind: 'menu',
    ...(target.tab
      ? {
          tab: target.tab,
          ...(target.rencSub ? { rencSub: target.rencSub } : {}),
          ...(target.view ? { view: target.view } : {}),
          ...(target.modal ? { modal: target.modal } : {}),
        }
      : {
          panel: target.panel,
          ...(target.page ? { page: target.page } : {}),
          ...(target.kelolaTab ? { kelolaTab: target.kelolaTab } : {}),
        }),
    label: target.label,
  }
}
