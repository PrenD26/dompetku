import { useEffect, useMemo, useState } from 'react'
import TxRow from './TxRow'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import { KCARD } from '../layout/KelolaHead'
import { dayLabel, groupByDay } from '../../lib/util/dates'
import { useVoice } from '../../lib/view/voice'
import { parseDateQuery } from '../../lib/finance/cariTanggal'
import { parseAmountRange } from '../../lib/finance/cariNominal'
import { rupiah } from '../../lib/util/format'
import { VoiceWave } from '../ui/VoiceWave'
import { TYPE_LABEL } from '../../lib/finance/investasi'
import {
  RECENT_SHOWN, addRecent, buildVocab, complete, loadRecent, norm, removeRecent, saveRecent,
  similarWord, topPhrases, words,
} from '../../lib/finance/cari'

const MONTHS = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember']

const DAY = 'mb-2 mt-5 px-2 text-[13px] font-bold text-muted'

/* Filter jenis. Kuncinya sama dengan `type` pada item hasil: `kind` transaksi
   ('pengeluaran' | 'pemasukan' | 'transfer') atau 'investasi' untuk trade. */
const FILTERS = [
  { key: 'semua', label: 'Semua' },
  { key: 'pengeluaran', label: 'Keluar' },
  { key: 'pemasukan', label: 'Masuk' },
  { key: 'investasi', label: 'Investasi' },
]

/* Saran cadangan, dipakai hanya bila pengguna belum punya cukup data untuk
   dibuatkan saran sendiri (lihat `saran` di bawah). */
const SUGGESTIONS = ['mie ayam', 'gaji', 'BBCA', '50000', 'oktober']

const CHIP = 'min-h-11 cursor-pointer rounded-full px-4 text-sm font-bold'

