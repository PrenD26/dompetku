import { flushSync } from 'react-dom'
import { reduced, gerakMs } from './gerak'

/* ===== Peralihan tampilan bersama (ganti tema + navigasi di dalam lapisan) =====

   Dua hal memakai mekanisme yang sama: View Transitions API. Yang dianimasikan
   hanyalah dua gambar snapshot (lama dan baru), jadi tidak ada repaint penuh
   tiap frame (lihat catatan di lib/theme.js dan index.css).

   Yang TIDAK boleh dipakai untuk navigasi di dalam lapisan adalah gestur geser
   vertikal: gestur itu milik buka/tutup panel. Jadi di sini hanya ada:
   - `push` / `back`: snapshot halaman bergeser horizontal. HANYA untuk panel
     penuh (Profil → sub-halaman) karena dock sedang tersembunyi di sana.
     Kalau dipakai di tampilan yang masih memperlihatkan dock, dock ikut
     bergeser bersama snapshot dan terlihat seperti halaman yang salah.
   - `fade`: silang-pudar 260 ms (keyframe tema). Aman untuk ganti isi sheet
     dan halaman di dalam tab; chrome yang identik (dock/header) tidak terlihat
     berubah.

   Satu kunci `busy` dipakai bersama tema dan navigasi: dua View Transition
   yang tumpang tindih membuat browser membuang salah satunya, dan kelas arah
   bisa tertinggal. Pemanggil yang gagal mengambil kunci tetap menjalankan
   perubahan DOM — transisi hanya lapisan kosmetik, bukan syarat kebenaran. */

export const FADE_MS = gerakMs(260)

/* Mengikuti pilihan pengguna (Mati/Halus) dan `prefers-reduced-motion`. */
export const reducedMotion = reduced

let busy = false
export const isVtBusy = () => busy

const root = () => document.documentElement

/* Navigasi menunggu panel/sheet selesai membuka: mengganti isi di tengah
   animasi buka membuat snapshot lama berisi panel setengah jadi. Gerak minim
   juga melewati transisi. */
function navBlocked() {
  return reducedMotion() || busy || root().classList.contains('panel-opening')
}

const safeRun = (fn) => { try { fn() } catch (e) { console.error(e) } }

/* Ambil/lepas kunci transisi. Dipakai tema yang punya jalur fallback sendiri. */
export function claimVt() {
  if (busy) return false
  busy = true
  return true
}
export function releaseVt() { busy = false }

/* Navigasi di dalam lapisan. `kind` = 'push' | 'back' | 'fade' | 'lembut'.
   Mengembalikan true bila View Transition benar-benar dijalankan. */
export function navTransition(kind, fn) {
  if (navBlocked() || typeof document.startViewTransition !== 'function') {
    safeRun(fn)
    return false
  }

  const el = root()
  const dir = kind === 'push' || kind === 'back' || kind === 'lembut' ? kind : null
  busy = true
  if (dir) el.classList.add('nav-' + dir)

  const done = () => {
    busy = false
    if (dir) el.classList.remove('nav-' + dir)
  }

  try {
    const vt = document.startViewTransition(() => {
      /* `flushSync`: snapshot BARU harus memuat keadaan setelah perubahan.
         Tanpa ini React menunda commit dan kedua snapshot berisi DOM lama. */
      try { flushSync(fn) } catch (e) { console.error(e) }
    })
    vt.finished.catch(() => {}).finally(done)
  } catch {
    /* Dokumen tidak aktif atau transisi lain menolak: tetap ganti tampilan. */
    done()
    safeRun(fn)
  }
  return true
}
