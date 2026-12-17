import { useEffect, useRef, useState } from 'react'
import { fullDayLabel, rupiah } from '../../lib/util/format'
import { card } from '../../lib/view/ui'
import { GOLD_SOURCES, cachedGold, goldDayLabel, hasGoldChart, latestOf, loadGold } from '../../lib/pasar/gold'
import PriceLine, { RANGES, pctText, pill, signed, sliceRows } from './PriceLine'
import { Sheet } from '../ui/PanelParts'
import Icon from '../ui/Icon'

/* Kartu INFORMASI harga emas — bukan nilai aset pengguna.

   Satu garis mengikuti harga beli (harga pasar) dan buyback ditampilkan di
   bawahnya. Merek dipilih lewat satu tombol + sheet berisi tujuh sumber
   GoldPedia, jadi kartu tidak lagi penuh chip. Merek awal adalah yang asetnya
   paling besar (dari pemanggil), fallback Antam.

   Garisnya bisa di-scrub: ketuk/geser untuk membaca harga satu tanggal, lalu
   "Terbaru" mengembalikan ke harga terkini.

   Sumbernya GoldPedia (harian, ±1 tahun). Saat jaringan gagal, cache lama
   tetap ditampilkan; kalau belum ada cache sama sekali, kartu menyusut jadi
   satu baris keterangan dan tidak menghalangi pemakaian halaman. */

const BRANDS = Object.keys(GOLD_SOURCES)
const DEFAULT = 'Antam'
/* Tujuh sumber itu bukan tujuh jenis logam: Antam/Galeri24/Pegadaian adalah
   merek fisik, sisanya platform emas digital yang logamnya umumnya bersertifikat
   Antam. Dikelompokkan supaya perbedaan itu terlihat. */
const GROUPS = [
  ['Fisik', ['Antam', 'Galeri24', 'Pegadaian']],
  ['Digital', ['Treasury', 'Indogold', 'LakuEmas', 'Pluang']],
]

