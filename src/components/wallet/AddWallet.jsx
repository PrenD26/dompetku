import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { pillBtn } from '../../lib/view/ui'
import MoneyInput from '../ui/MoneyInput'
import Icon from '../ui/Icon'
import SegTabs from '../ui/SegTabs'
import WalletMark from './WalletMark'

/* Satu lembar, satu alur: ketik nama ATAU ketuk wallet populer, atur jenis dan
   saldo awal, lalu satu tombol di kaki. Dulu ada dua mode (`pick` dengan 12+
   ubin multi-pilih, dan `new`) sehingga pengguna harus menebak mana yang dipakai.

   - Nama kosong: tampil chip "Populer" (yang belum dimiliki). Mengetuk chip
     mengisi nama dan jenisnya.
   - Nama terisi: chip diganti saran yang cocok + baris "Buat “…”" untuk nama
     bebas. Baris yang sama persis dengan isi kolom langsung menyimpan.

   Wadah pemakainya beda-beda (panel Kelola, sheet `Modal` Dashboard, dan `Sheet`
   di dalam panel Catat); pegangan lembar milik wadahnya, jadi di sini tidak ada.
   Jangan memakai `PanelHead`: latarnya `--base` dan akan jadi pita warna di
   dalam sheet putih. */
const QUICK = [
  ['BCA', 'bank'], ['BRI', 'bank'], ['BNI', 'bank'], ['Mandiri', 'bank'], ['BSI', 'bank'],
  ['BTN', 'bank'], ['CIMB Niaga', 'bank'], ['Permata', 'bank'], ['Danamon', 'bank'],
  ['OCBC', 'bank'], ['Maybank', 'bank'], ['Panin', 'bank'], ['Mega', 'bank'],
  ['BTPN', 'bank'], ['Jenius', 'bank'], ['Jago', 'bank'], ['blu', 'bank'],
  ['SeaBank', 'bank'], ['Superbank', 'bank'], ['Bank Neo', 'bank'], ['Allo Bank', 'bank'],
  ['GoPay', 'ewallet'], ['OVO', 'ewallet'], ['DANA', 'ewallet'], ['ShopeePay', 'ewallet'],
  ['LinkAja', 'ewallet'], ['Sakuku', 'ewallet'], ['i.saku', 'ewallet'], ['DOKU', 'ewallet'],
]

/* Urutan chip "Populer". Sisanya di QUICK tetap bisa dicari lewat kolom nama. */
const POPULAR = [
  'BCA', 'BRI', 'Mandiri', 'BNI', 'BSI', 'Jago', 'SeaBank', 'Jenius',
  'GoPay', 'OVO', 'DANA', 'ShopeePay', 'LinkAja',
]
const MAX_CHIPS = 8

const KINDS = [
  { key: 'bank', label: 'Bank' },
  { key: 'ewallet', label: 'E-wallet' },
]
const KIND_TEXT = { bank: 'Bank', ewallet: 'E-wallet' }

const norm = (s) => s.trim().toLowerCase()

