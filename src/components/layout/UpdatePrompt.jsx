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
      dan "Nanti saja". Mengetuk bagian gelap atau menekan Esc sama dengan
      "Nanti saja". Tidak ada pengecekan berkala; modal hanya muncul untuk
      pembaruan yang sudah ditemukan (saat aplikasi dibuka, atau lewat tombol di
      Profil → Aplikasi).

   Menunda = diam selama 6 jam (lihat `SNOOZE_MS`). Modal muncul lagi bila aplikasi
   kembali ke depan setelah jeda itu habis, atau bila ada build yang lebih baru lagi.
   Modal ditahan ter-mount oleh `useHeldPanel` supaya animasi turunnya sempat tampil.

   Lapisan modal z-[65]: di atas panel penuh (z-50, mis. Profil) dan toast (z-60),
   di bawah dialog konfirmasi (z-70). */
export default function PwaUpdate() {
  const { needRefresh, updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, reg) { setRegistration(reg) },
  })
  const ready = needRefresh[0]
  useEffect(() => { setUpdateApplier(updateServiceWorker) }, [updateServiceWorker])
  useEffect(() => { if (ready) markAvailable() }, [ready])

  const status = useUpdateStatus()
  const [info, setInfo] = useState(null)
  const [want, setWant] = useState(false)
  const held = useHeldPanel(want || null)
  const asked = useRef(false)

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

  useEffect(() => onUpdateModalRequest(() => {
    fetchUpdateInfo().then((i) => {
      if (i) setInfo(i)
      asked.current = true
      setWant(true)
    })
  }), [])

  useEffect(() => {
    const on = () => {
      if (document.visibilityState !== 'visible') return
      if (status === 'available' && asked.current && !want && !isSnoozed(info?.version)) setWant(true)
    }
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [status, want, info])

  useEffect(() => {
    if (!import.meta.env.DEV) return undefined
    window.avaraUjiUpdate = () => {
      setInfo({
        version: '9.9.9',
        releases: [{
          version: '9.9.9',
          date: '2026-12-04',
          groups: [{ title: 'Fitur baru', items: ['Contoh catatan singkat untuk pengguna.'] }],
        }],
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
      <div className="text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-brand-100 text-brand-600">
          <Icon name="ai" size={22} />
        </span>
        <h2 className="m-0 mt-3 text-[18px] font-bold tracking-tight">Ada yang baru</h2>
        <p className="m-0 mt-1 text-[13px] text-muted">
          {newer
            ? <>Dari <span className="font-semibold text-ink">v{__APP_VERSION__}</span> ke <span className="font-semibold text-ink">v{next}</span></>
            : 'Versi terbaru siap dipasang'}
        </p>
      </div>

      {notes.length > 0 && (
        <div className="mt-4 rounded-2xl border border-line bg-[var(--chip2)] px-3.5">
          <div className="hide-scroll max-h-[36vh] overflow-y-auto overscroll-contain">
            {notes.map((r) => (
              <Release key={r.version} release={r} current={false} compact />
            ))}
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-col gap-2">
        <button type="button" className={pillBtn + ' w-full'} onClick={installUpdate} disabled={busy} aria-busy={busy}>
          {busy ? 'Memasang…' : 'Perbarui sekarang'}
        </button>
        <button type="button" className={pillBtn2 + ' w-full'} onClick={later} disabled={busy}>
          Nanti saja
        </button>
      </div>
   
    </BottomSheet>
  )
}