export default function SearchPanel({ txs, trades, investments, accName, catName, catIcon = {}, invName, userId, initialQuery = '', onQueryChange, initialFilter = 'semua', onFilterChange, onOpen, onClose }) {
  /* `initialQuery` dipakai saat panel dibuka dari sebuah saran (mis. "Kopi
     Kenangan 5x tanpa kategori"), supaya pengguna langsung melihat baris yang
     dimaksud. Panel selalu di-mount ulang saat dibuka, jadi nilai awal ini
     tidak perlu disinkronkan lagi. */
  const [q, setQ] = useState(initialQuery)
  const [f, setF] = useState(initialFilter)
  const [recent, setRecent] = useState(() => loadRecent(userId))
  const [allRecent, setAllRecent] = useState(false)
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
  const results = useMemo(() => {
    /* Frasa tanggal ("tanggal 12", "kemarin", "bulan lalu") dibaca ARTINYA dan menyaring tanggal
       transaksi; kata sisanya dicocokkan seperti biasa. */
    const dated = parseDateQuery(q, new Date().toLocaleDateString('en-CA'))
    const { test } = dated
    /* Batas nominal ("di atas 1 juta", "kurang dari 50 ribu") juga dibaca artinya. */
    const { tokens, test: inRange } = parseAmountRange(dated.tokens)
    if (!tokens.length && !test && !inRange) return null
    const items = [...txs.map((t) => ({ ...t, type: t.kind })), ...trades.map((t) => ({ ...t, type: 'investasi' }))]
    const hay = (x) => {
      const [y, m] = x.occurred_on.split('-')
      const parts = [x.occurred_on, MONTHS[Number(m) - 1], y, String(Number(x.amount)),
        new Intl.NumberFormat('id-ID').format(Number(x.amount)), accName[x.account_id], accName[x.to_account_id], x.kind]
      if (x.type === 'investasi') {
        const i = inv[x.investment_id]
        parts.push('investasi', i?.name, i?.venue, i?.provider, TYPE_LABEL[i?.type])
      } else parts.push(x.note, catName[x.category_id])
      return norm(parts.join(' '))
    }
    const byDate = (a, b) => b.occurred_on.localeCompare(a.occurred_on) || String(b.created_at).localeCompare(String(a.created_at))
    const pool = items.filter((x) => (f === 'semua' || x.type === f) && (!test || test(x.occurred_on)) && (!inRange || inRange(Number(x.amount)))).map((x) => [x, hay(x)])
    /* Total dihitung dari SEMUA yang cocok (bukan hanya 100 yang ditampilkan). Transfer dan investasi
       bukan pemasukan/pengeluaran, jadi tidak ikut. */
    const sum = (rows) => {
      let masuk = 0
      let keluar = 0
      for (const x of rows) {
        if (x.type === 'pemasukan') masuk += Number(x.amount)
        else if (x.type === 'pengeluaran') keluar += Number(x.amount)
      }
      return { masuk, keluar }
    }
    const exact = pool.filter(([, h]) => tokens.every((t) => h.includes(t))).map(([x]) => x)
    if (exact.length) return { list: exact.sort(byDate).slice(0, 100), similar: false, ...sum(exact) }
    const mirip = pool.filter(([, h]) => { const ws = words(h); return tokens.every((t) => h.includes(t) || similarWord(t, ws)) }).map(([x]) => x)
    return { list: mirip.sort(byDate).slice(0, 100), similar: mirip.length > 0, ...sum(mirip) }
  }, [q, f, txs, trades, inv, accName, catName])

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
            className={'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full ' + (voice.on ? 'bg-brand-500 text-white' : 'text-ink')}>
      <Icon name="mic" size={22} />
    </button>
  )

  const idle = q.trim() === ''
  const shown = allRecent ? recent : recent.slice(0, RECENT_SHOWN)

  return (
    <div className="pb-6">
      {/* Kolom cari di atas, seperti mode pencarian One UI: panah kembali di
          kiri, mikrofon di kanan. Menempel di atas saat daftar digulir. Jarak
          aman atas dipegang di sini karena OneHeader tidak dipakai. */}
      <div className="sticky top-0 z-20 -mx-3 bg-[var(--base)] px-2 pt-[env(safe-area-inset-top)]">
        <form role="search" onSubmit={submit} className="flex h-16 items-center gap-1">
          <button type="button" onClick={onClose} aria-label="Kembali"
                  className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-ink">
            <Icon name="chevron-left" size={22} />
          </button>
          {/* Input tetap terpasang (hanya disembunyikan) selama merekam: kalau dilepas lalu dipasang lagi,
              autoFocus memunculkan keyboard begitu rekaman selesai. */}
          <input value={q} onChange={(e) => setQ(e.target.value)} type="text" autoFocus={!initialQuery}
                 inputMode="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false}
                 aria-label="Cari transaksi dan investasi" placeholder="Cari transaksi" hidden={voice.on}
                 className="min-w-0 flex-1 bg-transparent text-[19px] text-ink outline-none placeholder:text-muted" />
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
        </form>
      </div>

      {/* Filter jenis: chip pil terisi (bukan tab bergaris). Empat chip dibagi
          rata selebar layar dan TIDAK bisa digeser horizontal. */}
      <div role="group" aria-label="Jenis transaksi" className="mt-1 grid grid-cols-4 gap-2">
        {FILTERS.map((x) => {
          const on = f === x.key
          return (
            <button key={x.key} type="button" aria-pressed={on} onClick={() => setF(x.key)}
                    className={'min-h-11 min-w-0 cursor-pointer rounded-full px-1 text-sm font-bold '
                      + (on ? 'bg-brand-500 text-white' : 'border border-line bg-white text-ink')}>
              {x.label}
            </button>
          )
        })}
      </div>

      {/* Pelengkap kata: mengetuk mengganti kata yang sedang diketik. */}
      {!idle && lengkapi.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {lengkapi.map((s) => (
            <button key={s} type="button" onClick={() => pick(s)} className={CHIP + ' bg-brand-100 text-brand-600'}>{s}</button>
          ))}
        </div>
      )}

      {results && (
        <p role="status" className="m-0 mt-3 px-2 text-sm text-muted">
          {results.similar
            ? `Tidak ada yang persis “${q.trim()}”. ${results.list.length === 100 ? '100 hasil teratas' : `${results.list.length} hasil`} yang mirip`
            : `${results.list.length === 100 ? '100 hasil teratas' : `${results.list.length} hasil`} untuk “${q.trim()}”`}
        </p>
      )}

      {results && results.list.length > 0 && (results.masuk > 0 || results.keluar > 0) && (
        <p className="m-0 mt-1 px-2 text-sm font-semibold text-ink">
          {[results.keluar > 0 && `Keluar ${rupiah(results.keluar)}`, results.masuk > 0 && `Masuk ${rupiah(results.masuk)}`].filter(Boolean).join(' · ')}
        </p>
      )}

      {idle && (
        <>
          {recent.length > 0 && (
            <>
              <div className="mb-2 mt-5 flex items-center justify-between px-2">
                <span className="text-[13px] font-bold text-muted">Pencarian terakhir</span>
                <button type="button" onClick={clearRecent}
                        className="-my-3 min-h-11 cursor-pointer px-2 text-[13px] font-bold text-brand-600">Hapus semua</button>
              </div>
              <div className="flex flex-wrap gap-2">
                {shown.map((r) => (
                  <span key={r} className="flex min-h-11 items-center rounded-full border border-line bg-white">
                    <button type="button" onClick={() => pick(r)}
                            className="min-h-11 cursor-pointer pl-4 pr-1 text-sm font-semibold text-ink">{r}</button>
                    <button type="button" onClick={() => drop(r)} aria-label={`Hapus “${r}” dari pencarian terakhir`}
                            className="grid h-11 w-9 cursor-pointer place-items-center text-muted">
                      <Icon name="x" size={13} />
                    </button>
                  </span>
                ))}
                {!allRecent && recent.length > RECENT_SHOWN && (
                  <button type="button" onClick={() => setAllRecent(true)} aria-label="Tampilkan semua pencarian terakhir"
                          className="grid h-11 w-11 cursor-pointer place-items-center rounded-full bg-[var(--chip2)] text-muted">
                    <Icon name="more" size={18} />
                  </button>
                )}
              </div>
            </>
          )}

          <div className={DAY}>Saran</div>
          <div className="flex flex-wrap gap-2">
            {saran.map((kata) => (
              <button key={kata} type="button" onClick={() => pick(kata)} className={CHIP + ' bg-brand-100 text-brand-600'}>{kata}</button>
            ))}
          </div>
          <p className="mb-0 mt-3 px-2 text-xs leading-relaxed text-muted">
            Mencari di keterangan, kategori, wallet, nominal, dan catatan investasi.
          </p>
        </>
      )}

      {results && results.list.length === 0 && (
        <div className={KCARD + ' mt-5 px-4 py-8 text-center'}>
          <IconTile icon="search" tint="accent" size={52} className="mx-auto" />
          <p className="mb-0 mt-3 text-[15px] font-bold">Tidak ada hasil untuk “{q}”</p>
          <p className="mb-0 mt-1 text-xs text-muted">Coba kata lain, atau cari nominal seperti 50000.</p>
        </div>
      )}

      {results && groupByDay(results.list).map((g) => (
        <div key={g.date}>
          <div className={DAY}>{dayLabel(g.date)}</div>
          <div className={KCARD}>
            {g.rows.map((x) => (
              <TxRow card key={x.type + x.id} x={x} accName={accName} catName={catName} catIcon={catIcon} invName={invName} onOpen={open} />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