export default function AddWallet({ accounts, defaultName = '', defaultKind = 'bank', onSaved, onClose }) {
  const [name, setName] = useState(defaultName)
  const [kind, setKind] = useState(
    defaultKind === 'tunai' || defaultKind === 'ewallet' || defaultKind === 'bank' ? defaultKind : 'bank',
  )
  const [opening, setOpening] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  /* Wallet arsip ikut dihitung (`accounts` dari pemanggil sudah memuatnya):
     namanya masih dipakai dan bisa dipulihkan, jadi tidak boleh dibuat lagi. */
  const taken = (n) => accounts.some((a) => norm(a.name) === norm(n))
  const free = QUICK.filter(([n]) => !taken(n))

  const q = norm(name)
  const chips = POPULAR.map((p) => free.find(([n]) => n === p)).filter(Boolean).slice(0, MAX_CHIPS)
  const matches = q ? free.filter(([n]) => norm(n).includes(q)).slice(0, 4) : []
  const clash = q !== '' && taken(name)
  const canCreate = q !== '' && !clash && !matches.some(([n]) => norm(n) === q)

  const fill = (n, k) => { setName(n); setKind(k); setError('') }

  const change = (e) => {
    const v = e.target.value
    setName(v)
    setError('')
    /* Nama yang diketik sama dengan wallet siap pakai → jenisnya ikut. */
    const hit = QUICK.find(([n]) => norm(n) === norm(v))
    if (hit) setKind(hit[1])
  }

  const submit = async (e) => {
    e?.preventDefault?.()
    const n = name.trim()
    if (!n) return setError('Nama wallet wajib diisi')
    if (taken(n)) return setError('Nama wallet itu sudah dipakai')
    setBusy(true)
    const { data, error } = await supabase
      .from('accounts')
      .insert({ name: n, kind, opening_balance: Number(opening) || 0 })
      .select('id')
      .single()
    setBusy(false)
    if (error) return setError(error.message)
    onSaved(data.id)
  }

  const row = 'flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-2 text-left'

  return (
    <form onSubmit={submit}>
      <header className="mb-4 flex items-center justify-between gap-2">
        <h3 className="m-0 min-w-0 flex-1 truncate text-[22px] font-extrabold tracking-tight">Tambah wallet</h3>
        <button type="button" onClick={onClose} aria-label="Tutup"
                className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--inset)] text-muted">
          <Icon name="x" size={14} />
        </button>
      </header>

      <label className="block rounded-2xl border-2 border-brand-500 bg-[var(--inset)] px-4 py-2.5">
        <span className="block text-[13px] font-medium text-muted">Nama wallet</span>
        <input value={name} onChange={change} autoComplete="off" enterKeyHint="done"
               placeholder="Ketik nama atau pilih di bawah"
               className="block w-full bg-transparent p-0 text-[17px] font-bold text-ink placeholder:font-semibold placeholder:text-muted focus:outline-none" />
      </label>

      {/* Tinggi area saran dijaga supaya lembar tidak melompat saat mengetik.
          `pb-4` memberi jarak ke kartu Jenis/Saldo di bawahnya. */}
      <div className="min-h-[236px] pb-4 pt-4">
        {q === '' ? (
          chips.length > 0 && (
            <>
              <div className="mb-2 px-1 text-[14px] font-semibold text-muted">Populer</div>
              <div className="grid grid-cols-2 gap-2">
                {chips.map(([n, k]) => (
                  <button key={n} type="button" onClick={() => fill(n, k)}
                          className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-full bg-[var(--inset)] py-1.5 pl-1.5 pr-3 text-left text-[15px] font-bold">
                    <WalletMark name={n} kind={k} size={32} />
                    <span className="min-w-0 truncate">{n}</span>
                  </button>
                ))}
              </div>
            </>
          )
        ) : (
          <div className="flex flex-col gap-1.5">
            {matches.map(([n, k]) => {
              const same = norm(n) === q
              return (
                <button key={n} type="button" className={row + ' bg-[var(--inset)]'}
                        onClick={() => (same ? submit() : fill(n, k))}>
                  <WalletMark name={n} kind={k} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-bold leading-tight">{n}</span>
                    <span className="block text-[13px] text-muted">{KIND_TEXT[k]}</span>
                  </span>
                </button>
              )
            })}
            {canCreate && (
              <button type="button" className={row + ' bg-[var(--chip)]'} onClick={() => submit()}>
                <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-500 text-white">
                  <Icon name="plus" size={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-bold leading-tight text-brand-600">Buat “{name.trim()}”</span>
                  <span className="block text-[13px] text-muted">Wallet baru · {KIND_TEXT[kind]}</span>
                </span>
              </button>
            )}
            {clash && (
              <p className="m-0 px-2 py-1 text-[14px] font-semibold text-neg">
                Nama wallet itu sudah dipakai{accounts.some((a) => norm(a.name) === q && a.archived_at) ? ' (ada di arsip).' : '.'}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="rounded-card bg-[var(--inset)] px-5">
        <div className="flex min-h-16 items-center justify-between gap-3">
          <span className="text-[16px] font-bold">Jenis</span>
          <SegTabs className="w-[200px] shrink-0" items={KINDS} value={kind}
                   onChange={(k) => { setKind(k); setError('') }} label="Jenis wallet"
                   itemClass="min-h-10 text-[14px]" />
        </div>
        <div aria-hidden="true" className="h-px bg-line" />
        <div className="flex min-h-16 items-center justify-between gap-3">
          <span className="shrink-0">
            <span className="block text-[16px] font-bold leading-tight">Saldo awal</span>
            <span className="block text-[13px] text-muted">Opsional</span>
          </span>
          {/* Rp + angka rata kanan sebagai satu kesatuan (field-sizing: lebar input
              mengikuti isinya). Browser tanpa field-sizing jatuh ke tampilan lama. */}
          <div className="min-w-0 flex-1 [&>div]:justify-end [&_input]:w-auto [&_input]:min-w-0 [&_input]:text-right [&_input]:[field-sizing:content]">
            <MoneyInput bare value={opening} onChange={setOpening} />
          </div>
        </div>
      </div>

      {error && <p role="alert" className="mb-0 mt-3 text-[13px] font-semibold text-neg">{error}</p>}
      <button className={pillBtn + ' mt-4 w-full !min-h-[52px] !text-[17px]'} disabled={busy || q === ''}>
        <span className="min-w-0 truncate">
          {busy ? 'Menyimpan…' : q === '' ? 'Tambah wallet' : `Tambah “${name.trim()}”`}
        </span>
      </button>
    </form>
  )
}
