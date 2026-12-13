import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { input } from '../../lib/view/ui'
import { SLIDE } from '../../lib/view/motion'
import { fmtNum } from '../../lib/finance/investasi'
import { fundDayLabel, freshNav, loadFunds, matchFund, searchFunds } from '../../lib/pasar/reksadana'

/* Kolom nama reksa dana dengan daftar pencarian.

   Nama diketik bebas sebelumnya, jadi "Sucorinvest Pasar Uang" bisa tidak cocok
   dengan nama resmi produk mana pun dan harganya tidak pernah ikut otomatis.
   Di sini ketikan menyaring daftar reksa dana yang sumber NAV-nya, lalu nama yang
   dipilih disimpan apa adanya dari daftar — itulah kunci pembaruan harga.

   Nama di luar daftar tetap boleh disimpan (produk lama atau tidak terdaftar),
   tetapi harga NAV-nya diisi manual dan itu dikatakan terus terang. */

const MAX = 80

export default function FundPicker({ id, value = '', onChange, placeholder = 'misal: Danamas Stabil', inputClass = input }) {
  const [rows, setRows] = useState([])
  const [status, setStatus] = useState('loading')
  const [text, setText] = useState(value)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const wrap = useRef(null)
  const listId = useId()
  const optionId = (i) => `${listId}-${i}`

  /* Nilai dari luar (mis. isian lama saat mengubah aset) ikut tampil. */
  useEffect(() => { setText(value) }, [value])

  /* Daftar baru diunduh saat kolom ini pertama muncul; hasilnya dipakai bersama
     oleh halaman Investasi (pembaruan harga) dan pemilih ini. */
  useEffect(() => {
    let alive = true
    loadFunds()
      .then((list) => { if (alive) { setRows(list); setStatus(list.length ? 'ready' : 'error') } })
      .catch(() => { if (alive) setStatus('error') })
    return () => { alive = false }
  }, [])

  const results = useMemo(() => searchFunds(rows, text, 10), [rows, text])
  useEffect(() => { setActive(0) }, [text])

  const known = status === 'ready' ? matchFund(rows, text) : null
  const auto = !!known && freshNav(known.day)
  const typed = text.trim().length >= 2
  const showList = open && results.length > 0

  const write = (v) => {
    setText(v)
    onChange?.(v)
    setOpen(v.trim().length >= 2)
  }
  const pick = (fund) => {
    setText(fund.name)
    onChange?.(fund.name)
    setOpen(false)
    setActive(0)
  }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) { setOpen(typed); return }
      if (!results.length) return
      setActive((i) => Math.min(Math.max(i + (e.key === 'ArrowDown' ? 1 : -1), 0), results.length - 1))
      return
    }
    if (e.key === 'Enter' && showList) {
      e.preventDefault()
      pick(results[Math.min(active, results.length - 1)])
      return
    }
    if (e.key === 'Escape' && open) { e.preventDefault(); setOpen(false) }
  }

  /* Klik di luar menutup daftar. `pointerdown` supaya menyeret scrollbar di dalam
     daftar tidak dianggap klik luar. */
  useEffect(() => {
    if (!open) return undefined
    const onDown = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', onDown, true)
    return () => document.removeEventListener('pointerdown', onDown, true)
  }, [open])

  return (
    <div className="relative" ref={wrap}
         onBlur={(e) => { if (e.relatedTarget && !wrap.current?.contains(e.relatedTarget)) setOpen(false) }}>
      <input
        id={id}
        className={inputClass}
        value={text}
        placeholder={placeholder}
        autoComplete="off"
        autoCapitalize="words"
        spellCheck={false}
        maxLength={MAX}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList ? optionId(Math.min(active, results.length - 1)) : undefined}
        onChange={(e) => write(e.target.value)}
        onFocus={(e) => { e.target.select(); if (typed) setOpen(true) }}
        onKeyDown={onKeyDown}
      />

      <AnimatePresence initial={false}>
        {showList && (
          <motion.ul id={listId} role="listbox" aria-label="Daftar reksa dana"
              initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
              transition={SLIDE}
              className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto overscroll-contain rounded-2xl border border-line bg-white py-1 pop-shadow">
            {results.map((f, i) => (
              <li key={f.id} id={optionId(i)} role="option" aria-selected={i === active}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(f)}
                  className={'cursor-pointer px-3 py-2 ' + (i === active ? 'bg-brand-100' : '')}>
                <b className="block truncate text-[13px] font-medium">{f.name}</b>
                <span className="block truncate text-[11px] text-muted">
                  NAV {fmtNum(f.nav, 4)} · {fundDayLabel(f.day)}{f.active ? '' : ' · tidak aktif'}
                </span>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>

      {status === 'loading' ? (
        <p className="m-0 mt-1.5 text-[11.5px] text-muted">Memuat daftar reksa dana…</p>
      ) : status === 'error' ? (
        <p className="m-0 mt-1.5 text-[11.5px] text-muted">
          Daftar reksa dana belum bisa dimuat. Nama tetap bisa disimpan; harga diisi manual.
        </p>
      ) : known ? (
        auto ? (
          <p className="m-0 mt-1.5 truncate text-[11.5px] text-muted">
            NAV {fmtNum(known.nav, 4)} · {fundDayLabel(known.day)} · harga diperbarui otomatis
          </p>
        ) : (
          <p className="m-0 mt-1.5 text-[11.5px] text-muted">
            NAV terakhir {fmtNum(known.nav, 4)} · {fundDayLabel(known.day)} · tidak lagi terbit, isi harga manual.
          </p>
        )
      ) : typed ? (
        <p className="m-0 mt-1.5 text-[11.5px] text-muted">
          Tidak ada nama yang sama persis di daftar. Pilih dari daftar supaya harganya otomatis; kalau tidak, isi manual.
        </p>
      ) : (
        <p className="m-0 mt-1.5 text-[11.5px] text-muted">
          Ketik nama reksa dana, lalu pilih dari daftar supaya NAV-nya diperbarui otomatis.
        </p>
      )}
    </div>
  )
}
