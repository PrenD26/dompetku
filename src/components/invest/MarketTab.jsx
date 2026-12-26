import { useEffect, useMemo, useRef, useState } from 'react'
import { rupiah } from '../../lib/util/format'
import { card, input } from '../../lib/view/ui'
import { sahamName } from '../../lib/pasar/saham'
import { cryptoName, hargaKripto } from '../../lib/pasar/crypto'
import {
  EMAS_BENTUK, EMAS_LIST, INDEKS, POPULER, quoteOf, searchPasar, useCryptoCoins, useQuote, valueOf,
} from '../../lib/pasar/pasar'
import { pill, sliceRows } from './PriceLine'
import Icon from '../ui/Icon'
import AssetLogo from './AssetLogo'
import MarketDetail from './MarketDetail'
import { Pct, Spark, poin } from './MarketBits'

/* Bagian "Jelajahi": tempat melihat harga sebelum membeli.

   Dibuat padat supaya banyak baris terbaca sekaligus: kotak cari, chip filter
   (Semua / Pantauan / Saham / Emas / Crypto), IHSG langsung dengan grafiknya (tanpa
   perlu diketuk), lalu daftar. Tiap baris = kode + nama, garis mini 1 bulan, harga, dan perubahan harian
   berwarna. Mengetuk baris membuka halaman detail lewat `onOpen({ kind, id })`.

   Harga tiap baris dimuat sendiri-sendiri lewat `useQuote`, jadi daftar tampil
   dulu dan harganya menyusul; baris yang gagal hanya menampilkan "—" dan tidak
   menghalangi baris lain. Semua pemuatan lewat cache 15 menit (saham/IHSG/crypto)
   dan 3 jam (emas) yang sudah ada. */

const eyebrow = 'm-0 text-[15px] font-bold text-ink'

const CRYPTO_PAGE = 30

const FILTERS = [['semua', 'Semua'], ['pantau', 'Pantauan'], ['saham', 'Saham'], ['emas', 'Emas'], ['crypto', 'Crypto']]

/* Benar setelah elemennya pernah mendekati layar (200 px lebih awal supaya harga
   sudah ada saat baris digulir masuk). Tanpa IntersectionObserver langsung
   benar, jadi browser lama tetap memuat semuanya seperti biasa. */
function useSeen(ref) {
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    if (seen || !ref.current) return undefined
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect() }
    }, { rootMargin: '200px' })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [seen, ref])
  return seen
}

/* Nilai 1 bulan terakhir untuk garis mini. */
const sparkOf = (kind, data) => (data ? sliceRows(data.rows, 1).map((r) => valueOf(kind, r)) : [])

/* Indeks dalam poin; crypto butuh desimal untuk koin murah; sisanya rupiah bulat. */
const priceText = (kind, price) =>
  kind === 'indeks' ? poin(price) : kind === 'crypto' ? hargaKripto(price) : rupiah(price)

function Row({ kind, id, badge, title, sub, held, starred, onOpen }) {
  const ref = useRef(null)
  const seen = useSeen(ref)
  const { data, status } = useQuote(kind, id, seen)
  const q = quoteOf(kind, data)
  const line = useMemo(() => sparkOf(kind, data), [kind, data])
  return (
    <button ref={ref} type="button" onClick={() => onOpen({ kind, id })}
            className="flex w-full cursor-pointer items-center gap-3 border-t border-line py-3 text-left first:border-t-0">
      <AssetLogo kind={kind} id={id} badge={badge} size={40} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <b className="truncate text-[14.5px]">{title}</b>
          {held && (
            <span className="shrink-0 rounded-full bg-brand-100 px-1.5 py-[1px] text-[9px] font-extrabold uppercase tracking-wide text-brand-600">
              Dipegang
            </span>
          )}
          {starred && <span aria-label="Dipantau" className="shrink-0 text-[11px] text-[#E0A800]">★</span>}
        </span>
        <span className="block truncate text-[11.5px] text-muted">{sub}</span>
      </span>
      {q && <Spark values={line} className="hidden h-6 w-14 shrink-0 min-[380px]:block" />}
      <span className="min-w-[84px] shrink-0 text-right">
        {q ? (
          <>
            <b className="block text-[13.5px] tabular-nums">{priceText(kind, q.price)}</b>
            <Pct pct={q.pct} />
          </>
        ) : status === 'error' ? (
          <span className="text-[12px] text-muted">—</span>
        ) : (
          <span className="ml-auto block h-8 w-20 animate-pulse rounded-xl bg-brand-100" aria-hidden="true" />
        )}
      </span>
    </button>
  )
}

