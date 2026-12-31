import { useState } from 'react'
import { DESK_MAIN, DESK_SPLIT } from '../layout/Desktop'
import { fullDayLabel, rupiah } from '../../lib/util/format'
import { btn, btn2, card } from '../../lib/view/ui'
import { COIN_DECIMALS, LOT, fmtNum } from '../../lib/finance/investasi'
import { goldDayLabel } from '../../lib/pasar/gold'
import { sahamDayLabel, sahamName } from '../../lib/pasar/saham'
import { cryptoName, hargaKripto } from '../../lib/pasar/crypto'
import { EMAS_BENTUK, INDEKS, canBuy, changeAt, extent, quoteOf, useQuote, valueOf } from '../../lib/pasar/pasar'
import PriceLine, { RANGES, pill, sliceRows } from './PriceLine'
import { Chg, Star, pct2, poin } from './MarketBits'
import { AlarmHarga } from './AlarmHarga'

/* Halaman detail satu pilihan dari Jelajahi: saham, merek emas, crypto, atau indeks.

   Dibuat ringkas: satu kartu utama berisi nama, harga besar, grafik yang bisa
   di-scrub (rentang 1B–1T), dan tombol Beli/Jual; di bawahnya kartu Ringkasan
   (kotak angka dua kolom + posisi harga dalam rentang 1 tahun) dan, bila aset
   sudah dimiliki, kartu Posisi kamu. Indeks (IHSG) hanya satu kartu: ringkasannya
   ikut di dalamnya, dan `flush` membuangnya jarak atas supaya bisa dipasang
   langsung di daftar Pasar.

   "Beli" MENCATAT pembelian ke portofolio Avara (dan memotong saldo wallet
   yang dipilih), sama seperti tombol + Tambah; tidak ada order ke sekuritas.
   Crypto sama seperti saham dan emas: Beli/Jual mencatat transaksi di Avara (bukan order
   ke bursa), dan kartu Posisi kamu menampilkan jumlah koin yang dimiliki.

   Perubahan di pil atas adalah perubahan HARIAN di titik yang sedang dibaca
   (hari ini saat tidak di-scrub); perubahan sepanjang rentang ada di Ringkasan. */

const unitOf = { saham: '/lembar', emas: '/gram', crypto: '/koin', indeks: 'poin' }

const eyebrow = 'm-0 mb-3 text-[15px] font-bold text-ink'

function Tile({ label, value, sub, cls = '', boxed = false, wide = false }) {
  return (
    <div className={'min-w-0' + (boxed ? ' rounded-box bg-[var(--base)] px-4 py-3.5' : '') + (wide ? ' col-span-2' : '')}>
      <div className="text-[12px] text-muted">{label}</div>
      <div className={'mt-0.5 truncate text-[15px] font-bold tabular-nums ' + cls}>{value}</div>
      {sub && <div className="truncate text-[11px] text-muted">{sub}</div>}
    </div>
  )
}

/* Posisi harga sekarang di antara terendah dan tertinggi 1 tahun. */
function RangeBar({ low, high, value, money, boxed = false }) {
  const span = high - low
  const at = span > 0 ? Math.min(100, Math.max(0, ((value - low) / span) * 100)) : 50
  return (
    <div className={'col-span-2' + (boxed ? ' rounded-box bg-[var(--base)] px-4 py-3.5' : '')}>
      <div className="text-[12px] text-muted">Rentang 1 tahun</div>
      <div className="relative mt-2.5 h-2 rounded-full bg-[var(--chip)]">
        <span aria-hidden="true"
              className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--surface)] bg-[var(--a400)]"
              style={{ left: `${at}%` }} />
      </div>
      <div className="mt-2 flex justify-between gap-2 text-[12.5px] font-semibold tabular-nums">
        <span>{money(low)}</span>
        <span>{money(high)}</span>
      </div>
    </div>
  )
}

const tone = (n) => (n > 0 ? 'text-pos' : n < 0 ? 'text-neg' : 'text-muted')
const signedRp = (n) => (n > 0 ? '+ ' : n < 0 ? '- ' : '') + rupiah(Math.round(Math.abs(n)))

