import { useEffect } from 'react'
import Icon from '../ui/Icon'
import GuideArt from './GuideArt'
import { GROUPS, TOPICS, TOUR_ID, markOpened, resetGuide, topicsDone, useGuideProgress } from '../../lib/view/guide'

/* Isi halaman Pengaturan → Guide: kartu tur singkat di atas, lalu daftar topik dengan ilustrasi
   kecil dan tanda selesai. Mengetuk topik memanggil `onStart(id)`; Pengaturan menutup panelnya
   dulu, baru tur berjalan di atas layar aplikasi (lihat GuideHost). */
const SEP = '[&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:left-4 '
  + '[&:not(:first-child)]:before:top-0 [&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line'

export default function GuidePage({ user, onStart }) {
  const g = useGuideProgress(user.id)
  useEffect(() => { markOpened(user.id) }, [user.id])
  const done = topicsDone(g)
  const tourDone = g.done.includes(TOUR_ID)
  const any = done > 0 || tourDone

  return (
    <div className="pb-6">
      <section className="wgt wgt-solid wgt-wide relative mt-2 overflow-hidden">
        <div className="relative z-10 max-w-[60%]">
          <p className="m-0 text-[13px] font-semibold opacity-90">Tur singkat · sekitar 1 menit</p>
          <h2 className="m-0 mt-1 text-[21px] font-extrabold leading-tight tracking-tight">Kenalan dengan fitur utama Avara</h2>
          <button type="button" onClick={() => onStart(TOUR_ID)}
                  className="mt-4 inline-flex min-h-11 cursor-pointer items-center rounded-full bg-[var(--wgt-on-solid)] px-5 text-[15px] font-bold text-[var(--wgt-solid)]">
            {tourDone ? 'Ulangi tur' : 'Mulai tur'}
          </button>
        </div>
        <div aria-hidden="true" className="gd-hero pointer-events-none absolute inset-y-0 -right-3 w-[48%]"><GuideArt name="hero" /></div>
      </section>

      <div className="mb-2 mt-6 flex items-baseline justify-between px-2">
        <h2 className="m-0 text-[13px] font-semibold text-muted">Topik panduan</h2>
        <span className="text-[12.5px] text-muted tabular-nums">{done} dari {TOPICS.length} selesai</span>
      </div>
      <div role="progressbar" aria-label="Topik yang sudah selesai" aria-valuemin={0} aria-valuemax={TOPICS.length} aria-valuenow={done}
           className="mx-2 mb-3 h-1.5 overflow-hidden rounded-full bg-[var(--chip)]">
        <div className="h-full rounded-full bg-brand-500 transition-[width] duration-300" style={{ width: `${(done / TOPICS.length) * 100}%` }} />
      </div>

      {GROUPS.map(([key, label]) => (
        <section key={key} className="mt-4 first:mt-0">
          <h3 className="mb-2 px-2 text-[13px] font-semibold text-muted">{label}</h3>
          <div className="overflow-hidden rounded-card border border-line bg-white">
            {TOPICS.filter((t) => t.group === key).map((t) => {
              const ok = g.done.includes(t.id)
              return (
                <button key={t.id} type="button" onClick={() => onStart(t.id)}
                        className={'relative flex min-h-[72px] w-full cursor-pointer items-center gap-3 px-4 py-3 text-left ' + SEP}>
                  <span aria-hidden="true" className="art-diam h-12 w-[68px] shrink-0 overflow-hidden rounded-2xl bg-brand-100"><GuideArt name={t.art} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">{t.title}</span>
                    <span className="mt-px block text-[12px] leading-snug text-muted">{t.desc}</span>
                  </span>
                  {ok
                    ? <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-pos text-[var(--surface)]" role="img" aria-label="Selesai"><Icon name="check" size={16} /></span>
                    : <Icon name="chevron-right" size={16} className="shrink-0 text-muted opacity-70" />}
                </button>
              )
            })}
          </div>
        </section>
      ))}

      {any && (
        <button type="button" onClick={() => resetGuide(user.id)}
                className="mx-auto mt-4 block min-h-11 cursor-pointer rounded-full px-4 text-[13px] font-semibold text-brand-600">
          Ulangi dari awal
        </button>
      )}
    </div>
  )
}
