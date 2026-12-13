import { useState } from 'react'
import Icon from '../ui/Icon'

/* Widget Saran di Ringkasan (gaya One UI, docs/redesign-ringkasan.md fase 7). Dulu tab di kartu
   "Siklus ini"; kini kartu sendiri berwarna kuning lembut dengan ikon lampu (kelas .wgt-saran).

   Isi sudah diurutkan dan dipotong pemanggil (maksimal tiga), jadi kartu ini hanya menyajikan.
   Nominal sudah diformat mesin saran (`maskedRupiah`), narasi AI hanya kalimat; angka tetap dari
   `status`. Lebar: saran teratas + "Lihat N saran lagi" (membuka sisanya di tempat). Kecil: kotak
   setinggi Anggaran dan Hutang (184 px), ketuk membuka panel Saran. Tanpa saran tapi ada status:
   kartu pendek berisi kondisi keuangan. */

const BULB = 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z'

function Bulb({ size = 44, icon = 24 }) {
  return (
    <span aria-hidden="true" className="saran-ic grid shrink-0 place-items-center rounded-full" style={{ width: size, height: size }}>
      <svg width={icon} height={icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={BULB} />
      </svg>
    </span>
  )
}

const Count = ({ n }) => (
  <span aria-hidden="true" className="saran-btn grid h-7 min-w-7 shrink-0 place-items-center rounded-full px-1 text-[13px] font-extrabold">{n}</span>
)

export default function SaranCard({ insights = [], status = null, narasi = '', size = 'full', onAction, onOpen }) {
  const [open, setOpen] = useState(false)
  if (insights.length === 0 && !status) return null
  const n = insights.length
  const head = status?.title ?? 'Untukmu'

  if (size === 'half') {
    const top = insights[0]
    return (
      <button type="button" onClick={onOpen}
              aria-label={`Saran: ${n > 0 ? `${n} saran, ${top.title}` : head}. Buka saran`}
              className="wgt wgt-saran flex h-[184px] w-full min-w-0 cursor-pointer flex-col text-left">
        <span className="flex items-center justify-between">
          <Bulb size={36} icon={20} />
          {n > 0 && <Count n={n} />}
        </span>
        <span className="saran-sub mt-2.5 text-[12px] font-bold leading-4">Saran</span>
        <span className="mt-0.5 line-clamp-3 text-[14px] font-bold leading-[1.3]">{top ? top.title : head}</span>
        <span className="saran-sub mt-auto truncate text-[12.5px] font-semibold leading-[18px]">
          {n > 1 ? `+${n - 1} saran lainnya` : n === 1 ? 'Ketuk untuk membuka' : 'Belum ada saran'}
        </span>
      </button>
    )
  }

  const shown = open ? insights : insights.slice(0, 1)
  const rest = n - shown.length
  return (
    <section aria-label="Saran untukmu" className="wgt wgt-wide wgt-saran">
      <button type="button" onClick={onOpen} aria-label={`Buka semua saran. ${head}`}
              className="flex min-h-11 w-full cursor-pointer items-center gap-3 text-left">
        <Bulb />
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-extrabold leading-snug">{n > 0 ? 'Saran untukmu' : head}</span>
          {n > 0 && <span className="saran-sub block truncate text-[12.5px] font-semibold">{head} · {n} saran</span>}
        </span>
        {n > 0 && <Count n={n} />}
      </button>

      {status && (
        <p className={'m-0 mt-3 text-[13px] font-medium leading-relaxed ' + (n === 0 ? 'saran-sub' : '')}>{narasi || status.body}</p>
      )}

      {n > 0 && (
        <div className="saran-line mt-3 border-t">
          {shown.map((item, i) => (
            <div key={item.id} className={'flex items-center gap-3 py-2.5 ' + (i < shown.length - 1 || rest > 0 || open ? 'saran-line border-b' : '')}>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-bold leading-snug">{item.title}</span>
                <span className="saran-sub mt-0.5 block text-[12.5px] font-medium leading-snug">{item.body}</span>
              </span>
              {item.action && (
                <button type="button" onClick={() => onAction?.(item)}
                        className="saran-btn min-h-11 shrink-0 cursor-pointer rounded-full px-[18px] text-[13px] font-bold">
                  {item.action.label ?? 'Lihat'}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {n > 1 && (
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
                className="saran-more mt-1 flex min-h-11 w-full cursor-pointer items-center justify-center rounded-full text-[13px] font-bold">
          {open ? 'Tutup saran' : `Lihat ${rest} saran lagi`}
          <Icon name="chevron-right" size={12} className={'ml-1 transition-transform ' + (open ? '-rotate-90' : 'rotate-90')} />
        </button>
      )}
    </section>
  )
}
