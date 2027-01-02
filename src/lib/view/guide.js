import { useEffect, useState } from 'react'

/* Guide (panduan pemakaian untuk pengguna awam).

   Satu sumber untuk isi panduan dan kemajuan belajarnya. Komponen hanya menggambar:
   - `components/guide/GuidePage.jsx`  halaman Pengaturan → Guide (daftar topik)
   - `components/guide/GuideTour.jsx`  tur dengan sorotan di atas aplikasi
   - `components/guide/GuideHost.jsx`  pemasang tur + sambutan untuk pengguna baru (di Dashboard)
   - `components/guide/GuideArt.jsx`   ilustrasi, dipilih lewat `art` di tiap langkah

   Cara memulai dari mana saja: `startGuide('mulai')` (tur singkat) atau `startGuide('<id topik>')`.
   Host mendengarkan peristiwa itu dan menunggu panel yang sedang menutup selesai.
   `startGuide(id, { back: 'guide' })` dipakai halaman Guide di Pengaturan: begitu tur selesai atau
   dilewati, Pengaturan → Guide dibuka lagi supaya pengguna bisa lanjut ke topik lain.

   Langkah = { tab?, via?, open?, click?, target?, art, title, text }.
   - `tab`    menu yang harus aktif (Host memindahkannya lewat Dashboard).
   - `via`    penyeleksi tombol asli yang diketuk otomatis saat langkah mulai (segmen, atau tombol Tambah),
              jadi form terbuka lewat jalur yang sama dengan yang akan dipakai pengguna. Langkah sebelumnya
              menyorot menu dan tombol itu dulu. Panduan praktik hanya menyorot form dan TIDAK menyimpan apa pun.
   - `open`   kunci panel (`transaksi`, `wallet`, `kategori`, `anggaran`, `tujuan`, `hutang-piutang`) yang
              dibuka HANYA bila tombol `via` tidak ditemukan (mis. laptop tanpa Dock, atau belum punya wallet).
              Panel itu ditutup lagi saat tur selesai atau dilewati.
   - `click`  penyeleksi tombol yang diketuk otomatis saat langkah mulai, untuk lembar di dalam panel yang
              sudah terbuka. Setelah ada langkah `via` atau `click`, tombol Kembali tidak dipakai.
   - `target` penyeleksi CSS elemen yang disorot. Tanpa target, atau elemennya tidak ketemu
              (mis. laptop tidak punya Dock), kartu tampil di tengah layar tanpa sorotan.
              Penanda `[data-guide="..."]` dipasang di form yang tidak punya label stabil.
   Kemajuan disimpan per pengguna di perangkat ini (`avara:guide:<uid>`). */

export const GUIDE_EVENT = 'avara:guide'
export const GUIDE_CHANGED = 'avara:guide-changed'

const nav = (k) => `[data-nav-item="${k}"]`
const PLUS = '[aria-label="Catat transaksi"]'
const AI = '.ai-fab'
const PROFIL = 'button[aria-label="Pengaturan"]'
const WIDGET = '.wgt'
/* Tombol asli untuk membuka tiap form, dan segmen yang memuatnya (`data-seg` dipasang SegTabs). */
const seg = (label, key) => `[aria-label="${label}"] [data-seg="${key}"]`
const tab = (label, key) => `[aria-label="${label}"] [data-tab-item="${key}"]`
const ADD_WALLET = '[aria-label="Tambah wallet"]'
const ADD_CAT = '[data-guide="kategori-tambah"]'
const ADD_BUDGET = '[aria-label="Tambah anggaran"], [data-guide="anggaran-tambah"]'
const ADD_GOAL = '[data-guide="tujuan-tambah"], [aria-label="Buat tujuan"]'
const ADD_DEBT = '[data-guide="hutang-tambah"], [aria-label="Tambah hutang/piutang"]'

