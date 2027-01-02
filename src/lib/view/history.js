import { useEffect, useRef } from 'react'

/* Navigasi "kembali" ala aplikasi native tanpa menebak mode navigasi HP.

   Gestur back sistem (Android) dan tombol back perangkat selalu memanggil
   history.back(). Jadi lapisan di dalam aplikasi (sub-halaman, panel, layar
   kedua di dalam modal) cukup didorong ke riwayat saat dibuka; popstate yang
   datang kemudian menutupnya. Tidak ada deteksi swipe manual — justru itu yang
   dulu membuat aplikasi keluar, karena swipe memanggil history.back() tanpa
   entri yang bisa dituju. */

export function pushLayer(value, key = 'layer') {
  const base = typeof history.state === 'object' && history.state ? history.state : {}
  history.pushState({ ...base, [key]: value }, '')
}

/* Back yang sudah diminta lewat `popLayer` tetapi popstate-nya belum tiba.
   Selama itu `history.state` masih menunjuk entri yang akan dibuang, jadi
   `strayViews` tidak boleh menghitungnya lagi (kalau tidak, dua entri terbuang
   sekaligus dan aplikasi mundur 2 langkah). Kedaluwarsa 500 ms supaya tidak
   macet bila popstate tidak pernah datang (mis. sudah di entri pertama). */
let backing = 0
let backingAt = 0
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => { if (backing > 0) backing -= 1 })
}

/* Beberapa lapisan bisa dilepas dalam satu commit (mis. daftar kategori + lembar
   tambah kategori ditutup sekaligus). Dua `history.back()` berurutan diabaikan
   peramban karena traversal masih berjalan, jadi kumpulkan dalam satu microtask
   lalu satu `history.go(-n)`. */
let popBatch = 0
let popQueued = false
function popLayer() {
  popBatch += 1
  if (popQueued) return
  popQueued = true
  queueMicrotask(() => {
    const n = popBatch
    popBatch = 0
    popQueued = false
    backing = 1
    backingAt = Date.now()
    history.go(-n)
  })
}

/* Jalankan `fn` setelah back yang sedang berjalan (popstate) selesai. Dipakai bila lapisan baru
   (panel, form) harus dibuka tepat setelah sebuah lapisan ditutup: kalau didorong saat back itu belum
   tiba, back justru membuang lapisan yang baru dibuka. Cadangan `ms` bila popstate tidak pernah datang. */
export function afterBack(fn, ms = 600) {
  let done = false
  let t = 0
  const go = () => {
    if (done) return
    done = true
    window.removeEventListener('popstate', go)
    clearTimeout(t)
    fn()
  }
  window.addEventListener('popstate', go)
  t = window.setTimeout(go, ms)
}

/* Jumlah entri `view` (dan `grup`, detail tabungan di panel Tabungan bersama) yang masih
   tertinggal di puncak riwayat (0, 1, atau 2).

   Dipakai pemanggil yang menutup SELURUH panel dengan `history.go(-n)`: kalau
   lembar/formulir di dalam panel masih terbuka saat panel ditutup (Escape,
   ketuk latar, atau simpan lalu panel menutup sendiri), entri `view`-nya ikut
   menumpuk di atas entri panel. Tanpa dihitung, `go(-n)` berhenti satu entri
   terlalu cepat dan entri hantu itu membuat back berikutnya seolah tidak
   melakukan apa pun (atau melompat ke menu Kelola). */
export function strayViews() {
  if (typeof history === 'undefined') return 0
  if (backing > 0 && Date.now() - backingAt < 500) return 0
  const st = history.state
  if (!st || typeof st !== 'object') return 0
  return (st.view ? 1 : 0) + (st.grup ? 1 : 0)
}

/* Jumlah lapisan di DALAM halaman (`sub`, `view`, `sheet`, `grup`) yang masih terbuka di puncak riwayat.
   Lapisan ini dilepas `useViewLayer` hanya saat `active` jadi salah, bukan saat komponennya dicopot.
   Menu Rencana/Kekayaan (HP) dicopot saat pindah menu, jadi Dashboard menutup lapisan itu lebih
   dulu dengan `history.go(-n)`; kalau tidak, entri hantunya membuat back berikutnya seolah tidak
   melakukan apa pun. Kuncinya sengaja berbeda per tingkat, jadi jumlah kunci = jumlah lapisan.
   Panel Dashboard (`panel`) bukan urusan di sini. */
