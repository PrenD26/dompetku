import { useMemo, useState } from 'react'
import { rupiah } from '../../lib/util/format'
import { pillBtn, pillBtn2 } from '../../lib/view/ui'
import { toast } from '../../lib/view/toast'
import { laporanBulanan, laporanTahunan, geserBulan } from '../../lib/finance/laporan'
import { bagikanLaporan } from '../../lib/view/rekapGambar'
import { LINE_STYLES } from '../budget/CategoryLines'
import Icon from '../ui/Icon'
import SheetHead from './SheetHead'
import Donut from './Donut'
import ChangeChip from './ChangeChip'
import FlowChart from './FlowChart'
import { compact, label, signed, tone } from './format'
import { segBtn } from './gaya'

const TONE = {
  good: 'bg-[var(--ok-bg)] text-pos',
  warn: 'bg-[var(--warn-bg)] text-[var(--amber)]',
  info: 'bg-[var(--chip)] text-brand-600',
}

function Delta({ change, noun, goodUp = true }) {
  if (!change) return null
  if (change.type === 'same') {
    return <span className="rounded-full bg-[var(--chip2)] px-2.5 py-1 text-[12px] font-semibold text-muted">{noun} sama</span>
  }
  const up = change.type === 'up'
  const good = goodUp ? up : !up
  return (
    <span className={'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold '
      + (good ? 'bg-[var(--ok-bg)] text-pos' : 'bg-[var(--alert-bg)] text-neg')}>
      <Icon name={up ? 'trend-up' : 'trend-down'} size={12} />
      {noun} {up ? 'naik' : 'turun'} {change.pct}%
    </span>
  )
}

function CategoryList({ rows, kind }) {
  if (rows.length === 0) return <p className="m-0 mt-1 text-[13px] text-muted">Belum ada catatan.</p>
  return rows.map((x, i) => (
    <div key={x.key} className={'flex items-center gap-2.5 py-2.5 ' + (i > 0 ? 'border-t border-line' : '')}>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-bold">{x.name}</span>
        <span className="mt-0.5 flex items-center gap-1.5 text-[12px] text-muted">
          <span className="tabular-nums">{x.pct}%</span>
          <ChangeChip change={x.change} k={kind} />
        </span>
      </span>
      <b className="shrink-0 text-[14px] tabular-nums">{rupiah(x.total)}</b>
    </div>
  ))
}

