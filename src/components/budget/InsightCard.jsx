import { card } from '../../lib/view/ui'
import Icon from '../ui/Icon'
import { EYEBROW } from '../ui/PanelParts'

/* Kartu "Saran" di Ringkasan. Isinya sudah diurutkan dan dipotong pemanggil
   (maksimal tiga), jadi kartu ini hanya menyajikan - tidak ada ambang batas
   tersembunyi di lapisan tampilan. Nominal sudah diformat oleh mesin saran
   dengan `maskedRupiah()` lewat opsi `fmt`, jadi ikut tersamar saat tombol
   mata di hero ditekan tanpa perlu tahu sakelarnya di sini.

   `status` adalah vonis siklus (boros/waspada/sehat) beserta `narasi` dari AI.
   Narasi hanya kalimat; angkanya tetap dari `buildStatus`, jadi kartu ini tidak
   pernah menampilkan angka yang tidak ada di data. */

const TONE = {
  urgent: { dot: 'bg-neg', text: 'text-neg' },
  warn: { dot: 'bg-[var(--amber)]', text: 'text-[var(--amber)]' },
  info: { dot: 'bg-brand-500', text: 'text-brand-600' },
}

const VERDICT = {
  boros: { dot: 'bg-neg', text: 'text-neg' },
  waspada: { dot: 'bg-[var(--amber)]', text: 'text-[var(--amber)]' },
  sehat: { dot: 'bg-pos', text: 'text-pos' },
}

export default function InsightCard({
  insights = [], status = null, narasi = '', onAction, onOpen, embedded = false,
}) {
  if (insights.length === 0 && !status) return null
  const verdict = VERDICT[status?.tone] ?? VERDICT.sehat

  return (
    <section className={embedded ? '' : card + ' mt-4'}>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className={EYEBROW}>{status ? 'Kondisi keuangan' : 'Saran'}</div>
          <h2 className="m-0 truncate text-base font-extrabold">{status ? status.title : 'Untukmu'}</h2>
        </div>
        <span aria-hidden="true" className={'h-2.5 w-2.5 shrink-0 rounded-full ' + verdict.dot} />
        <Icon name="lightbulb" size={16} className="shrink-0 text-brand-600" />
      </div>

      {status && (
        <>
          <p className="mb-0 mt-1.5 text-[12.5px] leading-relaxed text-ink">
            {narasi || status.body}
          </p>
          {status.detail && (
            <p className="mb-0 mt-1 text-[11.5px] leading-snug text-muted">{status.detail}</p>
          )}
          {insights.length > 0 && <div className="mt-2.5 border-t border-line" />}
        </>
      )}

      {insights.length > 0 && (
        <div className="mt-1 [&>button+button]:border-t [&>button+button]:border-line">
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
      )}

      {onOpen && (
        <button type="button" onClick={onOpen}
                className="mt-1 flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-line bg-white text-[12.5px] font-bold text-brand-600">
          Lihat semua saran<Icon name="chevron-right" size={12} />
        </button>
      )}
    </section>
  )
}
