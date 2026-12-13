import { useId } from 'react'
import { maskedRupiah as rupiah, useMasked } from '../../lib/util/format'
import { kartuDesain, kartuGaya, kartuTeks, kartuWarna } from '../../lib/finance/walletKartu'
import WalletMark from './WalletMark'
import WalletDecor from './WalletDecor'

/* Sisi belakang kartu wallet di Kekayaan: grafik saldo harian. Wajahnya memakai desain yang sama
   dengan sisi depan (`WalletDecor` + logo + nama), tanpa chip dan tanpa label DEBIT; teksnya soal
   grafik: rentang hari, perubahan, terendah, tertinggi.

   Garis dibuat tangan dengan SVG (satu polyline + satu area gradien), direntangkan
   `preserveAspectRatio="none"` dengan `vectorEffect` supaya tebal garis tetap. Titik terakhir
   (hari ini) digambar sebagai elemen HTML agar tetap bulat. Hanya baca: ketukan di mana pun
   pada kartu membaliknya kembali, jadi tidak ada gestur scrub di sini.
   `series` = [{ day, val }] terlama dulu (lib/finance/walletFlow.js `balanceSeries`). */

const W = 300
const H = 72
const PAD = 6

export default function WalletTrend({ series = [], name = '', main }) {
  const uid = useId().replace(/:/g, '')
  useMasked() // berlangganan mode sembunyikan angka supaya nominal di grafik ikut tersamar
  const desain = kartuDesain(main)
  const gaya = kartuGaya(main)
  const color = kartuTeks(kartuWarna(main).hex)
  const vals = series.map((s) => s.val)
  const n = vals.length
  const diff = n > 0 ? vals[n - 1] - vals[0] : 0
  const lo = n > 0 ? Math.min(...vals) : 0
  const hi = n > 0 ? Math.max(...vals) : 0
  const span = hi - lo
  const y = (v) => (span === 0 ? H / 2 : PAD + (1 - (v - lo) / span) * (H - PAD * 2))
  const pts = vals.map((v, i) => [(i * W) / (n - 1), y(v)])
  const line = pts.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(' ')
  const area = `0,${H} ${line} ${W},${H}`
  const [lx, ly] = n > 0 ? pts[n - 1] : [0, 0]

  return (
    <>
      <WalletDecor desain={desain} gaya={gaya} />
      <div className="relative flex h-full min-h-0 flex-col" style={{ color }}
           role="img" aria-label={n > 1
             ? `Grafik saldo ${name} ${n} hari terakhir: dari ${rupiah(vals[0])} menjadi ${rupiah(vals[n - 1])}`
             : `Grafik saldo ${name}: belum ada riwayat`}>
        <div className="relative flex items-center gap-2.5">
          <span className="shrink-0 rounded-xl bg-white p-0.5">
            <WalletMark name={main?.name ?? name} kind={main?.kind} size={gaya === 'ewallet' ? 40 : 36} />
          </span>
          <span className="min-w-0 flex-1 truncate text-[15px] font-extrabold uppercase tracking-wide">{name}</span>
          <span className="shrink-0 rounded-full bg-white/20 px-2 py-[3px] text-[10px] font-bold uppercase tracking-[.12em]">Grafik</span>
        </div>

        {n < 2 ? (
          <div className="relative grid min-h-0 flex-1 place-items-center text-[13px] font-semibold opacity-80">
            Belum ada riwayat saldo.
          </div>
        ) : (
          <>
            <div className="relative mt-3 flex items-center gap-2 text-[12.5px] font-semibold">
              <span className="min-w-0 flex-1 truncate">{n} hari terakhir</span>
              <span className="shrink-0 rounded-full bg-white/20 px-2 py-[2px] text-[11px] font-bold tabular-nums">
                {diff > 0 ? '+ ' : diff < 0 ? '- ' : ''}{rupiah(Math.abs(Math.round(diff)))}
              </span>
            </div>
            <div className="relative mt-2 min-h-0 flex-1">
              <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible">
                <defs>
                  <linearGradient id={uid} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#fff" stopOpacity="0.32" />
                    <stop offset="1" stopColor="#fff" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <polygon points={area} fill={`url(#${uid})`} />
                <polyline points={line} fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                          vectorEffect="non-scaling-stroke" />
              </svg>
              <span aria-hidden="true" className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-4 ring-white/30"
                    style={{ left: `${(lx / W) * 100}%`, top: `${(ly / H) * 100}%` }} />
            </div>
            {/* Dua nominal panjang tidak boleh menembus tepi kartu: masing-masing dipotong di separuh lebarnya. */}
            <div className="relative mt-2 flex items-center justify-between gap-2 text-[11.5px] tabular-nums opacity-85">
              <span className="min-w-0 flex-1 truncate">Terendah {rupiah(lo)}</span>
              <span className="min-w-0 flex-1 truncate text-right">Tertinggi {rupiah(hi)}</span>
            </div>
          </>
        )}
      </div>
    </>
  )
}