export function openLayers() {
  if (typeof history === 'undefined') return 0
  if (backing > 0 && Date.now() - backingAt < 500) return 0
  const st = history.state
  if (!st || typeof st !== 'object' || st.panel) return 0
  return ['sub', 'view', 'sheet', 'grup'].filter((k) => st[k]).length
}

/* Semua kunci lapisan yang kita dorong sendiri.
   Kunci lapisan yang BERSARANG wajib berbeda: `useViewLayer` mengabaikan
   popstate selama state baru masih membawa kuncinya, jadi dua lapisan
   berkunci sama tidak akan pernah bisa ditutup (dulu: panel Investasi `view`
   + lembar wallet/kalender di dalamnya `view`). */
export const LAYER_KEYS = [
  'panel', 'profil', 'photo', 'alat', 'sub', 'view', 'sheet', 'grup', 'inv', 'kelas', 'cal', 'fab', 'pilih',
  'ai', 'aipage', 'upd', 'updcl', 'guide', 'welcome', 'changelog', 'font', 'choice', 'payday', 'baris', 'wal', 'restore',
]

/* Dipanggil sekali saat aplikasi mulai (main.jsx).

   Chrome memulihkan `history.state` ketika halaman dimuat ulang. Di web mobile
   (bukan PWA) reload seperti itu sering terjadi tanpa disengaja: tab yang lama
   di latar belakang dimuat ulang sendiri saat dibuka lagi. Kalau reload terjadi
   ketika panel Profil sedang di sub-halaman, entri riwayat tetap membawa
   `{ panel: 'profil', profil: 'lock' }` padahal aplikasi mulai dengan semua
   panel tertutup. Sisa kunci itu menular ke entri berikutnya karena `pushLayer`
   menggabungkan state, dan popstate berikutnya bisa menyalakan sub-halaman yang
   sudah tidak dibuka lagi — gejalanya: Keamanan berkelebat sepersekian detik
   saat panel Profil ditutup.

   Saat aplikasi baru mulai tidak ada lapisan yang terbuka, jadi membuang semua
   kunci lapisan dari entri aktif selalu benar. */
export function clearLayers() {
  if (typeof history === 'undefined') return
  const st = history.state
  if (!st || typeof st !== 'object') return
  const clean = { ...st }
  let dirty = false
  for (const k of LAYER_KEYS) {
    if (k in clean) { delete clean[k]; dirty = true }
  }
  if (dirty) history.replaceState(clean, '')
}

/* `onBack(state)` dipanggil setiap kali entri riwayat ditutup (gestur/tombol back). */
export function useLayerBack(onBack) {
  const ref = useRef(onBack)
  useEffect(() => { ref.current = onBack })
  useEffect(() => {
    const onPop = (e) => ref.current(e.state ?? null)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
}

/* Layar kedua di dalam sebuah modal (mis. "Tambah wallet" di dalam Kelola).
   Selama `active` benar, satu entri riwayat ditahan; back menutup layar kedua
   itu dulu — bukan menutup seluruh modal.

   Kuncinya `view` supaya berbeda dari `panel` (Dashboard) dan `profil`
   (sub-halaman Profil). Handler popstate mengabaikan peristiwa yang masih
   menyisakan `view` lain, dan tidak melakukan apa pun kalau entri sudah
   ditutup lewat tombol. */
/* Token unik per pembukaan lapisan. Nilai `true` lama di entri riwayat bawah (sisa reload atau
   push sebelum popstate selesai) tidak boleh dianggap lapisan ini masih terbuka; hanya token
   milik pembukaan ini yang menahan popstate. */
let layerSeq = 0
const nextLayerToken = () => `${Date.now().toString(36)}-${++layerSeq}`

export function useViewLayer(active, onBack, key = 'view') {
  const backRef = useRef(onBack)
  useEffect(() => { backRef.current = onBack })
  const token = useRef(null)

  useEffect(() => {
    if (active && token.current == null) {
      token.current = nextLayerToken()
      pushLayer(token.current, key)
    } else if (!active && token.current != null) {
      token.current = null
      popLayer()
    }
  }, [active, key])

  useEffect(() => {
    const onPop = (e) => {
      const cur = token.current
      if (cur == null) return
      const st = e.state
      if (st && st[key] === cur) return
      token.current = null
      backRef.current?.()
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [key])
}
