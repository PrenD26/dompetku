import { useState } from 'react'
import Icon from '../ui/Icon'

/* Widget Saran di Ringkasan (gaya One UI, docs/redesign-ringkasan.md fase 7). Dulu tab di kartu
   "Siklus ini"; kini kartu sendiri berwarna kuning lembut dengan ikon lampu (kelas .wgt-saran).

   Isi sudah diurutkan dan dipotong pemanggil (maksimal tiga), jadi kartu ini hanya menyajikan.
   Nominal sudah diformat mesin saran (`maskedRupiah`). Kartu sengaja singkat: narasi AI TIDAK tampil
   di sini (ia ada di panel Saran). Lebar: lencana status (ilustrasi), satu kalimat, dua bilah laju
   (anggaran terpakai vs siklus berjalan) bila ada anggaran, lalu saran teratas + "Lihat N saran lagi"
   (membuka sisanya di tempat). Kecil: kotak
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

/* Lencana status: ilustrasi kecil yang terbaca sebelum teksnya. Warna mengikuti vonis `status.tone`. */
const ART = {
  sehat: { cls: 'text-pos', d: 'M5 12.5l4.5 4.5L19 7.5' },
  waspada: { cls: '', d: 'M12 7.5v6M12 17v.01' },
  boros: { cls: 'text-neg', d: 'M4 16.5l6-6 4 4 6-7M15 7.5h5v5' },
}

function ToneArt({ tone, size = 44 }) {
  const a = ART[tone]
  if (!a) return <Bulb size={size} />
  return (
    <span aria-hidden="true" className={'saran-ic grid shrink-0 place-items-center rounded-full ' + a.cls} style={{ width: size, height: size }}>
      <svg width={size * 0.55} height={size * 0.55} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d={a.d} />
      </svg>
    </span>
  )
}

function Pace({ label, pct, fill }) {
  return (
    <span className="flex items-center gap-2 text-[12px] font-semibold">
      <span className="saran-sub w-[104px] shrink-0 truncate">{label}</span>
      <span className="saran-track h-1.5 min-w-0 flex-1 overflow-hidden rounded-full">
        <span className={'block h-full rounded-full ' + fill} style={{ width: Math.min(100, Math.max(0, pct)) + '%' }} />
      </span>
      <span className="w-9 shrink-0 text-right tabular-nums">{pct}%</span>
    </span>
  )
}

const Count = ({ n }) => (
  <span aria-hidden="true" className="saran-btn grid h-7 min-w-7 shrink-0 place-items-center rounded-full px-1 text-[13px] font-extrabold">{n}</span>
)

export default function SaranCard({ insights = [], status = null, size = 'full', onAction, onOpen }) {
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
  const f = status?.facts
  const pace = f && f.anggaranPersen != null && f.siklusPersen != null ? f : null
  /* Bilah laju sudah menceritakan kondisinya, jadi baris di bawah judul cukup sisa harinya. */
  const sub = pace && n > 0 ? `${f.hariTersisa} hari lagi sampai gajian` : status?.body
  return (
    <section aria-label="Saran untukmu" className="wgt wgt-wide wgt-saran">
      <button type="button" onClick={onOpen} aria-label={`Buka semua saran. ${head}`}
              className="flex min-h-11 w-full cursor-pointer items-center gap-3 text-left">
        <ToneArt tone={status?.tone} />
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-extrabold leading-snug">{status ? status.title : 'Saran untukmu'}</span>
          {sub && <span className="saran-sub line-clamp-2 text-[12.5px] font-semibold leading-snug">{sub}</span>}
        </span>
        {n > 0 && <Count n={n} />}
      </button>

      {pace && (
        <span className="mt-2.5 grid gap-1.5" role="img" aria-label={`Anggaran terpakai ${pace.anggaranPersen} persen, siklus berjalan ${pace.siklusPersen} persen`}>
          <Pace label="Anggaran terpakai" pct={pace.anggaranPersen} fill="saran-fill" />
          <Pace label="Siklus berjalan" pct={pace.siklusPersen} fill="saran-fill2" />
        </span>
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
