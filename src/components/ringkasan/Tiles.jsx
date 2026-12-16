import { maskedRingkas, maskedRupiah, useMasked } from '../../lib/util/format'
import WidgetBadge from './WidgetBadge'
import { barHeights } from '../../lib/finance/harian'
import WidgetArt from './WidgetArt'

/* Enam widget Ringkasan gaya One UI (mockup "Widget tambahan"): Tagihan mendatang, Kategori
   teratas, Pengeluaran bulan ini, Minggu ini, Investasi, Rajin mencatat. Hanya menggambar:
   semua hitungan ada di lib/finance/widgetData.js. Kelasnya `.wgt` (docs/tema.md), jadi ikut
   mode gelap, AMOLED, dan semua warna aksen. Widget setengah lebar yang sendirian tampil
   selebar baris, jadi isinya memakai flex yang melebar, bukan lebar tetap.

   Nominal di dalam widget ditulis tanpa "Rp" (mis. "450 rb") supaya muat di setengah baris. */
const short = (n) => maskedRingkas(n).replace(/^Rp\s/, '')
const TILE = 'wgt @container flex w-full min-w-0 cursor-pointer flex-col text-left'
const GOOD = 'text-[color-mix(in_srgb,var(--pos)_72%,var(--ink))]'
const monthName = (d) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })

/* ---- Tagihan mendatang ---- */
export function TagihanTile({ bills, onOpen }) {
  useMasked()
  const { items, total, days } = bills
  return (
    <button type="button" onClick={onOpen}
            aria-label={`Tagihan mendatang: ${items.length} terdekat, total ${maskedRupiah(total)} dalam ${days} hari. Buka transaksi berulang`}
            className={TILE + ' relative h-[184px]'}>
      {items.length < 3 && <WidgetArt name="tagihan" className="absolute bottom-8 right-3" />}
      <span className="text-[13px] font-semibold leading-[18px] text-muted">Tagihan mendatang</span>
      <span className={'mt-2 flex flex-1 flex-col ' + (items.length < 3 ? 'gap-2' : 'justify-between')}>
        {items.map((b) => (
          <span key={b.key} className="flex items-center gap-2.5">
            <span aria-hidden="true"
                  className={'grid h-7 w-8 shrink-0 place-items-center rounded-[10px] text-[13px] font-extrabold tabular-nums ' + (b.soon ? 'wgt-warn' : 'bg-[color-mix(in_srgb,var(--ink)_7%,var(--surface))]')}>
              {b.day}
            </span>
            <span className="min-w-0 flex-1 truncate text-[14px] font-bold">{b.name}</span>
            <span className="shrink-0 text-[13.5px] font-bold tabular-nums">{short(b.amount)}</span>
          </span>
        ))}
      </span>
      <span className="mt-1.5 truncate text-[12.5px] font-medium leading-[18px] text-muted">Total {short(total)} dalam {days} hari</span>
    </button>
  )
}

/* ---- Kategori teratas ---- */
const R = 40
const C = 2 * Math.PI * R
const TONES = ['var(--wgt-bar-on)', 'color-mix(in srgb, var(--wgt-bar-on) 60%, var(--wgt-tint))', 'var(--wgt-bar)']

