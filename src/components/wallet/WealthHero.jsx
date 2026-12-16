import Icon from '../ui/Icon'
import WidgetBadge from '../ringkasan/WidgetBadge'
import AnimatedRupiah from '../ui/AnimatedRupiah'
import { maskedRupiah, maskedRingkas, useMasked, setMasked } from '../../lib/util/format'
import { fitFontSize } from '../../lib/util/fit'
import { areaPath } from '../../lib/finance/area'

/* Kartu Total Kekayaan di Ringkasan (gaya One UI, docs/redesign-ringkasan.md).

   Satu-satunya kartu Ringkasan yang berwarna penuh (`.wgt-solid`, mengikuti
   aksen). Dari atas: label + ikon mata + pil perubahan bulan ini, angka besar,
   grafik area halus, lalu tiga statistik (saldo wallet, investasi, tabungan
   bersama). Angka besar dan semua statistik membuka rincian (`onDetail`);
   rinciannya (WealthSources) memuat komposisi, piutang, hutang, dan kekayaan
   bersih, jadi kartu ini tidak mengulangnya.

   Angka besar tetap Total Kekayaan bruto (lib/finance/networth.js: kekayaan
   bersih hanya di rincian). Ia mengecil sesuai lebar kartu bila nominalnya
   panjang (lib/util/fit.js).

   Pil perubahan = Total Kekayaan hari ini dibanding akhir bulan lalu
   (`monthChange`). Tanpa pembanding pilnya tidak digambar. Persennya ikut
   disembunyikan oleh ikon mata, tapi ruangnya tetap dipesan (`invisible`) supaya
   tinggi kartu tidak melompat.

   `compact` (ukuran "Ringkas" di Atur Ringkasan) membuang grafik; angka, pil, dan
   tiga statistik tetap.

   Grafik tidak lagi bisa digeser untuk membaca satu hari; itu harga gaya mockup
   yang statis. Sumbernya tetap `series` (snapshot harian + titik hari ini). */

const signedPct = (pct) => {
  const v = Math.abs(pct)
  return `${pct < 0 && v >= 0.05 ? '-' : '+'}${v.toFixed(1).replace('.', ',')}%`
}

export default function WealthHero({ series = [], total = 0, saldo = 0, investTotal = 0, groupNow = 0, change = null, onDetail, compact = false, className = '' }) {
  const masked = useMasked()

  /* Belum ada riwayat (kurang dari dua titik, mis. snapshot harian belum terbentuk): garis datar di angka hari ini,
     supaya grafiknya tetap tampil. */
  const noHistory = series.length < 2
  const path = compact ? null : areaPath(noHistory ? [total, total] : series.map((s) => s.val), { w: 320, h: 70, top: 10, bottom: 4, left: 0, right: 0 })
  const rising = series.length >= 2 && series[series.length - 1].val >= series[0].val

  const parts = [
    { key: 'saldo', label: 'Saldo', value: saldo },
    { key: 'investasi', label: 'Investasi', value: investTotal },
    { key: 'bersama', label: 'Tab. bersama', value: groupNow },
  ]

  return (
    <section className={'wgt wgt-solid wgt-wide ' + className}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex shrink-0 items-center">
          <span className="whitespace-nowrap text-[13px] font-semibold opacity-85"><WidgetBadge name="investasi" />Total kekayaan</span>
          <button type="button" onClick={() => setMasked(!masked)}
                  aria-pressed={masked}
                  aria-label={masked ? 'Tampilkan angka kartu' : 'Sembunyikan angka kartu'}
                  title={masked ? 'Tampilkan angka kartu' : 'Sembunyikan angka kartu'}
                  className="-my-2.5 ml-0.5 grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full opacity-85 transition-colors hover:bg-white/15">
            <Icon name={masked ? 'eye-off' : 'eye'} size={16} />
          </button>
        </div>
        {change && (
          <span aria-hidden={masked || undefined} data-wealth-delta
                className={'min-w-0 truncate rounded-xl bg-white/20 px-2.5 py-1 text-[12.5px] font-bold ' + (masked ? 'invisible' : '')}>
            {signedPct(change.pct)} bulan ini
          </span>
        )}
      </div>

      <div className="min-w-0 [container-type:inline-size]">
        <button type="button" onClick={onDetail}
                aria-label="Lihat rincian total kekayaan"
                aria-live="polite"
                data-wealth-value
                style={{ fontSize: fitFontSize(maskedRupiah(total), { max: '36px' }) }}
                className="mt-1.5 block w-full cursor-pointer text-left font-extrabold tracking-[-0.02em] tabular-nums">
          {masked ? maskedRupiah(total) : <AnimatedRupiah value={total} />}
          {masked && <span className="sr-only"> (angka kartu sedang disembunyikan)</span>}
        </button>
      </div>

      {path && (
        <div className="relative mt-2 h-[70px]" data-wealth-chart>
          <svg viewBox={`0 0 ${path.w} ${path.h}`} preserveAspectRatio="none" role="img"
               aria-label={noHistory ? 'Grafik total kekayaan, belum ada riwayat' : `Grafik total kekayaan ${series.length} hari terakhir, ${rising ? 'naik' : 'turun'}`}
               className="absolute inset-0 h-full w-full overflow-visible">
            <path d={path.area} fill="currentColor" fillOpacity=".16" />
            <path d={path.line} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          <span aria-hidden="true"
                className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current"
                style={{ left: `${(path.last.x / path.w) * 100}%`, top: `${(path.last.y / path.h) * 100}%` }} />
        </div>
      )}

      <div className={'flex border-t border-white/25 pt-2 ' + (path ? 'mt-3' : 'mt-3.5')}>
        {parts.map((p) => (
          <button key={p.key} type="button" onClick={onDetail}
                  className="min-w-0 flex-1 cursor-pointer py-1 text-left">
            <span className="block truncate text-[11.5px] font-semibold opacity-85">{p.label}</span>
            <span className="mt-px block truncate text-[14px] font-bold tabular-nums">{maskedRingkas(p.value)}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
