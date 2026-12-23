/* Widget Ringkasan gaya Ilustrasi. Bila gayanya Bersih, atau widget ini tidak punya adegan,
   `clean` (widget biasa) yang tampil. Warna latar diatur `.scene-*` di index.css. */
import { maskedRingkas, useMasked } from '../../lib/util/format'
import { barHeights } from '../../lib/finance/harian'
import { featuredGoals } from '../../lib/finance/tile'
import { goalSaved } from '../../lib/finance/goals'
import { useWidgetStyle } from '../../lib/view/widgetStyle'
import Icon from '../ui/Icon'
import { SCENES } from './scenes'

const rb = (n) => maskedRingkas(n).replace(/^Rp\s/, '')

const CARDS = {
  anggaran: ({ pct, left }) => ({ title: 'Anggaran', value: Math.round(pct) + '%',
    note: `${left < 0 ? 'Lewat' : 'Sisa'} ${rb(Math.abs(left))}` }),
  hutang: ({ split: s }) => ({ title: 'Hutang & piutang', value: rb(s.piutang.total - s.hutang.total),
    note: `Piutang ${rb(s.piutang.total)} · Hutang ${rb(s.hutang.total)}` }),
  bersama: ({ total, parts }) => ({ title: 'Tabungan bersama', value: rb(total), note: `Bagianmu di ${parts.length} tabungan` }),
  rasio: ({ rate: r }) => ({ title: 'Rasio menabung', value: r.pct + '%',
    note: !r.delta ? 'Siklus ini' : `${r.delta > 0 ? 'Naik' : 'Turun'} ${Math.abs(r.delta)} poin` }),
  langganan: ({ subs: s }) => ({ title: 'Langganan bulanan', value: rb(s.total), note: `${s.count} jadwal berulang` }),
  boros: ({ boros: b }) => ({ title: 'Hari paling boros', value: b.name, note: `Rata-rata ${rb(Math.round(b.avg))}` }),
  jatah: ({ jatah: j }) => ({ title: 'Jatah harian', value: maskedRingkas(j.perDay), big: true,
    note: `${{ ok: 'Aman', warn: 'Hati-hati', over: 'Lewat batas' }[j.status]} · ${j.days} hari sampai gajian` }),
  tagihan: ({ tagihan: t }) => ({ title: 'Tagihan', value: rb(t.total), day: t.items[0]?.day,
    note: t.items[0]?.name ?? 'Tidak ada tagihan' }),
  kategori: ({ kategori: k }) => ({ title: 'Kategori teratas', value: k.top[0].pct + '%', note: k.top[0].name }),
  minggu: ({ minggu: m }) => ({ title: 'Minggu ini', value: rb(m.total),
    note: m.total > 0 ? `Rata-rata ${rb(Math.round(m.avg))}/hari` : 'Belum ada pengeluaran',
    bars: barHeights(m.days, { max: 70, min: 10 }), days: m.days }),
  portofolio: ({ total, trend: { change } }) => ({ title: 'Investasi', value: rb(total),
    note: change ? `${change.pct >= 0 ? 'Naik' : 'Turun'} ${Math.abs(Math.round(change.pct * 10) / 10).toLocaleString('id-ID')}%${change.daily ? ' hari ini' : ''}` : 'Nilai portofolio' }),
  bulanan: ({ bulan: b }) => ({ title: 'Pengeluaran bulan ini', value: rb(b.now),
    note: b.pct == null ? 'Belum ada pembanding' : `${b.pct >= 0 ? 'Naik' : 'Turun'} ${Math.abs(b.pct)}% dari bulan lalu` }),
  tujuan: ({ goals, balances, tujuanId }) => {
    const [row] = featuredGoals(goals, (g) => goalSaved(g, balances), tujuanId, 1)
    return row && { title: row.goal.name, value: Math.round(row.pct) + '%', goal: row.goal,
      note: `${rb(row.saved)} dari ${rb(row.target)}` }
  },
  catat: ({ rajin: r }) => ({ title: 'Rajin mencatat', value: r.count + ' hari',
    note: r.loggedToday ? 'Sudah mencatat hari ini' : 'Catat hari ini, ya' }),
}

export default function SceneTile({ id, size, clean, data, onOpen, onTransfer }) {
  useMasked()
  const style = useWidgetStyle()
  /* Tujuan ukuran Lebar memuat tiga tujuan: tetap memakai kartu biasa. */
  if (style !== 'ilustrasi' || (id === 'tujuan' && size === 'full')) return clean
  const c = CARDS[id](data)
  if (!c) return clean
  const Art = SCENES[id]
  return (
    <div className="relative w-full min-w-0">
      <button type="button" onClick={onOpen} aria-label={`${c.title}: ${c.value}. ${c.note}`}
              className={`wgt scene scene-${id} relative flex h-[184px] w-full min-w-0 cursor-pointer flex-col overflow-hidden text-left`}>
        <Art {...c} />
        <span className={'relative line-clamp-2 shrink-0 text-[15px] font-bold leading-[19px] opacity-75' + (c.goal ? ' pr-9' : '')}>{c.title}</span>
        <span className={'relative truncate font-extrabold leading-tight tabular-nums ' + (c.big ? 'text-[36px]' : 'text-[30px]')}>{c.value}</span>
        <span className="relative line-clamp-2 text-[14px] font-semibold leading-[18px]">{c.note}</span>
      </button>
      {c.goal && (
        <button type="button" aria-label={`Sisihkan ke ${c.goal.name}`} onClick={() => onTransfer?.(c.goal)}
                className="absolute right-1 top-1 grid h-11 w-11 cursor-pointer place-items-center rounded-full">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-[var(--surface)] text-pos"><Icon name="plus" size={16} /></span>
        </button>
      )}
    </div>
  )
}