const S = {
  plus: { tab: 'ringkasan', target: PLUS, art: 'catat', title: 'Catat dengan tombol +', text: 'Ketuk untuk mencatat. Tahan sebentar untuk menu cepat: Scan struk, Transfer, Pemasukan, atau Pengeluaran.' },
  ai: { tab: 'ringkasan', target: AI, art: 'suara', title: 'Catat dengan suara', text: 'Tahan tombol bintang lalu ucapkan, misalnya "beli kopi 25 ribu". Avara menyiapkan catatannya.' },
  riwayat: { tab: 'riwayat', target: nav('riwayat'), art: 'riwayat', title: 'Semua catatan ada di Riwayat', text: 'Lihat transaksi per hari, cari, dan ubah catatan yang keliru.' },
  ringkasan: { tab: 'ringkasan', target: WIDGET, art: 'ringkasan', title: 'Ringkasan: uangmu sekilas', text: 'Sisa uang siklus ini, anggaran, hutang, dan tujuan tabungan tampil sebagai widget.' },
  profil: { tab: 'ringkasan', target: PROFIL, art: 'profil', title: 'Foto profil membuka Pengaturan', text: 'Di sana ada akun, tampilan, keamanan, cadangan data, dan Guide ini.' },
  rencana: { tab: 'rencana', target: nav('rencana'), art: 'rencana', title: 'Rencana: atur jatah belanja', text: 'Buat anggaran per kategori supaya belanja tidak lewat batas. Avara memberi tahu saat hampir habis.' },
  tabungan: { tab: 'rencana', via: tab('Bagian Rencana', 'tabungan'), target: tab('Bagian Rencana', 'tabungan'), art: 'tabungan', title: 'Tabungan untuk tujuanmu', text: 'Pindah ke tab Tujuan untuk membuat tujuan, menambah dana, dan melihat kemajuannya.' },
  kekayaan: { tab: 'kekayaan', target: nav('kekayaan'), art: 'kekayaan', title: 'Aset: semua uangmu', text: 'Wallet dan hutang-piutang ada di sini.' },
  investasi: { tab: 'investasi', target: nav('investasi'), art: 'investasi', title: 'Investasi: pantau nilainya', text: 'Portofolio menunjukkan nilai, imbal hasil, dan aset fisik. Segmen Pasar menampilkan harga saham, emas, dan kripto.' },
  aiPil: { tab: 'ringkasan', target: AI, art: 'suara', title: 'Avara AI di tombol bintang', text: 'Ketuk untuk mengetik, tahan untuk bicara. Cocok buat catat cepat.' },
  tanya: { tab: 'ringkasan', target: AI, art: 'tanya', title: 'Bisa juga bertanya', text: 'Tanyakan sisa uang atau pengeluaran bulan ini; Avara menjawab dari catatanmu.' },
  /* Praktik di dalam form. Hanya disorot, tidak ada yang disimpan. */
  tJenis: { via: PLUS, open: 'transaksi', target: '[aria-label="Jenis transaksi"]', art: 'jenis', title: 'Pilih jenisnya dulu', text: 'Keluar untuk uang keluar, Masuk untuk uang masuk, Transfer untuk pindah antar wallet. Bisa juga geser layar kiri atau kanan.' },
  tNominal: { target: '[data-guide="nominal"]', art: 'nominal', title: 'Isi jumlahnya', text: 'Ketuk angka di papan angka. Tombol 000 mempercepat, dan tombol +− di kanan wallet dipakai untuk menghitung dulu.' },
  tKategori: { target: 'button[aria-label^="Kategori:"]', art: 'kategori', title: 'Pilih kategori', text: 'Ketuk baris Kategori untuk membuka daftar. Kategori dipakai untuk anggaran dan laporan.' },
  tWallet: { target: 'button[aria-label^="Wallet:"]', art: 'kekayaan', title: 'Dari wallet mana?', text: 'Ketuk untuk memilih wallet. Belum ada? Tambah langsung dari daftar.' },
  tTanggal: { target: 'button[aria-label^="Tanggal dan waktu"]', art: 'tanggal', title: 'Tanggal dan catatan', text: 'Lupa catat kemarin? Ubah tanggalnya. Catatan membantumu mengingat transaksi ini nanti.' },
  tSimpan: { target: '[data-guide="simpan"]', art: 'simpan', title: 'Simpan', text: 'Simpan menutup form. Simpan cepat menyimpan tanpa menutup form, jadi bisa lanjut mencatat.' },
  nKekayaan: { tab: 'kekayaan', target: nav('kekayaan'), art: 'kekayaan', title: 'Buka menu Aset', text: 'Wallet serta hutang dan piutang diatur dari menu ini.' },
  nRencana: { tab: 'rencana', target: nav('rencana'), art: 'rencana', title: 'Buka menu Rencana', text: 'Anggaran dan tujuan tabungan diatur dari menu ini.' },
  wBuka: { tab: 'kekayaan', via: seg('Bagian Aset', 'wallet'), target: ADD_WALLET, art: 'walletbaru', title: 'Ketuk Tambah di segmen Wallet', text: 'Tombol + Tambah ada di atas tumpukan wallet. Avara mengetukkannya untukmu.' },
  wNama: { via: ADD_WALLET, open: 'wallet', target: '[data-guide="wallet-nama"]', art: 'walletbaru', title: 'Tulis nama wallet', text: 'Misalnya BCA, OVO, atau Tunai. Mau banyak sekaligus? Pisahkan dengan koma.' },
  wPopuler: { target: '[aria-label="Wallet populer"]', art: 'walletbaru', title: 'Atau pilih dari saran', text: 'Geser daftarnya lalu ketuk bank atau e-wallet. Jenis dan logonya terisi otomatis.' },
  wSaldo: { target: '[data-guide="wallet-nama"]', art: 'saldo', title: 'Isi saldo awal', text: 'Setelah nama terisi, kolom saldo awal muncul. Isi sesuai saldo sekarang supaya angkanya cocok.' },
  wSimpan: { target: '[data-guide="wallet-simpan"]', art: 'simpan', title: 'Simpan wallet', text: 'Tombolnya aktif setelah ada nama. Wallet baru langsung bisa dipakai di form Catat.' },
  kAlat: { tab: 'ringkasan', target: '[data-guide="fitur-semua"]', art: 'jenis', title: 'Kategori ada di Semua fitur', text: 'Ketuk tombol kotak-kotak di samping kolom Cari, lalu pilih Kategori.' },
  kLembar: { via: '[data-guide="fitur-semua"]', target: '[data-guide="fitur-kategori"]', art: 'jenis', title: 'Pilih Kategori', text: 'Semua fitur terbuka. Ketuk Kategori untuk melihat dan mengatur kategori.' },
  kBuka: { via: '[data-guide="fitur-kategori"]', target: ADD_CAT, open: 'kategori', art: 'jenis', title: 'Ketuk Tambah kategori', text: 'Pilih Pengeluaran atau Pemasukan. Pengeluaran bisa diberi anggaran; pemasukan untuk gaji dan sejenisnya.' },
  kNama: { via: ADD_CAT, open: 'kategori', target: '[data-guide="kategori-nama"]', art: 'ikon', title: 'Beri nama', text: 'Pakai nama yang mudah dikenali, misalnya Hobi atau Langganan.' },
  kIkon: { target: '[aria-label="Ikon kategori"]', art: 'ikon', title: 'Pilih ikon', text: 'Ikon membuat kategori mudah dicari saat mencatat. Ketuk Lainnya untuk ikon lain.' },
  kSimpan: { target: '[data-guide="kategori-simpan"]', art: 'simpan', title: 'Simpan kategori', text: 'Setelah disimpan, kategori langsung muncul di form Catat dan bisa diberi anggaran.' },
  aBuka: { tab: 'rencana', via: tab('Bagian Rencana', 'anggaran'), target: ADD_BUDGET, art: 'rencana', title: 'Ketuk Tambah anggaran', text: 'Anggaran adalah batas belanja per kategori per siklus gajian. Tombolnya ada di tab Anggaran.' },
  aKategori: { via: ADD_BUDGET, open: 'anggaran', target: '[role="group"][aria-label="Kategori"]', art: 'kategori', title: 'Pilih kategorinya', text: 'Pilih kategori yang mau dibatasi, misalnya Makan atau Transport.' },
  aBatas: { target: '[data-guide="anggaran-batas"]', art: 'rencana', title: 'Tentukan batasnya', text: 'Isi jumlah maksimal per siklus. Tombol cepat di bawahnya membantu menaikkan batas; Avara memberi tahu saat hampir habis.' },
  aSimpan: { target: '[data-guide="anggaran-simpan"]', art: 'simpan', title: 'Simpan anggaran', text: 'Sisa anggaran bisa dipantau di Ringkasan dan menu Rencana.' },
  gBuka: { tab: 'rencana', via: tab('Bagian Rencana', 'tabungan'), target: ADD_GOAL, art: 'tabungan', title: 'Ketuk Buat tujuan', text: 'Tujuan memisahkan uang untuk sesuatu yang kamu inginkan. Sudah punya tujuan? Ketuk Tambah di atas daftar tujuan.' },
  gIkon: { via: ADD_GOAL, open: 'tujuan', target: '[data-guide="tujuan-ikon"]', art: 'tabungan', title: 'Pilih ikon dan warna', text: 'Ketuk ikon di samping nama supaya tujuan ini mudah dikenali.' },
  gIsi: { target: '[data-guide="tujuan-isi"]', art: 'tabungan', title: 'Nama dan target', text: 'Tulis nama tujuan dan jumlah yang ingin dicapai. Tanggal target boleh diisi nanti.' },
  gSimpan: { target: '[data-guide="tujuan-simpan"]', art: 'simpan', title: 'Simpan tujuan', text: 'Setelah itu, isi dananya lewat tombol Tambah dana di kartu tujuan.' },
  dBuka: { tab: 'kekayaan', via: seg('Bagian Aset', 'hutang'), target: ADD_DEBT, art: 'hutang', title: 'Ketuk Tambah di segmen Hutang', text: 'Hutang = uang yang kamu pinjam; piutang = uang yang kamu pinjamkan. Ketuk tombol tambah untuk mencatat.' },
  dJenis: { via: ADD_DEBT, open: 'hutang-piutang', target: '[role="group"][aria-label="Jenis"]', art: 'hutang', title: 'Hutang atau piutang?', text: 'Pilih satu. Petunjuk di bawahnya menjelaskan artinya.' },
  dNama: { target: '#debt-name', art: 'hutang', title: 'Siapa orangnya?', text: 'Tulis nama peminjam atau pemberi pinjaman. Jatuh tempo dan cicilan bisa diatur di bawah.' },
  dSimpan: { target: '[data-guide="hutang-simpan"]', art: 'simpan', title: 'Simpan', text: 'Pelunasan bisa dicatat nanti dari rincian hutang itu.' },
}

