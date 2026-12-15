import { useEffect, useMemo, useState } from 'react'
import TxRow from './TxRow'
import { BulkBar, BulkInfo, useBulkSelect } from './BulkSelect'
import { downloadCsv } from '../../lib/impor/csv'
import { CSV_HEADER, csvRows } from '../../lib/finance/riwayat'
import { toast } from '../../lib/view/toast'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import { dayLabel, groupByDay } from '../../lib/util/dates'
import { useVoice } from '../../lib/view/voice'
import { searchTxs } from '../../lib/finance/cariHasil'
import { rupiah } from '../../lib/util/format'
import { VoiceWave } from '../ui/VoiceWave'
import {
  RECENT_SHOWN, addRecent, buildVocab, complete, loadRecent, removeRecent, saveRecent, topPhrases,
} from '../../lib/finance/cari'

const DAY = 'mb-2 mt-5 px-3 text-[13px] font-bold text-muted'

/* Kartu tanpa border di atas kanvas, seperti widget Ringkasan: permukaan `--surface`, sudut 28. */
const SURF = 'mx-1 overflow-hidden rounded-card bg-[var(--surface)]'
/* Hairline antarbaris di dalam kartu, dimulai sesudah ikon. */
const SEP = 'relative [&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-12 [&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 [&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line'

/* Filter jenis. Kuncinya sama dengan `type` pada item hasil: `kind` transaksi
   ('pengeluaran' | 'pemasukan' | 'transfer') atau 'investasi' untuk trade. */
const FILTERS = [
  { key: 'semua', label: 'Semua' },
  { key: 'pengeluaran', label: 'Keluar' },
  { key: 'pemasukan', label: 'Masuk' },
  { key: 'transfer', label: 'Transfer' },
  { key: 'investasi', label: 'Investasi' },
]

/* Saran cadangan, dipakai hanya bila pengguna belum punya cukup data untuk
   dibuatkan saran sendiri (lihat `saran` di bawah). */
const SUGGESTIONS = ['mie ayam', 'gaji', 'BBCA', '50000', 'oktober']

const CHIP = 'min-h-11 cursor-pointer rounded-full px-[18px] text-sm font-semibold'

