import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import Icon from '../ui/Icon'
import SaranArt from './SaranArt'
import { TONE_CLASS } from '../../lib/view/saranTone'
import { KCARD, KLABEL } from '../layout/KelolaHead'
import IconTile from '../ui/IconTile'
import { ringkasRupiah } from '../../lib/util/ringkas'
import { SPRING_LIST, scaleTransition } from '../../lib/view/motion'
import { gerakT } from '../../lib/view/gerak'

/* Isi modal Saran (sheet dari Dashboard / Rencana). Kepala kecil seperti
   Transaksi berulang — judul + tutup — bukan OneHeader halaman penuh.
   Menampilkan SEMUA saran yang lolos ambang. Sembunyikan per siklus. */

const kindOf = (id) => String(id).split(':')[0]
const HABIT = new Set(['kategori-melonjak', 'laju-belanja', 'langganan-mirip', 'langganan-naik'])
const LOOK = {
  'tanpa-kategori': ['av-lightbulb', 'orange'],
  'anggaran-hampir': ['chart', 'blue'],
  'aman-minus': ['chart', 'blue'],
  'laju-belanja': ['trend', 'slate'],
  'kategori-melonjak': ['trend', 'slate'],
  'janggal-lonjakan': ['alert', 'amber'],
  'janggal-mirip': ['copy', 'red'],
  'tagihan-dekat': ['av-repeat', 'purple'],
  'langganan-mirip': ['av-repeat', 'purple'],
  'langganan-naik': ['av-repeat', 'purple'],
  'jadwal-gaji': ['av-repeat', 'purple'],
  'jadwal-tagihan': ['av-repeat', 'purple'],
  'tujuan-tertinggal': ['av-piggy', 'green'],
  'dana-darurat': ['av-piggy', 'green'],
}


/* Kepala modal: pola sama RecurringList — bukan OneHeader halaman penuh. */
const circle = 'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-[var(--surface)] text-ink'
function ModalHead({ title, onClose }) {
  return (
    <div className="mb-1 flex h-12 items-center gap-2.5">
      <h2 className="m-0 min-w-0 flex-1 truncate pl-2 text-[20px] font-bold">{title}</h2>
      <button type="button" className={circle} onClick={onClose} aria-label="Tutup">
        <Icon name="x" size={16} />
      </button>
    </div>
  )
}

const Bar = ({ label, pct, fill }) => (
  <div>
    <div className="flex justify-between text-[13.5px] font-bold"><span>{label}</span><span className="tabular-nums">{pct}%</span></div>
    <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[var(--chip)]">
      <div className={'h-full rounded-full ' + fill} style={{ width: Math.min(100, Math.max(0, pct)) + '%' }} />
    </div>
  </div>
)

const Stat = ({ label, value, ok }) => (
  <div className="saran-chip min-w-0 flex-1 rounded-[18px] px-3 py-2.5">
    <div className="text-[12px] font-semibold opacity-70">{label}</div>
    <div className={'truncate text-[15px] font-extrabold tabular-nums ' + (ok ? 'text-pos' : '')}>{value}</div>
  </div>
)

