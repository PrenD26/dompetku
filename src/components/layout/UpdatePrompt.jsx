import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { setRegistration, setUpdateApplier, markAvailable } from '../../lib/view/pwa'

/* Satu-satunya tugas komponen ini: MENDAFTARKAN service worker (offline butuh)
   lalu menyerahkan registration + updateServiceWorker ke `lib/pwa.js`.
   Tidak ada pill dan tidak ada pengecekan berkala — pembaruan hanya lewat
   tombol "Perbarui aplikasi" di Profil → Aplikasi. */
export default function PwaUpdate() {
  const { needRefresh, updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, reg) { setRegistration(reg) },
  })
  const ready = needRefresh[0]
  useEffect(() => { setUpdateApplier(updateServiceWorker) }, [updateServiceWorker])
  /* Workbox menemukan SW menunggu (bisa juga setelah pemeriksaan manual). */
  useEffect(() => { if (ready) markAvailable() }, [ready])
  return null
}
