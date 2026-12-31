import { useEffect, useRef } from 'react'
import { loadOf, quoteOf } from './pasar'
import { bersihkanAlarm, namaAlarm, tercapai } from './alarm'
import { simpanPrefAkun } from '../data/prefAkun'
import { rupiah } from '../util/format'
import { toast } from '../view/toast'

/* Cek alarm harga saat aplikasi dibuka, kembali ke depan, atau online lagi. Tidak berjalan saat
   aplikasi tertutup. Harga memakai cache Pasar, jadi bisa tertunda. */
export function useCekAlarm(alarms, online) {
  const sudah = useRef(new Set())
  const kunci = bersihkanAlarm(alarms).filter((a) => !a.hit).map((a) => `${a.id}:${a.dir}:${a.price}`).join(',')

  useEffect(() => {
    if (!kunci || !online) return undefined
    let alive = true
    let jalan = false
    const cek = async () => {
      if (jalan || document.visibilityState === 'hidden') return
      jalan = true
      try {
        const kena = []
        for (const a of bersihkanAlarm(alarms).filter((x) => !x.hit && !sudah.current.has(x.id))) {
          const price = quoteOf(a.kind, await loadOf(a.kind, a.code).catch(() => null))?.price
          if (!alive) return
          if (tercapai(a, price)) kena.push({ ...a, now: price })
        }
        if (!kena.length) return
        kena.forEach((a) => sudah.current.add(a.id))
        toast(kena.map((a) => `${namaAlarm(a)} sudah ${a.dir === 'bawah' ? 'turun' : 'naik'} ke ${rupiah(Math.round(a.now))}`).join('. '),
          { id: 'alarm-harga', duration: 8000 })
        const ids = new Set(kena.map((a) => a.id))
        await simpanPrefAkun('avara_alarm', (lama) => bersihkanAlarm(lama)
          .map((a) => (ids.has(a.id) ? { ...a, hit: new Date().toISOString() } : a)))
      } catch { /* dicoba lagi di kesempatan berikutnya */ } finally {
        jalan = false
      }
    }
    cek()
    document.addEventListener('visibilitychange', cek)
    return () => { alive = false; document.removeEventListener('visibilitychange', cek) }
  }, [kunci, online]) // eslint-disable-line react-hooks/exhaustive-deps
}
