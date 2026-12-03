import { useEffect, useState } from 'react'
import { fullDayLabel, rupiah } from '../../lib/util/format'
import { card } from '../../lib/view/ui'
import { cachedSaham, loadSaham, sahamDayLabel, sahamName } from '../../lib/pasar/saham'
import PriceLine, { RANGES, pctText, pill, signed, sliceRows } from './PriceLine'

/* Grafik harga saham untuk emiten yang sedang dimiliki.

   Bentuknya sengaja sama dengan kartu emas: satu garis, chip untuk memilih
   emiten, rentang 1B–1T, dan satu catatan sumber. Yang ditampilkan adalah harga
   penutupan terakhir per lembar (bukan harga rata-rata pembelian pengguna).

   Garisnya bisa di-scrub seperti kartu emas: ketuk/geser untuk membaca
   penutupan satu tanggal, lalu "Terbaru" mengembalikan ke harga terkini.

   Sumbernya Yahoo Finance lewat proxy `/api/quote/<KODE>.JK`. Cache 15 menit di
   `src/lib/pasar/saham.js`; kalau jaringan gagal, angka lama tetap tampil. */

export default function StockChart({ codes = [], className = '' }) {
  const list = [...new Set(codes.map((c) => String(c ?? '').trim().toUpperCase()).filter(Boolean))]
  const key = list.join('|')
  const [code, setCode] = useState(list[0] ?? '')
  const [months, setMonths] = useState(3)
  const [pick, setPick] = useState(null)
  const [data, setData] = useState(null)
  const [status, setStatus] = useState('loading')

  /* Portofolio bisa berubah saat halaman terbuka. Pilihan pengguna
     dipertahankan selama emitennya masih ada. */
  useEffect(() => {
    if (!list.includes(code)) setCode(list[0] ?? '')
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!code) {
      setData(null)
      setStatus('error')
      return undefined
    }
    let alive = true
    const saved = cachedSaham(code)
    setData(saved ? { ...saved, code } : null)
    setStatus(saved ? 'ready' : 'loading')
    loadSaham(code).then((d) => {
      if (!alive) return
      if (d) { setData({ ...d, code }); setStatus('ready') } else setStatus(saved ? 'ready' : 'error')
    })
    return () => { alive = false }
  }, [code])

  /* Emiten atau rentang baru = titik pilihan lama tidak lagi relevan. */
  useEffect(() => { setPick(null) }, [code, months])

  /* Data milik emiten sebelumnya tidak boleh tampil satu bingkai di bawah nama
     emiten baru saat chip diganti. */
  const shown = data && data.code === code ? data : null
  const rows = shown ? sliceRows(shown.rows, months) : []

  if (!list.length) return null

  const first = rows[0]
  const last = rows.length ? rows[rows.length - 1] : null
  const row = pick != null && pick < rows.length ? rows[pick] : null
  const cur = row ?? last
  const values = rows.map((r) => r.close)
  const delta = cur && first ? cur.close - first.close : 0
  const pct = first && first.close ? (delta / first.close) * 100 : 0
  const tone = delta > 0 ? 'bg-[var(--ok-bg)] text-pos' : delta < 0 ? 'bg-[var(--alert-bg)] text-neg' : 'bg-brand-100 text-muted'
  const name = sahamName(code)

  return (
    <section className={card + ' ' + className}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="m-0 text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-muted">Harga saham</h2>
          <p className="m-0 mt-0.5 truncate text-[11px] text-muted">
            {code}{name ? ` · ${name}` : ''}
          </p>
        </div>
      </div>

      {list.length > 1 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {list.map((c) => (
            <button key={c} type="button" onClick={() => { setCode(c); setPick(null) }}
                    aria-pressed={code === c} className={pill(code === c)}>{c}</button>
          ))}
        </div>
      )}

      {status === 'error' ? (
        <p className="m-0 mt-3 text-[12px] leading-relaxed text-muted">
          Grafik harga sedang tidak tersedia.
        </p>
      ) : !rows.length ? (
        <div className="mt-3 h-[104px] animate-pulse rounded-2xl bg-brand-100" aria-hidden="true" />
      ) : (
        <>
          <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <b className="text-[19px] leading-none tabular-nums">{rupiah(cur.close)}</b>
            <span className="text-[11px] text-muted">/lembar</span>
            <span className={'ml-auto inline-flex items-center rounded-full px-1.5 py-[2px] text-[10.5px] font-bold ' + tone}>
              {signed(delta, rupiah)} ({pctText(pct)})
            </span>
          </div>

          <PriceLine values={values} gradientId="sahamFill" className="mt-1"
                     pick={pick} onPick={setPick}
                     label={`Harga saham ${code}, ${rows.length} hari terakhir`} />

          <div className="mt-1 flex items-center justify-between gap-2">
            <div className="flex gap-1">
              {RANGES.map(([m, text]) => (
                <button key={m} type="button" onClick={() => { setMonths(m); setPick(null) }}
                        aria-pressed={months === m} className={pill(months === m)}>{text}</button>
              ))}
            </div>
            {row ? (
              <span className="flex min-w-0 items-center gap-1.5 text-[10px] text-muted">
                <span className="truncate">{fullDayLabel(row.day)}</span>
                <button type="button" onClick={() => setPick(null)}
                        className="shrink-0 cursor-pointer font-semibold text-brand-600 underline">
                  Terbaru
                </button>
              </span>
            ) : (
              <span className="truncate text-[10px] text-muted">
                {sahamDayLabel(first.day)}–{sahamDayLabel(last.day)}
              </span>
            )}
          </div>
        </>
      )}
    </section>
  )
}
