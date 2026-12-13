import Icon from '../ui/Icon'
import SaranArt from './SaranArt'
import { TONE_CLASS } from '../../lib/view/saranTone'

/* Widget Saran di Ringkasan (gaya One UI, docs/redesign-ringkasan.md). Satu kartu bertint sesuai vonis
   (hijau Sehat, kuning Waspada, merah Boros) dengan: ilustrasi status, lencana, SATU kalimat, dua chip,
   dan satu baris "Langkah". Semuanya template tetap dari `buildStatus` (lib/finance/insights.js);
   narasi AI TIDAK tampil di sini (ia ada di halaman Saran, di balik "Kenapa begini?"). Seluruh kartu
   membuka halaman Saran, tempat semua saran dan tombol aksinya. Tanpa status tapi ada saran: kartu kuning
   sederhana. Kecil: kotak setinggi Anggaran dan Hutang (184 px), ketuk membuka halaman Saran. */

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

export default function SaranCard({ insights = [], status = null, size = 'full', onOpen }) {
  if (insights.length === 0 && !status) return null
  const n = insights.length
  const head = status?.headline ?? status?.title ?? 'Untukmu'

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

  if (!status) {
    return (
      <button type="button" onClick={onOpen} aria-label={`${n} saran untukmu. Buka saran`}
              className="wgt wgt-wide wgt-saran flex min-h-11 w-full cursor-pointer items-center gap-3 text-left">
        <Bulb />
        <span className="min-w-0 flex-1 text-[17px] font-extrabold leading-snug">Saran untukmu</span>
        <Count n={n} />
      </button>
    )
  }

  const { badge, headline, chips = [], act, tone } = status
  return (
    <button type="button" onClick={onOpen}
            aria-label={`${badge}. ${headline} ${chips.join(', ')}. Langkah: ${act}. Buka saran`}
            className={'wgt wgt-wide flex w-full cursor-pointer flex-col gap-3 text-left ' + (TONE_CLASS[tone] ?? TONE_CLASS.sehat)}>
      <span className="flex items-center gap-3.5">
        <SaranArt tone={tone} size={64} />
        <span className="flex min-w-0 flex-col items-start gap-1.5">
          <span className="saran-chip rounded-full px-2.5 py-[3px] text-[12px] font-extrabold">{badge}</span>
          <span className="text-[18px] font-extrabold leading-6">{headline}</span>
        </span>
      </span>
      {chips.length > 0 && (
        <span className="flex flex-wrap gap-2">
          {chips.map((c) => <span key={c} className="saran-chip rounded-full px-3 py-[7px] text-[13px] font-bold">{c}</span>)}
        </span>
      )}
      <span className="flex min-h-11 items-center justify-between gap-3 border-t border-[color-mix(in_srgb,currentColor_14%,transparent)] pt-2.5 text-[13.5px] font-bold">
        <span className="min-w-0 truncate">Langkah: {act}</span>
        <span className="flex shrink-0 items-center gap-2">
          {n > 0 && <span aria-hidden="true" className="saran-chip grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[12px] font-extrabold">{n}</span>}
          <Icon name="chevron-right" size={14} />
        </span>
      </span>
    </button>
  )
}
