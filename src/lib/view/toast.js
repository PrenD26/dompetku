import { useEffect } from 'react'

export const EVENT = 'avara:toast'

/* Batas durasi: cukup cepat untuk tidak menumpuk, cukup lama untuk dibaca.
   1600 ms (bukan 2500) supaya pemanggil yang minta `duration: 2000` benar-benar
   dapat 2000 — dulu batas bawah 2500 membuat permintaan itu diabaikan. */
const MIN_MS = 1600
const MAX_MS = 10000

const clampDuration = (ms) => {
  const n = Number(ms)
  if (!Number.isFinite(n)) return 4000
  return Math.min(Math.max(n, MIN_MS), MAX_MS)
}

/* Satu jalur untuk semua toast. `message` selalu String() supaya objek error
   (atau apa pun) tidak pernah menjadi child React — React akan menolak objek
   dan seluruh pohon ikut gagal render.

   `action`: `{ label, run }` atau tautan `{ label, href }` (dibuka di browser HP pada APK, tab baru di web).
     Tautan dipakai mis. oleh pemberitahuan unduhan pembaruan APK.

   `icon`: nama ikon (Icon.jsx) untuk ilustrasi kejadian, mis. `{ icon: 'trash' }`. Tanpa `icon`,
   Toaster menebaknya dari isi pesan; `icon: false` mematikan tebakan dan memakai ikon bawaan jenisnya.

   `sfx`: nama suara (lihat `SFX_KINDS` di sfx.js) yang dipakai menggantikan suara bawaan jenis toast, mis.
   `{ sfx: 'budget_over' }`; `sfx: false` membuat toast senyap.

   `id` sengaja TIDAK dibuat acak di sini: `Toaster` memakai `opts.id` (bila
   pemanggil memberinya) atau `jenis|pesan` sebagai kunci dedupe. Id acak dulu
   membuat pesan yang sama selalu tampil sebagai kartu baru. */
export const toast = (message, opts = {}) =>
  window.dispatchEvent(new CustomEvent(EVENT, {
    detail: {
      type: 'info',
      ...opts,
      message: String(message ?? ''),
      duration: clampDuration(opts.duration),
    },
  }))

toast.error = (m, o) => toast(m, { type: 'error', duration: 6000, ...o })
toast.success = (m, o) => toast(m, { type: 'success', ...o })
toast.warn = (m, o) => toast(m, { type: 'warning', duration: 5000, ...o })
toast.info = (m, o) => toast(m, { type: 'info', ...o })

/* Konfirmasi setelah aksi yang mengubah data (tambah, ubah, hapus, arsip, pulihkan). Satu kunci `saved`
   supaya aksi beruntun mengganti kartu yang sama, bukan antre. Jenis aksinya (`act`) ditebak dari pesan
   oleh Toaster; isi `opts.act` bila tebakannya tidak pas. */
export const done = (m, o) => toast.success(m, { id: 'saved', duration: 2500, ...o })

/* Terjemahkan galat teknis yang sering muncul (Supabase/jaringan) menjadi satu
   kalimat yang bisa ditindaklanjuti pengguna. Pesan asli tetap dicatat di
   console.warn oleh `useToastFrom`, jadi debugging tidak kehilangan apa pun. */
export function friendlyError(err) {
  const raw = String(err?.message ?? err ?? '').trim()
  if (!raw) return 'Terjadi kesalahan. Coba lagi.'

  if (/failed to fetch|network ?error|networkerror|load failed|fetch failed/i.test(raw))
    return 'Tidak ada koneksi. Coba lagi.'
  if (/jwt expired|invalid jwt|jwt malformed|invalid claim/i.test(raw))
    return 'Sesi berakhir. Muat ulang aplikasi.'
  if (/duplicate key/i.test(raw))
    return 'Data ini sudah ada.'
  if (/row-level security|permission denied/i.test(raw))
    return 'Kamu tidak punya akses untuk aksi ini.'

  return raw
}

// Tampilkan isi state (pesan) sebagai toast, lalu kosongkan state-nya
export function useToastFrom(value, clear, type = 'error') {
  useEffect(() => {
    if (value) {
      console.warn('[toast]', value)
      toast(friendlyError(value), { type, duration: type === 'error' ? 6000 : 4000 })
      clear('')
    }
  }, [value]) // eslint-disable-line react-hooks/exhaustive-deps
}
