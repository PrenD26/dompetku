import { useState } from 'react'
import CalendarView from './CalendarView'
import { btn, btn2 } from '../../lib/view/ui'

export default function CalendarPicker({ month, counts, selected, onPick, onMonth, onClose }) {
  const [cur, setCur] = useState(month)
  return (
    <div>
      <CalendarView cur={cur} setCur={setCur} selected={selected} counts={counts} onPick={onPick} />
      <div className="mt-4 flex gap-2">
        <button className={btn + ' flex-1'} onClick={() => onMonth(cur.slice(0, 7) + '-01')}>Lihat sebulan penuh</button>
        <button className={btn2} onClick={onClose}>Tutup</button>
      </div>
    </div>
  )
}