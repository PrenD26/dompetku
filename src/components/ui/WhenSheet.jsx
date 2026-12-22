import { useState } from 'react'
import CalendarView from './CalendarView'
import TimeWheel from './TimeWheel'
import { Sheet } from './PanelParts'
import { today } from '../../lib/finance/investasi'
import { clock } from '../../lib/util/dates'

const foot = 'h-12 min-w-0 flex-1 cursor-pointer rounded-full text-[15px] font-semibold '
const link = 'min-h-9 cursor-pointer text-[13px] font-semibold '

/* Lembar "Tanggal & waktu" untuk form: dua kartu dalam satu lembar. Perubahan
   langsung diteruskan ke form; "Batal" mengembalikan nilai saat lembar dibuka.
   `time` kosong = belum diisi; `note` keterangannya, `clearLabel` tombol untuk
   mengosongkannya lagi.

   `auto` = kosong berarti OTOMATIS (jam saat disimpan), mis. transaksi baru. Mengosongkan dan
   "Sekarang" lalu sama-sama berarti kembali ke jam saat ini, jadi hanya ada satu tombol: "Sekarang",
   yang mengembalikan ke otomatis dan hanya tampil bila jam sudah dipilih. */
export default function WhenSheet({ date, time, onDate, onTime, note, clearLabel = 'Hapus jam', auto = false, onClose, exitRef = null }) {
  const [cur, setCur] = useState((date || today()).slice(0, 7) + '-01')
  const [first] = useState({ date, time })
  return (
    <Sheet float fill title="Tanggal & waktu" onClose={onClose} exitRef={exitRef}>
      {(close) => (
        /* Kalender mengisi sisa tinggi; kartu waktu dan tombol tetap di bawah. */
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <div className="min-h-0 flex-1 rounded-[24px] bg-[var(--inset)] p-2">
            <CalendarView fill cur={cur} setCur={setCur} selected={date} onPick={onDate} />
          </div>
          <div className="shrink-0 rounded-[24px] bg-[var(--inset)] px-2 pb-2 pt-1">
            <div className="flex items-center justify-between gap-3 px-3">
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
            <TimeWheel compact value={time || clock()} onChange={onTime} />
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
