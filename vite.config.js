import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'node:fs'
import { parseChangelog } from './src/lib/util/changelog.js'
import { privasiHtml } from './scripts/privasi-html.mjs'
import fontScale from './scripts/postcss-font-scale.mjs'
import gerakScale from './scripts/postcss-gerak-scale.mjs'

/* Versi aplikasi = `version` di package.json (dinaikkan otomatis tiap commit oleh
   scripts/bump-version.mjs). Tampil di Profil sebagai "Build v…". */
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

/* `version.json`: versi + catatan perubahan terbaru, ditulis ke hasil build. Aplikasi yang sedang
   berjalan tidak tahu isi build baru; saat service worker menemukan pembaruan, modal pembaruan
   (components/layout/UpdatePrompt.jsx) mengambil berkas ini untuk menampilkan nomor build dan
   daftar perubahannya. Sumbernya CHANGELOG.md yang sama dengan Profil → Catatan perubahan, jadi
   keduanya selalu sepaham. Hanya 5 rilis teratas, cukup untuk pengguna yang melewatkan beberapa build. */
const versionInfo = () => JSON.stringify({
  version,
  releases: parseChangelog(readFileSync(new URL('./CHANGELOG.md', import.meta.url), 'utf8')).slice(0, 5),
})
const versionJson = {
  name: 'avara-version-json',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: versionInfo() }) },
  configureServer(server) {
    server.middlewares.use('/version.json', (_req, res) => {
      res.setHeader('Content-Type', 'application/json')
      res.setHeader('Cache-Control', 'no-store')
      res.end(versionInfo())
    })
  },
}

/* `/privasi.html`: Kebijakan Privasi publik tanpa login, dibuat dari src/lib/legal/privasi.js
   (sumber yang sama dengan Profil → Kebijakan privasi). Alamatnya dipasang di layar persetujuan Google. */
const privasiPage = {
  name: 'avara-privasi-html',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'privasi.html', source: privasiHtml() }) },
  configureServer(server) {
    server.middlewares.use('/privasi.html', (_req, res) => {
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      res.end(privasiHtml())
    })
  },
}

/* Grafik emas diambil dari GoldPedia, yang tidak mengirim header CORS. Browser
   jadi tidak bisa memanggilnya langsung; `/api/gold/<berkas>` diteruskan ke
   `/charts/<berkas>`. Aturan yang sama dipasang di `vercel.json` untuk produksi,
   supaya dev dan deploy berperilaku identik. */
const goldProxy = {
  '/api/gold': {
    target: 'https://www.goldpedia.org',
    changeOrigin: true,
    rewrite: (p) => p.replace(/^\/api\/gold/, '/charts'),
  },
}

/* Harga saham juga tanpa header CORS. `/api/quote/<KODE>.JK` diteruskan ke
   endpoint chart Yahoo, sekaligus menambahkan rentang yang dipakai aplikasi
   (1 tahun harian) dan User-Agent yang diterima Yahoo. */
const sahamProxy = {
  '/api/quote': {
    target: 'https://query1.finance.yahoo.com',
    changeOrigin: true,
    headers: { 'User-Agent': 'Mozilla/5.0' },
    rewrite: (p) => p.replace(/^\/api\/quote/, '/v8/finance/chart') + '?range=1y&interval=1d',
  },
}

/* IHSG (tab Pasar di Investasi) = chart Yahoo untuk `^JKSE`. Alamatnya tetap
   diteruskan lewat satu jalur statis `/api/index/ihsg` supaya karakter `^` tidak
   perlu melewati rewrite berparameter (di Vercel hasilnya bisa berubah). */
const indeksProxy = {
  '/api/index/ihsg': {
    target: 'https://query1.finance.yahoo.com',
    changeOrigin: true,
    headers: { 'User-Agent': 'Mozilla/5.0' },
    rewrite: () => '/v8/finance/chart/%5EJKSE?range=1y&interval=1d',
  },
}

/* Harga crypto (tab Crypto di Investasi) dari Indodax, dalam rupiah. Indodax tidak mengirim
   header CORS, jadi `/api/indodax/history?symbol=BTCIDR&tf=1D&from=…&to=…` diteruskan ke
   `/tradingview/history_v2` dengan query yang sama (rewrite Vite menyertakan query string). */