const sahamRow = (code, held, watch, onOpen, name = sahamName(code)) => (
  <Row key={code} kind="saham" id={code} badge={code} title={code} sub={name}
       held={held.saham.has(code)} starred={watch.includes(code)} onOpen={onOpen} />
)

const emasRow = (p, held, onOpen) => (
  <Row key={p} kind="emas" id={p} badge="Au" title={`Emas ${p}`}
       sub={EMAS_BENTUK[p] === 'batangan' ? 'Batangan · per gram' : 'Digital · per gram'}
       held={held.emas.has(p)} onOpen={onOpen} />
)

const cryptoRow = (id, name = cryptoName(id), onOpen, held) => (
  <Row key={id} kind="crypto" id={id} badge={id} title={id} sub={name} held={!!held?.crypto?.has(id)} onOpen={onOpen} />
)

function Section({ title, hint, children }) {
  return (
    <section className={card + ' min-w-0 !px-5 !py-4'}>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h2 className={eyebrow}>{title}</h2>
        {hint && <span className="shrink-0 text-[10.5px] text-muted">{hint}</span>}
      </div>
      {children}
    </section>
  )
}

export default function MarketTab({ held, watch = [], onOpen, text: textProp, onText, filter: filterProp, onFilter, only = null }) {
  /* `text`/`onText` dan `filter`/`onFilter` opsional: bila diberikan, induk yang
     memilikinya supaya bertahan setelah tab ini di-unmount (membuka detail lalu
     kembali). */
  const [own, setOwn] = useState('')
  const text = textProp ?? own
  const setText = onText ?? setOwn
  const [ownFilter, setOwnFilter] = useState('semua')
  const picked = filterProp ?? ownFilter
  const setFilter = onFilter ?? setOwnFilter
  /* Hasil pencarian menunggu ketikan berhenti 250 ms; menghapus kotak langsung
     kembali ke daftar biasa. Nilai awal = teks yang dipulihkan, supaya daftar
     hasil langsung tampil (tanpa jeda 250 ms) saat kembali dari detail. */
  const [query, setQuery] = useState(text)
  useEffect(() => {
    if (!text) return undefined
    const t = setTimeout(() => setQuery(text), 250)
    return () => clearTimeout(t)
  }, [text])
  const write = (v) => { setText(v); if (!v) setQuery('') }
  const coins = useCryptoCoins()
  /* Daftar crypto tidak dibatasi (ratusan koin): ditampilkan bertahap supaya hanya baris
     yang dibuka yang memanggil Indodax. */
  const [cryptoShown, setCryptoShown] = useState(CRYPTO_PAGE)
  const found = useMemo(() => searchPasar(query), [query, coins]) // eslint-disable-line react-hooks/exhaustive-deps
  const searching = query.trim().length > 0
  /* `only` = 'saham' | 'emas' | 'crypto': dipakai halaman satu jenis aset — chip
     filter disembunyikan dan hasil jenis lain tidak ditampilkan. */
  const inScope = (k) => !only || (only === 'saham' ? k === 'saham' || k === 'indeks' : k === only)
  const has = (k) => inScope(k) && found[k].length > 0
  const empty = !has('indeks') && !has('emas') && !has('saham') && !has('crypto')
  const placeholder = only === 'crypto' ? 'Cari crypto' : 'Cari saham atau emas'

  /* Pantauan yang kosong tidak punya chip; kalau pilihan tersimpannya jadi
     kosong (bintang terakhir dilepas), kembali ke Semua. */
  const filter = only ?? (picked === 'pantau' && !watch.length ? 'semua' : picked)
  const chips = FILTERS.filter(([k]) => k !== 'pantau' || watch.length > 0)

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:items-start lg:gap-4 xl:grid-cols-[minmax(0,1fr)_380px] xl:gap-5">
      <div className="relative lg:col-span-2 lg:max-w-2xl xl:max-w-none">
        <Icon name="search" size={15} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
        <input className={input + ' !rounded-full !pl-11 !pr-11'} value={text} onChange={(e) => write(e.target.value)}
               placeholder={placeholder}
               aria-label={placeholder} inputMode="search" enterKeyHint="search"
               autoComplete="off" autoCapitalize="none" spellCheck={false} />
        {text && (
          <button type="button" aria-label="Hapus pencarian" onClick={() => write('')}
                  className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 cursor-pointer place-items-center rounded-xl text-muted">
            <Icon name="x" size={14} />
          </button>
        )}
      </div>

      {searching ? (
        <>
          {has('indeks') && (
            <Section title="Indeks">
              {found.indeks.map((id) => (
                <Row key={id} kind="indeks" id={id} badge={id} title={id} sub={INDEKS[id].name} onOpen={onOpen} />
              ))}
            </Section>
          )}
          {has('emas') && (
            <Section title="Emas">{found.emas.map((p) => emasRow(p, held, onOpen))}</Section>
          )}
          {has('saham') && (
            <Section title="Saham" hint={found.saham.length >= 10 ? 'Persempit dengan kode' : undefined}>
              {found.saham.map(([code, name]) => sahamRow(code, held, watch, onOpen, name))}
            </Section>
          )}
          {has('crypto') && (
            <Section title="Crypto">
              {found.crypto.map(([id, name]) => cryptoRow(id, name, onOpen, held))}
            </Section>
          )}
          {empty && (
            <p className="py-8 text-center text-sm text-muted lg:col-span-2">
              Tidak ada hasil untuk “{query.trim()}”.
            </p>
          )}
        </>
      ) : (
        <>
          {!only && (
            <div role="group" aria-label="Filter pasar" className="flex gap-1.5 lg:col-span-2">
              {chips.map(([k, name]) => (
                <button key={k} type="button" onClick={() => setFilter(k)} aria-pressed={filter === k} className={pill(filter === k)}>
                  {name}
                </button>
              ))}
            </div>
          )}
          {(filter === 'semua' || filter === 'saham') && (
            <div className="min-w-0"><MarketDetail kind="indeks" id="IHSG" flush /></div>
          )}
          {(filter === 'semua' || filter === 'pantau') && watch.length > 0 && (
            <Section title="Pantauan">{watch.map((code) => sahamRow(code, held, watch, onOpen))}</Section>
          )}
          {(filter === 'semua' || filter === 'saham') && (
            <Section title="Saham populer">{POPULER.map((code) => sahamRow(code, held, watch, onOpen))}</Section>
          )}
          {(filter === 'semua' || filter === 'emas') && (
            <Section title="Emas">{EMAS_LIST.map((p) => emasRow(p, held, onOpen))}</Section>
          )}
          {(filter === 'semua' || filter === 'crypto') && (
            <Section title="Crypto" hint={`${coins.length} koin · dalam rupiah`}>
              {coins.slice(0, cryptoShown).map(([id, name]) => cryptoRow(id, name, onOpen, held))}
              {coins.length > cryptoShown && (
                <button type="button" onClick={() => setCryptoShown((n) => n + CRYPTO_PAGE)}
                        className="mt-1 w-full cursor-pointer rounded-xl border-t border-line py-3 text-center text-[13px] font-bold text-brand-600">
                  Tampilkan lebih banyak ({coins.length - cryptoShown} lagi)
                </button>
              )}
            </Section>
          )}
        </>
      )}
    </div>
  )
}
