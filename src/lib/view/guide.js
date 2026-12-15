import { useEffect, useState } from 'react'

/* Guide (panduan pemakaian untuk pengguna awam).

   Satu sumber untuk isi panduan dan kemajuan belajarnya. Komponen hanya menggambar:
   - `components/guide/GuidePage.jsx`  halaman Pengaturan → Guide (daftar topik)
   - `components/guide/GuideTour.jsx`  tur dengan sorotan di atas aplikasi
   - `components/guide/GuideHost.jsx`  pemasang tur + sambutan untuk pengguna baru (di Dashboard)
   - `components/guide/GuideArt.jsx`   ilustrasi, dipilih lewat `art` di tiap langkah

   Cara memulai dari mana saja: `startGuide('mulai')` (tur singkat) atau `startGuide('<id topik>')`.
   Host mendengarkan peristiwa itu dan menunggu panel yang sedang menutup selesai.

   Langkah = { tab?, target?, art, title, text }.
   - `tab`    menu yang harus aktif (Host memindahkannya lewat Dashboard).
   - `target` penyeleksi CSS elemen yang disorot. Tanpa target, atau elemennya tidak ketemu
              (mis. laptop tidak punya Dock), kartu tampil di tengah layar tanpa sorotan.
   Kemajuan disimpan per pengguna di perangkat ini (`avara:guide:<uid>`). */

export const GUIDE_EVENT = 'avara:guide'
export const GUIDE_CHANGED = 'avara:guide-changed'

const nav = (k) => `[data-nav-item="${k}"]`
const PLUS = '[aria-label="Catat transaksi"]'
const AI = '.ai-fab'
const PROFIL = 'button[aria-label="Pengaturan"]'
const WIDGET = '.wgt'

const S = {
  plus: { tab: 'ringkasan', target: PLUS, art: 'catat', title: 'Catat dengan tombol +', text: 'Ketuk untuk mencatat. Tahan sebentar untuk menu cepat: Scan struk, Transfer, Pemasukan, atau Pengeluaran.' },
  ai: { tab: 'ringkasan', target: AI, art: 'suara', title: 'Catat dengan suara', text: 'Tahan tombol bintang lalu ucapkan, misalnya "beli kopi 25 ribu". Avara menyiapkan catatannya untukmu.' },
  riwayat: { tab: 'riwayat', target: nav('riwayat'), art: 'riwayat', title: 'Semua catatan ada di Riwayat', text: 'Lihat transaksi per hari, cari, dan ubah catatan yang keliru.' },
  ringkasan: { tab: 'ringkasan', target: WIDGET, art: 'ringkasan', title: 'Ringkasan: uangmu sekilas', text: 'Sisa uang siklus ini, anggaran, hutang, dan tujuan tabungan tampil sebagai widget.' },
  profil: { tab: 'ringkasan', target: PROFIL, art: 'profil', title: 'Foto profil membuka Pengaturan', text: 'Di sana ada akun, tampilan, keamanan, cadangan data, dan Guide ini.' },
  rencana: { tab: 'rencana', target: nav('rencana'), art: 'rencana', title: 'Rencana: atur jatah belanja', text: 'Buat anggaran per kategori supaya pengeluaran tidak melewati batas. Avara memberi tahu saat hampir habis.' },
  tabungan: { tab: 'rencana', art: 'tabungan', title: 'Tabungan untuk tujuanmu', text: 'Pindah ke segmen Tabungan untuk membuat tujuan, menambah dana, dan melihat kemajuannya.' },
  kekayaan: { tab: 'kekayaan', target: nav('kekayaan'), art: 'kekayaan', title: 'Kekayaan: semua uangmu', text: 'Wallet, hutang dan piutang, serta kategori ada di sini.' },
  hutang: { tab: 'kekayaan', art: 'hutang', title: 'Catat hutang dan piutang', text: 'Buka segmen Hutang untuk mencatat uang yang kamu pinjam atau pinjamkan, lalu catat pelunasannya.' },
  investasi: { tab: 'investasi', target: nav('investasi'), art: 'investasi', title: 'Investasi: pantau hasilnya', text: 'Portofolio menunjukkan nilai dan return. Segmen Pasar menampilkan harga saham, emas, dan kripto.' },
  aiPil: { tab: 'ringkasan', target: AI, art: 'suara', title: 'Avara AI di tombol bintang', text: 'Ketuk untuk mengetik, tahan untuk bicara. Cocok untuk mencatat cepat.' },
  tanya: { tab: 'ringkasan', art: 'tanya', title: 'Bisa juga bertanya', text: 'Tanyakan sisa uang atau pengeluaran bulan ini, Avara menjawab dari catatanmu.' },
}

