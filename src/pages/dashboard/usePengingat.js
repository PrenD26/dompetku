import { useEffect, useState } from 'react'
import { jadwalPengingat } from '../../lib/finance/pengingat'
import { paylaterDue } from '../../lib/finance/paylater'
import { batalkan, batalkanSemua, jadwalkan, jadwalkanSaldo, pengingatAktif, pengingatTersedia, snoozeList, takePengingat, usePengingatReq } from '../../lib/view/pengingat'
import { cocokNotifAktif } from '../../lib/view/cocokSaldo'
import { maskedRupiah } from '../../lib/util/format'

/* Menyusun ulang jadwal pengingat tiap data berubah, dan membuka layar yang tepat saat "Sudah bayar" diketuk.
   Tidak pernah mencatat pembayaran sendiri. Pengingat cocokkan saldo (mingguan) dijadwalkan terpisah. */
export function usePengingat({ userId, loaded, recurring, debts, investments = [], accounts, txs, catName, todayKey, masked, open }) {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const bump = () => setTick((n) => n + 1)
    window.addEventListener('avara:pengingat', bump)
    return () => window.removeEventListener('avara:pengingat', bump)
  }, [])
  useEffect(() => {
    if (!loaded || !pengingatTersedia()) return
    if (!pengingatAktif(userId)) return
    jadwalkan(jadwalPengingat({
      recurring, debts: debts || [], investments: investments || [], paylater: paylaterDue(accounts, txs, todayKey),
      catName, fmt: maskedRupiah, snooze: snoozeList(),
    }))
  }, [tick, loaded, userId, recurring, debts, investments, txs, todayKey, masked]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!loaded || !pengingatTersedia()) return
    if (cocokNotifAktif(userId)) jadwalkanSaldo()
    else batalkan('saldo').catch(() => {})
  }, [tick, loaded, userId]) // eslint-disable-line react-hooks/exhaustive-deps
  /* Keluar akun: jadwal milik akun itu dibatalkan. */
  useEffect(() => () => { batalkanSemua().catch(() => {}) }, [userId])

  const req = usePengingatReq()
  useEffect(() => {
    if (!req || !loaded) return
    takePengingat()
    open(req)
  }, [req, loaded]) // eslint-disable-line react-hooks/exhaustive-deps
}