export default function GoldChart({ defaultProvider = DEFAULT, held = [], className = '' }) {
  const start = hasGoldChart(defaultProvider) ? defaultProvider : DEFAULT
  const [provider, setProvider] = useState(start)
  const [months, setMonths] = useState(3)
  const [pick, setPick] = useState(null)
  const [sheet, setSheet] = useState(false)
  const [prices, setPrices] = useState({})
  const [data, setData] = useState(null)
  const [status, setStatus] = useState('loading')
  /* Pilihan manual dari sheet tidak boleh ditimpa saat portofolio dimuat ulang. */
  const picked = useRef(false)

  useEffect(() => {
    if (picked.current || !hasGoldChart(defaultProvider) || defaultProvider === provider) return
    setProvider(defaultProvider)
  }, [defaultProvider]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let alive = true
    const saved = cachedGold(provider)
    setData(saved ? { ...saved, provider } : null)
    setStatus(saved ? 'ready' : 'loading')
    loadGold(provider).then((d) => {
      if (!alive) return
      if (d) { setData({ ...d, provider }); setStatus('ready') } else setStatus(saved ? 'ready' : 'error')
    })
    return () => { alive = false }
  }, [provider])

  /* Merek atau rentang baru = titik pilihan lama tidak lagi relevan. */
  useEffect(() => { setPick(null) }, [provider, months])

  /* Sheet memuat harga tujuh merek sekaligus supaya bisa dibandingkan. Cache
     ditampilkan lebih dulu; merek yang belum ada diisi menyusul. Merek yang
     gagal tetap bisa dipilih lewat kartu, jadi kegagalan di sini tidak
     menghalangi apa pun. */
  useEffect(() => {
    if (!sheet) return undefined
    let alive = true
    const seed = {}
    for (const p of BRANDS) {
      const cached = cachedGold(p)
      if (cached) seed[p] = latestOf(cached)
    }
    if (Object.keys(seed).length) setPrices((prev) => ({ ...prev, ...seed }))
    Promise.all(BRANDS.map((p) => loadGold(p).then((d) => {
      if (!alive) return
      const latest = latestOf(d)
      setPrices((prev) => ({ ...prev, [p]: latest ?? null }))
    })))
    return () => { alive = false }
  }, [sheet])

  /* Data milik merek sebelumnya tidak boleh tampil satu bingkai di bawah nama
     merek baru. */
  const shown = data && data.provider === provider ? data : null
  const rows = shown ? sliceRows(shown.rows, months) : []
  const first = rows[0]
  const last = rows.length ? rows[rows.length - 1] : null
  const row = pick != null && pick < rows.length ? rows[pick] : null
  const cur = row ?? last
  const values = rows.map((r) => r.buy)
  const delta = cur && first ? cur.buy - first.buy : 0
  const pct = first && first.buy ? (delta / first.buy) * 100 : 0
  const tone = delta > 0 ? 'bg-[var(--ok-bg)] text-pos' : delta < 0 ? 'bg-[var(--alert-bg)] text-neg' : 'bg-brand-100 text-muted'

  const pickBrand = (p, close) => {
    picked.current = true
    setProvider(p)
    setPick(null)
    close()
  }

  return (
    <section className={card + ' ' + className}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="m-0 text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-muted">Harga emas</h2>
          <p className="m-0 mt-0.5 truncate text-[11px] text-muted">Harga pasar</p>
        </div>
        <button type="button" onClick={() => setSheet(true)}
                aria-haspopup="dialog" aria-expanded={sheet}
                className="flex min-h-9 shrink-0 cursor-pointer items-center gap-1 rounded-full bg-[var(--chip)] px-3 text-[11px] font-bold text-ink">
          {provider}
          <Icon name="chevron-down" size={11} className="text-muted" />
        </button>
      </div>

      {status === 'error' ? (
        <p className="m-0 mt-3 text-[12px] leading-relaxed text-muted">
          Grafik harga sedang tidak tersedia.
        </p>
      ) : !rows.length ? (
        <div className="mt-3 h-[104px] animate-pulse rounded-2xl bg-brand-100" aria-hidden="true" />
      ) : (
        <>
          <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <b className="text-[19px] leading-none tabular-nums">{rupiah(cur.buy)}</b>
            <span className="text-[11px] text-muted">/gram</span>
            <span className={'ml-auto inline-flex items-center rounded-full px-1.5 py-[2px] text-[10.5px] font-bold ' + tone}>
              {signed(delta, rupiah)} ({pctText(pct)})
            </span>
          </div>

          <p className="m-0 mt-0.5 text-[11px] text-muted">
            Buyback <span className="font-semibold tabular-nums text-ink">{rupiah(cur.sellback)}</span>
          </p>

          <PriceLine values={values} gradientId="goldFill" className="mt-1"
                     pick={pick} onPick={setPick}
                     label={`Harga beli emas ${provider}, ${rows.length} hari terakhir`} />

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
                {goldDayLabel(first.day)}–{goldDayLabel(last.day)}
              </span>
            )}
          </div>
        </>
      )}

      {sheet && (
        <Sheet title="Sumber harga" onClose={() => setSheet(false)}>
          {(close) => (
            <>
              <p className="m-0 mb-2 text-[11px] leading-relaxed text-muted">
                Harga beli dan buyback 1 gram. Emas digital umumnya bersertifikat Antam — selisih angka
                datang dari premi dan spread platform, bukan beda kadar.
              </p>
              {GROUPS.map(([group, list]) => (
                <div key={group} className="mb-2 last:mb-0">
                  <p className="m-0 mb-1 text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-muted">{group}</p>
                  <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
                    {list.map((p) => {
                      const price = prices[p]
                      const isHeld = held.includes(p)
                      return (
                        <button key={p} type="button" aria-pressed={provider === p}
                                onClick={() => pickBrand(p, close)}
                                className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-2.5 text-left">
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5">
                              <span className={'truncate text-[13px] font-bold ' + (provider === p ? 'text-brand-600' : 'text-ink')}>
                                {p}
                              </span>
                              {isHeld && (
                                <span className="shrink-0 rounded-full bg-brand-100 px-1.5 py-[1px] text-[9px] font-extrabold uppercase tracking-wide text-brand-600">
                                  Dipegang
                                </span>
                              )}
                            </span>
                            <span className="block truncate text-[10.5px] tabular-nums text-muted">
                              {price ? `Beli ${rupiah(price.buy)} · Buyback ${rupiah(price.sellback)}`
                                : price === null ? 'Harga belum tersedia' : 'Memuat harga…'}
                            </span>
                          </span>
                          {provider === p && <Icon name="check" size={14} className="shrink-0 text-brand-600" />}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </>
          )}
        </Sheet>
      )}
    </section>
  )
}
