import { useEffect, useRef, useState } from 'react'
import { BottomSheet } from '../wallet/WalletSheets'
import IconTile from '../ui/IconTile'
import GuideArt from './GuideArt'
import GuideTour from './GuideTour'
import { useHeldPanel } from '../../lib/view/panel'
import { useViewLayer } from '../../lib/view/history'
import { pillBtn } from '../../lib/view/ui'
import { GUIDE_EVENT, TOUR_ID, guideSteps, markDone, markWelcomed, readGuide, startGuide } from '../../lib/view/guide'

/* Pemasang Guide di Dashboard: mendengar `startGuide()`, menjalankan tur, dan menawarkan tur
   sekali kepada pengguna baru. Dipasang satu kali; tidak menggambar apa pun saat tidak dipakai.

   - `blocked`: ada panel, mode atur, atau pilih massal. Tur menunggu sampai bebas, jadi tur yang
     dimulai dari Pengaturan baru jalan setelah panelnya selesai menutup.
   - `fresh`: belum ada transaksi. Sambutan hanya untuk pengguna seperti ini, sekali saja
     (ditandai saat ditutup); pengguna lama tidak terganggu dan cukup membuka Pengaturan → Guide.
   - Tombol kembali perangkat menutup tur/sambutan lebih dulu, bukan keluar dari aplikasi. */
const WELCOME_DELAY = 1400
const POINTS = [
  ['pencil', 'Catat pemasukan dan pengeluaran'],
  ['home', 'Lihat sisa uang bulan ini'],
  ['chart', 'Atur anggaran supaya tidak boros'],
]

export default function GuideHost({ userId, loaded, fresh, blocked, tab, onTab }) {
  const [tour, setTour] = useState(null)
  const [want, setWant] = useState(null)
  const [welcome, setWelcome] = useState(false)
  const held = useHeldPanel(welcome || null)
  const tourRef = useRef(tour)
  const tabRef = useRef(tab)
  useEffect(() => { tourRef.current = tour; tabRef.current = tab })

  useEffect(() => {
    const on = (e) => setWant(e.detail?.id ?? TOUR_ID)
    window.addEventListener(GUIDE_EVENT, on)
    return () => window.removeEventListener(GUIDE_EVENT, on)
  }, [])

  useEffect(() => {
    if (!want || blocked || !loaded || tour || held.mounted) return
    const steps = guideSteps(want)
    setWant(null)
    if (steps.length) setTour({ id: want, steps, from: tabRef.current })
  }, [want, blocked, loaded, tour, held.mounted])

  useEffect(() => {
    if (!loaded || !fresh || blocked || tour || want || welcome) return undefined
    if (readGuide(userId).welcomed) return undefined
    const t = window.setTimeout(() => setWelcome(true), WELCOME_DELAY)
    return () => window.clearTimeout(t)
  }, [loaded, fresh, blocked, tour, want, welcome, userId])

  const endTour = (completed) => {
    const t = tourRef.current
    if (!t) return
    if (completed) markDone(userId, t.id)
    setTour(null)
    if (t.from && t.from !== tabRef.current) onTab(t.from)
  }
  const closeWelcome = (start) => {
    setWelcome(false)
    markWelcomed(userId)
    if (start) startGuide(TOUR_ID)
  }
  useViewLayer(!!tour, () => endTour(false), 'guide')
  useViewLayer(welcome, () => closeWelcome(false), 'welcome')

  return (
    <>
      {tour && <GuideTour steps={tour.steps} tab={tab} onTab={onTab} onDone={() => endTour(true)} onExit={() => endTour(false)} />}
      {held.mounted && (
        <BottomSheet label="Selamat datang di Avara" onClose={() => closeWelcome(false)} closing={held.closing}>
          <div className="h-[116px] overflow-hidden rounded-3xl bg-brand-100"><GuideArt name="hero" /></div>
          <h2 className="m-0 mt-4 text-[22px] font-extrabold leading-tight tracking-tight">Baru di Avara? Kenalan dulu, 1 menit saja</h2>
          <ul className="m-0 mt-4 flex list-none flex-col gap-3 p-0">
            {POINTS.map(([icon, text]) => (
              <li key={icon} className="flex items-center gap-3">
                <IconTile icon={icon} tint="accent" size={34} />
                <span className="text-[15px] font-medium">{text}</span>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => closeWelcome(true)} className={pillBtn + ' mt-5 w-full !min-h-12'}>Mulai tur 1 menit</button>
          <button type="button" onClick={() => closeWelcome(false)} className="mt-1 min-h-11 w-full rounded-full text-[15px] font-bold text-brand-600">Nanti saja</button>
          <p className="m-0 mt-1 text-center text-[12.5px] text-muted">Bisa dibuka lagi di Pengaturan › Guide</p>
        </BottomSheet>
      )}
    </>
  )
}
