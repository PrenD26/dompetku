import { useMemo, useRef, useState } from 'react'
import { rupiah } from '../../lib/util/format'
import { pillBtn, pillBtn2 } from '../../lib/view/ui'
import { toast } from '../../lib/view/toast'
import { useViewLayer } from '../../lib/view/history'
import { awalMinggu, geserBulan, geserMinggu, laporanBulanan, laporanMingguan, laporanTahunan } from '../../lib/finance/laporan'
import { bagikanLaporan } from '../../lib/view/rekapGambar'
import { LINE_REST, LINE_STYLES } from '../budget/CategoryLines'
import Icon from '../ui/Icon'
import SegTabs from '../ui/SegTabs'
import { Sheet } from '../ui/PanelParts'
import ChangeChip from './ChangeChip'
import FlowChart from './FlowChart'
import { label, signed, tone } from './format'

/* Halaman Laporan (panel layar penuh). Kartunya sengaja satu lapis: jangan bungkus isinya dengan kartu
   atau area gulir lagi, karena panel `Modal full` sudah menjadi satu-satunya scroller. */
const TONE = {
  good: 'bg-[var(--ok-bg)] text-pos',
  warn: 'bg-[var(--warn-bg)] text-[var(--amber)]',
  info: 'bg-[var(--chip)] text-brand-600',
}
const CARD = 'rounded-card border border-line bg-white px-5'
const TITLE = 'm-0 text-[13px] font-bold text-muted'
const ARROW = 'grid h-11 w-11 cursor-pointer place-items-center rounded-full text-brand-600 disabled:cursor-not-allowed disabled:opacity-35'
const RINGKAS = 3

const warna = (i) => (LINE_STYLES[i] ?? LINE_REST).color

function Banding({ change, prev, goodUp }) {
  if (!change) return <div className="mt-1 text-[12px] font-bold text-muted">Belum ada pembanding</div>
  if (change.type === 'same') return <div className="mt-1 text-[12px] font-bold text-muted">Sama dengan {prev}</div>
  const up = change.type === 'up'
  return (
    <div className={'mt-1 text-[12px] font-bold ' + (up === goodUp ? 'text-pos' : 'text-neg')}>
      {up ? 'Naik' : 'Turun'} {change.pct}% dari {prev}
    </div>
  )
}

/* Satu daftar pengeluaran: batang porsi + baris (nama, persen, perubahan, nominal). */
function Porsi({ rows, semua, onSemua, ariaLabel }) {
  const tampil = semua ? rows : rows.slice(0, RINGKAS)
  return (
    <div className={CARD + ' pt-5 ' + (rows.length > tampil.length || rows.length === 0 ? 'pb-2' : 'pb-1')}>
      {rows.length === 0 ? <p className="m-0 pb-3 text-[13px] text-muted">Belum ada pengeluaran.</p> : (
        <>
          <div role="img" aria-label={ariaLabel} className="flex h-3.5 gap-[2px] overflow-hidden rounded-full">
            {rows.map((x, i) => <span key={x.key} style={{ flex: `${x.total} 1 0%`, background: warna(i) }} />)}
          </div>
          <div className="mt-2">
            {tampil.map((x, i) => (
              <div key={x.key} className={'flex items-center gap-3 py-3 ' + (i > 0 ? 'border-t border-line' : '')}>
                <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: warna(i) }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-bold">{x.name}</span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-[12px] text-muted">
                    <span className="tabular-nums">{x.pct}%</span>
                    <ChangeChip change={x.change} k="pengeluaran" />
                  </span>
                </span>
                <b className="shrink-0 text-[14px] tabular-nums">{rupiah(x.total)}</b>
              </div>
            ))}
          </div>
          {rows.length > tampil.length && (
            <button type="button" onClick={onSemua}
                    className="h-12 w-full cursor-pointer border-t border-line text-[14px] font-bold text-brand-600">
              Lihat semua ({rows.length})
            </button>
          )}
        </>
      )}
    </div>
  )
}

