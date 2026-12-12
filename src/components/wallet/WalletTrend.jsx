import { useId } from 'react'
import { maskedRupiah as rupiah, useMasked } from '../../lib/util/format'

/* Sisi belakang kartu wallet di Kekayaan: grafik saldo harian, putih di atas warna kartu.

   Garis dibuat tangan dengan SVG (satu polyline + satu area gradien), direntangkan
   `preserveAspectRatio="none"` dengan `vectorEffect` supaya tebal garis tetap. Titik terakhir
   (hari ini) digambar sebagai elemen HTML agar tetap bulat. Hanya baca: ketukan di mana pun
   pada kartu membaliknya kembali, jadi tidak ada gestur scrub di sini.
   `series` = [{ day, val }] terlama dulu (lib/finance/walletFlow.js `balanceSeries`). */

const W = 300
const H = 72
const PAD = 6

export default function WalletTrend({ series = [], name = '' }) {
  const uid = useId().replace(/:/g, '')
  useMasked() // berlangganan mode sembunyikan angka supaya nominal di grafik ikut tersamar
  const vals = series.map((s) => s.val)
  const n = vals.length
  if (n < 2) {
    return <div className="grid h-full place-items-center text-[13px] text-white/80">Belum ada riwayat saldo.</div>
  }
  const lo = Math.min(...vals)
  const hi = Math.max(...vals)
  const span = hi - lo
  const y = (v) => (span === 0 ? H / 2 : PAD + (1 - (v - lo) / span) * (H - PAD * 2))
  const pts = vals.map((v, i) => [(i * W) / (n - 1), y(v)])
  const line = pts.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(' ')
  const area = `0,${H} ${line} ${W},${H}`
  const diff = vals[n - 1] - vals[0]
  const [lx, ly] = pts[n - 1]

  return (
    <div className="flex h-full flex-col" role="img"
         aria-label={`Saldo ${name} ${n} hari terakhir: dari ${rupiah(vals[0])} menjadi ${rupiah(vals[n - 1])}`}>
      <div className="flex items-center gap-2 text-[13px] font-semibold">
        <span className="min-w-0 flex-1 truncate">Saldo {n} hari terakhir</span>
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
      <div className="mt-2 flex items-center justify-between gap-2 whitespace-nowrap text-[11.5px] tabular-nums text-white/85">
        <span>Terendah {rupiah(lo)}</span>
        <span>Tertinggi {rupiah(hi)}</span>
      </div>
    </div>
  )
}
