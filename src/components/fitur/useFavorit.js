import { useEffect, useState } from 'react'
import { FAV_KEY, cleanFav } from './fiturData'

const EVT = 'avara:alat-favorit'

function read() {
  try { return cleanFav(JSON.parse(localStorage.getItem(FAV_KEY))) } catch { return cleanFav(null) }
}

/* Favorit "Pintasan" disimpan di perangkat. Kartu Pintasan di Ringkasan dan lembar Semua fitur memakai hook
   ini, jadi perubahan di lembar langsung terlihat di kartu tanpa memuat ulang. */
export function useFavorit() {
  const [fav, setFav] = useState(read)
  useEffect(() => {
    const sync = () => setFav(read())
    window.addEventListener(EVT, sync)
    return () => window.removeEventListener(EVT, sync)
  }, [])
  const save = (next) => {
    setFav(next)
    try { localStorage.setItem(FAV_KEY, JSON.stringify(next)) } catch { /* favorit hanya berlaku sementara */ }
    window.dispatchEvent(new Event(EVT))
  }
  return [fav, save]
}