export function KategoriTile({ cats, onOpen }) {
  useMasked()
  const { top, rest } = cats
  const lead = top[0]
  const parts = [...top.map((c, i) => ({ pct: c.pct, tone: TONES[i] })), { pct: rest, tone: 'var(--surface)' }].filter((p) => p.pct > 0)
  let from = 0
  return (
    <button type="button" onClick={onOpen}
            aria-label={`Kategori teratas bulan ini: ${top.map((c) => `${c.name} ${c.pct} persen`).join(', ')}. Buka riwayat`}
            className={TILE + ' wgt-tint h-[184px]'}>
      <span className="wgt-ink text-[13px] font-semibold leading-[18px]">Kategori teratas</span>
      <span className="mt-3 flex items-center gap-3.5">
        <svg width="62" height="62" viewBox="0 0 100 100" aria-hidden="true" className="anim-wgt-breathe shrink-0">
          <circle cx="50" cy="50" r={R} fill="none" strokeWidth="19" stroke="var(--surface)" />
          {parts.map((p, i) => {
            const len = (p.pct / 100) * C
            const at = from
            from += len
            return (
              <circle key={i} cx="50" cy="50" r={R} fill="none" strokeWidth="19" stroke={p.tone}
                      className="anim-wgt-ring" style={{ animationDelay: `${0.1 + i * 0.08}s` }}
                      strokeDasharray={`${Math.max(0, len - 1.5)} ${C}`} strokeDashoffset={-at} transform="rotate(-90 50 50)" />
            )
          })}
        </svg>
        <span className="min-w-0">
          <span className="block text-[30px] font-extrabold leading-8 tabular-nums">{lead.pct}%</span>
          <span className="wgt-ink block truncate text-[13px] font-semibold">{lead.name}</span>
        </span>
      </span>
      <span className="mt-auto min-w-0">
        {top.slice(1).map((c) => (
          <span key={c.id} className="block truncate text-[13.5px] font-semibold leading-[18px]">{c.name} {c.pct}%</span>
        ))}
      </span>
    </button>
  )
}

/* ---- Pengeluaran bulan ini ---- */
export function BulanTile({ month, onOpen }) {
  useMasked()
  const { now, before, pct } = month
  const top = Math.max(now, before, 1)
  const up = pct != null && pct >= 0
  const w = (v) => Math.max(v > 0 ? 3 : 0, Math.round((v / top) * 100)) + '%'
  const ROW = 'flex items-center gap-3 text-[13px] font-semibold text-muted'
  return (
    <button type="button" onClick={onOpen}
            aria-label={`Pengeluaran bulan ini ${maskedRupiah(now)}${pct == null ? '' : `, ${up ? 'naik' : 'turun'} ${Math.abs(pct)} persen dibanding periode yang sama bulan lalu`}. Buka riwayat`}
            className={TILE + ' wgt-wide relative'}>
      <WidgetArt name="struk" size={54} className="absolute right-4 top-12" />
      <span className="flex items-center justify-between gap-3">
        <span className="text-[14px] font-semibold text-muted">Pengeluaran bulan ini</span>
        {pct != null && (
          <span className={'shrink-0 rounded-full px-3 py-1 text-[13px] font-bold ' + (up ? 'wgt-warn' : 'wgt-pos ' + GOOD)}>
            {up ? 'Naik' : 'Turun'} {Math.abs(pct)}%
          </span>
        )}
      </span>
      <span className="mt-1 block truncate pr-16 text-[34px] font-extrabold leading-[42px] tabular-nums">{maskedRingkas(now)}</span>
      {before > 0 ? (
        <span className="mt-3 grid gap-2">
          <span className={ROW}>
            <span className="w-[68px] shrink-0">Bulan ini</span>
            <span className="anim-wgt-flow h-3 rounded-full bg-[var(--wgt-bar-on)]" style={{ width: w(now) }} />
          </span>
          <span className={ROW}>
            <span className="w-[68px] shrink-0">Bulan lalu</span>
            <span className="h-3 rounded-full bg-[var(--wgt-bar)]" style={{ width: w(before) }} />
            <span className="shrink-0 tabular-nums">{short(before)}</span>
          </span>
        </span>
      ) : (
        <span className="mt-1 block text-[12.5px] font-medium text-muted">Belum ada pembanding dari bulan lalu</span>
      )}
    </button>
  )
}

