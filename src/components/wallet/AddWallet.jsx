import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import { MAX_WALLETS, parseWalletDraft, removePart, splitParts, toggleName, walletKey } from '../../lib/util/walletDraft'
import { pillBtn } from '../../lib/view/ui'
import MoneyInput from '../ui/MoneyInput'
import Icon from '../ui/Icon'
import WalletMark from './WalletMark'

/* Satu lembar, satu kolom: ketik nama wallet (satu ATAU banyak, dipisah koma) atau ketuk wallet populer.
   Jenis (Bank / E-wallet) dan logo dicari otomatis dari namanya (`walletKind`, katalog idn-finlogos), jadi
   tidak ada lagi pilihan jenis yang harus diisi dulu. Salah tebak? Ketuk label jenis di barisnya.

   - "BCA, OVO 150rb, GoPay" langsung jadi tiga wallet; angka di belakang nama = saldo awal
     ("150rb", "2jt", "2.500.000"). Aturan lengkapnya ada di `lib/util/walletDraft.js`.
   - Chip "Populer" bisa diketuk berkali-kali: tiap ketukan menambah/mencabut nama itu dari kolom.
   - Satu wallet saja: kolom Saldo awal ditampilkan. Banyak wallet: saldo ditulis di belakang nama.
   - Nama yang sudah ada (termasuk arsip) atau dobel di isian dilewati dan diberi tanda, tidak diam-diam.
   - Semua wallet disimpan dalam SATU permintaan, jadi hasilnya semua atau tidak sama sekali.

   Wadah pemakainya beda-beda (panel Kelola, sheet `Modal` Dashboard, dan `Sheet` di dalam panel Catat);
   pegangan lembar milik wadahnya, jadi di sini tidak ada. Jangan memakai `PanelHead`: latarnya `--base`
   dan akan jadi pita warna di dalam sheet putih. `onSaved(idPertama, semuaId)`. */
const POPULAR = [
  'BCA', 'BRI', 'Mandiri', 'BNI', 'BSI', 'Jago', 'SeaBank', 'Jenius',
  'GoPay', 'OVO', 'DANA', 'ShopeePay', 'LinkAja',
]
const KIND_TEXT = { tunai: 'Tunai', bank: 'Bank', ewallet: 'E-wallet' }
const DUP_TEXT = { ada: 'Sudah ada, dilewati', dobel: 'Dobel, dilewati' }

