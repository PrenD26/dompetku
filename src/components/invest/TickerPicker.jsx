import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { input } from '../../lib/view/ui'
import { SLIDE } from '../../lib/view/motion'
import { searchSaham, sahamName } from '../../lib/pasar/saham'

/* Kolom kode saham dengan daftar pencarian.

   Sebelumnya kode diketik bebas, jadi "BBCA" bisa jadi "BCAA" tanpa ketahuan
   sampai laporan terlihat aneh. Di sini ketikan menyaring daftar emiten IDX
   (kode ATAU nama perusahaan), panah/Enter memilih, dan kode yang dipilih
   langsung tampil beserta nama perusahaannya sebagai konfirmasi.

   Kode di luar daftar tetap boleh disimpan — emiten bisa delisting atau berubah
   nama, dan aset lama tidak boleh terkunci — tetapi diberi peringatan kecil
   supaya salah ketik tetap ketahuan. */

const MAX = 4
const clean = (v) => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, MAX)

/* `inputClass`: gaya kolom (default: kolom berbingkai `input`). Form investasi
   memberi kolom berlatar isi tanpa bingkai; kelasnya wajib punya `border` supaya
   `!border-neg` untuk kode tak dikenal tetap terlihat. */
export default function TickerPicker({ id, value = '', onChange, placeholder = 'misal: BBCA', inputClass = input }) {
  const [text, setText] = useState(clean(value))
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const wrap = useRef(null)
  const listId = useId()
  const optionId = (i) => `${listId}-${i}`

  /* Nilai dari luar (mis. pilih "gabung" yang mengisi ulang form) ikut tampil. */
  useEffect(() => { setText(clean(value)) }, [value])

  const results = useMemo(() => searchSaham(text), [text])
  useEffect(() => { setActive(0) }, [text])

  const known = sahamName(text)
  const unknown = text.length === MAX && !known
  const showList = open && results.length > 0
  const shown = sahamName(results[active]?.[0])

  const write = (v) => {
    const next = clean(v)
    setText(next)
    onChange?.(next)
    setOpen(next.length > 0)
  }

  const pick = (code) => {
    setText(code)
    onChange?.(code)
    setOpen(false)
    setActive(0)
  }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) { setOpen(text.length > 0); return }
      if (!results.length) return
      setActive((i) => {
        const next = e.key === 'ArrowDown' ? i + 1 : i - 1
        return Math.min(Math.max(next, 0), results.length - 1)
      })
      return
    }
    if (e.key === 'Enter' && showList) {
      e.preventDefault()
      pick(results[Math.min(active, results.length - 1)][0])
      return
    }
    if (e.key === 'Escape' && open) {
      e.preventDefault()
      setOpen(false)
    }
  }

  /* Klik di luar menutup daftar. Dipakai `pointerdown` supaya menyeret
     scrollbar di dalam daftar tidak dianggap klik luar (blur saja tidak cukup). */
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
        className={inputClass + (unknown ? ' !border-neg' : '')}
        value={text}
        placeholder={placeholder}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={MAX}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList ? optionId(Math.min(active, results.length - 1)) : undefined}
        onChange={(e) => { write(e.target.value) }}
        onFocus={(e) => { e.target.select(); if (text.length > 0) setOpen(true) }}
        onKeyDown={onKeyDown}
      />

      <AnimatePresence initial={false}>
        {showList && (
          <motion.ul id={listId} role="listbox" aria-label="Daftar kode saham"
              initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
              transition={SLIDE}
              className="absolute left-0 right-0 top-full z-30 mt-1 max-h-60 overflow-y-auto overscroll-contain rounded-2xl border border-line bg-white py-1 pop-shadow">
            {results.map(([code, name], i) => (
              <li key={code} id={optionId(i)} role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(code)}
                  className={'flex cursor-pointer items-baseline gap-2 px-3 py-2 ' + (i === active ? 'bg-brand-100' : '')}>
                <b className="w-14 shrink-0 text-[13px] tracking-wide">{code}</b>
                <span className="min-w-0 flex-1 truncate text-[12px] text-muted">{name}</span>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>

      {known ? (
        <p className="m-0 mt-1.5 truncate text-[11.5px] text-muted">{known}</p>
      ) : unknown ? (
        <p className="m-0 mt-1.5 text-[11.5px] font-semibold text-neg">
          Kode {text} tidak ada di daftar IDX — periksa lagi sebelum menyimpan.
        </p>
      ) : (
        <p className="m-0 mt-1.5 text-[11.5px] text-muted">Ketik kode atau nama perusahaan, lalu pilih dari daftar.</p>
      )}

      <span className="sr-only" aria-live="polite">{shown ? `${results[active][0]}, ${shown}` : ''}</span>
    </div>
  )
}
