import { FADE_MS, claimVt, isVtBusy, reducedMotion, releaseVt } from './vt'
import { DEFAULT_FONT, FONT_KEY, fontOf, normalizeFont } from './font'
import { applyTypo } from './typo'
import { warnaJendela } from './temaNative'

const KEY = 'avara:theme'
const AK = 'avara:accent'
const AM = 'avara:amoled'
const mq = window.matchMedia('(prefers-color-scheme: dark)')

/* 'oranye' tidak lagi ditawarkan di pemilih aksen; entri ini dipertahankan hanya
   agar preferensi yang sudah tersimpan tetap tampil benar. */
export const ACCENT_HEX = { biru: '#3A6BC8', hijau: '#1F8A5F', kuning: '#EDBB14', oranye: '#C2571A', merah: '#C23B3B', lilac: '#7B61C9' }
/* Warna status bar HP (atas) = warna kanvas halaman (`--base`) yang sedang aktif,
   jadi ikut berganti terang / gelap / AMOLED. Ditulis ke <meta name="theme-color">
   oleh `paintChrome` di tiap `applyTheme`; Chrome memilih ikon status bar terang
   atau gelap sendiri dari kecerahan warnanya. Bar navigasi bawah PWA terpasang
   BERBEDA: ia dibaca dari `theme_color` manifes (statis, vite.config.js) saat PWA
   dipasang, jadi tidak ikut tema; mengubahnya butuh build + deploy + pasang ulang. */
const BASE_FALLBACK = { light: '#F2F2F2', dark: '#0f1528', amoled: '#000000' }
export const getTheme = () => localStorage.getItem(KEY) || 'light'
export const getAccent = () => localStorage.getItem(AK) || 'biru'
/* Latar hitam pekat (AMOLED). Hanya berlaku saat mode gelap aktif; CSS-nya `.dark.amoled`. */
export const getAmoled = () => localStorage.getItem(AM) === '1'
/* Font aplikasi (katalog di lib/font.js). Nilai tak dikenal jatuh ke bawaan. */
export const getFont = () => normalizeFont(localStorage.getItem(FONT_KEY))

export const isHexAccent = (a) => /^#[0-9a-f]{6}$/i.test(a || '')
export const accentHex = (a = getAccent()) => (isHexAccent(a) ? a : ACCENT_HEX[a] || ACCENT_HEX.biru)

/* ===== Warna ===== */
const rgbOf = (hex) => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const hexOf = (rgb) => '#' + rgb
  .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
  .join('')

export function hexToHsv(hex) {
  const [r, g, b] = rgbOf(hex).map((v) => v / 255)
  const max = Math.max(r, g, b)
  const d = max - Math.min(r, g, b)
  let h = 0
  if (d) {
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h *= 60
    if (h < 0) h += 360
  }
  return { h, s: max ? d / max : 0, v: max }
}

export function hsvToHex(h, s, v) {
  const hh = ((h % 360) + 360) % 360
  const c = v * s
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1))
  const m = v - c
  const rgb = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(hh / 60)]
  return hexOf(rgb.map((k) => (k + m) * 255))
}