/* ---- Minggu ini ---- */
export function MingguTile({ week, onOpen }) {
  useMasked()
  const hs = barHeights(week.days, { max: 66, min: 8 })
  return (
    <button type="button" onClick={onOpen}
            aria-label={`Pengeluaran minggu ini ${maskedRupiah(week.total)}, rata-rata ${maskedRupiah(Math.round(week.avg))} per hari. Buka riwayat`}
            className={TILE + ' h-[184px]'}>
      <span className="text-[13px] font-semibold leading-[18px] text-muted">Minggu ini</span>
      <span aria-hidden="true" className="mt-2 grid flex-1 grid-cols-7 gap-1.5">
        {week.days.map((d, i) => (
          <span key={d.date} className="flex min-w-0 flex-col items-center justify-end gap-1.5">
            <span className={'anim-wgt-bar w-full max-w-[16px] rounded-full ' + (d.today ? 'bg-[var(--wgt-bar-on)]' : 'bg-[var(--wgt-bar)]') + (d.future ? ' opacity-50' : '')}
                  style={{ height: Math.max(hs[i], 4), '--i': i }} />
            <span className={'text-[12px] font-bold leading-4 ' + (d.today ? '' : 'text-muted')}>{d.label}</span>
          </span>
        ))}
      </span>
      <span className="mt-2 truncate text-[12.5px] font-medium leading-[18px] text-muted">
        {week.total > 0 ? `Rata-rata ${maskedRingkas(Math.round(week.avg))}/hari` : 'Belum ada pengeluaran'}
      </span>
    </button>
  )
}

/* ---- Investasi ---- */
export function InvestasiTile({ total, trend, onOpen }) {
  useMasked()
  const { series, change } = trend
  const lo = Math.min(...series)
  const span = Math.max(...series) - lo
  const pts = series.length > 1
    ? series.map((v, i) => `${((i / (series.length - 1)) * 100).toFixed(1)},${(span > 0 ? 36 - ((v - lo) / span) * 32 : 20).toFixed(1)}`).join(' ')
    : ''
  const pct = change ? Math.round(change.pct * 10) / 10 : null
  const since = change && !change.daily ? 'sejak ' + monthName(new Date(change.fromDay + 'T00:00:00')) : 'hari ini'
  const note = pct == null ? 'Nilai portofolio' : `${pct >= 0 ? 'Naik' : 'Turun'} ${Math.abs(pct).toLocaleString('id-ID')}% ${since}`
  return (
    <button type="button" onClick={onOpen}
            aria-label={`Investasi ${maskedRupiah(total)}. ${note}. Buka investasi`}
            className={TILE + ' wgt-pos relative h-[184px]'}>
      <WidgetArt name="investasi" size={46} className="absolute right-2.5 top-2.5" />
      <span className={'text-[13px] font-semibold leading-[18px] ' + GOOD}>Investasi</span>
      <span className="mt-1.5 block truncate text-[24px] font-extrabold leading-8 tabular-nums">{maskedRingkas(total)}</span>
      <span className={'block truncate text-[13px] font-semibold ' + (pct != null && pct < 0 ? 'text-neg' : GOOD)}>{note}</span>
      {pts && (
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true" className="mt-auto h-11 w-full overflow-visible">
          <polyline points={pts} fill="none" stroke="var(--pos)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
      )}
    </button>
  )
}

/* ---- Rajin mencatat ---- */
export function CatatTile({ streak, onOpen }) {
  const { count, loggedToday, last7 } = streak
  const hint = loggedToday ? 'Sudah mencatat hari ini' : count > 0 ? 'Catat hari ini untuk lanjut' : 'Catat hari ini untuk mulai'
  return (
    <button type="button" onClick={onOpen}
            aria-label={`Rajin mencatat: ${count} hari berturut-turut. ${hint}. Buka catat transaksi`}
            className={TILE + ' wgt-wide !flex-row items-center gap-5'}>
      <span className="shrink-0">
        <span className="block text-[46px] font-extrabold leading-[48px] tabular-nums">{count}</span>
        <span className="block text-[13.5px] font-semibold text-muted">hari berturut</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-extrabold">Rajin mencatat</span>
        <span aria-hidden="true" className="mt-2 flex gap-1.5">
          {last7.map((on, i) => <span key={i} className={'h-2.5 min-w-0 flex-1 rounded-full ' + (on ? 'bg-[var(--wgt-bar-on)]' : 'bg-[var(--wgt-bar)]')} />)}
        </span>
        <span className="mt-2 block truncate text-[13px] font-medium text-muted">{hint}</span>
      </span>
      <WidgetArt name="api" size={60} className="-mr-1" />
    </button>
  )
}

