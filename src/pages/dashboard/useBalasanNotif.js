import { useEffect, useRef } from 'react'
import { App } from '@capacitor/app'
import { notifAmbil, notifTersedia } from '../../lib/view/notifNative'
import { PAKET_BALAS } from '../../lib/finance/notifBalas'
import { toast } from '../../lib/view/toast'

/* Catatan yang diketik lewat notifikasi "Catat cepat" (APK) menunggu di antrean HP sampai diperiksa di
   Pengaturan → Catat dari notifikasi. Hook ini memberi tahu jumlahnya saat aplikasi dibuka atau kembali ke depan,
   dengan tombol langsung ke halaman itu. Pemberitahuan hanya muncul lagi bila jumlahnya berubah. */
export function useBalasanNotif({ aktif, lihat }) {
  const lihatRef = useRef(lihat)
  useEffect(() => { lihatRef.current = lihat }, [lihat])
  const terakhir = useRef(0)

  useEffect(() => {
    if (!aktif || !notifTersedia()) return undefined
    let batal = false
    const cek = async () => {
      const n = (await notifAmbil()).filter((x) => x?.paket === PAKET_BALAS).length
      if (batal) return
      if (n === 0) { terakhir.current = 0; return }
      if (n === terakhir.current) return
      terakhir.current = n
      toast(`${n} catatan cepat menunggu dicek`, {
        id: 'balas-notif',
        duration: 8000,
        action: { label: 'Lihat', run: () => lihatRef.current?.() },
      })
    }
    cek()
    const h = App.addListener('resume', cek)
    return () => { batal = true; h.then((x) => x.remove()).catch(() => {}) }
  }, [aktif])
}
