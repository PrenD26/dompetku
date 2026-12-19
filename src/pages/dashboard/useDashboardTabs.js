/* Navigasi tab Dashboard: pindah menu, animasi arah, ingat gulir, gestur geser. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { afterBack, openLayers } from '../../lib/view/history'
import { attachSwipe, neighbor } from '../../lib/view/swipe'
import { useNavStyle } from '../../lib/view/navStyle'
import { NAV_ITEMS_MOBILE } from '../../components/layout/items'

export function useDashboardTabs({ desktopNow, blockSwipeRef }) {
  const [tab, setTab] = useState('ringkasan')
  /* Tab yang sudah pernah dibuka tetap ter-mount (disembunyikan saat tidak aktif)
     supaya daftar panjang tidak dimuat ulang dan filter tidak hilang tiap pindah.
     Tabungan bersama bukan tab lagi, melainkan panel Kelola: ia hanya terpasang saat dibuka, jadi
     langganan realtime-nya tidak pernah jalan di latar. */
  const [mounted, setMounted] = useState(['ringkasan'])
  /* Arah animasi pindah menu: 1 = masuk dari kanan, -1 = dari kiri, 0 = belum
     pernah pindah (paint pertama tidak dianimasikan supaya tidak menunda
     tampilan awal). */
  const [dir, setDir] = useState(0)
  const tabAnim = dir === 0 ? undefined : dir > 0 ? 'anim-tab-right' : 'anim-tab-left'
  /* Posisi scroll per tab — pindah tab tidak boleh mendarat di tengah halaman. */
  const scrollByTab = useRef({})
  const scrollFirst = useRef(true)
  /* Layout menu HP satu saja, apa pun gaya bilahnya: lima menu (Ringkasan, Riwayat, Rencana,
     Kekayaan, Investasi), foto profil di header yang membuka Pengaturan, dan halaman Rencana/Kekayaan langsung.
     Gaya navigasi (Preferensi → Tampilan → Navigasi) hanya mengganti tampilan bilah: `dock` = kapsul
     melayang One UI, `classic` = bilah penuh Material 3. Laptop selalu memakai Rail. */
  const navStyle = useNavStyle()
  const hubNav = true
  const navItems = NAV_ITEMS_MOBILE
  /* Pilihan segmen di menu Rencana dan Kekayaan (HP), diangkat ke sini supaya bertahan saat pindah
     menu. Rencana: `rencSub` anggaran|tabungan (layar kedua seperti tagihan berulang, arus kas, dan saran
     dipegang Rencana sendiri). Kekayaan: `kekSub` wallet|kategori. */
  const [rencSub, setRencSub] = useState('anggaran')
  /* Judul layar kedua Rencana (mis. "Arus kas"), dilaporkan Rencana sendiri.
     Null = halaman utama, jadi header memakai `TITLES`. */
  const [rencTitle, setRencTitle] = useState(null)
  const [kekSub, setKekSub] = useState('wallet')

  const changeTab = useCallback((want) => {
    const k = want
    if (k === tab) return
    const goTab = () => {
      /* Arah geser pindah menu = urutan di `nav/items.js` (sumber tunggal daftar
         menu). Naik urutan → konten masuk dari kanan, turun → dari kiri. */
      setDir(navItems.findIndex(([key]) => key === k) < navItems.findIndex(([key]) => key === tab) ? -1 : 1)
      scrollByTab.current[tab] = window.scrollY
      setTab(k)
      setMounted((m) => (m.includes(k) ? m : [...m, k]))
    }
    /* Form atau lembar yang terbuka di dalam Rencana/Kekayaan punya entri riwayat sendiri, dan entri itu tidak
       dilepas saat halamannya dicopot. Tutup dulu lewat back, baru pindah menu, supaya back berikutnya tidak
       "kosong" dan tidak ada form yang tertinggal terbuka. */
    const layers = hubNav && (tab === 'rencana' || tab === 'kekayaan') ? openLayers() : 0
    if (layers) {
      history.go(-layers)
      afterBack(goTab)
      return
    }
    goTab()
  }, [tab, hubNav, navItems])

  /* Lebar layar berubah saat tab aktif tidak ada di daftar baru (mis. Rencana setelah layar melebar
     ke laptop): pindahkan ke menu yang ada. */
  useEffect(() => {
    if (navItems.some(([key]) => key === tab)) return
    const to = 'ringkasan'
    setTab(to)
    setMounted((m) => (m.includes(to) ? m : [...m, to]))
  }, [navItems, hubNav, tab])

  useLayoutEffect(() => {
    if (scrollFirst.current) { scrollFirst.current = false; return }
    if (!desktopNow.current) return
    const y = scrollByTab.current[tab] ?? 0
    if (window.scrollY !== y) window.scrollTo(0, y)
  }, [tab, desktopNow])

  /* ===== Geser kiri/kanan di area konten = pindah menu =====
     Logika gesturnya di `lib/swipe.js` (`attachSwipe`) — dipasang di wadah tab,
     jadi header, tombol Cari/Scan/Kelola, dan dock tidak pernah ikut. Kelas
     `.swipe-area` (touch-action: pan-y) dilepas saat panel terbuka: panel Catat
     punya pager horizontal sendiri, dan semua `Modal` sudah `data-no-swipe`.
     Pindahnya lewat `changeTab`, jadi arah animasi + posisi gulir per tab sama
     dengan dock. */
  const swipeRef = useRef(null)
  useEffect(() => {
    const el = swipeRef.current
    if (!el) return
    return attachSwipe(el, {
      blocked: () => !!(blockSwipeRef?.current),
      onIntent: (step) => {
        const next = neighbor(navItems.map(([key]) => key), tab, step)
        if (next) changeTab(next)
      },
    })
  }, [tab, changeTab, navItems, blockSwipeRef])

  return {
    tab, setTab, mounted, setMounted, dir, tabAnim,
    navStyle, hubNav, navItems,
    rencSub, setRencSub, rencTitle, setRencTitle, kekSub, setKekSub,
    changeTab, swipeRef,
  }
}
