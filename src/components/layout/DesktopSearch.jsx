import { useEffect, useId, useMemo, useRef, useState } from 'react'
import Icon from '../ui/Icon'
import {
  RECENT_SHOWN, addRecent, buildVocab, complete, loadRecent, norm, removeRecent, saveRecent, topPhrases,
} from '../../lib/finance/cari'

/* Kolom cari di header desktop (lg ke atas). Bentuknya pil putih dengan tombol kamera (scan struk).
   Diketuk = terbuka dropdown: chip jenis (Semua, Keluar, Masuk, Transfer, Investasi), lalu
   "Pencarian terakhir" selagi kolom kosong, atau saran yang melengkapi kata selagi mengetik.
   Hasilnya tidak ditampilkan di sini: Enter atau memilih baris membuka panel Cari penuh (SearchPanel)
   dengan kata kunci + filter yang sama, lewat `onSubmit(q, filter)`.

   Keyboard: panah atas/bawah memilih baris, Enter mencari, Esc menutup. Klik di luar menutup.
   Data saran dibuat dari keterangan dan nama kategori transaksi (sama dengan SearchPanel), dan
   daftar terakhir memakai penyimpanan yang sama (`loadRecent`), jadi keduanya selalu seragam. */
const FILTERS = [
  { key: 'semua', label: 'Semua' },
  { key: 'pengeluaran', label: 'Keluar' },
  { key: 'pemasukan', label: 'Masuk' },
  { key: 'transfer', label: 'Transfer' },
  { key: 'investasi', label: 'Investasi' },
]
const FALLBACK = ['mie ayam', 'gaji', 'BBCA', 'listrik', 'oktober']
const MAX_SUGGEST = 5

/* Bagian yang sudah diketik (sampai akhir kata yang sedang ditulis) tampil biasa, sisanya tebal. */
function Marked({ text, q }) {
  const t = text
  let cut = 0
  if (norm(t).startsWith(norm(q.trim()))) {
    cut = q.trim().length
    while (cut < t.length && t[cut] !== ' ') cut += 1
  }
  return (
    <span className="min-w-0 flex-1 truncate text-left text-[15px] text-ink">
      <span className="font-medium">{t.slice(0, cut)}</span>
      <span className="font-extrabold">{t.slice(cut)}</span>
    </span>
  )
}

