import { useEffect, useRef, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import {
  setRegistration, setUpdateApplier, markAvailable, useUpdateStatus, installUpdate,
  fetchUpdateInfo, isSnoozed, snoozeUpdate, onUpdateModalRequest,
} from '../../lib/view/pwa'
import { useHeldPanel } from '../../lib/view/panel'
import { compareVersions, releasesAfter } from '../../lib/util/changelog'
import { pillBtn, pillBtn2 } from '../../lib/view/ui'
import { BottomSheet } from '../wallet/WalletSheets'
import { Release } from '../settings/ChangelogSheet'
import Icon from '../ui/Icon'

/* Dua tugas:
   1. MENDAFTARKAN service worker (offline butuh) lalu menyerahkan registration +
      updateServiceWorker ke `lib/view/pwa.js`.
   2. Menampilkan MODAL PEMBARUAN begitu ada build baru yang menunggu: nomor build
      (dari `version.json`), catatan perubahannya, dan dua tombol — "Perbarui sekarang"
      dan "Ingatkan nanti". Mengetuk bagian gelap atau menekan Esc sama dengan
      "Ingatkan nanti". Tidak ada pengecekan berkala; modal hanya muncul untuk
      pembaruan yang sudah ditemukan (saat aplikasi dibuka, atau lewat tombol di
      Profil → Aplikasi).

   Menunda = diam selama 6 jam (lihat `SNOOZE_MS`). Modal muncul lagi bila aplikasi
   kembali ke depan setelah jeda itu habis, atau bila ada build yang lebih baru lagi.
   Modal ditahan ter-mount oleh `useHeldPanel` supaya animasi turunnya sempat tampil.

   Lapisan modal z-[65]: di atas panel penuh (z-50, mis. Profil) dan toast (z-60),
   di bawah dialog konfirmasi (z-70). Di lapisan lembar biasa (z-45) modalnya
   tertutup Profil, sehingga dari Profil hanya chip "Siap" yang terlihat. */
export default function PwaUpdate() {
  const { needRefresh, updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, reg) { setRegistration(reg) },
  })
  const ready = needRefresh[0]
  useEffect(() => { setUpdateApplier(updateServiceWorker) }, [updateServiceWorker])
  /* Workbox menemukan SW menunggu (bisa juga setelah pemeriksaan manual). */
  useEffect(() => { if (ready) markAvailable() }, [ready])

  const status = useUpdateStatus()
  const [info, setInfo] = useState(null)
  const [want, setWant] = useState(false)
  const held = useHeldPanel(want || null)
  const asked = useRef(false)

  /* Pembaruan ditemukan: ambil info build dulu (maks 3 detik) supaya isi modal tidak
     melompat setelah tampil, lalu tampilkan kecuali sedang ditunda. */
  useEffect(() => {
    if (status !== 'available') return undefined
    let live = true
    fetchUpdateInfo().then((i) => {
      if (!live) return
      asked.current = true
      setInfo(i)
      if (!isSnoozed(i?.version)) setWant(true)
    })
    return () => { live = false }
  }, [status])

  /* Dibuka atas permintaan pengguna (baris pembaruan di Profil): info build diambil
     dulu supaya isinya sama dengan modal otomatis, lalu tampil tanpa melihat jeda. */
  useEffect(() => onUpdateModalRequest(() => {
    fetchUpdateInfo().then((i) => {
      if (i) setInfo(i)
      asked.current = true
      setWant(true)
    })
  }), [])

  /* Jeda habis saat aplikasi sedang di latar belakang → ingatkan lagi begitu dibuka. */
  useEffect(() => {
    const on = () => {
      if (document.visibilityState !== 'visible') return
      if (status === 'available' && asked.current && !want && !isSnoozed(info?.version)) setWant(true)
    }
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [status, want, info])

  /* Hanya mode pengembangan (tanpa service worker): `avaraUjiUpdate()` di konsol
     peramban membuka modal dengan data contoh, untuk menguji tampilan dan animasinya. */
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined
    window.avaraUjiUpdate = () => {
      setInfo({
        version: '9.9.9',
        releases: [{ version: '9.9.9', date: '2026-12-03', groups: [{ title: 'Fitur baru', items: ['Contoh catatan perubahan.', 'Contoh **butir tebal**.'] }] }],
      })
      setWant(true)
    }
    return () => { delete window.avaraUjiUpdate }
  }, [])

  const busy = status === 'installing'
  const later = () => { snoozeUpdate(info?.version); setWant(false) }

  if (!held.mounted) return null

  const notes = releasesAfter(info?.releases, __APP_VERSION__)
  const next = info?.version
  const newer = !!next && compareVersions(next, __APP_VERSION__) > 0

  return (
    <BottomSheet label="Pembaruan tersedia" layer="z-[65]" closing={held.closing} onClose={busy ? undefined : later}>
      <div className="flex flex-col items-center text-center">
        <span className="grid h-14 w-14 place-items-center rounded-[18px] bg-[var(--chip)] text-brand-600">
          <Icon name="rotate" size={28} />
        </span>
        <h2 className="m-0 mt-3 text-[18px] font-semibold">Pembaruan tersedia</h2>
        <p className="m-0 mt-1 text-[12.5px] text-muted">
          {newer ? `Build v${__APP_VERSION__} → v${next}` : 'Build terbaru siap dipasang'}
        </p>
      </div>
      {notes.length > 0 && (
        <div className="hide-scroll mt-2 max-h-[38vh] overflow-y-auto overscroll-contain">
          {notes.map((r) => <Release key={r.version} release={r} current={false} />)}
        </div>
      )}
      <div className="mt-5 flex gap-2">
        <button type="button" className={pillBtn2 + ' flex-1'} onClick={later} disabled={busy}>Ingatkan nanti</button>
        <button type="button" className={pillBtn + ' flex-1'} onClick={installUpdate} disabled={busy} aria-busy={busy}>
          {busy ? 'Memasang…' : 'Perbarui sekarang'}
        </button>
      </div>
      <p className="m-0 mt-3 text-center text-[11.5px] text-muted">Aplikasi dimuat ulang sebentar. Data Anda tidak berubah.</p>
    </BottomSheet>
  )
}
