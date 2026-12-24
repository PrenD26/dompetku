import { useRef, useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import { MAX_WALLETS, applySuggestion, parseWalletDraft, removePart, splitParts, suggestWallets, toggleName, walletKey } from '../../lib/util/walletDraft'
import { pillBtn, input } from '../../lib/view/ui'
import { indukCandidates, indukName, kantongName, kantongStoredName, orderByInduk } from '../../lib/finance/walletInduk'
import { PAYLATER, nextKind, openingOf } from '../../lib/finance/paylater'
import MoneyInput from '../ui/MoneyInput'
import AkhirField from './AkhirField'
import Icon from '../ui/Icon'
import WalletMark from './WalletMark'

/* Satu lembar, satu kolom: ketik nama wallet (satu ATAU banyak, dipisah koma) atau ketuk wallet populer.
   Jenis (Bank / E-wallet / Paylater) dan logo dicari otomatis dari namanya (`walletKind`, katalog idn-finlogos), jadi
   tidak ada lagi pilihan jenis yang harus diisi dulu. Salah tebak? Ketuk label jenis di barisnya.

   - "BCA, OVO 150rb, GoPay" langsung jadi tiga wallet; angka di belakang nama = saldo awal
     ("150rb", "2jt", "2.500.000"). Aturan lengkapnya ada di `lib/util/walletDraft.js`.
   - Paylater (SPayLater, Kredivo, kartu kredit, ...): angka di belakang nama = TAGIHAN saat ini, disimpan
     sebagai saldo minus (lihat `lib/finance/paylater.js`).
   - Chip "Populer" bisa diketuk berkali-kali: tiap ketukan menambah/mencabut nama itu dari kolom.
   - Saat mengetik, potongan terakhir (setelah koma) dicarikan saran nama dari katalog ("sea" → SeaBank).
     Saran dan Populer berbagi SATU baris geser di bawah kolom, jadi tingginya tetap. Nama yang sudah
     ada tetap muncul tapi bertanda "Sudah ada" dan tidak bisa diketuk.
   - Daftar wallet punya tinggi maksimum yang mengikuti area di atas keyboard (`--vv-bottom`) dan
     menggulir sendiri, supaya kolom di atas dan tombol di bawah tidak terdorong keluar layar.
   - Satu wallet saja: kolom Saldo awal ditampilkan. Banyak wallet: saldo ditulis di belakang nama.
   - Nama yang sudah ada (termasuk arsip) atau dobel di isian dilewati dan diberi tanda, tidak diam-diam.
   - Semua wallet disimpan dalam SATU permintaan, jadi hasilnya semua atau tidak sama sekali.
   - "Jadikan kantong dari…" (docs/kantong.md, fase 4): wallet yang ditambahkan menjadi kantong wallet pilihan.
     Jenisnya mengikuti induk, namanya berawalan induk ("BCA · Liburan"), saldo awalnya 0.

   Wadah pemakainya beda-beda (panel Kelola, sheet `Modal` Dashboard, dan `Sheet` di dalam panel Catat);
   pegangan lembar milik wadahnya, jadi di sini tidak ada. Jangan memakai `PanelHead`: latarnya `--base`
   dan akan jadi pita warna di dalam sheet putih. `onSaved(idPertama, semuaId)`. */
const POPULAR = [
  'BCA', 'BRI', 'Mandiri', 'BNI', 'BSI', 'Jago', 'SeaBank', 'Jenius',
  'GoPay', 'OVO', 'DANA', 'ShopeePay', 'LinkAja',
]
const KIND_TEXT = { tunai: 'Tunai', bank: 'Bank', ewallet: 'E-wallet', paylater: 'Paylater' }
const DUP_TEXT = { ada: 'Sudah ada, dilewati', dobel: 'Dobel, dilewati' }
/* Tinggi daftar: 92% area di atas keyboard (setinggi maksimum lembar) dikurangi isi lain di lembar
   (pegangan, judul, kolom, baris saran, tombol, bantalan ≈ 21 rem). Minimal 8 rem; di bawah itu
   lembar sendiri yang menggulir. */
const LIST_MAX = 'max(8rem, calc((100dvh - var(--vv-bottom, 0px)) * 0.92 - 21rem))'
const chipBase = 'flex min-h-11 shrink-0 items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3 text-left text-[15px] font-bold '

export default function AddWallet({ accounts, defaultName = '', defaultKind = 'bank', onSaved, onClose }) {
  const [text, setText] = useState(defaultName)
  /* Jenis dari pemanggil hanya dipakai bila bukan bank biasa (mis. dari ucapan "jenis e-wallet"). */
  const [over, setOver] = useState(() => (
    defaultName && (defaultKind === 'ewallet' || defaultKind === 'tunai' || defaultKind === PAYLATER)
      ? { [walletKey(defaultName)]: { kind: defaultKind } }
      : {}
  ))
  const [opening, setOpening] = useState('')
  const [akhir, setAkhir] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [indukId, setIndukId] = useState('')
  const field = useRef(null)

  /* Wallet arsip ikut dihitung (`accounts` dari pemanggil sudah memuatnya): namanya masih dipakai
     dan bisa dipulihkan, jadi tidak boleh dibuat lagi. */
  const candidates = orderByInduk(indukCandidates({ id: '' }, accounts))
  const induk = candidates.find((a) => a.id === indukId) ?? null
  const group = induk ? indukName(induk) : ''
  const prefix = group ? `${group} · ` : ''
  /* Sebagai kantong, nama yang dibandingkan adalah nama pendeknya di dalam kelompok itu. */
  const taken = accounts.map((a) => a.name)
    .concat(induk ? accounts.filter((a) => a.name.startsWith(prefix)).map((a) => kantongName(a, group)) : [])
  const entries = parseWalletDraft(text, { taken, over })
  const todo = entries.filter((e) => !e.dup)
  const single = todo.length === 1 && entries.length === 1
  const overflow = splitParts(text).length > MAX_WALLETS
  const chosen = new Set(entries.map((e) => e.key))
  const free = POPULAR.filter((n) => !accounts.some((a) => walletKey(a.name) === walletKey(n)))
  const hints = suggestWallets(text, { taken })
  const firstHint = hints.findIndex((h) => !h.ada)

  const change = (v) => { setText(v); setError('') }
  /* Chip tidak mencuri fokus (`onMouseDown`), jadi keyboard tetap terbuka dan pengguna langsung bisa
     mengetik wallet berikutnya. */
  const keepFocus = (e) => e.preventDefault()
  const pick = (h) => {
    if (h.ada) return
    change(applySuggestion(text, h.name))
    field.current?.focus()
  }
  const flip = (e) => {
    setOver((o) => ({ ...o, [e.key]: { kind: nextKind(e.kind) } }))
  }

  const submit = async (ev) => {
    ev?.preventDefault?.()
    if (todo.length === 0) return setError(entries.length ? 'Semua nama itu sudah dipakai' : 'Nama wallet wajib diisi')
    setBusy(true)
    const rows = todo.map((e) => (induk ? {
      name: kantongStoredName(group, e.name),
      kind: induk.kind,
      opening_balance: 0,
      induk_id: induk.id,
    } : {
      name: e.name,
      kind: e.kind,
      opening_balance: openingOf(e.kind, e.opening || (single ? Number(opening) || 0 : 0)),
      /* Kolom kartu hanya dikirim bila diisi, supaya tambah wallet tetap jalan sebelum migrasi kartu_wallet. */
      ...(single && e.kind !== 'tunai' && akhir.length === 4 ? { kartu_akhir: akhir } : {}),
    }))
    const { data, error: err } = await supabase.from('accounts').insert(rows).select('id')
    setBusy(false)
    /* Kolom `kind` punya batas jenis di database; sebelum migrasi paylater dijalankan, jenis ini ditolak. */
    if (err) return setError(todo.some((e) => e.kind === PAYLATER) && /kind|check/i.test(err.message) ? 'Jenis Paylater belum aktif di server. Jalankan migrasi terbaru dulu.' : err.message)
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

      <label data-guide="wallet-nama" className="block rounded-2xl border-2 border-brand-500 bg-[var(--inset)] px-4 py-2.5">
        <span className="block text-[13px] font-medium text-muted">Nama wallet · banyak sekaligus? pisahkan koma</span>
        <input ref={field} value={text} onChange={(e) => change(e.target.value)} autoComplete="off" enterKeyHint="done"
               placeholder="BCA, OVO, GoPay"
               className="block w-full bg-transparent p-0 text-[17px] font-bold text-ink placeholder:font-semibold placeholder:text-muted focus:outline-none" />
      </label>

      {/* Satu baris geser: saran saat mengetik, Populer saat tidak ada saran. */}
      {(hints.length > 0 || free.length > 0) && (
        <div className="hide-scroll -mx-1 mt-2 flex min-h-14 items-center gap-2 overflow-x-auto overscroll-x-contain px-1 py-1"
             role="group" aria-label={hints.length > 0 ? 'Saran nama wallet' : 'Wallet populer'}>
          {hints.length > 0 ? hints.map((h, i) => (
            <button key={h.slug} type="button" onMouseDown={keepFocus} onClick={() => pick(h)}
                    aria-disabled={h.ada || undefined}
                    className={chipBase + (h.ada ? 'cursor-default bg-[var(--inset)] opacity-60 ' : 'cursor-pointer ')
                      + (i === firstHint ? 'bg-brand-100 text-brand-600' : h.ada ? '' : 'bg-[var(--inset)]')}>
              <WalletMark name={h.name} kind={h.kind} size={32} />
              <span className="min-w-0">
                <span className="block whitespace-nowrap leading-tight">{h.name}</span>
                {h.ada && <span className="block whitespace-nowrap text-[12px] font-semibold leading-tight text-neg">Sudah ada</span>}
              </span>
            </button>
          )) : (
            <>
              <span className="shrink-0 pl-1 text-[13px] font-semibold text-muted">Populer</span>
              {free.map((n) => {
                const on = chosen.has(walletKey(n))
                return (
                  <button key={n} type="button" aria-pressed={on} onMouseDown={keepFocus} onClick={() => change(toggleName(text, n))}
                          className={chipBase + 'cursor-pointer ' + (on ? 'bg-brand-100 text-brand-600' : 'bg-[var(--inset)]')}>
                    <WalletMark name={n} kind={parseWalletDraft(n)[0]?.kind} size={32} />
                    <span className="whitespace-nowrap">{n}</span>
                    {on && <Icon name="check" size={14} />}
                  </button>
                )
              })}
            </>
          )}
        </div>
      )}

      {entries.length > 1 && (
        <div className="mb-1 mt-2 px-1 text-[13px] font-semibold text-muted">{entries.length} wallet</div>
      )}
      {entries.length > 0 && (
        <ul className={'hide-scroll m-0 flex list-none flex-col gap-1.5 overflow-y-auto overscroll-contain p-0 ' + (entries.length > 1 ? '' : 'mt-2')}
            style={{ maxHeight: LIST_MAX }}>
          {entries.map((e) => (
            <li key={`${e.index}-${e.key}`}
                className={'flex min-h-12 shrink-0 items-center gap-3 rounded-2xl bg-[var(--inset)] py-1.5 pl-3 pr-2 ' + (e.dup ? 'opacity-60' : '')}>
              <WalletMark name={e.name} kind={e.kind} size={32} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-bold leading-tight">{e.name}</span>
                <span className={'block truncate text-[13px] leading-tight ' + (e.dup ? 'font-semibold text-neg' : 'text-muted')}>
                  {e.dup ? DUP_TEXT[e.dup] : induk ? `Kantong ${group}` : e.opening > 0 ? `${e.kind === PAYLATER ? 'Tagihan saat ini' : 'Saldo awal'} ${rupiah(e.opening)}` : 'Otomatis dikenali'}
                </span>
              </span>
              {!e.dup && !induk && (
                <button type="button" onClick={() => flip(e)}
                        aria-label={`Jenis ${KIND_TEXT[e.kind]}. Ketuk untuk ubah ke ${KIND_TEXT[nextKind(e.kind)]}`}
                        className="flex min-h-9 shrink-0 cursor-pointer items-center gap-1 rounded-full bg-[var(--chip)] px-3 text-[13px] font-bold text-brand-600">
                  {KIND_TEXT[e.kind]}
                  <Icon name="av-transfer" size={12} />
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

      {todo.length > 0 && candidates.length > 0 && (
        <div className="mt-4">
          <label htmlFor="aw-induk" className="mb-2 block px-1 text-[14px] font-bold text-muted">Jadikan kantong dari…</label>
          <div className="soft-form">
            <select id="aw-induk" className={input + ' !min-h-12 font-bold'} value={indukId} onChange={(e) => { setIndukId(e.target.value); setError('') }}>
              <option value="">Bukan kantong, wallet biasa</option>
              {candidates.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
        </div>
      )}

      {single && !induk && (
        <div className="mt-4 rounded-card bg-[var(--inset)] px-5">
          <div className="flex min-h-16 items-center justify-between gap-3">
            <span className="shrink-0">
              <span className="block text-[16px] font-bold leading-tight">{todo[0].kind === PAYLATER ? 'Tagihan saat ini' : 'Saldo awal'}</span>
              <span className="block text-[13px] text-muted">{todo[0].kind === PAYLATER ? 'Opsional · utang paylater yang belum dibayar' : 'Opsional'}</span>
            </span>
            {/* Rp + angka rata kanan sebagai satu kesatuan (field-sizing: lebar input
                mengikuti isinya). Browser tanpa field-sizing jatuh ke tampilan lama. */}
            <div className="min-w-0 flex-1 [&>div]:justify-end [&_input]:w-auto [&_input]:min-w-0 [&_input]:text-right [&_input]:[field-sizing:content]">
              <MoneyInput bare value={opening} onChange={setOpening} />
            </div>
          </div>
        </div>
      )}
      {single && !induk && todo[0].kind !== 'tunai' && (
        <div className="mt-3 rounded-card bg-[var(--inset)] px-5">
          <label htmlFor="aw-akhir" className="flex min-h-16 items-center justify-between gap-3">
            <span className="shrink-0">
              <span className="block text-[16px] font-bold leading-tight">4 digit terakhir</span>
              <span className="block text-[13px] text-muted">Opsional · tampil di kartu</span>
            </span>
            <AkhirField id="aw-akhir" value={akhir} onChange={setAkhir}
                        className="w-24 min-w-0 bg-transparent p-0 text-right text-[17px] font-bold tabular-nums tracking-widest text-ink placeholder:font-semibold placeholder:text-muted focus:outline-none" />
          </label>
        </div>
      )}
      {induk && (
        <p className="m-0 mt-3 px-1 text-[13px] text-muted">Kantong baru mulai dari Rp 0. Pindahkan saldo lewat transfer dari {group}.</p>
      )}
      {entries.length > 1 && !induk && (
        <p className="m-0 mt-3 px-1 text-[13px] text-muted">Saldo awal: tulis di belakang nama, misalnya “OVO 150rb” atau “Jago 2jt”. Untuk paylater, itu tagihan saat ini.</p>
      )}

      {error && <p role="alert" className="mb-0 mt-3 text-[13px] font-semibold text-neg">{error}</p>}
      <button data-guide="wallet-simpan" className={pillBtn + ' mt-4 w-full !min-h-[52px] !text-[17px]'} disabled={busy || todo.length === 0}>
        <span className="min-w-0 truncate">{label}</span>
      </button>
    </form>
  )
}
