import { useEffect, useRef, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import {
  setRegistration, setUpdateApplier, markAvailable, useUpdateStatus, installUpdate,
  fetchUpdateInfo, isSnoozed, snoozeUpdate, onUpdateModalRequest, requestUpdateModal,
} from '../../lib/view/pwa'
import { findApkUpdate, isApk } from '../../lib/view/apkUpdate'
import { takeUpdate, useUpdateLinkRequest } from '../../lib/view/updateLink'
import { toast } from '../../lib/view/toast'
import { useHeldPanel } from '../../lib/view/panel'
import { useViewLayer } from '../../lib/view/history'
import { compareVersions, releasesAfter } from '../../lib/util/changelog'
import { pillBtn, pillBtn2 } from '../../lib/view/ui'
import { BottomSheet } from '../wallet/WalletSheets'
import ChangelogSheet, { Release } from '../settings/ChangelogSheet'
import Icon from '../ui/Icon'
import { Paket } from '../settings/Ilustrasi'

/* Dua tugas:
   1. MENDAFTARKAN service worker (offline butuh) lalu menyerahkan registration +
      updateServiceWorker ke `lib/view/pwa.js`.
   2. Menampilkan MODAL PEMBARUAN begitu ada build baru yang menunggu: nomor build
      (dari `version.json`), catatan perubahannya, dan dua tombol — "Perbarui sekarang"
      dan "Nanti saja". Mengetuk bagian gelap atau menekan Esc sama dengan
      "Nanti saja". Tidak ada pengecekan berkala; modal hanya muncul untuk
      pembaruan yang sudah ditemukan (saat aplikasi dibuka, atau lewat tombol di
      Profil → Aplikasi).

   "Lihat semua perubahan" membuka Catatan perubahan di atas modal ini (z-[66]).

   Menunda = diam selama 6 jam (lihat `SNOOZE_MS`). Modal muncul lagi bila aplikasi
   kembali ke depan setelah jeda itu habis, atau bila ada build yang lebih baru lagi.
   Modal ditahan ter-mount oleh `useHeldPanel` supaya animasi turunnya sempat tampil.

   Lapisan modal z-[65]: di atas panel penuh (z-50, mis. Profil) dan toast (z-60),
   di bawah dialog konfirmasi (z-70). */
const checkOnOpen = () => findApkUpdate().then((r) => { if (r === 'available') markAvailable() })

function SwRegister() {
  const { needRefresh, updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, reg) { setRegistration(reg) },
  })
  const ready = needRefresh[0]
  useEffect(() => { setUpdateApplier(updateServiceWorker) }, [updateServiceWorker])
  useEffect(() => { if (ready) markAvailable() }, [ready])
  return null
}

export default function PwaUpdate() {
  const sw = isApk() ? null : <SwRegister />
  /* APK tidak memakai service worker; versinya dicek ke GitHub saat aplikasi dibuka. */
  useEffect(() => { if (isApk()) checkOnOpen() }, [])

  const status = useUpdateStatus()
  const [info, setInfo] = useState(null)
  const [want, setWant] = useState(false)
  const held = useHeldPanel(want || null)
  const [all, setAll] = useState(false)
  const heldAll = useHeldPanel(all || null)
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

  /* Ketukan notifikasi "pembaruan tersedia": periksa dulu bila info APK belum ada. */
  const updReq = useUpdateLinkRequest()
  useEffect(() => {
    if (!updReq) return
    takeUpdate()
    /* Tanpa pembatalan saat efek dibersihkan: `takeUpdate` mengosongkan permintaan sehingga efek ini
       langsung berjalan ulang, dan pembatalan akan menghentikan pemeriksaan sebelum selesai. */
    ;(async () => {
      if (isApk()) {
        const r = await findApkUpdate()
        if (r !== 'available') {
          toast(r === 'offline' ? 'Perlu internet untuk memeriksa pembaruan.' : 'Kamu sudah memakai versi terbaru.')
          return
        }
        markAvailable()
      }
      requestUpdateModal()
    })()
  }, [updReq])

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
          groups: [{ title: 'Baru', items: ['Contoh catatan singkat untuk pengguna.'] }],
        }],
      })
      setWant(true)
    }
    return () => { delete window.avaraUjiUpdate }
  }, [])

  const busy = status === 'installing'
  const later = () => { snoozeUpdate(info?.version); setAll(false); setWant(false) }

  /* Back perangkat menutup lembar catatan dulu, lalu modal. Tanpa lapisan ini
     gestur back dari modal menutup aplikasi, dan service worker yang menunggu
     langsung aktif begitu client terakhir hilang (pembaruan terpasang diam-diam). */
  useViewLayer(want, busy ? undefined : later, 'upd')
  useViewLayer(all, () => setAll(false), 'updcl')

  if (!held.mounted) return sw

  const notes = releasesAfter(info?.releases, __APP_VERSION__)
  const next = info?.version
  const newer = !!next && compareVersions(next, __APP_VERSION__) > 0
  const pill = 'rounded-full bg-[var(--tile)] px-2.5 py-1 text-[12.5px] font-bold text-ink'

  return (
    <>
      {sw}
      <BottomSheet label="Pembaruan tersedia" layer="z-[65]" closing={held.closing} onClose={busy ? undefined : later}>
        <div className="text-center">
          <div className="rounded-3xl bg-[var(--chip2)] py-2"><Paket /></div>
          <h2 className="m-0 mt-3.5 text-[21px] font-extrabold tracking-tight">Avara punya yang baru</h2>
          <p className="m-0 mt-2.5 flex items-center justify-center gap-2 text-[13px] text-muted">
            {newer
              ? (
                <>
                  <span className={pill}>v{__APP_VERSION__}</span>
                  <Icon name="chevron-right" size={18} />
                  <span className={pill + ' !bg-brand-100 !text-brand-600'}>v{next}</span>
                </>
              )
              : 'Versi terbaru siap dipasang'}
          </p>
        </div>

        {notes.length > 0 && (
          <div className="mt-4 rounded-2xl border border-line bg-[var(--chip2)] px-3.5">
            <div className="hide-scroll max-h-[36vh] overflow-y-auto overscroll-contain">
              {notes.map((r) => (
                <Release key={r.version} release={r} current={false} compact head={notes.length > 1} />
              ))}
            </div>
          </div>
        )}

        <button type="button" onClick={() => setAll(true)} disabled={busy}
                className="mx-auto mt-2 flex min-h-11 cursor-pointer items-center border-0 bg-transparent px-3 text-[13.5px] font-bold text-brand-600 disabled:opacity-60">
          Lihat semua perubahan
        </button>

        {/* Jarak dalam dirapatkan dan teks boleh dua baris: di layar sempit atau font besar teksnya tidak
            menembus kapsul. */}
        <div className="mt-1 grid grid-cols-2 gap-2">
          <button type="button" className={pillBtn2 + ' w-full min-w-0 !whitespace-normal !px-2 text-center leading-tight'} onClick={later} disabled={busy}>
            Nanti saja
          </button>
          <button type="button" className={pillBtn + ' w-full min-w-0 !whitespace-normal !px-2 text-center leading-tight'} onClick={installUpdate} disabled={busy} aria-busy={busy}>
            {busy ? 'Memasang…' : 'Perbarui sekarang'}
          </button>
        </div>
        <p className="m-0 mt-3 text-center text-[12px] text-muted">Aplikasi dimuat ulang sebentar saat memperbarui.</p>
      </BottomSheet>
      {heldAll.mounted && <ChangelogSheet layer="z-[66]" closing={heldAll.closing} onClose={() => setAll(false)} />}
    </>
  )
}