/* Topik di halaman Guide. `icon` = nama di Icon.jsx, `art` = ilustrasi kecil di daftar. */
export const TOPICS = [
  { id: 'catat', icon: 'plus', art: 'catat', title: 'Mencatat transaksi', desc: 'Ketuk +, tahan untuk menu cepat', steps: [S.plus, S.ai, S.riwayat] },
  { id: 'ringkasan', icon: 'home', art: 'ringkasan', title: 'Membaca Ringkasan', desc: 'Sisa uang, anggaran, dan widget', steps: [S.ringkasan, S.profil] },
  { id: 'rencana', icon: 'chart', art: 'rencana', title: 'Anggaran dan Tabungan', desc: 'Atur jatah belanja di menu Rencana', steps: [S.rencana, S.tabungan] },
  { id: 'hutang', icon: 'hand-holding-dollar', art: 'hutang', title: 'Hutang dan piutang', desc: 'Catat pinjaman dan pelunasan', steps: [S.kekayaan, S.hutang] },
  { id: 'investasi', icon: 'invest', art: 'investasi', title: 'Investasi', desc: 'Portofolio dan harga pasar', steps: [S.investasi] },
  { id: 'suara', icon: 'mic', art: 'suara', title: 'Suara dan Avara AI', desc: 'Catat dengan bicara atau ketik', steps: [S.aiPil, S.tanya] },
]

/* Tur singkat: satu langkah pilihan dari tiap bagian utama. */
export const TOUR_ID = 'mulai'
const TOUR = [S.plus, S.ai, S.ringkasan, S.rencana, S.kekayaan, S.profil]

/** Langkah untuk tur (`'mulai'`) atau satu topik; kosong bila id tidak dikenal. */
export function guideSteps(id) {
  if (id === TOUR_ID) return TOUR.map((s) => ({ ...s }))
  const t = TOPICS.find((x) => x.id === id)
  return t ? t.steps.map((s) => ({ ...s })) : []
}

const keyOf = (uid) => `avara:guide:${uid}`
const EMPTY = { done: [], welcomed: false, opened: false }

export function readGuide(uid) {
  try {
    const raw = JSON.parse(localStorage.getItem(keyOf(uid)) || 'null')
    if (!raw || typeof raw !== 'object') return { ...EMPTY }
    return {
      done: Array.isArray(raw.done) ? raw.done.filter((x) => typeof x === 'string') : [],
      welcomed: !!raw.welcomed,
      opened: !!raw.opened,
    }
  } catch { return { ...EMPTY } }
}

function save(uid, next) {
  try { localStorage.setItem(keyOf(uid), JSON.stringify(next)) } catch { /* penyimpanan penuh atau diblokir */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(GUIDE_CHANGED))
}

export function markDone(uid, id) {
  const g = readGuide(uid)
  if (!g.done.includes(id)) save(uid, { ...g, done: [...g.done, id] })
}
export function markWelcomed(uid) {
  const g = readGuide(uid)
  if (!g.welcomed) save(uid, { ...g, welcomed: true })
}
export function markOpened(uid) {
  const g = readGuide(uid)
  if (!g.opened) save(uid, { ...g, opened: true })
}
/** Hapus tanda selesai. Sambutan dan lencana "Baru" tidak muncul lagi. */
export function resetGuide(uid) {
  const g = readGuide(uid)
  save(uid, { ...g, done: [] })
}

/** Jumlah topik (bukan tur) yang sudah selesai. */
export function topicsDone(g) {
  return TOPICS.filter((t) => g.done.includes(t.id)).length
}

export function startGuide(id = TOUR_ID) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(GUIDE_EVENT, { detail: { id } }))
}

/** Kemajuan Guide yang selalu segar: ikut berubah saat tur selesai atau diulang. */
export function useGuideProgress(uid) {
  const [g, setG] = useState(() => readGuide(uid))
  useEffect(() => {
    const on = () => setG(readGuide(uid))
    on()
    window.addEventListener(GUIDE_CHANGED, on)
    return () => window.removeEventListener(GUIDE_CHANGED, on)
  }, [uid])
  return g
}
