import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rpcHilang } from '../../lib/data/rpc'
import { rupiah, WALLET_KIND } from '../../lib/util/format'
import { clock } from '../../lib/util/dates'
import { indukName, newKantong, planPindahSaldo } from '../../lib/finance/walletInduk'
import { pillBtn, input } from '../../lib/view/ui'
import { toast, useToastFrom } from '../../lib/view/toast'
import MoneyInput from '../ui/MoneyInput'
import Icon from '../ui/Icon'
import WalletMark from './WalletMark'

/* Lembar-lembar kantong di Kelola (docs/kantong.md, fase 4). Semuanya isi `BottomSheet` milik Manage, jadi
   tanpa pegangan dan tanpa penutup sendiri.

   - `AddKantong`: kantong baru di bawah satu wallet induk. Jenisnya sama dengan induk (tunai tetap tunai).
     Saldo awal selalu 0; saldo hanya bisa datang dari induk lewat transfer biasa, jadi total tidak berubah
     dan rantai saldo tetap utuh. Kantong + transfernya dibuat lewat satu fungsi database (`buat_kantong`),
     jadi gagal sebagian tidak mungkin terjadi. Bila fungsinya belum ada (migrasi belum jalan), dipakai jalur
     lama: dua langkah, dengan kantong yang baru dibuat dibatalkan bila transfernya gagal.
   - `PilihWallet`: memilih satu wallet dari daftar (induk bagi wallet yang dijadikan kantong, atau wallet
     utama bagi kelompok lama). */

const today = () => new Date().toLocaleDateString('en-CA')

export function AddKantong({ induk, accounts, onDone }) {
  const [name, setName] = useState('')
  const [move, setMove] = useState('')
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)
  const group = indukName(induk)
  const saldo = Number(induk.balance) || 0

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    const made = newKantong(induk, name, accounts)
    if (made.error) return setError(made.error)
    const plan = planPindahSaldo(induk, move)
    if (plan.error) return setError(plan.error)
    setBusy(true)
    const atomik = await supabase.rpc('buat_kantong', {
      p_induk: induk.id,
      p_name: made.row.name,
      p_move: plan.amount,
      p_note: `Pindah ke ${name.trim()}`,
      p_on: today(),
      p_time: clock(),
    })
    if (!atomik.error) { setBusy(false); return onDone() }
    if (!rpcHilang(atomik.error)) { setBusy(false); return setError(atomik.error.message) }
    /* Jalur lama (migrasi kantong_atomik belum dijalankan). */
    const id = crypto.randomUUID()
    const { error: err } = await supabase.from('accounts').insert({ id, ...made.row })
    if (err) { setBusy(false); return setError(err.message) }
    if (plan.amount > 0) {
      const { error: txErr } = await supabase.from('transactions').insert({
        id: crypto.randomUUID(),
        kind: 'transfer',
        account_id: induk.id,
        to_account_id: id,
        category_id: null,
        amount: plan.amount,
        note: `Pindah ke ${name.trim()}`,
        occurred_on: today(),
        occurred_time: clock(),
      })
      if (txErr) {
        /* Pembatalan juga bisa gagal (koneksi putus): jangan diam, kantong kosongnya masih ada dan harus dihapus manual. */
        const undo = await supabase.from('accounts').delete().eq('id', id)
        setBusy(false)
        if (undo.error) {
          /* Lembar ikut tertutup, jadi pesannya lewat toast global supaya tidak hilang bersama lembar. */
          toast.error(`Saldo gagal dipindahkan dan kantong ${name.trim()} sudah terbuat. Hapus atau pakai kantong itu.`)
          return onDone()
        }
        return setError(`Kantong dibatalkan, saldo gagal dipindahkan: ${txErr.message}`)
      }
    }
    setBusy(false)
    onDone()
  }

  return (
    <form onSubmit={submit}>
      <div className="flex items-center gap-4">
        <WalletMark name={induk.name} kind={induk.kind} size={44} />
        <div className="min-w-0 flex-1">
          <h3 className="m-0 text-[22px] font-extrabold leading-tight tracking-tight">Tambah kantong</h3>
          <p className="m-0 truncate text-[15px] text-muted">di {group} · {WALLET_KIND[induk.kind]}</p>
        </div>
      </div>

      <label htmlFor="kt-name" className="mb-2 mt-5 block text-[14px] font-bold text-muted">Nama kantong</label>
      <div className="soft-form">
        <input id="kt-name" className={input + ' !min-h-12 font-bold'} value={name} placeholder="Liburan, Darurat, Uang belanja"
               onChange={(e) => { setName(e.target.value); setError('') }} autoFocus autoComplete="off" />
      </div>

      <div className="mt-4 rounded-card bg-[var(--inset)] px-5">
        <div className="flex min-h-16 items-center justify-between gap-3">
          <span className="shrink-0">
            <span className="block text-[16px] font-bold leading-tight">Pindahkan saldo</span>
            <span className="block text-[13px] text-muted">Opsional · tersedia {rupiah(saldo)}</span>
          </span>
          <div className="min-w-0 flex-1 [&>div]:justify-end [&_input]:w-auto [&_input]:min-w-0 [&_input]:text-right [&_input]:[field-sizing:content]">
            <MoneyInput bare value={move} onChange={(v) => { setMove(v); setError('') }} />
          </div>
        </div>
      </div>
      <p className="m-0 mt-2 px-1 text-[13px] text-muted">
        Dikosongkan, kantong mulai dari Rp 0. Saldo yang dipindahkan dicatat sebagai transfer dari {group}.
      </p>

      <button className={pillBtn + ' mt-5 w-full !min-h-14 !text-[17px]'} disabled={busy}>
        {busy ? 'Menyimpan…' : 'Tambah kantong'}
      </button>
    </form>
  )
}

