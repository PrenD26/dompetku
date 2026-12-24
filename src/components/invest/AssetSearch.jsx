import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { searchSaham, sahamName } from '../../lib/pasar/saham'
import { searchCrypto } from '../../lib/pasar/crypto'
import { useCryptoCoins } from '../../lib/pasar/pasar'
import { loadFunds, searchFunds } from '../../lib/pasar/reksadana'
import Icon from '../ui/Icon'

/* Layar cari aset: kolom ketik menempel di atas dan hasilnya tepat di bawahnya,
   jadi keyboard HP tidak menutupi daftar. */
const POPULAR = ['BBCA', 'BBRI', 'BMRI', 'BBNI', 'TLKM', 'ASII', 'ANTM', 'GOTO']
const TEXT = {
  saham: { title: 'Pilih saham', hint: 'Kode atau nama perusahaan', idle: 'Populer' },
  crypto: { title: 'Pilih koin', hint: 'Kode atau nama koin', idle: 'Populer' },
  reksadana: { title: 'Pilih reksa dana', hint: 'Nama reksa dana', idle: 'Ketik minimal 2 huruf' },
}

export default function AssetSearch({ type, value, onPick, onBack }) {
  const [q, setQ] = useState('')
  const [funds, setFunds] = useState([])
  const input = useRef(null)
  useCryptoCoins()
  /* Sebelum paint: lembar digulir ke atas (posisinya sisa dari form) lalu kolom cari difokus tanpa
     `scrollIntoView`/`autoFocus`, yang ikut menggeser layar dan terlihat sebagai kedip. */
  useLayoutEffect(() => {
    const sheet = input.current?.closest('[role="dialog"]')
    if (sheet) sheet.scrollTop = 0
    input.current?.focus({ preventScroll: true })
  }, [])
  useEffect(() => {
    if (type !== 'reksadana') return undefined
    let alive = true
    loadFunds().then((list) => { if (alive) setFunds(list) }).catch(() => {})
    return () => { alive = false }
  }, [type])

  const needle = q.trim()
  const rows = type === 'saham'
    ? (needle ? searchSaham(needle, 30) : POPULAR.map((c) => [c, sahamName(c)]))
    : type === 'crypto'
      ? searchCrypto(needle || 'CRYPTO', 30)
      : searchFunds(funds, needle, 30).map((f) => [f.name, ''])
  /* Kode/nama di luar daftar tetap boleh dipakai (emiten delisting, produk lama). */
  const custom = type === 'reksadana' ? needle.slice(0, 80) : needle.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, type === 'saham' ? 4 : 12)
  const offList = custom.length >= 2 && !rows.some(([code]) => code.toUpperCase() === custom.toUpperCase())

  const item = (code, name, key = code) => (
    <button key={key} type="button" onClick={() => onPick(code)} aria-pressed={value === code}
            className="flex min-h-[60px] w-full cursor-pointer items-center gap-3 px-5 py-2 text-left">
      <span className="min-w-0 flex-1">
        <span className="block break-words text-[16px] font-bold">{code}</span>
        {name && <span className="block truncate text-[13px] text-muted">{name}</span>}
      </span>
      {value === code && <Icon name="av-check-circle" size={20} className="shrink-0 text-brand-600" />}
    </button>
  )

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="sticky -top-5 z-10 -mx-5 bg-[var(--surface)] px-5 pb-3 pt-3">
        <div className="flex items-center gap-2">
          <button type="button" onClick={onBack} aria-label="Kembali"
                  className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full">
            <Icon name="chevron-right" size={22} className="rotate-180" />
          </button>
          <label className="flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-full bg-[var(--inset)] px-4">
            <Icon name="search" size={18} className="shrink-0 text-muted" />
            <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} aria-label={TEXT[type].title}
                   placeholder={TEXT[type].hint} autoComplete="off" spellCheck={false} enterKeyHint="search"
                   className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted" />
          </label>
        </div>
      </div>
      <p className="m-0 px-2 pb-2 text-[13px] font-semibold text-muted">{needle.length >= (type === 'reksadana' ? 2 : 1) ? 'Hasil' : TEXT[type].idle}</p>
      {(rows.length > 0 || offList) && (
        <div className="divide-y divide-line overflow-hidden rounded-[24px] bg-[var(--inset)]">
          {rows.map(([code, name], i) => item(code, name, `${code}-${i}`))}
          {offList && item(custom, 'Tidak ada di daftar, pakai seperti ini', 'custom')}
        </div>
      )}
    </div>
  )
}