export default function DesktopSearch({ txs = [], catName = {}, accName = {}, investments = [], userId, disabled = false, onSubmit, onCamera }) {
  const uid = useId()
  const root = useRef(null)
  const input = useRef(null)
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [f, setF] = useState('semua')
  const [active, setActive] = useState(-1)
  const [recent, setRecent] = useState(() => loadRecent(userId))

  const corpus = useMemo(() => {
    const s = []
    for (const t of txs) {
      if (t.note) s.push(t.note)
      const c = catName[t.category_id]
      if (c) s.push(c)
    }
    return s
  }, [txs, catName])
  const phrases = useMemo(() => topPhrases(corpus, 400), [corpus])
  const vocab = useMemo(
    () => buildVocab([...corpus, ...Object.values(accName), ...investments.map((i) => i.name)]),
    [corpus, accName, investments],
  )

  const typed = q.trim() !== ''
  const rows = useMemo(() => {
    if (!typed) {
      const list = recent.slice(0, RECENT_SHOWN)
      if (list.length) return list.map((text) => ({ text, kind: 'recent' }))
      const s = phrases.length >= 3 ? phrases.slice(0, 5) : FALLBACK
      return s.map((text) => ({ text, kind: 'saran' }))
    }
    const nq = norm(q.trim())
    const seen = new Set()
    const out = []
    const add = (text) => {
      const k = norm(text)
      if (k === nq || seen.has(k)) return
      seen.add(k)
      out.push({ text, kind: 'suggest' })
    }
    for (const p of phrases) if ((' ' + norm(p)).includes(' ' + nq)) add(p)
    for (const c of complete(vocab, q)) add(c)
    return out.slice(0, MAX_SUGGEST)
  }, [typed, q, recent, phrases, vocab])

  useEffect(() => { setActive(-1) }, [q, open])

  useEffect(() => {
    if (!open) return undefined
    const away = (e) => { if (!root.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  const openIt = () => {
    if (disabled) return
    setRecent(loadRecent(userId))
    setOpen(true)
  }
  const close = () => { setOpen(false); input.current?.blur() }

  const go = (text) => {
    const t = String(text ?? '').trim()
    if (!t && f === 'semua') return
    if (t.length >= 2) {
      const next = addRecent(recent, t)
      setRecent(next)
      saveRecent(userId, next)
    }
    setOpen(false)
    input.current?.blur()
    setQ('')
    onSubmit?.(t, f)
    setF('semua')
  }
  const drop = (text) => {
    const next = removeRecent(recent, text)
    setRecent(next)
    saveRecent(userId, next)
  }
  const fill = (text) => { setQ(text); input.current?.focus() }

  const onKeyDown = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); return }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!open) { openIt(); return }
      if (!rows.length) return
      e.preventDefault()
      const d = e.key === 'ArrowDown' ? 1 : -1
      setActive((a) => (a + d + rows.length + (a < 0 && d < 0 ? 1 : 0)) % rows.length)
    }
  }
  const submit = (e) => {
    e.preventDefault()
    go(active >= 0 && rows[active] ? rows[active].text : q)
  }

  const listId = uid + '-list'
  const rowId = (i) => uid + '-row-' + i

  return (
    <div ref={root} className="relative w-full" onKeyDown={onKeyDown}>
      <form role="search" onSubmit={submit}
            className={'flex h-14 items-center rounded-full bg-[var(--surface)] pl-1 pr-1.5 transition-shadow '
              + (open ? 'shadow-[0_0_0_2px_var(--a500),0_12px_32px_-14px_rgba(15,23,42,.25)]'
                : 'shadow-[0_0_0_1px_var(--line),0_10px_32px_-14px_rgba(15,23,42,.18)]')}>
        <span className="grid h-11 w-11 shrink-0 place-items-center text-muted"><Icon name="search" size={22} /></span>
        <input ref={input} type="text" value={q} disabled={disabled}
               onChange={(e) => { setQ(e.target.value); if (!open) openIt() }}
               onFocus={openIt} onClick={openIt}
               role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list"
               aria-activedescendant={open && active >= 0 ? rowId(active) : undefined}
               aria-label="Cari transaksi" placeholder="Cari transaksi"
               autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search"
               className="h-full min-w-0 flex-1 bg-transparent px-1 text-[16px] font-medium text-ink outline-none placeholder:text-muted disabled:cursor-not-allowed disabled:opacity-60" />
        {typed && (
          <button type="button" onClick={() => fill('')} aria-label="Hapus kata kunci"
                  className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted hover:text-ink">
            <Icon name="x" size={18} />
          </button>
        )}
        <button type="button" disabled={disabled} onClick={onCamera} aria-label="Scan struk dengan kamera"
                className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-brand-100 text-brand-600 disabled:cursor-not-allowed disabled:opacity-60">
          <Icon name="av-scan" size={22} ui />
        </button>
      </form>

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-40 overflow-hidden rounded-[28px] bg-[var(--surface)] p-3 shadow-[0_0_0_1px_var(--line),0_24px_60px_-20px_rgba(15,23,42,.32)] anim-fade">
          <div role="group" aria-label="Jenis transaksi" className="flex gap-2 overflow-x-auto px-0.5 pb-1 [scrollbar-width:none]">
            {FILTERS.map(({ key, label }) => (
              <button key={key} type="button" aria-pressed={f === key}
                      onMouseDown={(e) => e.preventDefault()} onClick={() => { setF(key); input.current?.focus() }}
                      className={'min-h-10 shrink-0 cursor-pointer whitespace-nowrap rounded-full px-4 text-[14px] font-bold '
                        + (f === key ? 'bg-brand-500 text-white' : 'bg-[var(--tile)] text-ink hover:bg-[var(--chip)]')}>
                {label}
              </button>
            ))}
          </div>

          {!typed && (
            <div className="mb-1 mt-3 px-3 text-[13px] font-bold text-muted">
              {rows[0]?.kind === 'recent' ? 'Pencarian terakhir' : 'Coba cari'}
            </div>
          )}

          <ul id={listId} role="listbox" aria-label={typed ? 'Saran pencarian' : 'Pencarian terakhir'} className={'m-0 list-none p-0 ' + (typed ? 'mt-2' : '')}>
            {rows.map((r, i) => (
              <li key={r.kind + r.text} id={rowId(i)} role="option" aria-selected={active === i}
                  className={'flex min-h-12 items-center gap-1 rounded-2xl pl-3 pr-1 ' + (active === i ? 'bg-[var(--chip)]' : 'hover:bg-[var(--chip2)]')}>
                <button type="button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => go(r.text)}
                        className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3.5 text-left">
                  <span className="shrink-0 text-muted"><Icon name={r.kind === 'recent' ? 'clock' : 'search'} size={20} /></span>
                  {r.kind === 'suggest'
                    ? <Marked text={r.text} q={q} />
                    : <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink">{r.text}</span>}
                </button>
                {r.kind === 'recent' && (
                  <button type="button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => drop(r.text)}
                          aria-label={`Hapus “${r.text}” dari pencarian terakhir`}
                          className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full text-muted hover:text-ink">
                    <Icon name="x" size={18} />
                  </button>
                )}
                {r.kind === 'suggest' && (
                  <button type="button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => fill(r.text)}
                          aria-label={`Isi kolom dengan “${r.text}”`}
                          className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full text-muted hover:text-ink">
                    <Icon name="arrow-up" size={18} className="-rotate-45" />
                  </button>
                )}
              </li>
            ))}
          </ul>
          {typed && rows.length === 0 && (
            <div className="px-3 py-3 text-[14px] text-muted">Tekan Enter untuk mencari “{q.trim()}”.</div>
          )}

          <div className="mx-1 mt-2 flex items-center gap-4 border-t border-line px-2 pt-3 text-[13px] text-muted">
            <span><kbd className="mr-1.5 rounded-md bg-[var(--tile)] px-1.5 py-0.5 font-sans font-bold text-ink">Enter</kbd>mencari</span>
            <span><kbd className="mr-1.5 rounded-md bg-[var(--tile)] px-1.5 py-0.5 font-sans font-bold text-ink">Esc</kbd>menutup</span>
          </div>
        </div>
      )}
    </div>
  )
}