export default function SearchPanel({ txs, trades, investments, accName, kelompok = null, catName, catIcon = {}, invName, userId, initialQuery = '', onQueryChange, initialFilter = 'semua', onFilterChange, onOpen, onClose, categories = [], onBulkDelete, onBulkCategory, onDuplicate }) {
  /* `initialQuery` dipakai saat panel dibuka dari sebuah saran (mis. "Kopi
     Kenangan 5x tanpa kategori"), supaya pengguna langsung melihat baris yang
     dimaksud. Panel selalu di-mount ulang saat dibuka, jadi nilai awal ini
     tidak perlu disinkronkan lagi. */
  const [q, setQ] = useState(initialQuery)
  const [f, setF] = useState(initialFilter)
  const [recent, setRecent] = useState(() => loadRecent(userId))
  const [allRecent, setAllRecent] = useState(false)
  /* Menu titik tiga di atas hasil (Ekspor CSV, Pilih). */
  const [menu, setMenu] = useState(false)
  /* Kata kunci dan filter dilaporkan ke induk supaya bisa dipulihkan saat
     pengguna kembali dari layar ubah transaksi (panel ini di-mount ulang). */
  useEffect(() => { onQueryChange?.(q) }, [q]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onFilterChange?.(f) }, [f]) // eslint-disable-line react-hooks/exhaustive-deps
  const inv = useMemo(() => Object.fromEntries(investments.map((i) => [i.id, i])), [investments])

  /* Teks yang sering dipakai pengguna: bahan saran dan pelengkapan kata. */
  const corpus = useMemo(() => {
    const s = []
    for (const t of txs) {
      if (t.note) s.push(t.note)
      const c = catName[t.category_id]
      if (c) s.push(c)
    }
    return s
  }, [txs, catName])
  const saran = useMemo(() => { const t = topPhrases(corpus, 5); return t.length >= 3 ? t : SUGGESTIONS }, [corpus])
  const vocab = useMemo(
    () => buildVocab([...corpus, ...Object.values(accName), ...investments.map((i) => i.name)]),
    [corpus, accName, investments],
  )
  const lengkapi = useMemo(() => complete(vocab, q), [vocab, q])

  /* `list` = hasil; `similar` = true bila tidak ada yang persis cocok dan yang
     ditampilkan adalah yang mirip (toleransi salah ketik). */
  const results = useMemo(
    () => searchTxs(q, { txs, trades, inv, accName, catName, filter: f }),
    [q, f, txs, trades, inv, accName, catName],
  )

  const bulk = useBulkSelect(results?.list ?? [], { onBulkDelete, onBulkCategory, onDuplicate })
  /* CSV memuat SEMUA hasil, bukan hanya 100 baris yang ditampilkan. */
  const exportCsv = () => {
    downloadCsv('hasil-pencarian.csv', CSV_HEADER, csvRows(results.all, { cat: catName, wallet: accName, inv: invName }))
    toast.success(`${results.all.length} transaksi diekspor`, { id: 'csv', duration: 2500 })
  }

  /* Kata kunci disimpan ke "pencarian terakhir" hanya bila sudah berarti:
     ditekan Enter dan ada hasil, atau sebuah hasil dibuka, atau sebuah saran
     diketuk. Bukan di setiap ketukan huruf. */
  const commit = (text) => {
    const next = addRecent(recent, text)
    if (next === recent) return
    setRecent(next)
    saveRecent(userId, next)
  }
  const pick = (text) => { setQ(text); commit(text) }
  const drop = (text) => { const next = removeRecent(recent, text); setRecent(next); saveRecent(userId, next) }
  const clearRecent = () => { setRecent([]); setAllRecent(false); saveRecent(userId, []) }
  const submit = (e) => {
    e.preventDefault()
    e.currentTarget.querySelector('input')?.blur()
    if (results?.list.length) commit(q)
  }
  const open = (t) => { if (results?.list.length) commit(q); onOpen?.(t) }
  const voice = useVoice((t) => pick(t))

  const micBtn = voice.supported && (
    <button type="button" onClick={voice.toggle} aria-label={voice.on ? 'Berhenti mendengarkan' : 'Cari dengan suara'} aria-pressed={voice.on}
            className={'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full ' + (voice.on ? 'bg-brand-500 text-white' : 'bg-brand-100 text-brand-600')}>
      <Icon name="mic" size={22} />
    </button>
  )

  const idle = q.trim() === ''
  const shown = allRecent ? recent : recent.slice(0, RECENT_SHOWN)

  const stats = results
    ? [results.keluar > 0 && ['Keluar', results.keluar], results.masuk > 0 && ['Masuk', results.masuk]].filter(Boolean)
    : []
  const countText = results ? (results.list.length === 100 ? '100 hasil teratas' : `${results.list.length} hasil`) : ''

  useEffect(() => {
    if (!menu) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setMenu(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menu])

  return (
    <div className="pb-6">
      {/* Kolom cari di atas, seperti mode pencarian One UI: panah kembali di kiri,
          lalu satu pil putih berisi ikon cari, kata kunci, dan mikrofon. Menempel di
          atas saat daftar digulir. Jarak aman atas dipegang di sini karena OneHeader
          tidak dipakai. */}
      <div className="sticky top-0 z-20 -mx-3 bg-[var(--base)] px-2 pt-[env(safe-area-inset-top)]">
        <form role="search" onSubmit={submit} className="flex h-[68px] items-center gap-1">
          <button type="button" onClick={onClose} aria-label="Kembali"
                  className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-ink">
            <Icon name="chevron-left" size={22} />
          </button>
          <div className={'flex h-[52px] min-w-0 flex-1 items-center gap-2.5 rounded-full bg-[var(--surface)] ' + (voice.on ? 'p-0.5' : 'pl-4 pr-1')}>
            {!voice.on && <span className="shrink-0 text-muted"><Icon name="search" size={20} /></span>}
            {/* Input tetap terpasang (hanya disembunyikan) selama merekam: kalau dilepas lalu dipasang lagi,
                autoFocus memunculkan keyboard begitu rekaman selesai. */}
            <input value={q} onChange={(e) => setQ(e.target.value)} type="text" autoFocus={!initialQuery}
                   inputMode="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false}
                   aria-label="Cari transaksi dan investasi" placeholder="Cari transaksi" hidden={voice.on}
                   className="min-w-0 flex-1 bg-transparent text-base font-semibold text-ink outline-none placeholder:text-muted" />
            {voice.on ? (
              <div className="voice-shell h-12 min-w-0 flex-1 rounded-full">
                <div className="flex h-full items-center rounded-full bg-white pr-1">
                  <VoiceWave voice={voice} />
                  {micBtn}
                </div>
              </div>
            ) : (
              <>
                {q !== '' && (
                  <button type="button" onClick={() => setQ('')} aria-label="Hapus kata kunci"
                          className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted">
                    <Icon name="x" size={18} />
                  </button>
                )}
                {micBtn}
              </>
            )}
          </div>
        </form>
      </div>

      {/* Filter jenis: satu bilah pil putih, pilihan aktif bertint aksen. Lima pilihan
          dibagi rata selebar layar dan TIDAK bisa digeser horizontal. */}
      <div role="group" aria-label="Jenis transaksi" className="mx-1 mt-2 grid h-[52px] grid-cols-5 gap-0.5 rounded-full bg-[var(--surface)] p-1">
        {FILTERS.map((x) => {
          const on = f === x.key
          return (
            <button key={x.key} type="button" aria-pressed={on} onClick={() => setF(x.key)}
                    className={'min-w-0 cursor-pointer rounded-full text-[11px] min-[380px]:text-[12.5px] '
                      + (on ? 'bg-brand-100 font-extrabold text-brand-600' : 'font-bold text-muted')}>
              {x.label}
            </button>
          )
        })}
      </div>

      {/* Pelengkap kata: mengetuk mengganti kata yang sedang diketik. */}
      {!idle && lengkapi.length > 0 && (
        <div className="mx-1 mt-3 flex flex-wrap gap-2">
          {lengkapi.map((s) => (
            <button key={s} type="button" onClick={() => pick(s)} className={CHIP + ' bg-brand-100 text-brand-600'}>{s}</button>
          ))}
        </div>
      )}

      {/* Ringkasan hasil: total besar di kiri, menu titik tiga (Ekspor CSV, Pilih) di kanan.
          Saat mode pilih menyala, titik tiga diganti tombol Selesai yang selalu terlihat. */}
      {results && results.list.length > 0 && (
        <div className="mt-4 flex items-start justify-between gap-2 pl-3">
          <div role="status" className="min-w-0">
            <div className="text-[13px] font-semibold text-muted">
              {results.similar
                ? `Tidak ada yang persis “${q.trim()}” · ${countText} yang mirip`
                : `${stats.length === 1 ? `Total ${stats[0][0].toLowerCase()} · ` : ''}${countText}`}
            </div>
            {stats.length > 0 && (
              <div className="mt-0.5 flex flex-wrap items-baseline gap-x-4">
                {stats.map(([label, v]) => (
                  <div key={label}>
                    {stats.length > 1 && <span className="mr-1.5 text-[13px] font-semibold text-muted">{label}</span>}
                    <span className={'font-extrabold tracking-tight ' + (stats.length > 1 ? 'text-xl' : 'text-[28px]')}>{rupiah(v)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          {bulk.selecting ? (
            <button type="button" onClick={bulk.toggleMode}
                    className="min-h-11 shrink-0 cursor-pointer rounded-full bg-[var(--surface)] px-5 text-sm font-bold text-brand-600">
              Selesai
            </button>
          ) : (
            <div className="relative shrink-0">
              <button type="button" aria-label="Opsi hasil" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((v) => !v)}
                      className="grid h-11 w-11 cursor-pointer place-items-center rounded-full bg-[var(--surface)] text-ink">
                <Icon name="more" size={20} />
              </button>
              {menu && (
                <>
                  <button type="button" aria-label="Tutup menu" tabIndex={-1} onClick={() => setMenu(false)}
                          className="fixed inset-0 z-30 cursor-default" />
                  <div role="menu" className="absolute right-0 top-12 z-40 w-44 overflow-hidden rounded-box bg-[var(--surface)] py-1 shadow-[var(--shadow)] ring-1 ring-line">
                    <button type="button" role="menuitem" onClick={() => { setMenu(false); exportCsv() }}
                            className="flex min-h-11 w-full cursor-pointer items-center px-4 text-left text-sm font-semibold text-ink">
                      Ekspor CSV
                    </button>
                    <button type="button" role="menuitem" onClick={() => { setMenu(false); bulk.toggleMode() }}
                            className="flex min-h-11 w-full cursor-pointer items-center px-4 text-left text-sm font-semibold text-ink">
                      Pilih
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
      {results && results.list.length > 0 && bulk.selecting && <div className="mt-3"><BulkInfo bulk={bulk} /></div>}

      {idle && (
        <>
          {recent.length > 0 && (
            <>
              <div className="mb-2 mt-5 flex items-center justify-between px-3">
                <span className="text-[13px] font-bold text-muted">Pencarian terakhir</span>
                <button type="button" onClick={clearRecent}
                        className="-my-3 -mr-2 min-h-11 cursor-pointer px-2 text-[13px] font-bold text-brand-600">Hapus semua</button>
              </div>
              <div className={SURF}>
                {shown.map((r) => (
                  <div key={r} className={SEP + ' flex min-h-14 items-center gap-3 pl-4 pr-1'}>
                    <span className="shrink-0 text-muted"><Icon name="clock" size={20} /></span>
                    <button type="button" onClick={() => pick(r)}
                            className="min-h-14 min-w-0 flex-1 cursor-pointer truncate text-left text-[15px] font-semibold text-ink">{r}</button>
                    <button type="button" onClick={() => drop(r)} aria-label={`Hapus “${r}” dari pencarian terakhir`}
                            className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center text-muted">
                      <Icon name="x" size={16} />
                    </button>
                  </div>
                ))}
              </div>
              {!allRecent && recent.length > RECENT_SHOWN && (
                <button type="button" onClick={() => setAllRecent(true)} aria-label="Tampilkan semua pencarian terakhir"
                        className="mx-1 mt-1 min-h-11 w-full cursor-pointer text-center text-[13px] font-bold text-brand-600">
                  Tampilkan semua ({recent.length})
                </button>
              )}
            </>
          )}

          <div className={DAY}>Saran</div>
          <div className="mx-1 flex flex-wrap gap-2">
            {saran.map((kata) => (
              <button key={kata} type="button" onClick={() => pick(kata)} className={CHIP + ' bg-[var(--surface)] text-ink'}>{kata}</button>
            ))}
          </div>
          <p className="mb-0 mt-6 px-3 text-xs leading-relaxed text-muted">
            Mencari di keterangan, kategori, wallet, nominal, dan catatan investasi.
          </p>
        </>
      )}

      {results && results.list.length === 0 && (
        <div className={SURF + ' mt-5 px-4 py-8 text-center'}>
          <IconTile icon="search" tint="accent" size={52} className="mx-auto" />
          <p className="mb-0 mt-3 text-[15px] font-bold">Tidak ada hasil untuk “{q}”</p>
          <p className="mb-0 mt-1 text-xs text-muted">Coba kata lain, atau cari nominal seperti 50000.</p>
        </div>
      )}

      {results && groupByDay(results.list).map((g) => (
        <div key={g.date}>
          <div className={DAY}>{dayLabel(g.date)}</div>
          <div className={SURF}>
            {g.rows.map((x) => (
              <TxRow card round mark={q} key={x.type + x.id} x={x} accName={accName} kelompok={kelompok} catName={catName} catIcon={catIcon} invName={invName} onOpen={open} select={bulk.rowSelect(x)} />
            ))}
          </div>
        </div>
      ))}
      <BulkBar bulk={bulk} categories={categories} className="bottom-[calc(1rem+env(safe-area-inset-bottom))]" />
    </div>
  )
}