/* Pilih satu wallet. `options`: [{ id, name, kind, sub }]. `onConfirm(id)` mengembalikan teks galat (atau kosong
   bila berhasil, dan pemanggil yang menutup lembar). */
export function PilihWallet({ title, desc, options, confirmLabel, onConfirm }) {
  const [sel, setSel] = useState(options[0]?.id ?? '')
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)

  const run = async () => {
    if (!sel || busy) return
    setBusy(true)
    const msg = await onConfirm(sel)
    setBusy(false)
    if (msg) setError(msg)
  }

  return (
    <div>
      <h3 className="m-0 text-[22px] font-extrabold tracking-tight">{title}</h3>
      {desc && <p className="mb-0 mt-1 text-[14px] leading-snug text-muted">{desc}</p>}

      {options.length === 0 ? (
        <p className="mb-0 mt-5 text-[14px] text-neg">Belum ada wallet lain yang bisa dipilih.</p>
      ) : (
        <ul role="radiogroup" aria-label={title} className="m-0 mt-4 flex max-h-[45vh] list-none flex-col gap-1.5 overflow-y-auto overscroll-contain p-0">
          {options.map((o) => {
            const on = sel === o.id
            return (
              <li key={o.id}>
                <button type="button" role="radio" aria-checked={on} onClick={() => setSel(o.id)}
                        className={'flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-2xl py-2 pl-3 pr-4 text-left '
                          + (on ? 'bg-brand-100 text-brand-600' : 'bg-[var(--inset)]')}>
                  <WalletMark name={o.name} kind={o.kind} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-bold leading-tight">{o.name}</span>
                    {o.sub && <span className="block truncate text-[13px] text-muted">{o.sub}</span>}
                  </span>
                  {on && <Icon name="check" size={16} />}
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <button type="button" className={pillBtn + ' mt-5 w-full !min-h-14 !text-[17px]'} onClick={run} disabled={busy || !sel}>
        {busy ? 'Menyimpan…' : confirmLabel}
      </button>
    </div>
  )
}