export default function MarketDetail({
  kind, id, position = null, online = true, watched = false,
  onToggleWatch, onBuy, onSell, onOpenPortfolio, flush = false, alarms,
}) {
  const [months, setMonths] = useState(3)
  const [pick, setPick] = useState(null)
  const { data, status } = useQuote(kind, id)

  const isIndeks = kind === 'indeks'
  const isEmas = kind === 'emas'
  const isCrypto = kind === 'crypto'
  const money = (n) => (isIndeks ? poin(n) : isCrypto ? hargaKripto(n) : rupiah(Math.round(n)))
  const title = isEmas ? `Emas ${id}` : id
  const sub = isEmas
    ? (EMAS_BENTUK[id] === 'batangan' ? 'Emas batangan' : 'Emas digital')
    : isIndeks ? INDEKS[id]?.name ?? '' : isCrypto ? cryptoName(id) : sahamName(id)

  const all = data?.rows ?? []
  const rows = data ? sliceRows(all, months) : []
  const first = rows[0]
  const last = rows.length ? rows[rows.length - 1] : null
  const row = pick != null && pick < rows.length ? rows[pick] : null
  const cur = row ?? last
  const values = rows.map((r) => valueOf(kind, r))
  const now = quoteOf(kind, data)
  const day = cur ? changeAt(kind, all, cur.day) : { delta: 0, pct: 0, before: null }
  const range = cur && first ? valueOf(kind, cur) - valueOf(kind, first) : 0
  const rangePct = first && valueOf(kind, first) ? (range / valueOf(kind, first)) * 100 : 0
  const rangeText = RANGES.find(([m]) => m === months)?.[1] ?? ''
  const ext = extent(kind, all)
  const dayLabel = kind === 'emas' ? goldDayLabel : sahamDayLabel
  const showBuy = canBuy(kind)
  const ringkasan = !isIndeks && now && ext
  const side = ringkasan || !!position
  /* Di desktop (lg) halaman detail menjadi dua kolom: kartu harga + grafik di kiri,
     Ringkasan dan Posisi kamu di kanan. Di kartu indeks (flush) tetap satu kartu. */
  const split = side && !flush

  return (
    <div className={'space-y-3' + (flush ? '' : ' pt-3')
      + (split ? ' ' + DESK_SPLIT + ' lg:space-y-0'
        : side ? '' : ' ' + DESK_MAIN)}>
      <section className={card}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="m-0 truncate text-[22px] font-extrabold leading-tight">{title}</h2>
            <p className="m-0 mt-0.5 truncate text-[13px] text-muted">{sub}</p>
          </div>
          {kind === 'saham' && (
            <button type="button" onClick={() => onToggleWatch?.(id)} aria-pressed={watched}
                    aria-label={watched ? `Berhenti memantau ${id}` : `Pantau ${id}`}
                    className={'grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-line bg-white '
                      + (watched ? 'text-[#E0A800]' : 'text-muted')}>
              <Star on={watched} />
            </button>
          )}
        </div>

        {status === 'error' && !cur ? (
          <p className="m-0 mt-3 text-[12px] text-muted">Harga belum tersedia.</p>
        ) : !cur ? (
          <div className="mt-3 h-12 w-48 animate-pulse rounded-2xl bg-brand-100" aria-hidden="true" />
        ) : (
          <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <b className="text-[clamp(26px,8vw,32px)] font-extrabold leading-none tabular-nums">{money(valueOf(kind, cur))}</b>
            <span className="text-[12px] text-muted">{unitOf[kind]}</span>
            <Chg pct={day.pct} className="ml-auto" />
          </div>
        )}
        {cur && day.before != null && (
          <p className="m-0 mt-1.5 text-[12px] text-muted tabular-nums">
            {day.delta > 0 ? '+ ' : day.delta < 0 ? '- ' : ''}{money(Math.abs(day.delta))} dari hari sebelumnya
          </p>
        )}

        {rows.length >= 2 ? (
          <>
            <PriceLine values={values} gradientId={`pasarFill-${kind}`}
                       pick={pick} onPick={setPick} className="-mx-5 mt-3"
                       label={`Grafik ${title}, ${rows.length} hari terakhir`} />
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
                <span className="truncate text-[10px] text-muted">{dayLabel(first.day)}–{dayLabel(last.day)}</span>
              )}
            </div>
          </>
        ) : status !== 'error' && !rows.length ? (
          <div className="-mx-5 mt-3 h-[104px] animate-pulse bg-brand-100" aria-hidden="true" />
        ) : null}

        {showBuy && (
          <div className="mt-4 flex gap-2">
            <button type="button" className={btn + ' min-w-0 flex-1'} disabled={!online} onClick={onBuy}>
              Beli {isEmas ? `Emas ${id}` : id}
            </button>
            {position && (
              <button type="button" className={btn2 + ' min-w-0 flex-1'} disabled={!online} onClick={() => onSell?.(position.main)}>
                Jual
              </button>
            )}
          </div>
        )}
        {showBuy && !online && <p className="m-0 mt-2 text-[11px] text-muted">Butuh internet.</p>}

        {/* Indeks tidak punya tombol Beli maupun posisi, jadi ringkasannya ikut
            di kartu yang sama: satu kartu, tanpa gulir. */}
        {isIndeks && now && ext && (
          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3.5 border-t border-line pt-3.5">
            <Tile label={`Perubahan ${rangeText}`} value={pct2(rangePct)} cls={tone(range)} />
            <RangeBar low={ext.low} high={ext.high} value={now.price} money={money} />
          </div>
        )}
      </section>

      {side && (
        <div className="min-w-0 space-y-3">
          {ringkasan && (
            <section className={card + ' !py-4'}>
              <h2 className={eyebrow}>Ringkasan</h2>
              <div className="grid grid-cols-2 gap-2.5">
                <Tile boxed label={`Perubahan ${rangeText}`} value={pct2(rangePct)} cls={tone(range)} />
                {kind === 'saham' && <Tile boxed label="Harga 1 lot" value={rupiah(Math.round(now.price * LOT))} />}
                {isEmas && <Tile boxed label="Buyback" value={rupiah(now.sellback)} />}
                {isEmas && now.price > 0 && (
                  <Tile boxed label="Selisih beli–buyback" value={`${poin(((now.price - now.sellback) / now.price) * 100)}%`} />
                )}
                <RangeBar boxed low={ext.low} high={ext.high} value={now.price} money={money} />
              </div>
              {isCrypto && (
                <p className="m-0 mt-3 text-[10.5px] leading-4 text-muted">
                  Harga dari Indodax dalam rupiah. Bisa tertunda beberapa menit.
                </p>
              )}
            </section>
          )}

          {showBuy && now && <AlarmHarga key={kind + id} kind={kind} code={id} price={now.price} alarms={alarms} />}

          {position && (
            <section className={card + ' !py-4'}>
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="m-0 text-[15px] font-bold text-ink">Posisi kamu</h2>
                <button type="button" onClick={onOpenPortfolio}
                        className="cursor-pointer text-[13px] font-bold text-brand-600">
                  Portofolio ›
                </button>
              </div>
              <div className="text-[12px] text-muted">Untung/rugi</div>
              <div className={'mb-3.5 mt-0.5 flex flex-wrap items-baseline gap-x-2 tabular-nums ' + tone(position.gain)}>
                <b className="text-[26px] font-extrabold leading-tight">{signedRp(position.gain)}</b>
                {position.cost > 0 && <span className="text-[14px] font-bold">({pct2((position.gain / position.cost) * 100)})</span>}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <Tile boxed label="Jumlah"
                      value={kind === 'saham' ? `${fmtNum(position.lots)} lot`
                        : isCrypto ? `${fmtNum(position.qty, COIN_DECIMALS)} ${id}` : `${fmtNum(position.qty)} gram`}
                      sub={kind === 'saham' ? `${fmtNum(position.qty)} lembar` : undefined} />
                <Tile boxed label="Rata-rata" value={isCrypto ? hargaKripto(position.avg) : rupiah(Math.round(position.avg))} />
                <Tile boxed wide label="Nilai tercatat" value={rupiah(position.value)} />
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  )
}
