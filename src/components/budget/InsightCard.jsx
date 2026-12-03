import { card } from '../../lib/view/ui'
import Icon from '../ui/Icon'
import { EYEBROW } from '../ui/PanelParts'

/* Kartu "Saran" di Ringkasan. Isinya sudah diurutkan dan dipotong pemanggil
   (maksimal tiga), jadi kartu ini hanya menyajikan - tidak ada ambang batas
   tersembunyi di lapisan tampilan. Nominal sudah diformat oleh mesin saran
   dengan `maskedRupiah()` lewat opsi `fmt`, jadi ikut tersamar saat tombol
   mata di hero ditekan tanpa perlu tahu sakelarnya di sini. */

const TONE = {
  urgent: { dot: 'bg-neg', text: 'text-neg' },
  warn: { dot: 'bg-[var(--amber)]', text: 'text-[var(--amber)]' },
  info: { dot: 'bg-brand-500', text: 'text-brand-600' },
}

export default function InsightCard({ insights = [], onAction, onOpen, embedded = false }) {
  if (insights.length === 0) return null

  return (
    <section className={embedded ? '' : card + ' mt-4'}>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className={EYEBROW}>Saran</div>
          <h2 className="m-0 truncate text-base font-extrabold">Untukmu</h2>
        </div>
        <Icon name="lightbulb" size={16} className="shrink-0 text-brand-600" />
      </div>

      <div className="mt-2 [&>button+button]:border-t [&>button+button]:border-line">
        {insights.map((item) => {
          const tone = TONE[item.tone] ?? TONE.info
          return (
            <button key={item.id} type="button" onClick={() => onAction?.(item)}
                    className="flex w-full cursor-pointer items-start gap-2.5 py-2.5 text-left active:brightness-95">
              <span aria-hidden="true"
                    className={'mt-1.5 h-2 w-2 shrink-0 rounded-full ' + tone.dot} />
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-bold leading-snug">{item.title}</span>
                <span className="mt-0.5 block text-[11.5px] leading-snug text-muted">{item.body}</span>
              </span>
              <span className={'mt-0.5 shrink-0 text-[11px] font-bold ' + tone.text}>
                {item.action?.label ?? 'Lihat'}
              </span>
            </button>
          )
        })}
      </div>

      {onOpen && (
        <button type="button" onClick={onOpen}
                className="mt-1 flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-line bg-white text-[12.5px] font-bold text-brand-600">
          Lihat semua saran<Icon name="chevron-right" size={12} />
        </button>
      )}
    </section>
  )
}
