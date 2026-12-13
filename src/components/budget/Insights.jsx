import { AnimatePresence, motion } from 'motion/react'
import Icon from '../ui/Icon'
import ProgressBar from '../ui/ProgressBar'
import KelolaHead, { KCARD, KLABEL } from '../layout/KelolaHead'
import IconTile from '../ui/IconTile'
import { EYEBROW } from '../ui/PanelParts'
import { rupiah } from '../../lib/util/format'
import { SPRING_LIST } from '../../lib/view/motion'

/* Isi panel Kelola → Saran (Modal disediakan Dashboard). Menampilkan SEMUA
   saran yang lolos ambang. Sembunyikan tetap tercatat per siklus, jadi bulan
   depan daftarnya bersih lagi tanpa perlu dihapus manual. */

const kindOf = (id) => String(id).split(':')[0]
const HABIT = new Set(['kategori-melonjak', 'laju-belanja', 'langganan-mirip'])
const VERDICT = {
  boros: { label: 'Boros', badge: 'bg-[var(--alert-bg)] text-neg' },
  waspada: { label: 'Perlu dijaga', badge: 'bg-[var(--warn-bg)] text-[var(--amber)]' },
  sehat: { label: 'Sehat', badge: 'bg-[var(--ok-bg)] text-pos' },
}
const LOOK = {
  'tanpa-kategori': ['lightbulb', 'orange'],
  'anggaran-hampir': ['chart', 'blue'],
  'aman-minus': ['chart', 'blue'],
  'laju-belanja': ['trend', 'slate'],
  'kategori-melonjak': ['trend', 'slate'],
  'tagihan-dekat': ['repeat', 'purple'],
  'langganan-mirip': ['repeat', 'purple'],
  'tujuan-tertinggal': ['piggy-bank', 'green'],
  'dana-darurat': ['piggy-bank', 'green'],
}

const ribu = (n) => (n >= 1000000
  ? `Rp ${(n / 1000000).toFixed(1).replace('.', ',')}jt`
  : `Rp ${Math.round(n / 1000)}rb`)

function Group({ label, items, onAction, onDismiss }) {
  if (items.length === 0) return null
  return (
    <section>
      <h2 className={KLABEL}>{label}</h2>
      <div className={KCARD + ' [&>*+*]:border-t [&>*+*]:border-line'}>
        <AnimatePresence initial={false} mode="popLayout">
          {items.map((item) => {
            const [icon, tint] = LOOK[kindOf(item.id)] ?? ['lightbulb', 'orange']
            return (
              <motion.div key={item.id} layout transition={SPRING_LIST}
                          exit={{ opacity: 0, transition: { duration: 0.18 } }}
                          className="flex items-center">
                <button type="button" onClick={() => onAction?.(item)}
                        className="flex min-h-[64px] min-w-0 flex-1 cursor-pointer items-center gap-3 py-3 pl-[18px] text-left">
                  <IconTile icon={icon} tint={tint} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15.5px] font-semibold leading-snug">{item.title}</span>
                    <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{item.body}</span>
                  </span>
                  <Icon name="chevron-right" size={14} className="shrink-0 text-muted" />
                </button>
                <button type="button" onClick={() => onDismiss?.(item.id)} aria-label={`Sembunyikan ${item.title}`}
                        className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center text-muted">
                  <Icon name="x" size={13} />
                </button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </section>
  )
}

export default function Insights({ insights = [], status = null, narasi = '', safe = null, cycle = null, tabs = null, onAction, onDismiss, onClose }) {
  const attention = insights.filter((i) => !HABIT.has(kindOf(i.id)))
  const habits = insights.filter((i) => HABIT.has(kindOf(i.id)))
  const days = cycle?.daysLeft ?? safe?.days
  const verdict = status ? VERDICT[status.tone] ?? VERDICT.sehat : null

  return (
    <div className="mx-auto w-full max-w-md">
      <KelolaHead title="Saran" onBack={onClose} />
      {tabs}

      {status && verdict && (
        <div className={KCARD + ' mt-4 p-5'}>
          <div className="flex items-center justify-between gap-2">
            <span className={EYEBROW}>Kondisi keuangan</span>
            <span className={'rounded-full px-3 py-1 text-[12px] font-bold ' + verdict.badge}>
              {verdict.label}
            </span>
          </div>
          <div className="mt-2 text-[26px] font-extrabold leading-tight tracking-tight">
            {status.title}
          </div>
          <p className="mb-0 mt-2 text-[15px] font-medium leading-snug text-ink">
            {narasi || status.body}
          </p>
          {status.step && (
            <div className="mt-3 rounded-2xl bg-[var(--chip)] px-3.5 py-2.5">
              <div className="text-[11.5px] font-bold uppercase tracking-wide text-muted">Langkah hari ini</div>
              <p className="mb-0 mt-0.5 text-[14px] font-semibold leading-snug">{status.step}</p>
            </div>
          )}
          {status.detail && (
            <p className="mb-0 mt-2 text-[12.5px] leading-snug text-muted">{status.detail}</p>
          )}
        </div>
      )}

      {safe && (
        <div className={KCARD + ' mt-4 p-5'}>
          <div className="flex items-center justify-between gap-2">
            <span className={EYEBROW}>{safe.over ? 'Anggaran terlewat' : 'Aman sampai gajian'}</span>
            <span className={'rounded-full px-3 py-1 text-[12px] font-bold '
              + (safe.over ? 'bg-[var(--alert-bg)] text-neg' : 'bg-[var(--ok-bg)] text-pos')}>
              {safe.over ? 'Lewat' : 'Aman'}
            </span>
          </div>
          <div className="mt-2 text-[34px] font-extrabold leading-none tracking-tight">
            {days} hari lagi
          </div>
          <p className="mb-0 mt-2 text-[14px] text-muted">
            {safe.over
              ? `Lewat ${rupiah(-safe.left)} dari batas`
              : `Sisa ${rupiah(safe.left)} · sekitar ${ribu(safe.perDay)} per hari`}
          </p>
          <div className="mt-3">
            <ProgressBar value={safe.limit > 0 ? (safe.spent / safe.limit) * 100 : 0}
                         tone={safe.over ? 'pfill-bad' : 'pfill-good'} />
          </div>
        </div>
      )}

      {insights.length === 0 ? (
        <div className={KCARD + ' mt-4 px-5 py-9 text-center'}>
          <span className="mx-auto flex justify-center"><IconTile icon="lightbulb" tint="orange" soft size={44} /></span>
          <p className="mt-3 text-base font-bold">Belum ada saran</p>
          <p className="mx-auto mt-1 max-w-[18rem] text-[13px] text-muted">
            Saran muncul dari anggaran, tagihan berulang, dan kebiasaan belanja.
          </p>
        </div>
      ) : (
        <>
          <Group label="Perlu perhatian" items={attention} onAction={onAction} onDismiss={onDismiss} />
          <Group label="Kebiasaan belanja" items={habits} onAction={onAction} onDismiss={onDismiss} />
        </>
      )}
    </div>
  )
}