/* Topik di halaman Guide. `icon` = nama di Icon.jsx, `art` = ilustrasi kecil di daftar,
   `group` = kelompok di halaman (kunci `GROUPS`). */
export const GROUPS = [
  ['dasar', 'Mulai dari sini'],
  ['praktik', 'Praktik langsung'],
  ['lanjut', 'Lebih jauh'],
]
export const TOPICS = [
  { id: 'ringkasan', group: 'dasar', icon: 'home', art: 'ringkasan', title: 'Membaca Ringkasan', desc: 'Sisa uang, anggaran, dan widget', steps: [S.ringkasan, S.profil] },
  { id: 'catat', group: 'dasar', icon: 'plus', art: 'catat', title: 'Tombol + dan cara mencatat', desc: 'Ketuk +, tahan untuk menu cepat', steps: [S.plus, S.ai, S.riwayat] },
  { id: 'transaksi', group: 'praktik', icon: 'av-pencil', art: 'nominal', title: 'Mengisi catatan transaksi', desc: 'Jenis, jumlah, kategori, wallet', steps: [S.plus, S.tJenis, S.tNominal, S.tKategori, S.tWallet, S.tTanggal, S.tSimpan] },
  { id: 'wallet', group: 'praktik', icon: 'av-wallet', art: 'walletbaru', title: 'Menambah wallet', desc: 'Bank, e-wallet, atau tunai', steps: [S.nKekayaan, S.wBuka, S.wNama, S.wPopuler, S.wSaldo, S.wSimpan] },
  { id: 'kategori', group: 'praktik', icon: 'av-tag', art: 'ikon', title: 'Membuat kategori', desc: 'Nama, ikon, dan jenisnya', steps: [S.kAlat, S.kLembar, S.kBuka, S.kNama, S.kIkon, S.kSimpan] },
  { id: 'anggaran', group: 'praktik', icon: 'chart', art: 'rencana', title: 'Membuat anggaran', desc: 'Batas belanja per kategori', steps: [S.nRencana, S.aBuka, S.aKategori, S.aBatas, S.aSimpan] },
  { id: 'tujuan', group: 'praktik', icon: 'av-piggy', art: 'tabungan', title: 'Membuat tujuan tabungan', desc: 'Nama, target, dan ikon', steps: [S.nRencana, S.gBuka, S.gIkon, S.gIsi, S.gSimpan] },
  { id: 'hutang', group: 'praktik', icon: 'av-loan', art: 'hutang', title: 'Mencatat hutang dan piutang', desc: 'Pinjaman keluar dan masuk', steps: [S.nKekayaan, S.dBuka, S.dJenis, S.dNama, S.dSimpan] },
  { id: 'rencana', group: 'lanjut', icon: 'av-lightbulb', art: 'rencana', title: 'Menu Rencana', desc: 'Anggaran dan tabungan sekilas', steps: [S.rencana, S.tabungan] },
  { id: 'investasi', group: 'lanjut', icon: 'av-invest', art: 'investasi', title: 'Investasi', desc: 'Portofolio, aset fisik, dan harga pasar', steps: [S.investasi] },
  { id: 'suara', group: 'lanjut', icon: 'mic', art: 'suara', title: 'Suara dan Avara AI', desc: 'Catat dengan bicara atau ketik', steps: [S.aiPil, S.tanya] },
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

/* Letak kartu tur. Kartu tidak boleh keluar layar maupun menutupi sorotan: pilih sisi atas atau
   bawah yang muat; kalau dua-duanya sempit, ilustrasi dikecilkan (atau disembunyikan); kalau masih
   tidak muat, teksnya yang digulir.
   `spot` = kotak sorotan (null = tengah layar), `height` = tinggi kartu dengan ilustrasi penuh. */
export const ART_H = 100
export const ART_MIN = 48
export function placeCard({ spot, height, vw, vh, safeTop = 0, safeBottom = 0 }) {
  const edge = 12
  const gap = 14
  const width = Math.min(360, vw - 32)
  const min = safeTop + edge
  const max = vh - safeBottom - edge
  const fit = (space) => {
    const art = Math.min(ART_H, Math.max(0, space - (height - ART_H)))
    /* Tanpa ilustrasi, jarak atasnya (14 px) ikut hilang. */
    const shown = art >= ART_MIN ? art : 0
    const h = Math.min(space, height - ART_H + shown - (shown ? 0 : 14))
    return { art: shown, height: h }
  }
  const center = () => {
    const f = fit(max - min)
    return { ...f, width, left: (vw - width) / 2, top: min + (max - min - f.height) / 2, side: null, caret: 0 }
  }
  if (!spot) return center()
  const above = spot.top - gap - min
  const below = max - (spot.top + spot.height + gap)
  const preferBelow = spot.top + spot.height / 2 < vh / 2
  let side = preferBelow ? 'below' : 'above'
  const room = { above, below }
  const other = side === 'below' ? 'above' : 'below'
  if (room[side] < height && room[other] > room[side]) side = other
  /* Sorotan hampir memenuhi layar: tidak ada sisi yang layak, tampilkan di tengah. */
  if (room[side] < 180) return { ...center(), top: max - fit(max - min).height }
  const f = fit(room[side])
  const cx = spot.left + spot.width / 2
  const left = Math.min(Math.max(16, cx - width / 2), vw - width - 16)
  const top = side === 'below' ? spot.top + spot.height + gap : spot.top - gap - f.height
  return { ...f, width, left, top, side, caret: Math.min(Math.max(cx - left, 28), width - 28) }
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

/** `opts.back: 'guide'` = setelah tur selesai atau dilewati, buka lagi Pengaturan → Guide. */
export function startGuide(id = TOUR_ID, opts = {}) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(GUIDE_EVENT, { detail: { id, back: opts?.back ?? null } }))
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