const lum = (hex) => {
  const c = rgbOf(hex).map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
const contrast = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
/* Teks di atas permukaan aksen: putih atau ink, mana yang lebih kontras */
export const accentInk = (hex) => (contrast(hex, '#FFFFFF') >= contrast(hex, '#1B2A4A') ? '#FFFFFF' : '#1B2A4A')

/* Palet aksen kustom: satu warna dasar diturunkan jadi 14 token.
   Dihitung di JS (bukan color-mix) supaya hasilnya identik di semua browser. */
const MIX = {
  a600: [0.84, '#000000'],
  a400: [0.65, '#ffffff'],
  a300: [0.40, '#ffffff'],
  a200: [0.22, '#ffffff'],
  a100: [0.09, '#ffffff'],
  atd: [0.52, '#ffffff'],
  lbase: [0.09, '#ffffff'],
  lb1: [0.42, '#ffffff'],
  lb2: [0.22, '#ffffff'],
  lb3: [0.26, '#ffffff'],
  db1: [0.72, '#000000'],
  db2: [0.52, '#000000'],
  db3: [0.50, '#14324A'],
}
const CUSTOM_VARS = ['a100', 'a200', 'a300', 'a400', 'a500', 'a600', 'atd', 'lbase', 'lb1', 'lb2', 'lb3', 'db1', 'db2', 'db3']

function accentPalette(hex) {
  const out = { a500: hex }
  const base = rgbOf(hex)
  for (const k in MIX) {
    const [pct, to] = MIX[k]
    const t = rgbOf(to)
    out[k] = hexOf(base.map((v, i) => v * pct + t[i] * (1 - pct)))
  }
  return out
}

function paintAccent(root, accent) {
  if (isHexAccent(accent)) {
    const p = accentPalette(accent)
    root.dataset.accent = 'custom'
    for (const k of CUSTOM_VARS) root.style.setProperty('--' + k, p[k])
    root.style.setProperty('--on-accent', accentInk(accent))
  } else {
    root.dataset.accent = accent
    for (const k of CUSTOM_VARS) root.style.removeProperty('--' + k)
    root.style.removeProperty('--on-accent')
  }
}

/* Warna status bar target = `--base` hasil hitung (bukan ditulis ulang di sini)
   supaya tak pernah menyimpang dari index.css; nilai cadangan hanya jika variabel
   tak terbaca. */
function chromeTarget(root) {
  const hex = getComputedStyle(root).getPropertyValue('--base').trim()
  if (/^#[0-9a-f]{6}$/i.test(hex)) return hex
  return BASE_FALLBACK[root.classList.contains('dark') ? (root.classList.contains('amoled') ? 'amoled' : 'dark') : 'light']
}

/* Tulis ke SEMUA meta theme-color (bila index.html punya versi ber-`media`,
   semuanya tetap sama), dan buat bila belum ada. */
let chromeNow = null
let chromeRaf = 0
function paintMeta(hex) {
  let metas = document.querySelectorAll('meta[name="theme-color"]')
  if (!metas.length) {
    const m = document.createElement('meta')
    m.name = 'theme-color'
    document.head.appendChild(m)
    metas = [m]
  }
  for (const m of metas) m.setAttribute('content', hex)
  chromeNow = hex
}
const setChrome = (hex) => { cancelAnimationFrame(chromeRaf); paintMeta(hex) }

/* Selama `withThemeTransition` berjalan, status bar TIDAK langsung diganti: halaman
   baru baru mulai muncul setelah snapshot siap, jadi status bar yang berganti lebih
   dulu terbaca "sudah hitam, isi belum". Warnanya digeser oleh `tweenChrome` dengan
   durasi dan kurva yang sama dengan silang-pudar halaman (index.css). */
let holdChrome = false
function paintChrome(root) {
  const hex = chromeTarget(root)
  if (!holdChrome) setChrome(hex)
}

/* Kurva `cubic-bezier(.35, .12, .2, 1)` — HARUS sama dengan animasi
   `::view-transition-*(root)` di index.css. */
const bezier = (x1, y1, x2, y2) => (x) => {
  let lo = 0
  let hi = 1
  let t = x
  for (let i = 0; i < 24; i++) {
    const cx = 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t
    if (Math.abs(cx - x) < 1e-4) break
    if (cx < x) lo = t
    else hi = t
    t = (lo + hi) / 2
  }
  return 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t
}
const CHROME_EASE = bezier(0.35, 0.12, 0.2, 1)

function tweenChrome(ms) {
  const to = chromeTarget(document.documentElement)
  const from = chromeNow
  cancelAnimationFrame(chromeRaf)
  if (!from || ms <= 0 || from.toLowerCase() === to.toLowerCase()) { setChrome(to); return }
  const a = rgbOf(from)
  const b = rgbOf(to)
  const t0 = performance.now()
  const step = (now) => {
    const k = Math.min(1, (now - t0) / ms)
    paintMeta(k >= 1 ? to : hexOf(a.map((v, i) => v + (b[i] - v) * CHROME_EASE(k))))
    if (k < 1) chromeRaf = requestAnimationFrame(step)
  }
  chromeRaf = requestAnimationFrame(step)
}

/* Pratinjau warna tanpa menyimpan ke localStorage; status bar tidak berubah karena
   warna kanvas tidak bergantung pada aksen. */
export function previewAccent(hex) {
  paintAccent(document.documentElement, hex)
}

export function applyTheme(t = getTheme()) {
  const root = document.documentElement
  /* index.html memasang warna latar html sebagai gaya INLINE supaya paint pertama sudah bertema. Gaya inline
     mengalahkan `html { background-color: var(--base) }`, jadi kalau dibiarkan latar halaman utama tertinggal di
     warna tema saat aplikasi dibuka, sementara isinya sudah berganti (panel Profil aman karena latarnya sendiri). */
  root.style.removeProperty('background-color')
  root.classList.toggle('dark', t === 'dark' || (t === 'auto' && mq.matches))
  root.classList.toggle('amoled', getAmoled())
  paintAccent(root, getAccent())
  /* Bawaan tanpa atribut: aturan `html[data-font]` di index.css hanya menimpa
     `--font-sans` untuk font pilihan, sisanya memakai nilai @theme. */
  const font = getFont()
  if (font === DEFAULT_FONT) delete root.dataset.font
  else root.dataset.font = font
  /* Ukuran dan ketebalan huruf (--fs, --fw), lihat lib/view/typo.js. */
  applyTypo(root)
  /* Paling akhir: kelas `dark`/`amoled` sudah terpasang, jadi `--base` yang dibaca benar. */
  paintChrome(root)
  /* Latar jendela APK ikut warna kanvas (langsung ke warna akhir, tanpa menunggu peralihan tema). */
  warnaJendela(chromeTarget(root))
  /* Widget layar utama APK ikut tema terang/gelap (useDashboardData mendengarkan ini). */
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('avara:tema'))
}

export function setTheme(t) { localStorage.setItem(KEY, t); applyTheme(t) }
export function setAccent(a) { localStorage.setItem(AK, a); applyTheme() }
export function setAmoled(on) { localStorage.setItem(AM, on ? '1' : '0'); applyTheme() }
export function setFont(f) { localStorage.setItem(FONT_KEY, normalizeFont(f)); applyTheme() }

/* Tunggu berkas font siap sebelum menukar, supaya teks tidak berganti dua kali
   (font cadangan dulu, lalu loncat ke font asli) di tengah peralihan. Ada batas
   waktu dan galat ditelan: offline atau diblokir, font tetap diganti dan browser
   memakai `system-ui` sampai berkasnya ada. Berkas varian dimuat sekali untuk
   semua bobot, tetapi 400 dan 800 diminta eksplisit agar kedua ujung terpastikan. */
export async function preloadFont(key, timeoutMs = 1500) {
  const family = fontOf(key)?.family
  if (!family || !document.fonts?.load) return
  const ready = Promise.all([
    document.fonts.load(`400 16px "${family}"`),
    document.fonts.load(`800 16px "${family}"`),
  ]).catch(() => {})
  await Promise.race([ready, new Promise((r) => setTimeout(r, timeoutMs))])
}

/* ===== Peralihan tema yang halus =====

   Ganti `dark` sekaligus mengganti warna SEMUA permukaan. Tanpa penjagaan,
   setiap frame perubahan memaksa seluruh permukaan (gradien, bayangan, teks)
   dicat ulang — persis kelas kedip yang sudah pernah dilaporkan.

   Jalur utama: View Transitions API. Perubahan DOM dilakukan di dalam callback
   `startViewTransition`; yang dianimasikan hanya dua gambar snapshot (lama dan
   baru), jadi tidak ada repaint penuh per frame.
   Chrome 111+ / Safari 18+. `flushSync` di pemanggil memastikan state React
   (mis. pil SegTabs) ikut masuk snapshot baru, bukan berubah setelahnya.

   Fallback (browser tanpa VT, mis. Firefox lama): kelas `theme-fade` menyalakan
   transisi warna singkat di permukaan utama (lihat index.css).

   Dilewati bila: pengguna minta gerak minim, atau masih ada transisi lain yang
   berjalan. Kunci `busy` dipakai bersama navigasi di dalam lapisan (lib/vt.js). */
const applyNow = (fn) => { try { fn() } catch (e) { console.error(e) } }
/* Jalankan perubahan tema dengan status bar ditahan (lihat `holdChrome`). */
const runHeld = (fn) => {
  holdChrome = true
  try { applyNow(fn) } finally { holdChrome = false }
}

export function withThemeTransition(fn) {
  const root = document.documentElement
  if (reducedMotion() || isVtBusy()) return applyNow(fn)

  if (typeof document.startViewTransition !== 'function') {
    /* Paksa style LAMA tercetak dulu (satu reflow), baru ubah: tanpa itu
       browser tidak punya nilai awal untuk dianimasikan. */
    root.classList.add('theme-fade')
    void root.offsetWidth
    runHeld(fn)
    tweenChrome(FADE_MS)
    setTimeout(() => root.classList.remove('theme-fade'), FADE_MS)
    return undefined
  }

  if (!claimVt()) return applyNow(fn)
  try {
    const vt = document.startViewTransition(() => runHeld(fn))
    /* Status bar mulai bergeser tepat saat silang-pudar halaman mulai (`ready`);
       bila transisinya dilewati, langsung ke warna akhir. */
    vt.ready.then(() => tweenChrome(FADE_MS), () => tweenChrome(0))
    vt.finished.catch(() => {}).finally(releaseVt)
  } catch {
    /* startViewTransition bisa menolak (mis. Dokumen tidak aktif): tetap ganti. */
    releaseVt()
    applyNow(fn)
  }
  return undefined
}

export function initTheme() {
  /* Tema Kaca sudah dihapus; bersihkan preferensi lama supaya tidak ada kunci
     mati di localStorage. */
  try { localStorage.removeItem('avara:style') } catch { /* mode privat */ }
  applyTheme()
  mq.addEventListener('change', () => {
    if (getTheme() !== 'auto') return
    /* Perubahan dari OS saat tab di latar belakang tidak perlu dianimasikan. */
    if (document.visibilityState !== 'visible') { applyTheme(); return }
    withThemeTransition(() => applyTheme())
  })
}
