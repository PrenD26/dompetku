import { KCARD } from '../layout/KelolaHead'
import { maskedRupiah, useMasked } from '../../lib/util/format'

const tgl = (s, opt = { day: 'numeric', month: 'short' }) => (s ? new Date(s + 'T00:00:00').toLocaleDateString('id-ID', opt) : '')
const BARIS = 'flex items-center gap-2 px-5 py-3.5 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-line'

function Grafik({ riwayat }) {
  const harga = riwayat.map((r) => r.harga)
  const min = Math.min(...harga)
  const rentang = Math.max(...harga) - min
  const titik = harga.map((h, i) => [6 + (i * 306) / (harga.length - 1), rentang ? 92 - ((h - min) / rentang) * 74 : 55])
  const garis = 'M' + titik.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')
  const [ux, uy] = titik[titik.length - 1]
  return (
    <>
      <svg viewBox="0 0 318 104" className="mt-3 block w-full" role="img"
           aria-label={`Grafik harga, ${tgl(riwayat[0].tanggal)} sampai ${tgl(riwayat[riwayat.length - 1].tanggal)}`}>
        <path d={`${garis}L312 104L6 104Z`} fill="var(--a100)" />
        <path d={garis} fill="none" stroke="var(--a500)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={ux} cy={uy} r="5" fill="var(--a500)" />
      </svg>
      <div className="mt-1 flex justify-between text-[11px] text-muted">
        <span>{tgl(riwayat[0].tanggal)}</span><span>{tgl(riwayat[riwayat.length - 1].tanggal)}</span>
      </div>
    </>
  )
}

/* Rincian satu barang: harga terakhir, grafik, harga per toko, dan daftar pembelian. */
export default function RincianBarang({ barang }) {
  useMasked()
  const { akhir, awal, selisih, riwayat, toko } = barang
  const bedaToko = toko.length > 1 && toko[0].harga < toko[toko.length - 1].harga
  return (
    <div className="flex flex-col gap-3">
      <div className={KCARD + ' p-5'}>
        <p className="m-0 text-[13px] text-muted">Harga terakhir</p>
        <div className="flex flex-wrap items-baseline gap-x-2.5">
          <span className="text-[30px] font-extrabold tabular-nums">{maskedRupiah(akhir.harga)}</span>
          {selisih != null && selisih !== 0 && (
            <span className={'text-[13px] font-bold ' + (selisih > 0 ? 'text-neg' : 'text-pos')}>
              {selisih > 0 ? '▲' : '▼'} {maskedRupiah(Math.abs(selisih))} sejak {tgl(awal.tanggal, { day: 'numeric', month: 'short', year: '2-digit' })}
            </span>
          )}
        </div>
        {riwayat.length > 1 && <Grafik riwayat={riwayat} />}
      </div>
      {toko.length > 0 && (
        <>
          <h3 className="m-0 mt-1 px-2 text-[15px] font-bold">Per toko</h3>
          <div className={KCARD}>
            {toko.map((t, i) => (
              <div key={t.toko} className={BARIS}>
                <span className="min-w-0 truncate font-bold">{t.toko}</span>
                {i === 0 && bedaToko && <span className="shrink-0 rounded-full bg-[var(--ok-bg)] px-2 py-0.5 text-[11px] font-bold text-pos">Termurah</span>}
                <span className="ml-auto shrink-0 font-extrabold tabular-nums">{maskedRupiah(t.harga)}</span>
              </div>
            ))}
          </div>
        </>
      )}
      <h3 className="m-0 mt-1 px-2 text-[15px] font-bold">Pembelian</h3>
      <div className={KCARD}>
        {[...riwayat].reverse().map((r) => (
          <div key={r.txId} className={BARIS + ' text-[14px]'}>
            <span className="min-w-0 truncate">{[tgl(r.tanggal), r.toko, `${r.qty}×`].filter(Boolean).join(' · ')}</span>
            <span className="ml-auto shrink-0 font-bold tabular-nums">{maskedRupiah(r.harga)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
