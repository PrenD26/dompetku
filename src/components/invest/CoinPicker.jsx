import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { input } from '../../lib/view/ui'
import { SLIDE } from '../../lib/view/motion'
import { cryptoName, searchCrypto } from '../../lib/pasar/crypto'
import { useCryptoCoins } from '../../lib/pasar/pasar'

/* Kolom kode crypto dengan daftar pencarian — padanan TickerPicker untuk koin.

   Daftarnya semua koin rupiah di Indodax (kode ATAU nama), jadi salah ketik langsung
   kelihatan. Kode di luar daftar tetap boleh disimpan (koin bisa dihapus dari bursa dan
   aset lama tidak boleh terkunci), tapi diberi peringatan kecil. Setelah daftar koin
   dimuat, koin yang dipilih tampil bersama namanya sebagai konfirmasi. */

const MAX = 12
const clean = (v) => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, MAX)

export default function CoinPicker({ id, value = '', onChange, placeholder = 'misal: BTC', inputClass = input }) {
  const coins = useCryptoCoins()
  const [text, setText] = useState(clean(value))
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const wrap = useRef(null)
  const listId = useId()
  const optionId = (i) => `${listId}-${i}`

  useEffect(() => { setText(clean(value)) }, [value])

  const results = useMemo(() => searchCrypto(text, 8), [text, coins]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setActive(0) }, [text])

  const known = cryptoName(text)
  /* Peringatan hanya bila daftar sudah memuat koin lebih dari daftar bawaan dan kodenya tak ada. */
  const unknown = text.length >= 2 && !known && !results.length
  const showList = open && results.length > 0

  const write = (v) => {
    const next = clean(v)
    setText(next)
    onChange?.(next)
    setOpen(next.length > 0)
  }
  const pick = (code) => { setText(code); onChange?.(code); setOpen(false); setActive(0) }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) { setOpen(text.length > 0); return }
      if (!results.length) return
      setActive((i) => Math.min(Math.max(i + (e.key === 'ArrowDown' ? 1 : -1), 0), results.length - 1))
      return
    }
    if (e.key === 'Enter' && showList) {
      e.preventDefault()
      pick(results[Math.min(active, results.length - 1)][0])
      return
    }
    if (e.key === 'Escape' && open) { e.preventDefault(); setOpen(false) }
  }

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
        onChange={(e) => write(e.target.value)}
        onFocus={(e) => { e.target.select(); if (text.length > 0) setOpen(true) }}
        onKeyDown={onKeyDown}
      />

      <AnimatePresence initial={false}>
        {showList && (
          <motion.ul id={listId} role="listbox" aria-label="Daftar koin"
              initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
              transition={SLIDE}
              className="absolute left-0 right-0 top-full z-30 mt-1 max-h-60 overflow-y-auto overscroll-contain rounded-2xl border border-line bg-white py-1 pop-shadow">
            {results.map(([code, name], i) => (
              <li key={code} id={optionId(i)} role="option" aria-selected={i === active}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(code)}
                  className={'flex cursor-pointer items-baseline gap-2 px-3 py-2 ' + (i === active ? 'bg-brand-100' : '')}>
                <b className="w-16 shrink-0 text-[13px] tracking-wide">{code}</b>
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
          Koin {text} tidak ada di Indodax — periksa lagi sebelum menyimpan.
        </p>
      ) : (
        <p className="m-0 mt-1.5 text-[11.5px] text-muted">Ketik kode atau nama koin, lalu pilih dari daftar.</p>
      )}
    </div>
  )
}
