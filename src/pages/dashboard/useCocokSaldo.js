import { useEffect, useRef } from 'react'
import { ask } from '../../lib/view/confirm'
import { bacaCocok, tundaCocok } from '../../lib/view/cocokSaldo'
import { jatuhCocok } from '../../lib/finance/cocokSaldo'

/* Seminggu sekali Dashboard menanyakan kesediaan mencocokkan saldo tiap wallet.
   "Nanti" menahan tawaran sampai besok; "Cocokkan" membuka panel cocokkan saldo. */
export function useCocokSaldo({ userId, loaded, accounts = [], todayKey, open }) {
  const askedFor = useRef(null)
  const openRef = useRef(open)
  useEffect(() => { openRef.current = open }, [open])
  useEffect(() => {
    if (!loaded || !userId || !todayKey || !accounts.length) return
    if (askedFor.current === userId) return
    if (!jatuhCocok(bacaCocok(userId), todayKey)) return
    askedFor.current = userId
    let alive = true
    ask('Cek saldo asli tiap wallet supaya catatan Avara tetap pas?', {
      title: 'Cocokkan saldo', confirm: 'Cocokkan', cancel: 'Nanti',
    }).then((ok) => {
      if (!alive) return
      tundaCocok(userId, todayKey)
      if (ok) openRef.current?.()
    })
    return () => { alive = false }
  }, [loaded, userId, accounts.length, todayKey])
}
