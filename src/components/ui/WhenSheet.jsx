import { useLayoutEffect, useRef, useState } from 'react'
import CalendarView from './CalendarView'
import TimeWheel from './TimeWheel'
import { Sheet } from './PanelParts'
import { today } from '../../lib/finance/investasi'
import { clock } from '../../lib/util/dates'

const foot = 'h-12 min-w-0 flex-1 cursor-pointer rounded-full text-[15px] font-semibold '
const link = 'min-h-9 cursor-pointer text-[13px] font-semibold '

/* Tinggi angka roda jam mengikuti ruang kartu waktu (sepertiga lembar), 28–44 px. */
function useWheelItem() {
  const card = useRef(null)
  const head = useRef(null)
  const [item, setItem] = useState(44)
  useLayoutEffect(() => {
    const el = card.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    /* 16 = jarak dalam kartu (pt-1 pb-2) + py-1 roda. `clientHeight` tidak ikut skala animasi buka. */
    const fit = () => setItem(Math.max(28, Math.min(44, Math.floor((el.clientHeight - head.current.offsetHeight - 20) / 3))))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return { card, head, item }
}

/* Lembar "Tanggal & waktu" untuk form: kalender 2/3 dan jam 1/3 dalam satu lembar. Perubahan
   langsung diteruskan ke form; "Batal" mengembalikan nilai saat lembar dibuka.
   `time` kosong = belum diisi; `note` keterangannya, `clearLabel` tombol untuk
   mengosongkannya lagi.

   `auto` = kosong berarti OTOMATIS (jam saat disimpan), mis. transaksi baru. Mengosongkan dan
   "Sekarang" lalu sama-sama berarti kembali ke jam saat ini, jadi hanya ada satu tombol: "Sekarang",
   yang mengembalikan ke otomatis dan hanya tampil bila jam sudah dipilih. */
export default function WhenSheet({ date, time, onDate, onTime, note, clearLabel = 'Hapus jam', auto = false, onClose, exitRef = null }) {
  const [cur, setCur] = useState((date || today()).slice(0, 7) + '-01')
  const [first] = useState({ date, time })
  const wheel = useWheelItem()
  return (
    <Sheet float fill title="Tanggal & waktu" onClose={onClose} exitRef={exitRef}>
      {(close) => (
        /* Kalender dan waktu berbagi tinggi 2 : 1; tombol tetap di bawah. */
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <div className="min-h-0 flex-[2_1_0%]">
            <CalendarView fill cur={cur} setCur={setCur} selected={date} onPick={onDate} />
          </div>
          <div ref={wheel.card} className="min-h-[132px] flex-[1_1_0%] overflow-hidden rounded-[24px] bg-[var(--inset)] px-2 pb-2 pt-1">
            <div ref={wheel.head} className="flex items-center justify-between gap-3 px-3">
              <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-muted">
                Waktu{!time && <span className="ml-1.5 text-[12px]">{note}</span>}
              </span>
              {auto ? (
                time && <button type="button" onClick={() => onTime('')} className={link + 'text-brand-600'}>Sekarang</button>
              ) : (
                <>
                  {time && <button type="button" onClick={() => onTime('')} className={link + 'text-muted'}>{clearLabel}</button>}
                  <button type="button" onClick={() => onTime(clock())} className={link + 'text-brand-600'}>Sekarang</button>
                </>
              )}
            </div>
            <TimeWheel compact item={wheel.item} value={time || clock()} onChange={onTime} />
          </div>
          <div className="flex shrink-0 gap-2">
            <button type="button" className={foot + 'bg-[var(--chip)] text-brand-600'}
                    onClick={() => { onDate(first.date); onTime(first.time); close() }}>Batal</button>
            <button type="button" className={foot + 'bg-brand-500 text-white'} onClick={() => close()}>Selesai</button>
          </div>
        </div>
      )}
    </Sheet>
  )
}