function Group({ label, items, onAction, onDismiss }) {
  if (items.length === 0) return null
  return (
    <section>
      <h2 className={KLABEL}>{label}</h2>
      <div className={KCARD + ' [&>*+*]:border-t [&>*+*]:border-line'}>
        <AnimatePresence initial={false} mode="popLayout">
          {items.map((item) => {
            const [icon, tint] = LOOK[kindOf(item.id)] ?? ['av-lightbulb', 'orange']
            return (
              <motion.div key={item.id} layout transition={SPRING_LIST}
                          exit={{ opacity: 0, transition: scaleTransition({ duration: 0.18 }, gerakT()) }}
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

export default function Insights({ insights = [], status = null, narasi = '', onAction, onDismiss, onClose }) {
  const [why, setWhy] = useState(false)
  const attention = insights.filter((i) => !HABIT.has(kindOf(i.id)))
  const habits = insights.filter((i) => HABIT.has(kindOf(i.id)))
  const f = status?.facts
  const pace = f && f.anggaranPersen != null && f.siklusPersen != null ? f : null
  const stats = f ? [
    f.pemasukan > 0 && ['Masuk', ringkasRupiah(f.pemasukan)],
    ['Keluar', ringkasRupiah(f.pengeluaran)],
    f.pemasukan > 0 && ['Sisa', ringkasRupiah(f.sisa), true],
  ].filter(Boolean) : []

  return (
    <div className="mx-auto w-full max-w-md">
      <ModalHead title="Saran" onClose={onClose} />

      {status && (
        <>
          <div className={'mt-4 rounded-[28px] p-[18px] ' + (TONE_CLASS[status.tone] ?? TONE_CLASS.sehat)}>
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 flex-col items-start gap-2">
                <span className="saran-chip rounded-full px-2.5 py-[3px] text-[12px] font-extrabold">{status.badge}</span>
                <h2 className="m-0 text-[26px] font-extrabold leading-8">{status.headline}</h2>
                <p className="m-0 text-[15px] font-semibold leading-snug">{status.sub}</p>
              </div>
              <SaranArt tone={status.tone} size={96} />
            </div>
            <div className="mt-3.5 flex gap-2">
              {stats.map(([label, value, ok]) => <Stat key={label} label={label} value={value} ok={ok} />)}
            </div>
          </div>

          {pace && (
            <div className={KCARD + ' mt-3 grid gap-3.5 p-[18px]'}>
              <span className="text-[14px] font-semibold text-muted">Laju anggaran</span>
              <Bar label="Anggaran terpakai" pct={pace.anggaranPersen} fill={pace.anggaranPersen > pace.siklusPersen ? 'bg-[var(--amber)]' : 'bg-[var(--pos)]'} />
              <Bar label="Siklus berjalan" pct={pace.siklusPersen} fill="bg-[var(--muted)]" />
              <span className="text-[13.5px] font-semibold text-muted">
                {pace.anggaranPersen > pace.siklusPersen ? 'Belanjamu lebih cepat dari waktu.' : 'Belanjamu lebih lambat dari waktu. Bagus.'}
              </span>
            </div>
          )}

          {status.step && (
            <div className="wgt-saran mt-3 flex items-center gap-3.5 rounded-[28px] p-[18px]">
              <span aria-hidden="true" className="saran-ic grid h-11 w-11 shrink-0 place-items-center rounded-full"><Icon name="av-lightbulb" size={22} /></span>
              <div className="min-w-0">
                <div className="saran-sub text-[13px] font-bold">Langkah hari ini</div>
                <div className="text-[16px] font-extrabold leading-snug">{status.step}</div>
              </div>
            </div>
          )}

          <button type="button" onClick={() => setWhy((v) => !v)} aria-expanded={why}
                  className={KCARD + ' mt-3 flex min-h-14 w-full cursor-pointer items-center justify-between px-[18px] text-left'}>
            <span>
              <span className="block text-[15px] font-extrabold">Kenapa begini?</span>
              <span className="block text-[12.5px] font-semibold text-muted">Penjelasan singkat</span>
            </span>
            <Icon name="chevron-right" size={14} className={'text-muted transition-transform ' + (why ? '-rotate-90' : 'rotate-90')} />
          </button>
          {why && (
            <div className={KCARD + ' mt-2 p-[18px]'}>
              <p className="m-0 text-[14.5px] font-medium leading-snug">{narasi || status.body}</p>
              {status.detail && <p className="mb-0 mt-2 text-[12.5px] leading-snug text-muted">{status.detail}</p>}
            </div>
          )}
        </>
      )}

      {insights.length === 0 ? (
        <div className={KCARD + ' mt-4 px-5 py-9 text-center'}>
          <span className="mx-auto flex justify-center"><IconTile icon="av-lightbulb" tint="orange" soft size={44} /></span>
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
