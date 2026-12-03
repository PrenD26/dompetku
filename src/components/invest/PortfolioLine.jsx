import { useState } from 'react'
import { rupiah } from '../../lib/util/format'
import PriceLine, { pill } from './PriceLine'

/* Garis nilai portofolio di kartu hero Investasi.

   Dua mode, dua-duanya selalu bisa dipilih selama datanya cukup (>= 2 titik):
   - "hari": 30 titik harian terakhir — untuk melihat kemarin, minggu lalu;
   - "bulan": satu titik per bulan.
   Bawaannya HARIAN. Dulu hero otomatis pindah ke bulanan begitu riwayat
   mencapai dua bulan, dan pembacaan per hari hilang tanpa bisa dikembalikan.
   Kalau hanya satu mode yang punya data cukup, mode itu dipakai dan pilihannya
   tidak ditampilkan. Dulu komponen ini juga mengembalikan null saat bulan < 2,
   jadi hero tampil tanpa grafik padahal snapshot harian ada.

   Satu titik = snapshot terakhir bulan/hari itu; bulan berjalan memakai angka
   hidup (`totalValue`) supaya garis tidak tertinggal sampai snapshot tengah
   malam. Ketuk/seret membaca satu titik, "Terbaru" (di samping tanggal)
   mengembalikan ke yang terakhir. Pilihan disimpan sebagai `month`/`day`, bukan indeks: snapshot baru
   masuk tanpa memuat ulang, dan indeks akan menunjuk periode yang salah.

   Tinggi garis 56 px (bukan 104 px seperti kartu harga) supaya hero tetap
   ringkas; `PriceLine` menghitung skala dari tinggi yang sama. */

const MONTH = { month: 'short', year: 'numeric' }
const DAY = { day: 'numeric', month: 'short' }
const monthLabel = (month) => new Date(month + 'T00:00:00').toLocaleDateString('id-ID', MONTH)
const dayLabel = (day) => new Date(day + 'T00:00:00').toLocaleDateString('id-ID', DAY)

export default function PortfolioLine({ monthly = [], daily = [], className = '' }) {
  const [picked, setPicked] = useState(null)
  const [choice, setChoice] = useState(null)
  const canDay = daily.length >= 2
  const canMonth = monthly.length >= 2
  const mode = choice === 'bulan' && canMonth ? 'bulan' : choice === 'hari' && canDay ? 'hari' : canDay ? 'hari' : 'bulan'
  const byMonth = mode === 'bulan'
  const rows = byMonth ? monthly : daily
  const n = rows.length
  if (n < 2) return null

  const key = byMonth ? 'month' : 'day'
  const found = picked ? rows.findIndex((r) => r[key] === picked) : -1
  const at = found >= 0 ? found : n - 1
  const point = rows[at]
  const period = byMonth ? 'bulan' : 'hari'
  const label = byMonth ? monthLabel(point.month) : dayLabel(point.day)

  return (
    <div className={'relative ' + className} data-invest-mode={byMonth ? 'bulan' : 'hari'}>
      <PriceLine values={rows.map((r) => r.val)} gradientId="invFillFull" height={56}
                 label={`Nilai portofolio per ${period}, ${n} ${period}`}
                 ariaLabel={`Grafik nilai portofolio per ${period}. Geser atau ketuk untuk membaca satu ${period}.`}
                 pick={found >= 0 ? found : null} onPick={(k) => setPicked(rows[k][key])}
                 className="-mx-5 mt-2" />
      <div className="mt-1 flex items-baseline justify-between gap-2 text-[11px]">
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="truncate text-muted" data-invest-label>{label}</span>
          {found >= 0 && (
            <button type="button" onClick={() => setPicked(null)}
                    className="shrink-0 cursor-pointer text-[10.5px] font-semibold text-brand-600 underline">
              Terbaru
            </button>
          )}
        </span>
        <b className="shrink-0 tabular-nums" data-invest-value>{rupiah(point.val)}</b>
      </div>
      {canDay && canMonth && (
        <div role="group" aria-label="Rentang grafik" className="mt-1.5 flex gap-1">
          {[['hari', 'Harian'], ['bulan', 'Bulanan']].map(([k, name]) => (
            <button key={k} type="button" aria-pressed={mode === k} className={pill(mode === k)}
                    onClick={() => { setChoice(k); setPicked(null) }}>
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