export default function AddWallet({ accounts, defaultName = '', defaultKind = 'bank', onSaved, onClose }) {
  const [text, setText] = useState(defaultName)
  /* Jenis dari pemanggil hanya dipakai bila bukan bank biasa (mis. dari ucapan "jenis e-wallet"). */
  const [over, setOver] = useState(() => (
    defaultName && (defaultKind === 'ewallet' || defaultKind === 'tunai')
      ? { [walletKey(defaultName)]: { kind: defaultKind } }
      : {}
  ))
  const [opening, setOpening] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  /* Wallet arsip ikut dihitung (`accounts` dari pemanggil sudah memuatnya): namanya masih dipakai
     dan bisa dipulihkan, jadi tidak boleh dibuat lagi. */
  const taken = accounts.map((a) => a.name)
  const entries = parseWalletDraft(text, { taken, over })
  const todo = entries.filter((e) => !e.dup)
  const single = todo.length === 1 && entries.length === 1
  const overflow = splitParts(text).length > MAX_WALLETS
  const chosen = new Set(entries.map((e) => e.key))
  const free = POPULAR.filter((n) => !accounts.some((a) => walletKey(a.name) === walletKey(n)))

  const change = (v) => { setText(v); setError('') }
  const flip = (e) => {
    const next = e.kind === 'ewallet' ? 'bank' : 'ewallet'
    setOver((o) => ({ ...o, [e.key]: { kind: next } }))
  }

  const submit = async (ev) => {
    ev?.preventDefault?.()
    if (todo.length === 0) return setError(entries.length ? 'Semua nama itu sudah dipakai' : 'Nama wallet wajib diisi')
    setBusy(true)
    const rows = todo.map((e) => ({
      name: e.name,
      kind: e.kind,
      opening_balance: e.opening || (single ? Number(opening) || 0 : 0),
    }))
    const { data, error: err } = await supabase.from('accounts').insert(rows).select('id')
    setBusy(false)
    if (err) return setError(err.message)
    const ids = (data ?? []).map((r) => r.id)
    onSaved(ids[0], ids)
  }

  const label = busy
    ? 'Menyimpan…'
    : todo.length === 0 ? 'Tambah wallet'
      : todo.length === 1 ? `Tambah “${todo[0].name}”` : `Tambah ${todo.length} wallet`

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
        <span className="block text-[13px] font-medium text-muted">Nama wallet · banyak sekaligus? pisahkan koma</span>
        <input value={text} onChange={(e) => change(e.target.value)} autoComplete="off" enterKeyHint="done"
               placeholder="BCA, OVO, GoPay"
               className="block w-full bg-transparent p-0 text-[17px] font-bold text-ink placeholder:font-semibold placeholder:text-muted focus:outline-none" />
      </label>

      {entries.length > 0 && (
        <ul className="m-0 mt-3 flex list-none flex-col gap-1.5 p-0">
          {entries.map((e) => (
            <li key={`${e.index}-${e.key}`}
                className={'flex min-h-14 items-center gap-3 rounded-2xl bg-[var(--inset)] py-2 pl-3 pr-2 ' + (e.dup ? 'opacity-60' : '')}>
              <WalletMark name={e.name} kind={e.kind} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-bold leading-tight">{e.name}</span>
                <span className={'block truncate text-[13px] ' + (e.dup ? 'font-semibold text-neg' : 'text-muted')}>
                  {e.dup ? DUP_TEXT[e.dup] : e.opening > 0 ? `Saldo awal ${rupiah(e.opening)}` : 'Otomatis dikenali'}
                </span>
              </span>
              {!e.dup && (
                <button type="button" onClick={() => flip(e)}
                        aria-label={`Jenis ${KIND_TEXT[e.kind]}. Ketuk untuk ubah ke ${e.kind === 'ewallet' ? 'Bank' : 'E-wallet'}`}
                        className="flex min-h-9 shrink-0 cursor-pointer items-center gap-1 rounded-full bg-[var(--chip)] px-3 text-[13px] font-bold text-brand-600">
                  {KIND_TEXT[e.kind]}
                  <Icon name="swap" size={12} />
                </button>
              )}
              <button type="button" onClick={() => change(removePart(text, e.index))} aria-label={`Hapus ${e.name} dari daftar`}
                      className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted">
                <Icon name="x" size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {overflow && <p className="m-0 mt-2 px-1 text-[13px] text-muted">Maksimal {MAX_WALLETS} wallet sekali tambah. Sisanya diabaikan.</p>}

      {free.length > 0 && (
        <div className="mt-4">
          <div className="mb-2 px-1 text-[14px] font-semibold text-muted">Populer</div>
          <div className="flex flex-wrap gap-2">
            {free.map((n) => {
              const on = chosen.has(walletKey(n))
              return (
                <button key={n} type="button" aria-pressed={on} onClick={() => change(toggleName(text, n))}
                        className={'flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3 text-left text-[15px] font-bold '
                          + (on ? 'bg-brand-100 text-brand-600' : 'bg-[var(--inset)]')}>
                  <WalletMark name={n} kind={parseWalletDraft(n)[0]?.kind} size={32} />
                  <span className="min-w-0 truncate">{n}</span>
                  {on && <Icon name="check" size={14} />}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {single && (
        <div className="mt-4 rounded-card bg-[var(--inset)] px-5">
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
      )}
      {entries.length > 1 && (
        <p className="m-0 mt-3 px-1 text-[13px] text-muted">Saldo awal: tulis di belakang nama, contoh “OVO 150rb” atau “Jago 2jt”.</p>
      )}

      {error && <p role="alert" className="mb-0 mt-3 text-[13px] font-semibold text-neg">{error}</p>}
      <button className={pillBtn + ' mt-4 w-full !min-h-[52px] !text-[17px]'} disabled={busy || todo.length === 0}>
        <span className="min-w-0 truncate">{label}</span>
      </button>
    </form>
  )
}