const labelMinggu = (w) => {
  const [y, m, d] = w.split('-').map(Number)
  const a = new Date(y, m - 1, d)
  const b = new Date(y, m - 1, d + 6)
  const beda = a.getFullYear() !== b.getFullYear()
  const f = (x, yr) => x.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', ...(yr ? { year: 'numeric' } : {}) })
  return `${f(a, beda)} – ${f(b, true)}`
}

function Pilihan({ title, sub, onClick, disabled = false }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick}
            className="block w-full cursor-pointer border-t border-line py-3.5 text-left first:border-t-0 disabled:cursor-not-allowed disabled:opacity-50">
      <span className="block text-[15px] font-bold">{title}</span>
      <span className="mt-0.5 block text-[12.5px] text-muted">{sub}</span>
    </button>
  )
}

export default function LaporanBulanan({
  month, current, today = new Date().toLocaleDateString('en-CA'), onMonth, onClose,
  txs, trades, categories, grupGroups, grupMap,
  budgets, spent, goals, goalEntries, paydayDay,
  onPdf, onCsv, pdfBusy = false,
}) {
  const [shareBusy, setShareBusy] = useState(false)
  const [mode, setMode] = useState('bulan')
  const [year, setYear] = useState(Number(month.slice(0, 4)))
  const [week, setWeek] = useState(() => awalMinggu(today))
  const [per, setPer] = useState('kategori')
  const [semua, setSemua] = useState(false)
  const [unduh, setUnduh] = useState(false)
  const unduhExit = useRef(null)
  /* Tombol back menutup lembar Unduh dulu, baru halaman Laporan. */
  useViewLayer(unduh, () => (unduhExit.current ? unduhExit.current() : setUnduh(false)), 'sheet')
  const nowYear = Number(current.slice(0, 4))
  const nowWeek = awalMinggu(today)
  const r = useMemo(() => laporanBulanan({
    txs, trades, categories, grupGroups, grupMap,
    budgets, spent, goals, goalEntries, month, paydayDay,
  }), [txs, trades, categories, grupGroups, grupMap, budgets, spent, goals, goalEntries, month, paydayDay])
  const rt = useMemo(() => laporanTahunan({
    txs, trades, categories, grupGroups, grupMap, year,
  }), [txs, trades, categories, grupGroups, grupMap, year])
  const rw = useMemo(() => laporanMingguan({
    txs, trades, categories, grupGroups, grupMap, week,
  }), [txs, trades, categories, grupGroups, grupMap, week])
  const tahun = mode === 'tahun'
  const minggu = mode === 'minggu'
  const d = tahun ? rt : minggu ? rw : r
  const periode = tahun ? `Tahun ${rt.year}` : minggu ? labelMinggu(rw.week) : label(r.month)
  const satuan = tahun ? 'tahun ini' : minggu ? 'minggu ini' : 'bulan ini'
  const prev = tahun ? String(rt.prevYear) : minggu ? 'minggu lalu' : label(r.prevMonth, { month: 'short' })
  const perGrup = per === 'grup' && d.kelompok.pakaiGrup
  const rows = perGrup ? d.kelompok.rows : d.katKeluar
  const csv = () => (tahun
    ? onCsv(`${rt.year}-01-01`, `${rt.year + 1}-01-01`, `laporan-${rt.year}.csv`)
    : minggu ? onCsv(rw.week, rw.end, `laporan-minggu-${rw.week}.csv`)
    : onCsv(month))
  const unduhLalu = (close, fn) => close(() => { setUnduh(false); fn() })

  const share = async () => {
    setShareBusy(true)
    try {
      const banding = d.bandingKeluar
      const arah = banding?.type === 'up' ? `naik ${banding.pct}%`
        : banding?.type === 'down' ? `turun ${banding.pct}%` : banding ? 'sama' : ''
      await bagikanLaporan({
        period: tahun ? `Tahun ${rt.year}` : minggu ? labelMinggu(rw.week) : label(r.month),
        name: tahun ? `laporan-${rt.year}.png` : minggu ? `laporan-minggu-${rw.week}.png` : `laporan-${r.month.slice(0, 7)}.png`,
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

  return (
    <div className="mx-auto flex min-h-full w-full max-w-xl flex-col">
      <header className="sticky top-0 z-20 flex items-center gap-1 bg-[var(--base)] px-3 pb-2 pt-[calc(var(--safe-area-inset-top,env(safe-area-inset-top,0px))+0.75rem)]">
        <button type="button" onClick={onClose} aria-label="Kembali" className="grid h-11 w-11 cursor-pointer place-items-center rounded-full">
          <Icon name="chevron-left" size={22} />
        </button>
        <h1 className="m-0 text-[24px] font-extrabold">Laporan</h1>
      </header>

      <div className="px-4">
        <SegTabs role="tablist" label="Jangka laporan" value={mode}
                 onChange={(k) => {
                   if (k === 'tahun') setYear(Number(month.slice(0, 4)))
                   if (k === 'minggu') setWeek(nowWeek)
                   setSemua(false); setMode(k)
                 }}
                 items={[{ key: 'bulan', label: 'Bulanan' }, { key: 'minggu', label: 'Mingguan' }, { key: 'tahun', label: 'Tahunan' }]} />

        <div className="mt-4 flex items-center justify-center gap-1">
          <button type="button" className={ARROW} aria-label={tahun ? 'Tahun sebelumnya' : minggu ? 'Minggu sebelumnya' : 'Bulan sebelumnya'}
                  onClick={() => (tahun ? setYear(rt.year - 1) : minggu ? setWeek(geserMinggu(week, -1)) : onMonth(geserBulan(month, -1)))}>
            <Icon name="chevron-left" size={20} />
          </button>
          <div className="w-44 truncate text-center text-[15px] font-bold">{periode}</div>
          <button type="button" className={ARROW} aria-label={tahun ? 'Tahun berikutnya' : minggu ? 'Minggu berikutnya' : 'Bulan berikutnya'}
                  disabled={tahun ? rt.year >= nowYear : minggu ? week >= nowWeek : month >= current}
                  onClick={() => (tahun ? setYear(rt.year + 1) : minggu ? setWeek(geserMinggu(week, 1)) : onMonth(geserBulan(month, 1)))}>
            <Icon name="chevron-right" size={20} />
          </button>
        </div>

        {d.empty ? (
          <div className="px-4 py-10 text-center">
            <p className="m-0 text-[16px] font-extrabold">Belum ada catatan di {tahun ? `tahun ${rt.year}` : periode}</p>
            <p className="m-0 mt-1 text-[13px] leading-snug text-muted">
              Catat pemasukan atau pengeluaran, lalu laporannya muncul di sini.
            </p>
          </div>
        ) : (
          <>
            <div className="mt-1 text-center" data-laporan-hero>
              <div className="text-[13px] font-semibold text-muted">Ditabung {satuan}</div>
              <div className={'break-words text-[36px] font-extrabold leading-tight tabular-nums ' + tone(d.net)}>{signed(d.net)}</div>
              {d.savingPct != null && <div className="text-[13px] font-semibold text-muted">{d.savingPct}% dari pemasukan</div>}
            </div>

            <div className={CARD + ' mt-5 grid grid-cols-2 gap-4 py-4'}>
              {[['Masuk', d.income, d.bandingMasuk, true], ['Keluar', d.expense, d.bandingKeluar, false]].map(([text, total, change, goodUp]) => (
                <div key={text} className="min-w-0">
                  <div className="text-[13px] font-semibold text-muted">{text}</div>
                  <div className="mt-0.5 break-words text-[17px] font-extrabold leading-tight tabular-nums">{rupiah(total)}</div>
                  <Banding change={change} prev={prev} goodUp={goodUp} />
                </div>
              ))}
            </div>

            {tahun && (
              <section>
                <h2 className={TITLE + ' mb-2 mt-6 px-5'}>Arus tiap bulan</h2>
                <div className={CARD + ' !px-4 pb-4 pt-2'}>
                  <FlowChart rows={rt.months} month="" colFmt={{ month: 'short' }}
                             onPick={(m) => { onMonth(m); setSemua(false); setMode('bulan') }} />
                  <p className="m-0 mt-2 text-[12px] text-muted">Biru masuk, merah keluar. Ketuk bulan untuk rinciannya.</p>
                </div>
              </section>
            )}

            {d.sorotan.length > 0 && (
              <section>
                <h2 className={TITLE + ' mb-2 mt-6 px-5'}>Sorotan</h2>
                <div className={CARD + ' py-1'}>
                  {d.sorotan.map((s, i) => (
                    <div key={s.id} className={'flex items-start gap-3 py-3 ' + (i > 0 ? 'border-t border-line' : '')}>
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

            <section>
              <div className="mb-2 mt-6 flex min-h-9 items-center justify-between gap-2 px-5">
                <h2 className={TITLE}>Ke mana uangnya</h2>
                {d.kelompok.pakaiGrup && (
                  <div className="flex gap-1">
                    {[['kategori', 'Kategori'], ['grup', 'Grup']].map(([k, text]) => (
                      <button key={k} type="button" aria-pressed={per === k} onClick={() => { setPer(k); setSemua(false) }}
                              className={'h-9 cursor-pointer rounded-full px-3.5 text-[12.5px] font-bold '
                                + (per === k ? 'bg-[var(--chip)] text-brand-600' : 'text-muted')}>
                        {text}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <Porsi rows={rows} semua={!tahun || semua} onSemua={() => setSemua(true)}
                     ariaLabel={`${periode}, porsi pengeluaran: ` + rows.map((x) => `${x.name} ${x.pct} persen`).join(', ')} />
            </section>

            {d.katMasuk.length > 0 && (
              <section>
                <h2 className={TITLE + ' mb-2 mt-6 px-5'}>Dari mana masuknya</h2>
                <div className={CARD + ' py-1'}>
                  {d.katMasuk.map((x, i) => (
                    <div key={x.key} className={'flex items-center gap-3 py-3 ' + (i > 0 ? 'border-t border-line' : '')}>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-bold">{x.name}</span>
                        <span className="mt-0.5 flex items-center gap-1.5 text-[12px] text-muted">
                          <span className="tabular-nums">{x.pct}%</span>
                          <ChangeChip change={x.change} k="pemasukan" />
                        </span>
                      </span>
                      <b className="shrink-0 text-[14px] tabular-nums">{rupiah(x.total)}</b>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        <p className="mx-4 mb-0 mt-3 text-center text-[11.5px] text-muted">
          Tanpa transfer dan investasi. Kategori arsip tetap dihitung.
        </p>
      </div>

      <div className="sticky bottom-0 z-20 mt-auto flex gap-2 bg-[var(--base)] px-4 pt-3 pb-[calc(var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px))+1rem)]">
        <button type="button" className={pillBtn + ' flex-1'} disabled={shareBusy || d.empty} onClick={share}>
          <Icon name="image" size={18} />{shareBusy ? 'Menyiapkan...' : 'Bagikan gambar'}
        </button>
        <button type="button" className={pillBtn2 + ' flex-1'} aria-haspopup="dialog" disabled={pdfBusy} onClick={() => setUnduh(true)}>
          <Icon name="download" size={18} />{pdfBusy ? 'Membuat...' : 'Unduh'}
        </button>
      </div>

      {unduh && (
        <Sheet float above title="Unduh laporan" exitRef={unduhExit} onClose={() => setUnduh(false)}>
          {(close) => (
            <div>
              <p className="m-0 text-[13px] text-muted">{periode}</p>
              {mode === 'bulan' && (
                <Pilihan title="PDF bulan ini" sub="Laporan bulan yang dipilih" onClick={() => unduhLalu(close, () => onPdf(false))} />
              )}
              {minggu && (
                <Pilihan title="PDF minggu ini" sub="Laporan minggu yang dipilih"
                         onClick={() => unduhLalu(close, () => onPdf(false, { week: rw.week, end: rw.end, label: `Minggu ${periode}` }))} />
              )}
              <Pilihan title={tahun ? 'CSV tahun ini' : minggu ? 'CSV minggu ini' : 'CSV bulan ini'} sub="Untuk dibuka di Excel atau Sheets"
                       onClick={() => unduhLalu(close, csv)} />
              {mode === 'bulan' && (
                <Pilihan title="PDF semua transaksi" sub="Seluruh riwayat, bukan hanya bulan ini" onClick={() => unduhLalu(close, () => onPdf(true))} />
              )}
            </div>
          )}
        </Sheet>
      )}
    </div>
  )
}
