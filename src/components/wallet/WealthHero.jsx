import { useState } from 'react'
import PriceLine from '../invest/PriceLine'
import Icon from '../ui/Icon'
import { maskedRupiah, rupiah, useMasked, setMasked, fullDayLabel } from '../../lib/util/format'

/* Kartu Total Kekayaan di Ringkasan.

   Angka besar memakai nilai hari ini; grafiknya bisa di-scrub untuk membaca
   satu hari. Pilihan disimpan sebagai TANGGAL, bukan indeks: titik "hari ini"
   diganti angka hidup setiap render, dan snapshot baru bisa masuk, jadi indeks
   akan bergeser ke hari yang salah. Tanggal tetap menunjuk hari yang sama.

   Delta mengikuti titik yang sedang dibaca (dibanding hari sebelumnya); tanpa
   pilihan, ia membandingkan dua titik terakhir — perilaku lama. Tombol
   "Terbaru" mengembalikan tampilan ke nilai hidup.

   `compact` (ukuran "Ringkas" di Atur Ringkasan) menyembunyikan grafik dan
   barisnya; angka, selisih, dan kekayaan bersih tetap. */

export default function WealthHero({ series = [], total = 0, net = null, onDetail, compact = false, className = '' }) {
  const masked = useMasked()
  const [day, setDay] = useState(null)
  const n = series.length
  const found = day ? series.findIndex((s) => s.day === day) : -1
  const at = found >= 0 ? found : null
  const point = at != null ? series[at] : null
  const value = point ? point.val : total

  const i = at != null ? at : n - 1
  const cur = i >= 0 ? series[i] : null
  const prev = i > 0 ? series[i - 1] : null
  const delta = prev && cur && prev.val !== 0
    ? ((diff) => ({ diff, pct: (diff / Math.abs(prev.val)) * 100, up: diff >= 0 }))(cur.val - prev.val)
    : null
  const lastDay = n ? series[n - 1].day : null

  return (
    <section className={'relative overflow-hidden rounded-card border border-line bg-white ' + className}>
      {/* Pendar hero: resepnya di `.hero-wash` (src/styles/index.css), dibedakan per tema. */}
      <div className="pointer-events-none absolute inset-0 hero-wash" />
      <div className={'relative px-5 pt-5 lg:px-7 lg:pt-7' + (n >= 2 && !compact ? '' : ' pb-5 lg:pb-7')}>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <div className="text-[12px] font-extrabold uppercase tracking-[0.12em] text-muted">Total Kekayaan</div>
            <button type="button" onClick={() => setMasked(!masked)}
                    aria-pressed={masked}
                    aria-label={masked ? 'Tampilkan angka kartu' : 'Sembunyikan angka kartu'}
                    title={masked ? 'Tampilkan angka kartu' : 'Sembunyikan angka kartu'}
                    className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-muted transition-colors hover:bg-brand-100 hover:text-brand-600">
              <Icon name={masked ? 'eye-off' : 'eye'} size={16} />
            </button>
            {/* Petunjuk bahwa angkanya bisa diketuk. Dipisah dari baris nominal
                (bukan chevron di sebelah angka) supaya lebar angka tidak
                berkurang 24 px — nominal panjang sudah pas di 320 px. */}
            <button type="button" onClick={onDetail}
                    className="ml-auto inline-flex shrink-0 cursor-pointer items-center gap-0.5 rounded-full py-1 pl-2 pr-1 text-[12px] font-bold text-muted transition-colors hover:text-brand-600">
              Rincian
              <Icon name="chevron-right" size={14} />
            </button>
          </div>
          {/* Angka ini tombol juga: pengguna mengetuk nominalnya langsung. Semua
              kelas tipografi menempel di tombolnya (bukan di span dalam), jadi
              tinggi baris dan posisi badge di bawahnya tetap sama. */}
          <button type="button" onClick={onDetail}
                  aria-label="Lihat rincian total kekayaan"
                  aria-live="polite"
                  data-wealth-value
                  className="mt-1 block w-full cursor-pointer text-left text-[38px] font-extrabold tracking-tight tabular-nums lg:text-5xl">
            {maskedRupiah(value)}
            {masked && <span className="sr-only"> (angka kartu sedang disembunyikan)</span>}
          </button>
          {/* Badge selisih ikut disembunyikan (isinya angka kekayaan juga,
              termasuk persentasenya), tapi ruangnya tetap dipesan lewat
              `invisible` supaya tinggi hero dan posisi grafik tidak melompat
              saat ikon mata ditekan. */}
          {delta && (
            <div aria-hidden={masked || undefined} data-wealth-delta
                 className={'mt-2 inline-flex items-center gap-1 rounded-full px-2 py-[3px] text-[11px] font-bold ' + (delta.up ? 'bg-[var(--ok-bg)] text-pos' : 'bg-[var(--alert-bg)] text-neg') + (masked ? ' invisible' : '')}>
              <Icon name="trend" size={12} className={delta.up ? '' : 'rotate-180'} />
              {delta.up ? '+' : ''}{rupiah(Math.abs(delta.diff))} ({delta.up ? '+' : ''}{delta.pct.toFixed(1)}%)
            </div>
          )}
          {/* Kekayaan bersih mengikuti penyamaran kartu (maskedRupiah), tapi
              angka besar tetap Total Kekayaan kotor seperti sebelumnya. */}
          {net != null && (
            <div className="mt-2 flex items-baseline gap-2">
              <span className="shrink-0 text-[11px] font-semibold text-muted">Kekayaan bersih</span>
              <span data-wealth-net
                    className={'min-w-0 truncate text-[13px] font-extrabold tabular-nums ' + (net < 0 ? 'text-neg' : 'text-ink')}>
                {maskedRupiah(net)}
                {masked && <span className="sr-only"> (angka kartu sedang disembunyikan)</span>}
              </span>
            </div>
          )}
        </div>
      </div>
      {n >= 2 && !compact && (
        <>
          <PriceLine values={series.map((s) => s.val)} gradientId="wealthFillFull"
                     label="Total kekayaan per hari" pick={at} onPick={(k) => setDay(series[k].day)}
                     className="relative mt-0.5" />
          <div className="relative flex items-center gap-2 px-5 pb-4 text-[11.5px] text-muted lg:px-7">
            <span data-wealth-day>{fullDayLabel(point ? point.day : lastDay)}</span>
            {!point && <span className="text-muted/70">· geser grafik untuk melihat hari lain</span>}
            {point && (
              <button type="button" onClick={() => setDay(null)}
                      className="ml-auto cursor-pointer rounded-full border border-line px-2.5 py-1 text-[11px] font-bold text-brand-600 transition-colors hover:bg-[var(--chip)]">
                Terbaru
              </button>
            )}
          </div>
        </>
      )}
    </section>
  )
}
