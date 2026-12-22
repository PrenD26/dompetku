import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'
import { EVENT } from '../../lib/view/confirm'
import { btn2 } from '../../lib/view/ui'
import { lockInput } from '../../lib/view/inputlock'
import { useEscape } from '../../lib/util/escape'
import { playSfx } from '../../lib/view/sfx'
import { gerakMs } from '../../lib/view/gerak'

export default function ConfirmHost() {
  const [queue, setQueue] = useState([])
  const [closing, setClosing] = useState(false)
  const cancelRef = useRef(null)
  const cur = queue[0]

  useEffect(() => {
    const on = (e) => setQueue((q) => [...q, e.detail])
    window.addEventListener(EVENT, on)
    return () => window.removeEventListener(EVENT, on)
  }, [])

  const finish = (ok) => {
    if (!cur || closing) return
    setClosing(true)
    /* Dialog memudar 150 ms; selama itu ketukan tidak boleh menembus ke tombol
       di halaman bawah yang posisinya sama dengan "Batal"/"Ya". */
    lockInput(150 + 80)
    setTimeout(() => { cur.resolve(ok); setQueue((q) => q.slice(1)); setClosing(false) }, gerakMs(150))
  }

  useEffect(() => {
    if (cur) {
      cancelRef.current?.focus()
      playSfx(cur.danger ? 'confirm_danger' : 'confirm')
    }
  }, [cur])

  /* Prioritas 30: dialog konfirmasi selalu lapisan teratas. `active` dijaga
     `!!cur` supaya Escape saat animasi tutup tidak memanggil `finish` dua kali. */
  useEscape(() => finish(false), { active: !!cur, priority: 30 })

  if (!cur) return null
  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="cf-t" aria-describedby="cf-m"
         onClick={(e) => { if (e.target === e.currentTarget && !closing) finish(false) }}
         className={'fixed inset-0 z-[70] flex items-center justify-center scrim-dialog p-5 ' + (closing ? 'anim-fade-out' : 'anim-fade')}>
      <div className={'surface w-full max-w-sm rounded-[32px] border border-line bg-white p-5 text-center overlay-flat ' + (closing ? 'anim-sheet-out' : 'anim-sheet')}>
        <div aria-hidden="true" className={'mx-auto mb-4 mt-2 grid h-[72px] w-[72px] place-items-center rounded-[26px] ' + (cur.danger ? 'bg-neg/10 text-neg' : 'bg-brand-500/10 text-brand-600')}>
          <Icon name={cur.danger ? 'trash' : 'info'} size={32} />
        </div>
        <h3 id="cf-t" className="m-0 text-lg font-extrabold">{cur.title}</h3>
        <p id="cf-m" className="mb-0 mt-2 text-sm text-muted">{cur.message}</p>
        <div className="mt-5 flex gap-2">
          <button ref={cancelRef} className={btn2 + ' flex-1'} onClick={() => finish(false)}>{cur.cancel || 'Batal'}</button>
          <button onClick={() => finish(true)}
                  className={'inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-2xl px-4 py-2.5 text-sm font-bold text-white '
                    + (cur.danger ? 'bg-[#C0453B]' : 'bg-brand-500')}>
            {cur.confirm}
          </button>
        </div>
      </div>
    </div>
  )
}