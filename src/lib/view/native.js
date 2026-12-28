import { Capacitor, registerPlugin } from '@capacitor/core'
import { App } from '@capacitor/app'
import { initOAuthReturn } from '../auth/oauth'
import { initDriveReturn } from '../data/drive'
import { handleCatatLink } from './catatLink'
import { handleAiLink } from './aiLink'
import { terimaBagikan } from './bagikanMasuk'
import { toast } from './toast'
import { initPengingat } from './pengingat'

const Bagikan = registerPlugin('AvaraBagikan')
const bacaBagikan = () => terimaBagikan({
  ambil: () => Bagikan.ambil(),
  baca: async (path) => {
    const r = await fetch(Capacitor.convertFileSrc(path))
    if (!r.ok) throw new Error('baca')
    return r.blob()
  },
  onGagal: (n) => toast.error(`${n} berkas dari menu Bagikan tidak bisa dibuka.`),
})

/* Khusus APK; di web tidak melakukan apa pun. */
export function initNative() {
  if (!Capacitor.isNativePlatform()) return
  /* Ditandai untuk gaya khusus APK (lapisan di belakang status bar). */
  document.documentElement.classList.add('native')
  initOAuthReturn()
  initDriveReturn()
  initPengingat()
  /* Berkas dari menu Bagikan: saat aplikasi sudah terbuka (peristiwa) dan saat baru dinyalakan (ambil). */
  Bagikan.addListener('bagikan', bacaBagikan)
  bacaBagikan()
  /* Ubin pengaturan cepat dan pintasan ikon: id.avara.app://catat. Tautan pembuka (aplikasi baru dinyalakan)
     hanya dibaca sekali per sesi supaya tidak membuka form lagi bila halaman dimuat ulang. */
  App.addListener('appUrlOpen', ({ url }) => { if (!handleCatatLink(url)) handleAiLink(url) })
  App.getLaunchUrl().then((r) => {
    const url = r?.url
    if (!url || sessionStorage.getItem('avara:catat-url') === url) return
    if (handleCatatLink(url) || handleAiLink(url)) sessionStorage.setItem('avara:catat-url', url)
  }).catch(() => {})
  /* Gestur back mundur satu lapisan (lihat history.js); keluar hanya bila sudah di layar utama. */
  App.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) window.history.back()
    else App.exitApp()
  })
}
