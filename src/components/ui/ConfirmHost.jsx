import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'
import { EVENT } from '../../lib/view/confirm'
import { btn2 } from '../../lib/view/ui'
import { lockInput } from '../../lib/view/inputlock'
import { useEscape } from '../../lib/util/escape'
import { useExitAnim } from '../../lib/view/panel'
import { useFocusTrap } from '../../lib/view/focus'
import { playSfx } from '../../lib/view/sfx'
import { gerakMs } from '../../lib/view/gerak'

/* Satu dialog per antrean (`key`): `useExitAnim` menahan tayang selama animasi turun,
   jadi dialog berikutnya mendapat state buka/tutup sendiri dan fokus lama dipulihkan. */
function ConfirmDialog({ cur, onDone }) {
  const card = useRef(null)
  const ok = useRef(false)
  const sent = useRef(false)
  useFocusTrap(card)
  const [closing, exit] = useExitAnim(() => onDone(ok.current), 160)

  const finish = (v) => {
    if (sent.current) return
    sent.current = true
    ok.current = v
    /* Selama dialog memudar, ketukan tidak boleh menembus ke tombol di halaman bawah. */
    lockInput(gerakMs(160) + 80)
    exit()
  }

  /* Prioritas 30: dialog konfirmasi selalu lapisan teratas. Selama animasi tutup
     Escape tetap ditahan di sini supaya panel di bawahnya tidak ikut menutup. */
  useEscape(() => finish(false), { priority: 30 })

  useEffect(() => {
    playSfx(cur.danger ? 'confirm_danger' : 'confirm')
  }, [cur])

  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="cf-t" aria-describedby="cf-m"
         onClick={(e) => { if (e.target === e.currentTarget) finish(false) }}
         className={'fixed inset-0 z-[70] flex items-center justify-center scrim-dialog p-5 ' + (closing ? 'anim-fade-out' : 'anim-fade')}>
      <div ref={card} className={'surface w-full max-w-sm rounded-[32px] border border-line bg-white p-5 text-center overlay-flat ' + (closing ? 'anim-sheet-out' : 'anim-sheet')}>
        <div aria-hidden="true" className={'mx-auto mb-4 mt-2 grid h-[72px] w-[72px] place-items-center rounded-[26px] ' + (cur.danger ? 'bg-neg/10 text-neg' : 'bg-brand-500/10 text-brand-600')}>
          <Icon name={cur.danger ? 'trash' : 'info'} size={32} />
        </div>
        <h3 id="cf-t" className="m-0 text-lg font-extrabold">{cur.title}</h3>
        <p id="cf-m" className="mb-0 mt-2 text-sm text-muted">{cur.message}</p>
        <div className="mt-5 flex gap-2">
          <button className={btn2 + ' flex-1'} onClick={() => finish(false)}>{cur.cancel || 'Batal'}</button>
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

export default function ConfirmHost() {
  const [queue, setQueue] = useState([])
  const seq = useRef(0)
  const cur = queue[0]

  useEffect(() => {
    const on = (e) => setQueue((q) => [...q, { ...e.detail, _id: ++seq.current }])
    window.addEventListener(EVENT, on)
    return () => window.removeEventListener(EVENT, on)
  }, [])

  if (!cur) return null
  return <ConfirmDialog key={cur._id} cur={cur} onDone={(ok) => {
    cur.resolve(ok)
    setQueue((q) => q.slice(1))
  }} />
}