export default function LaporanBulanan({
  month, current, onMonth, onClose,
  txs, trades, categories, grupGroups, grupMap,
  budgets, spent, goals, goalEntries, paydayDay,
  onPdf, onCsv, pdfBusy = false,
}) {
  const [shareBusy, setShareBusy] = useState(false)
  const [mode, setMode] = useState('bulan')
  const [year, setYear] = useState(Number(month.slice(0, 4)))
  const nowYear = Number(current.slice(0, 4))
  const r = useMemo(() => laporanBulanan({
    txs, trades, categories, grupGroups, grupMap,
    budgets, spent, goals, goalEntries, month, paydayDay,
  }), [txs, trades, categories, grupGroups, grupMap, budgets, spent, goals, goalEntries, month, paydayDay])
  const rt = useMemo(() => laporanTahunan({
    txs, trades, categories, grupGroups, grupMap, year,
  }), [txs, trades, categories, grupGroups, grupMap, year])
  const tahun = mode === 'tahun'

  const share = async () => {
    setShareBusy(true)
    try {
      const d = tahun ? rt : r
      const banding = d.bandingKeluar
      const arah = banding?.type === 'up' ? `naik ${banding.pct}%`
        : banding?.type === 'down' ? `turun ${banding.pct}%` : banding ? 'sama' : ''
      const satuan = tahun ? 'tahun ini' : 'bulan ini'
      await bagikanLaporan({
        period: tahun ? `Tahun ${rt.year}` : label(r.month),
        name: tahun ? `laporan-${rt.year}.png` : `laporan-${r.month.slice(0, 7)}.png`,
        netLabel: `Ditabung ${satuan}`,
        net: signed(d.net),
        netNegatif: d.net < 0,
        stat1: `Masuk Rp ${compact(d.income)}   Keluar Rp ${compact(d.expense)}`,
        stat2: d.savingPct != null
          ? `Rasio tabungan ${d.savingPct}%` + (arah ? ` - Keluar ${arah}` : '')
          : `Belum ada pemasukan ${satuan}`,
        rows: d.teratas.map((x) => [x.name, `${rupiah(x.total)} (${x.pct}%)`]),
      })
    } catch (e) {
      if (!/cancel|abort/i.test(`${e?.name} ${e?.message}`)) toast.error('Gambar belum bisa dibagikan.')
    }
    setShareBusy(false)
  }

  const adaPrev = r.prevIncome > 0 || r.prevExpense > 0
  const judulKelompok = r.kelompok.pakaiGrup ? 'Pengeluaran per grup' : 'Pengeluaran per kategori'

  return (
    <div className="max-h-[82vh] w-full max-w-xl overflow-auto rounded-card bg-white lg:max-w-none">
      <SheetHead title="Laporan" sub={tahun ? 'Dibanding tahun sebelumnya' : 'Dibanding bulan sebelumnya'} onClose={onClose} />

      <div className="flex justify-center px-4 pb-2">
        <div role="tablist" aria-label="Jangka laporan" className="flex w-full max-w-xs rounded-full bg-[var(--chip2)] p-1">
          {[['bulan', 'Bulanan'], ['tahun', 'Tahunan']].map(([k, text]) => (
            <button key={k} type="button" role="tab" aria-selected={mode === k}
                    onClick={() => { if (k === 'tahun') setYear(Number(month.slice(0, 4))); setMode(k) }}
                    className={'min-h-9 flex-1 cursor-pointer rounded-full border-0 px-3 text-[13px] font-bold transition ' +
                      (mode === k ? 'bg-white text-brand-600 shadow-sm' : 'bg-transparent text-muted')}>
              {text}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 px-4 pb-2">
        <button type="button" className={segBtn} aria-label={tahun ? 'Tahun sebelumnya' : 'Bulan sebelumnya'}
                onClick={() => (tahun ? setYear(rt.year - 1) : onMonth(geserBulan(month, -1)))}>
          <Icon name="chevron-left" size={20} />
        </button>
        {tahun ? (
          <div className="min-w-0 text-center">
            <div className="truncate text-[17px] font-extrabold">Tahun {rt.year}</div>
            <div className="text-[12px] text-muted">vs {rt.prevYear}</div>
          </div>
        ) : (
          <div className="min-w-0 text-center">
            <div className="truncate text-[17px] font-extrabold">{label(month)}</div>
            <div className="text-[12px] text-muted">vs {label(r.prevMonth, { month: 'short', year: 'numeric' })}</div>
          </div>
        )}
        <button type="button" className={segBtn} aria-label={tahun ? 'Tahun berikutnya' : 'Bulan berikutnya'}
                disabled={tahun ? rt.year >= nowYear : month >= current}
                onClick={() => (tahun ? setYear(rt.year + 1) : onMonth(geserBulan(month, 1)))}>
          <Icon name="chevron-right" size={20} />
        </button>
      </div>

      {tahun && (
        rt.empty ? (
          <div className="px-4 pb-2">
            <div className="rounded-2xl border border-line bg-[var(--chip2)] px-4 py-8 text-center">
              <p className="m-0 text-[16px] font-extrabold">Belum ada catatan di tahun {rt.year}</p>
              <p className="m-0 mt-1 text-[13px] leading-snug text-muted">
                Catat pemasukan atau pengeluaran, lalu laporan tahun ini muncul di sini.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3 px-4 pb-2">
            <section className="rounded-2xl border border-line bg-[var(--chip2)] p-4" data-laporan-hero>
              <div className="text-[12.5px] font-semibold text-muted">Ditabung tahun ini</div>
              <div className={'mt-0.5 text-[28px] font-extrabold leading-tight tabular-nums ' + tone(rt.net)}>{signed(rt.net)}</div>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {rt.savingPct != null && (
                  <span className="rounded-full bg-[var(--chip)] px-2.5 py-1 text-[12px] font-bold text-brand-600">
                    Rasio tabungan {rt.savingPct}%
                  </span>
                )}
                <Delta change={rt.bandingKeluar} noun="Keluar" goodUp={false} />
                <Delta change={rt.bandingMasuk} noun="Masuk" />
              </div>
              <p className="m-0 mt-3 text-[12.5px] leading-snug text-muted">
                {rt.prevIncome > 0 || rt.prevExpense > 0
                  ? `Tahun lalu: masuk ${rupiah(rt.prevIncome)}, keluar ${rupiah(rt.prevExpense)}.`
                  : 'Belum ada catatan tahun lalu untuk pembanding.'}
              </p>
            </section>

            <div className="grid grid-cols-3 gap-2">
              <div className="min-w-0 rounded-2xl bg-[var(--ok-bg)] p-3">
                <div className="text-[12px] font-bold text-pos">Pemasukan</div>
                <b className="mt-0.5 block break-words text-[14px] leading-tight tabular-nums" title={rupiah(rt.income)}>{rupiah(rt.income)}</b>
              </div>
              <div className="min-w-0 rounded-2xl bg-[var(--alert-bg)] p-3">
                <div className="text-[12px] font-bold text-neg">Pengeluaran</div>
                <b className="mt-0.5 block break-words text-[14px] leading-tight tabular-nums" title={rupiah(rt.expense)}>{rupiah(rt.expense)}</b>
              </div>
              <div className="min-w-0 rounded-2xl bg-[var(--chip)] p-3">
                <div className="text-[12px] font-bold text-brand-600">Ditabung</div>
                <b className={'mt-0.5 block break-words text-[14px] leading-tight tabular-nums ' + tone(rt.net)} title={signed(rt.net)}>{signed(rt.net)}</b>
              </div>
            </div>

            <section className="rounded-2xl border border-line p-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="m-0 text-[16px] font-extrabold leading-tight">Arus tiap bulan</h3>
                <span className="flex gap-3 text-[11.5px] font-semibold text-muted">
                  <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-brand-500" aria-hidden="true" />Masuk</span>
                  <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-neg" aria-hidden="true" />Keluar</span>
                </span>
              </div>
              <FlowChart rows={rt.months} month="" colFmt={{ month: 'short' }}
                         onPick={(m) => { onMonth(m); setMode('bulan') }} />
              <p className="m-0 mt-2 text-[12px] text-muted">Ketuk satu bulan untuk membuka laporan bulanan.</p>
            </section>

            {rt.sorotan.length > 0 && (
              <section>
                <h3 className="m-0 px-1 text-[13px] font-extrabold uppercase tracking-[0.09em] text-muted">Sorotan</h3>
                <div className="mt-2 grid gap-2">
                  {rt.sorotan.map((s) => (
                    <div key={s.id} className="flex items-start gap-3 rounded-2xl border border-line p-3">
                      <span className={'grid h-9 w-9 shrink-0 place-items-center rounded-full ' + (TONE[s.tone] ?? TONE.info)}>
                        <Icon name={s.icon} size={18} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[14px] font-bold leading-snug">{s.title}</span>
                        <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{s.body}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="rounded-2xl border border-line p-4">
              <h3 className="m-0 text-[16px] font-extrabold leading-tight">
                {rt.kelompok.pakaiGrup ? 'Pengeluaran per grup' : 'Pengeluaran per kategori'}
              </h3>
              {rt.kelompok.rows.length > 0 ? (
                <>
                  <Donut slices={rt.kelompok.rows.map((row, i) => ({
                    key: row.key,
                    color: LINE_STYLES[i % LINE_STYLES.length].color,
                    value: row.total,
                  }))}
                         total={rt.kelompok.total} label="Total keluar"
                         ariaLabel={`Tahun ${rt.year}, pengeluaran per kelompok: `
                           + rt.kelompok.rows.map((row) => `${row.name} ${row.pct} persen`).join(', ')} />
                  <div className="mt-3 border-t border-line">
                    {rt.kelompok.rows.map((row, i) => (
                      <div key={row.key} className={'flex items-center gap-2.5 py-2.5 ' + (i > 0 ? 'border-t border-line' : '')}>
                        <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full"
                              style={{ background: LINE_STYLES[i % LINE_STYLES.length].color }} />
                        <span className="min-w-0 flex-1 truncate text-[14px] font-bold">{row.name}</span>
                        <span className="shrink-0 text-[12px] tabular-nums text-muted">{row.pct}%</span>
                        <b className="w-28 shrink-0 text-right text-[13.5px] tabular-nums max-[380px]:w-auto">{rupiah(row.total)}</b>
                      </div>
                    ))}
                  </div>
                </>
              ) : <p className="m-0 mt-2 text-[13px] text-muted">Belum ada pengeluaran.</p>}

              {rt.teratas.length > 0 && (
                <div className="mt-4 border-t border-line pt-3">
                  <div className="text-[12px] font-extrabold uppercase tracking-[0.09em] text-muted">Tiga kategori terbesar</div>
                  <ol className="m-0 mt-2 grid list-none gap-2 p-0">
                    {rt.teratas.map((x, i) => (
                      <li key={x.key} className="flex items-center gap-2.5 text-[13.5px]">
                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--chip)] text-[11.5px] font-extrabold text-brand-600">{i + 1}</span>
                        <span className="min-w-0 flex-1 truncate font-bold">{x.name}</span>
                        <ChangeChip change={x.change} k="pengeluaran" />
                        <b className="shrink-0 tabular-nums">{rupiah(x.total)}</b>
                        <span className="w-9 shrink-0 text-right text-[12px] tabular-nums text-muted">{x.pct}%</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-line p-4">
              <h3 className="m-0 text-[16px] font-extrabold leading-tight">Rincian kategori</h3>
              <div className="mt-3 text-[12px] font-extrabold uppercase tracking-[0.09em] text-muted">Pengeluaran</div>
              <div className="mt-1">
                <CategoryList rows={rt.katKeluar} kind="pengeluaran" />
              </div>
              {rt.katMasuk.length > 0 && (
                <>
                  <div className="mt-4 border-t border-line pt-3 text-[12px] font-extrabold uppercase tracking-[0.09em] text-muted">Pemasukan</div>
                  <div className="mt-1">
                    <CategoryList rows={rt.katMasuk} kind="pemasukan" />
                  </div>
                </>
              )}
            </section>
          </div>
        )
      )}

      {!tahun && (r.empty ? (
        <div className="px-4 pb-2">
          <div className="rounded-2xl border border-line bg-[var(--chip2)] px-4 py-8 text-center">
            <p className="m-0 text-[16px] font-extrabold">Belum ada catatan di {label(r.month)}</p>
            <p className="m-0 mt-1 text-[13px] leading-snug text-muted">
              Catat pemasukan atau pengeluaran, lalu laporan bulan ini muncul di sini.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 px-4 pb-2">
          <section className="rounded-2xl border border-line bg-[var(--chip2)] p-4" data-laporan-hero>
            <div className="text-[12.5px] font-semibold text-muted">Ditabung bulan ini</div>
            <div className={'mt-0.5 text-[28px] font-extrabold leading-tight tabular-nums ' + tone(r.net)}>{signed(r.net)}</div>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {r.savingPct != null && (
                <span className="rounded-full bg-[var(--chip)] px-2.5 py-1 text-[12px] font-bold text-brand-600">
                  Rasio tabungan {r.savingPct}%
                </span>
              )}
              <Delta change={r.bandingKeluar} noun="Keluar" goodUp={false} />
              <Delta change={r.bandingMasuk} noun="Masuk" />
            </div>
            <p className="m-0 mt-3 text-[12.5px] leading-snug text-muted">
              {adaPrev
                ? `Bulan lalu: masuk ${rupiah(r.prevIncome)}, keluar ${rupiah(r.prevExpense)}.`
                : 'Belum ada catatan bulan lalu untuk pembanding.'}
            </p>
          </section>

          <div className="grid grid-cols-3 gap-2">
            <div className="min-w-0 rounded-2xl bg-[var(--ok-bg)] p-3">
              <div className="text-[12px] font-bold text-pos">Pemasukan</div>
              <b className="mt-0.5 block break-words text-[14px] leading-tight tabular-nums" title={rupiah(r.income)}>{rupiah(r.income)}</b>
            </div>
            <div className="min-w-0 rounded-2xl bg-[var(--alert-bg)] p-3">
              <div className="text-[12px] font-bold text-neg">Pengeluaran</div>
              <b className="mt-0.5 block break-words text-[14px] leading-tight tabular-nums" title={rupiah(r.expense)}>{rupiah(r.expense)}</b>
            </div>
            <div className="min-w-0 rounded-2xl bg-[var(--chip)] p-3">
              <div className="text-[12px] font-bold text-brand-600">Ditabung</div>
              <b className={'mt-0.5 block break-words text-[14px] leading-tight tabular-nums ' + tone(r.net)} title={signed(r.net)}>{signed(r.net)}</b>
            </div>
          </div>

          {r.sorotan.length > 0 && (
            <section>
              <h3 className="m-0 px-1 text-[13px] font-extrabold uppercase tracking-[0.09em] text-muted">Sorotan</h3>
              <div className="mt-2 grid gap-2">
                {r.sorotan.map((s) => (
                  <div key={s.id} className="flex items-start gap-3 rounded-2xl border border-line p-3">
                    <span className={'grid h-9 w-9 shrink-0 place-items-center rounded-full ' + (TONE[s.tone] ?? TONE.info)}>
                      <Icon name={s.icon} size={18} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[14px] font-bold leading-snug">{s.title}</span>
                      <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{s.body}</span>
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-line p-4">
            <h3 className="m-0 text-[16px] font-extrabold leading-tight">{judulKelompok}</h3>
            {r.kelompok.rows.length > 0 ? (
              <>
                <Donut slices={r.kelompok.rows.map((row, i) => ({
                  key: row.key,
                  color: LINE_STYLES[i % LINE_STYLES.length].color,
                  value: row.total,
                }))}
                       total={r.kelompok.total} label="Total keluar"
                       ariaLabel={`${label(month)}, ${judulKelompok.toLowerCase()}: `
                         + r.kelompok.rows.map((row) => `${row.name} ${row.pct} persen`).join(', ')} />
                <div className="mt-3 border-t border-line">
                  {r.kelompok.rows.map((row, i) => (
                    <div key={row.key} className={'flex items-center gap-2.5 py-2.5 ' + (i > 0 ? 'border-t border-line' : '')}>
                      <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full"
                            style={{ background: LINE_STYLES[i % LINE_STYLES.length].color }} />
                      <span className="min-w-0 flex-1 truncate text-[14px] font-bold">{row.name}</span>
                      <span className="shrink-0 text-[12px] tabular-nums text-muted">{row.pct}%</span>
                      <b className="w-28 shrink-0 text-right text-[13.5px] tabular-nums max-[380px]:w-auto">{rupiah(row.total)}</b>
                    </div>
                  ))}
                </div>
              </>
            ) : <p className="m-0 mt-2 text-[13px] text-muted">Belum ada pengeluaran.</p>}

            {r.teratas.length > 0 && (
              <div className="mt-4 border-t border-line pt-3">
                <div className="text-[12px] font-extrabold uppercase tracking-[0.09em] text-muted">Tiga kategori terbesar</div>
                <ol className="m-0 mt-2 grid list-none gap-2 p-0">
                  {r.teratas.map((x, i) => (
                    <li key={x.key} className="flex items-center gap-2.5 text-[13.5px]">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--chip)] text-[11.5px] font-extrabold text-brand-600">{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate font-bold">{x.name}</span>
                      <ChangeChip change={x.change} k="pengeluaran" />
                      <b className="shrink-0 tabular-nums">{rupiah(x.total)}</b>
                      <span className="w-9 shrink-0 text-right text-[12px] tabular-nums text-muted">{x.pct}%</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-line p-4">
            <h3 className="m-0 text-[16px] font-extrabold leading-tight">Rincian kategori</h3>
            <div className="mt-3 text-[12px] font-extrabold uppercase tracking-[0.09em] text-muted">Pengeluaran</div>
            <div className="mt-1">
              <CategoryList rows={r.katKeluar} kind="pengeluaran" />
            </div>
            {r.katMasuk.length > 0 && (
              <>
                <div className="mt-4 border-t border-line pt-3 text-[12px] font-extrabold uppercase tracking-[0.09em] text-muted">Pemasukan</div>
                <div className="mt-1">
                  <CategoryList rows={r.katMasuk} kind="pemasukan" />
                </div>
              </>
            )}
          </section>
        </div>
      ))}

      <div className="mt-1 border-t border-line p-4">
        <div className="flex flex-wrap gap-2">
          <button type="button" className={pillBtn + ' min-w-[9.5rem] flex-1'} disabled={shareBusy || (tahun ? rt.empty : r.empty)} onClick={share}>
            <Icon name="image" size={18} />{shareBusy ? 'Menyiapkan...' : 'Bagikan gambar'}
          </button>
          {!tahun && (
            <button type="button" className={pillBtn2 + ' flex-1'} disabled={pdfBusy} onClick={() => onPdf(false)}>
              <Icon name="report" size={18} />{pdfBusy ? 'Membuat...' : 'PDF'}
            </button>
          )}
          <button type="button" className={pillBtn2 + ' flex-1'}
                  onClick={() => (tahun
                    ? onCsv(`${rt.year}-01-01`, `${rt.year + 1}-01-01`, `laporan-${rt.year}.csv`)
                    : onCsv(reportMonth))}>
            <Icon name="download" size={18} />CSV
          </button>
        </div>
        {!tahun && (
          <button type="button" disabled={pdfBusy} onClick={() => onPdf(true)}
                  className="mt-2 w-full cursor-pointer bg-transparent p-1 text-center text-[12.5px] font-bold text-brand-600 disabled:cursor-not-allowed disabled:opacity-60">
            Unduh semua transaksi (PDF)
          </button>
        )}
        <p className="m-0 mt-1 text-center text-[11.5px] text-muted">
          Tanpa transfer dan investasi. Kategori arsip tetap dihitung.
        </p>
      </div>
    </div>
  )
}
