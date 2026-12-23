import { useLayoutEffect, useRef } from 'react'

/* Pemilih jam 24 jam: dua kolom geser (jam 00–23, menit 00–59). Dibuat sendiri,
   bukan `<input type="time">`, karena tampilan input bawaan HP mengikuti setelan
   perangkat dan bisa berubah jadi 12 jam (AM/PM).

   Tinggi tiap angka 44 px supaya sasaran sentuh nyaman. Kolom memakai
   `scroll-snap`; angka yang berhenti di tengah adalah nilai terpilih. Padding
   atas/bawah setengah tinggi kotak membuat angka pertama dan terakhir tetap
   bisa berhenti tepat di tengah. */
/* Bisa diperkecil lewat prop `item` (lembar Tanggal & waktu di layar pendek). */
const ITEM = 44

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))

function Wheel({ label, values, value, onChange, item }) {
  const box = useRef(null)
  /* Nilai terakhir yang sudah dilaporkan/di-scroll. Mencegah efek di bawah
     menarik kolom kembali ke atas saat pengguna sedang menggulir. */
  const last = useRef(null)
  /* Saat kolom dipindahkan oleh kode (buka lembar, "Sekarang"), browser dapat
     memancarkan beberapa peristiwa scroll di tengah jalan. Abaikan sebentar
     supaya nilai antara tidak sempat dilaporkan. */
  const quiet = useRef(0)
  const size = useRef(item)

  useLayoutEffect(() => {
    const el = box.current
    if (!el || (last.current === value && size.current === item)) return
    last.current = value
    size.current = item
    const top = Math.max(0, values.indexOf(value)) * item
    if (Math.abs(el.scrollTop - top) > 1) {
      quiet.current = Date.now() + 160
      el.scrollTop = top
    }
  }, [value, values, item])

  const onScroll = (e) => {
    if (Date.now() < quiet.current) return
    const el = e.currentTarget
    const i = Math.max(0, Math.min(values.length - 1, Math.round(el.scrollTop / item)))
    const next = values[i]
    if (next !== last.current) {
      last.current = next
      onChange(next)
    }
  }

  return (
    <div className="relative min-w-0 flex-1">
      <div aria-hidden="true" style={{ height: item }}
           className="pointer-events-none absolute inset-x-0 top-1/2 z-0 -translate-y-1/2 rounded-2xl bg-white" />
      <div ref={box} onScroll={onScroll} role="listbox" aria-label={label} tabIndex={0}
           className="hide-scroll relative z-10 snap-y snap-mandatory overflow-y-auto overscroll-contain"
           style={{
             height: item * 3,
             paddingTop: item,
             paddingBottom: item,
             maskImage: 'linear-gradient(to bottom, transparent, #000 22%, #000 78%, transparent)',
             WebkitMaskImage: 'linear-gradient(to bottom, transparent, #000 22%, #000 78%, transparent)',
           }}>
        {values.map((v) => (
          <button type="button" key={v} role="option" aria-selected={v === value}
                  onClick={() => onChange(v)} style={{ height: item }}
                  className={'flex w-full snap-center items-center justify-center tabular-nums transition-[color,font-size] '
                    + (v === value ? (item < 40 ? 'text-[24px]' : 'text-[30px]') + ' font-extrabold text-brand-600' : (item < 40 ? 'text-[16px]' : 'text-[19px]') + ' font-medium text-muted')}>
            {v}
          </button>
        ))}
      </div>
    </div>
  )
}

/* `compact` menyembunyikan baris label JAM/MENIT. Lembar Tanggal & waktu
   memakai judul "Waktu" sendiri di atas kolom, jadi label itu hanya memakan
   tinggi yang dibutuhkan kalender. */
export default function TimeWheel({ value, onChange, compact = false, item = ITEM }) {
  const safe = /^\d{2}:\d{2}$/.test(value) ? value : '00:00'
  const [hour, minute] = safe.split(':')

  return (
    <div>
      {!compact && (
        <div aria-hidden="true" className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 pb-1">
          <span className="text-center text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Jam</span>
          <span className="w-3" />
          <span className="text-center text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Menit</span>
        </div>
      )}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-box bg-[var(--chip2)] px-3 py-1">
        <Wheel label="Jam" values={HOURS} value={hour} item={item} onChange={(v) => onChange(`${v}:${minute}`)} />
        <span aria-hidden="true" className="pb-0.5 text-[24px] font-bold text-muted">:</span>
        <Wheel label="Menit" values={MINUTES} value={minute} item={item} onChange={(v) => onChange(`${hour}:${v}`)} />
      </div>
    </div>
  )
}
