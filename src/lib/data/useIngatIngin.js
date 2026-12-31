import { useEffect } from 'react'
import { hariIni, perluDitanya } from '../finance/ingin'
import { toast } from '../view/toast'

/* Saat aplikasi dibuka: ingatkan barang di Daftar keinginan yang sudah 7 hari, paling sering sekali sehari. */
export function useIngatIngin(userId, list) {
  const due = perluDitanya(list)
  const nama = due.map((x) => x.name).join(', ')
  useEffect(() => {
    if (!nama) return
    const key = `avara:ingin:ingat:${userId}`
    try {
      if (localStorage.getItem(key) === hariIni()) return
      localStorage.setItem(key, hariIni())
    } catch { /* tanpa penyimpanan: tetap diingatkan */ }
    toast(`Masih mau ${nama}? Cek Daftar keinginan di Rencana.`, { id: 'ingin', duration: 7000 })
  }, [userId, nama])
}
