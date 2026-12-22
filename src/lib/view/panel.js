import { useCallback, useEffect, useRef, useState } from 'react'
import { lockInput } from './inputlock'
import { useGerak } from './smooth'
import { gerakMs } from './gerak'

/* Menahan panel/sheet tetap ter-mount selama animasi tutupnya (swipe-out 300 ms).

   Masalah aslinya: halaman menutup modal dengan `setPanel(null)` / `setOpen(false)`,
   yang langsung meng-unmount `Modal`, jadi prop `closing` tidak pernah sempat
   true dan `anim-swipe-out` tidak pernah tergambar. Solusinya pola yang sama
   dengan Dashboard: nilai terakhir disimpan di ref, dan selama `value` kosong
   ia ditahan `hold` ms (bawaan 320 = 300 ms animasi + 20 ms ekor `fill:
   forwards`), lalu dilepas. `lockInput(hold + 80)` mematikan ketukan ke halaman
   di bawah (lihat ./inputlock dan index.css `html.input-locked`).

   `value` boleh boolean maupun objek (mis. objek panel tipenya); nilai terakhir
   dikembalikan lewat `data` supaya isi panel yang menutup tetap bisa dirender.
   `hold` boleh angka tetap atau fungsi `(nilaiTerakhir) => ms` — Dashboard butuh
   460 ms untuk panel penuh yang menyusut dengan lingkaran clip-path.

   Catatan: `last.current = value` ditulis saat render (pola `react(refs)` yang
   sama sudah dipakai Dashboard) supaya nilai terakhir terlihat tanpa menunggu
   commit render. */
export function useHeldPanel(value, hold = 320, onRelease = null) {
  const last = useRef(null)
  const [, tick] = useState(0)
  if (value) last.current = value
  const closing = !value && last.current != null
  const data = value ?? (closing ? last.current : null)
  const releaseRef = useRef(onRelease)
  releaseRef.current = onRelease
  useEffect(() => {
    if (!closing) return
    const ms = gerakMs(typeof hold === 'function' ? hold(last.current) : hold)
    lockInput(ms + 80)
    const t = setTimeout(() => {
      releaseRef.current?.(last.current)
      last.current = null; tick((n) => n + 1)
    }, ms)
    return () => clearTimeout(t)
  }, [closing]) // eslint-disable-line react-hooks/exhaustive-deps
  return { data, closing, mounted: data != null }
}

/* Animasi tutup untuk dialog yang state-nya milik sendiri (`Sheet`,
   `DateDialog`, `PaydayDialog`): pemanggil langsung melepas komponennya saat
   `onClose`, jadi penutupan ditunda selama animasi keluar supaya sempat
   tergambar. `run(fn)` menjalankan `fn` setelah animasi — dipakai saat memilih
   nilai (tanggal, wallet) yang sekaligus menutup dialog.

   Pilihan `mati` (Preferensi → Animasi): tanpa jeda, langsung `fn`. */
export function useExitAnim(onClose, ms = 300) {
  const settle = useGerak() === 'mati'
  const [closing, setClosing] = useState(false)
  const closingRef = useRef(false)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  const run = useCallback((fn = onClose) => {
    if (closingRef.current || !fn) return
    closingRef.current = true
    if (settle) { fn(); return }
    setClosing(true)
    timer.current = setTimeout(fn, gerakMs(ms))
  }, [onClose, ms, settle])
  return [closing, run]
}

/* Daftarkan `exit` dari `useExitAnim` ke ref milik induk supaya tombol back
   perangkat bisa menutup lewat animasi yang sama dengan tombol tutup. */
export function useExitRef(ref, exit) {
  useEffect(() => {
    if (!ref) return undefined
    ref.current = exit
    return () => { if (ref.current === exit) ref.current = null }
  }, [ref, exit])
}
