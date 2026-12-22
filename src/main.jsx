import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/index.css'
import './styles/depth.css'
import App from './App.jsx'
import Toaster from './components/ui/Toaster'
import ConfirmHost from './components/ui/ConfirmHost'
import UpdatePrompt from './components/layout/UpdatePrompt'
import MotionPolicy from './components/layout/MotionPolicy'
import { SquircleDefs } from './components/ui/IconTile'
import { initTheme } from './lib/view/theme'
import { initGerak } from './lib/view/gerak'
import { initViewport } from './lib/view/viewport'
import { clearLayers } from './lib/view/history'
import { initNative } from './lib/view/native'
import { done } from './lib/view/toast'

initTheme()
initNative()
/* Tingkat animasi pilihan pengguna + `prefers-reduced-motion` (lib/view/gerak.js). */
initGerak()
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
    <MotionPolicy>
      <SquircleDefs />
      <App />
      <Toaster />
      <UpdatePrompt />
      <ConfirmHost />
    </MotionPolicy>
  </StrictMode>
)

/* Konfirmasi yang dititipkan sebelum muat ulang (mis. hapus semua data); ditampilkan setelah layar pembuka. */
try {
  const pesan = sessionStorage.getItem('avara:toast-sesudah-muat')
  if (pesan) {
    sessionStorage.removeItem('avara:toast-sesudah-muat')
    setTimeout(() => done(pesan), 2400)
  }
} catch { /* penyimpanan dibatasi */ }

/* Sisa fitur catat lewat notifikasi (dihapus di 2.0.8): buang data lokalnya sekali. */
try {
  indexedDB.deleteDatabase('avara-notify')
  localStorage.removeItem('avara:notify-copy')
} catch { /* mode privat: tidak masalah */ }