const indodaxProxy = {
  '/api/indodax/history': {
    target: 'https://indodax.com',
    changeOrigin: true,
    headers: { 'User-Agent': 'Mozilla/5.0' },
    rewrite: (p) => p.replace(/^\/api\/indodax\/history/, '/tradingview/history_v2'),
  },
  /* Daftar semua pasangan (kode, nama) dan ringkasan 24 jam (volume untuk urutan). */
  '/api/indodax/pairs': {
    target: 'https://indodax.com',
    changeOrigin: true,
    headers: { 'User-Agent': 'Mozilla/5.0' },
    rewrite: () => '/api/pairs',
  },
  '/api/indodax/summaries': {
    target: 'https://indodax.com',
    changeOrigin: true,
    headers: { 'User-Agent': 'Mozilla/5.0' },
    rewrite: () => '/api/summaries',
  },
}

/* NAV reksa dana (tab Reksadana di Investasi) dari reksadana.risanb.com. Sumbernya
   sebenarnya mengizinkan CORS, tetapi tetap diteruskan lewat jalur sendiri supaya
   pola permintaan pasar seragam dan alamat sumber tidak tersebar di kode aplikasi. */
const reksadanaProxy = {
  '/api/reksadana/funds': {
    target: 'https://reksadana.risanb.com',
    changeOrigin: true,
    headers: { 'User-Agent': 'Mozilla/5.0' },
    rewrite: () => '/api/funds.json',
  },
}

const proxy = { ...goldProxy, ...sahamProxy, ...indeksProxy, ...indodaxProxy, ...reksadanaProxy }

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version) },
  /* Slider ukuran font (Preferensi → Font): membungkus semua `font-size` dengan `--fs`.
     Pilihan Animasi (Preferensi → Animasi): membungkus durasi/jeda dengan `--gerak-t`. */
  css: { postcss: { plugins: [fontScale(), gerakScale()] } },
  server: { proxy },
  preview: { proxy },
  plugins: [
    react(),
    tailwindcss(),
    versionJson,
    privasiPage,
    VitePWA({
      registerType: 'prompt',
      /* Build APK: hapus service worker lama supaya isi APK baru yang dipakai. */
      selfDestroying: Boolean(process.env.APK),
      /* Pendaftaran SW hanya lewat modul virtual (useRegisterSW di UpdatePrompt),
         supaya tidak terdaftar dua kali */
      injectRegister: null,
      includeAssets: ['favicon.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Avara',
        short_name: 'Avara',
        description: 'Pencatat keuangan pribadi dan tabungan bersama',
        lang: 'id',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        /* Warna chrome sistem HP (status bar pada PWA terpasang, dan bar navigasi
           bawah pada Chromium yang mewarnainya dari theme_color). Sengaja TIDAK
           mengikuti aksen: manifes dibekukan saat build sedangkan aksen diganti
           pengguna, jadi warna aksen di sini pasti bertabrakan suatu saat.
           #1B2A4A = --ink terang, netral di terang maupun gelap.
           Wajib sama dengan CHROME_HEX di src/lib/view/theme.js dan meta di index.html. */
        theme_color: '#1B2A4A',
        /* Splash sebelum JS jalan — samakan dengan kanvas terang --base. */
        background_color: '#F7F8FA',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        /* Bundel utama sudah lewat 2 MiB (batas bawaan); tanpa ini build PWA gagal di Vercel.
           Berkas besar tetap ikut disimpan supaya aplikasi jalan offline. */
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        /* Suara sistem (public/sounds/*.mp3) ikut disimpan untuk offline, termasuk bunyi pembuka. */
        globPatterns: ['**/*.{js,css,html,mp3}'],
        navigateFallback: '/index.html',
        /* Halaman privasi publik dan perantara izin Drive (APK) berdiri sendiri, bukan bagian SPA. */
        navigateFallbackDenylist: [/^\/privasi\.html$/, /^\/drive-callback\.html$/],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'google-fonts-css' },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-files',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            /* Logo bank/e-wallet (idn-finlogos, versi dikunci di walletLogo.js): disimpan
               supaya tetap tampil offline. WAJIB di atas aturan OCR di bawah — rute pertama
               yang cocok yang dipakai, dan aturan OCR juga cocok ke jsdelivr dengan batas
               16 berkas, jadi logo akan mendepak aset OCR bila ikut masuk ke sana. */
            urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/npm\/idn-finlogos@.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'wallet-logos-v2',
              expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            /* Aset OCR (worker, core wasm, data bahasa): diunduh sekali, lalu tersedia offline */
            urlPattern: /^https:\/\/(cdn\.jsdelivr\.net|unpkg\.com|tessdata\.projectnaptha\.com)\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'ocr-assets',
              expiration: { maxEntries: 16, maxAgeSeconds: 60 * 60 * 24 * 180 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
})