/* ---- Jatah harian ---- */
const STATUS = {
  ok: { text: 'Aman', cls: 'wgt-pos ' + GOOD },
  warn: { text: 'Hati-hati', cls: 'wgt-warn' },
  over: { text: 'Lewat batas', cls: 'wgt-neg text-neg' },
}

export function JatahTile({ allowance, onOpen }) {
  useMasked()
  const { perDay, left, days, status, leftPct } = allowance
  const st = STATUS[status]
  return (
    <button type="button" onClick={onOpen}
            aria-label={`Jatah harian ${maskedRupiah(perDay)} per hari, ${st.text}. Sisa anggaran ${maskedRupiah(Math.max(0, left))}, ${days} hari sampai gajian. Buka anggaran`}
            className={TILE + ' wgt-wide relative'}>
      <WidgetArt name="dompet" size={56} className="absolute right-4 top-12" />
      <span className="flex items-center justify-between gap-3">
        <span className="text-[14px] font-semibold text-muted">Jatah harian</span>
        <span className={'shrink-0 rounded-full px-3.5 py-1 text-[13px] font-bold ' + st.cls}>{st.text}</span>
      </span>
      <span className="mt-1 flex items-baseline gap-2 pr-16">
        <span className="min-w-0 truncate text-[40px] font-extrabold leading-[48px] tabular-nums">{maskedRingkas(perDay)}</span>
        <span className="shrink-0 text-[15px] font-semibold text-muted">/hari</span>
      </span>
      <span aria-hidden="true" className="mt-3 block h-3 overflow-hidden rounded-full bg-[var(--wgt-bar)]">
        <span className="anim-wgt-flow block h-full rounded-full bg-[var(--wgt-bar-on)]" style={{ width: leftPct + '%' }} />
      </span>
      <span className="mt-2.5 flex items-center justify-between gap-3 text-[13px] font-semibold text-muted">
        <span className="truncate">Sisa {maskedRingkas(Math.max(0, left))}</span>
        <span className="shrink-0">{days} hari sampai gajian</span>
      </span>
    </button>
  )
}

/* ---- Catat cepat ---- */
export function CepatTile({ items, onPick }) {
  useMasked()
  return (
    <section className="wgt wgt-wide @container w-full min-w-0">
      <span className="flex items-center justify-between gap-3">
        <h2 className="m-0 text-[14px] font-semibold text-muted"><WidgetBadge name="struk" />Catat cepat</h2>
        <span className="text-[12.5px] font-medium text-muted">Dari kebiasaanmu</span>
      </span>
      <span className="mt-3 grid grid-cols-2 gap-2.5">
        {items.map((q) => (
          <button key={q.label + q.amount} type="button" onClick={() => onPick(q)}
                  aria-label={`Catat ${q.label} ${maskedRupiah(q.amount)}`}
                  className="flex min-h-[48px] min-w-0 cursor-pointer items-center justify-between gap-2 rounded-[18px] bg-[var(--wgt-tint)] px-3.5 py-3 text-left">
            <span className="min-w-0 truncate text-[14.5px] font-bold">{q.label}</span>
            <span className="wgt-ink shrink-0 text-[14px] font-bold tabular-nums">{short(q.amount)}</span>
          </button>
        ))}
      </span>
    </section>
  )
}

/* ---- Rasio menabung ---- */
const RC = 2 * Math.PI * 40

