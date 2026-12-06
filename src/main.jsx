import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import './styles/index.css'
import './styles/depth.css'
import App from './App.jsx'
import Toaster from './components/ui/Toaster'
import ConfirmHost from './components/ui/ConfirmHost'
import UpdatePrompt from './components/layout/UpdatePrompt'
import { SquircleDefs } from './components/ui/IconTile'
import { initTheme } from './lib/view/theme'
import { initViewport } from './lib/view/viewport'
import { clearLayers } from './lib/view/history'
import { initNotify } from './lib/chat/notify'

initTheme()
/* Variabel --vv-top/--vv-bottom untuk panel dan lembar saat keyboard naik. */
initViewport()
/* Posisi gulir diatur sendiri oleh halaman (lihat Investasi.jsx). Dengan 'auto',
   browser memulihkan gulir di tengah traversal riwayat (back) — sebelum React
   selesai mengganti isi — sehingga posisinya mendarat di halaman yang salah. */
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
/* Buang sisa penanda lapisan (panel/sub-halaman) yang terbawa dari entri
   riwayat sebelum reload — lihat catatan di lib/history.js. */
clearLayers()
;['gesturestart', 'gesturechange', 'gestureend'].forEach((ev) =>
  document.addEventListener(ev, (e) => e.preventDefault())
)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* Satu pengaturan gerak untuk semua animasi Motion: "user" mengikuti `prefers-reduced-motion`
        (gerak transform dimatikan, perubahan opasitas tetap), sama seperti aturan CSS yang sudah ada. */}
    <MotionConfig reducedMotion="user">
      <SquircleDefs />
      <App />
      <Toaster />
      <UpdatePrompt />
      <ConfirmHost />
    </MotionConfig>
  </StrictMode>
)

/* Notifikasi "Catat ke Avara": kuras antrean balasan, pasang ulang notifikasi,
   dan daftarkan periodic sync bila pengguna pernah mengaktifkannya. Tidak
   melakukan apa pun kalau fitur belum aktif. */
initNotify()