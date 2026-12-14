import { useSyncExternalStore } from 'react'
import { ringkasRupiah } from './ringkas.js'

/* Satu-satunya tempat nilai uang diformat, dan `rupiah()` SELALU mengembalikan
   angka asli. Tombol mata di Ringkasan hanya menyamarkan kartu di halaman
   itu (Total Kekayaan) plus lembar Rinciannya,
   jadi penyamaran dipisah ke `maskedRupiah()` — kalau sakelarnya ditaruh di
   `rupiah()` seperti dulu, 25 komponen lain (Riwayat, Investasi, Bersama,
   wallet, anggaran) ikut tersamar tanpa diminta.
   Saat sakelar nyala setiap digit diganti `*` sementara pemisah ribuan dan
   tanda minus tetap, jadi bentuk angkanya masih terbaca — Rp 12.000.000
   menjadi Rp **.***.***.
   Sengaja disimpan di memori, bukan localStorage: begitu aplikasi ditutup
   angkanya tampil lagi, tidak ada mode "terkunci" yang bikin bingung. */
const nf = new Intl.NumberFormat('id-ID')
const subs = new Set()
let masked = false

const subscribe = (f) => { subs.add(f); return () => subs.delete(f) }

export function setMasked(v) {
  const next = !!v
  if (next === masked) return
  masked = next
  subs.forEach((f) => f())
}

/* Dipakai halaman yang menampilkan angka; mengubah sakelar membuatnya render ulang. */
export const useMasked = () => useSyncExternalStore(subscribe, () => masked)

/* Ganti digit dengan `*`, sisanya (Rp, titik, koma, minus) apa adanya. */
export const maskDigits = (s) => String(s).replace(/\d/g, '*')

/* Khusus tiga kartu Ringkasan dan lembar Rincian Total Kekayaan. Jangan dipakai
   untuk nominal di halaman lain — itu yang membedakan "sembunyikan angka kartu"
   dari "mode privasi seluruh aplikasi". */
export const maskedRupiah = (n) => {
  const s = nf.format(n ?? 0)
  return 'Rp\u00A0' + (masked ? maskDigits(s) : s)
}

/* Versi ringkas ("Rp 1,6 jt") dari `maskedRupiah`, untuk tile kecil di Ringkasan. */
export const maskedRingkas = (n) => (masked ? maskDigits(ringkasRupiah(n)) : ringkasRupiah(n))

export const rupiah = (n) => 'Rp\u00A0' + nf.format(n ?? 0)

/* "9 Nov 2026" — tanggal lengkap untuk titik grafik yang sedang dibaca.
   `goldDayLabel`/`sahamDayLabel` sengaja tanpa tahun karena dipakai di rentang
   yang pendek; yang ini dipakai saat pengguna men-scrub satu titik. */
export const fullDayLabel = (day) =>
  day
    ? new Date(day + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
    : ''

/* Inisial dua kata pertama untuk monogram nama wallet/kategori/tabungan.
   Kata yang dimulai tanda baca dilewati ("& Utilitas"), tapi kalau semua kata
   begitu tetap dipakai apa adanya supaya monogramnya tidak kosong.
   Dipakai Riwayat dan rincian Total Kekayaan di Ringkasan — satu sumber. */
export const initialsOf = (name) => {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean)
  const letters = words.filter((w) => /^[\p{L}\p{N}]/u.test(w))
  return (letters.length ? letters : words).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
}

/* Label jenis wallet, satu sumber untuk daftar, sheet, dan form tambah. */
export const WALLET_KIND = { tunai: 'Tunai', bank: 'Bank', ewallet: 'E-wallet', paylater: 'Paylater' }

/* Monogram wallet: dua huruf pertama bila namanya satu kata (BCA → BC),
   atau inisial dua kata pertama (Bank Neo → BN). Beda dengan `initialsOf`
   yang untuk satu kata hanya memberi satu huruf. */
export const walletMono = (name) => {
  const words = String(name ?? '').trim().split(/\s+/).filter((w) => /^[\p{L}\p{N}]/u.test(w))
  if (words.length > 1) return words.slice(0, 2).map((w) => w[0]).join('').toUpperCase()
  const letters = Array.from(words[0] ?? '').filter((c) => /[\p{L}\p{N}]/u.test(c))
  return (letters.slice(0, 2).join('') || '?').toUpperCase()
}