export function RasioTile({ rate, onOpen }) {
  const { pct, delta } = rate
  const arc = (Math.max(0, Math.min(100, pct)) / 100) * RC
  const note = delta == null ? 'Siklus ini' : delta === 0 ? 'Sama seperti siklus lalu' : `${delta > 0 ? 'Naik' : 'Turun'} ${Math.abs(delta)} poin`
  return (
    <button type="button" onClick={onOpen}
            aria-label={`Rasio menabung ${pct} persen siklus ini. ${note}. Buka arus kas`}
            className={TILE + ' wgt-tint h-[184px]'}>
      <span className="wgt-ink text-[13px] font-semibold leading-[18px]">Rasio menabung</span>
      <span className="flex flex-1 items-center justify-center py-1">
        <span className="relative grid h-[104px] w-[104px] place-items-center">
          <svg viewBox="0 0 100 100" aria-hidden="true" className="anim-wgt-breathe absolute inset-0 h-full w-full">
            <circle cx="50" cy="50" r="40" fill="none" strokeWidth="14" className="ring-track-wgt" />
            {arc > 0 && (
              <circle cx="50" cy="50" r="40" fill="none" strokeWidth="14" strokeLinecap="round" stroke="var(--wgt-bar-on)"
                      className="anim-wgt-ring" strokeDasharray={`${arc} ${RC}`} transform="rotate(-90 50 50)" />
            )}
          </svg>
          <span className="relative text-[24px] font-extrabold tabular-nums">{pct}%</span>
        </span>
      </span>
      <span className="wgt-ink truncate text-center text-[13px] font-semibold">{note}</span>
    </button>
  )
}

/* ---- Langganan bulanan ---- */
export function LanggananTile({ subs, onOpen }) {
  useMasked()
  const { items, total, count } = subs
  return (
    <button type="button" onClick={onOpen}
            aria-label={`Langganan bulanan ${maskedRupiah(total)} dari ${count} jadwal berulang. Buka transaksi berulang`}
            className={TILE + ' relative h-[184px]'}>
      <WidgetArt name="langganan" size={46} className="absolute right-2.5 top-8" />
      <span className="text-[13px] font-semibold leading-[18px] text-muted">Langganan bulanan</span>
      <span className="mt-1.5 block truncate text-[24px] font-extrabold leading-8 tabular-nums">{maskedRingkas(total)}</span>
      <span className="mt-auto grid gap-1">
        {items.map((s) => (
          <span key={s.key} className="flex items-center justify-between gap-3 text-[14px] font-bold leading-[20px]">
            <span className="min-w-0 truncate">{s.name}</span>
            <span className="shrink-0 tabular-nums">{short(s.amount)}</span>
          </span>
        ))}
      </span>
    </button>
  )
}

/* ---- Hari paling boros ---- */
export function BorosTile({ data, onOpen }) {
  useMasked()
  const hs = barHeights(data.days, { max: 64, min: 12 })
  return (
    <button type="button" onClick={onOpen}
            aria-label={`Hari paling boros ${data.name}, rata-rata ${maskedRupiah(Math.round(data.avg))}. Buka riwayat`}
            className={TILE + ' wgt-wide !flex-row items-end justify-between gap-4'}>
      <span className="min-w-0">
        <span className="block text-[14px] font-semibold text-muted">Hari paling boros</span>
        <span className="block truncate text-[36px] font-extrabold leading-[44px]">{data.name}</span>
        <span className="block truncate text-[13px] font-medium text-muted">Rata-rata {maskedRingkas(Math.round(data.avg))}</span>
      </span>
      <span aria-hidden="true" className="flex shrink-0 items-end gap-1.5">
        {data.days.map((d, i) => (
          <span key={i} className="flex flex-col items-center gap-1.5">
            <span className={'anim-wgt-bar w-[18px] rounded-full ' + (i === data.top ? 'bg-[var(--wgt-bar-on)]' : 'bg-[var(--wgt-bar)]')}
                  style={{ height: hs[i] || 6, '--i': i }} />
            <span className={'text-[12px] font-bold leading-4 ' + (i === data.top ? '' : 'text-muted')}>{d.label}</span>
          </span>
        ))}
      </span>
    </button>
  )
}
