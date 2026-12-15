import { useEffect, useState } from 'react'
import { walletLabel } from '../../lib/finance/walletInduk'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import { pillBtn, pillBtn2, pillDanger } from '../../lib/view/ui'
import { useToastFrom, toast } from '../../lib/view/toast'
import { lockScroll, unlockScroll } from '../../lib/view/scrolllock'
import { useEscape } from '../../lib/util/escape'
import { saveOp, isNetworkError } from '../../lib/data/offline'
import { applyPayment, cashflowTx, deleteNote, dueAmount, installmentOn, interestOf, owed, today } from '../../lib/finance/debts'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import { Switch } from '../ui/Controls'

/* Lembar dan dialog Hutang & Piutang (gaya One UI, sama dengan Wallet/Kategori):
   - `PaymentSheet`: isi `BottomSheet` "Catat pelunasan" dengan papan angka;
   - `DeleteDebt`: dialog Hapus di tengah layar.
   Keduanya dipasang `DebtReceivable` DI ATAS halaman rincian, jadi rincian tetap
   terlihat di belakangnya dan back (gestur/tombol sistem) menutup lembarnya saja. */

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'back']
const keyCls = 'grid h-12 cursor-pointer place-items-center rounded-box bg-[var(--inset)] text-[24px] font-semibold tabular-nums'

export function PaymentSheet({ debt, accounts, userId, onSaved, initialAmount = 0, payWalletId = null }) {
  /* Yang harus dibayar = sisa pokok + bunga berjalan; pelunasan membayar bunga lebih dulu (lib/finance/debts.js). */
  const [now] = useState(() => new Date())
  const remaining = owed(debt, now)
  const interest = interestOf(debt, now).total
  const first = initialAmount > 0 ? initialAmount : installmentOn(debt) ? dueAmount(debt, now) : 0
  const [digits, setDigits] = useState(first > 0 ? String(Math.min(first, remaining)) : '')
  const [affects, setAffects] = useState(debt.affects_cashflow ?? true)
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)

  /* Wallet mengikuti pilihan dari suara, lalu pencatatan awal (mockup tidak punya
     pemilih di sini). Data tanpa wallet jatuh ke wallet aktif pertama. */
  const usable = accounts.filter((a) => !a.archived_at || a.id === debt.wallet_id)
  const wallet = usable.find((a) => a.id === (payWalletId ?? debt.wallet_id)) ?? usable[0]
  const amt = Number(digits) || 0
  const piutang = debt.type === 'piutang'

  const press = (k) => {
    setError('')
    setDigits((cur) => {
      if (k === 'back') return cur.slice(0, -1)
      const next = (cur + k).replace(/^0+/, '')
      if (next.length > 13) return cur
      /* Tidak boleh melebihi sisa: dijepit, bukan ditolak, supaya ketikan tidak terasa hilang. */
      return Number(next) > remaining ? String(remaining) : next
    })
  }

  const submit = async () => {
    if (!amt || amt <= 0) return setError('Jumlah wajib diisi')
    if (amt > remaining) return setError('Jumlah tidak boleh lebih dari sisa')
    if (affects && !wallet) return setError('Wallet tidak ditemukan')
    // Bayar hutang = kas keluar.
    if (affects && !piutang && amt > Number(wallet.balance || 0)) return setError('Saldo wallet tidak mencukupi')
    setBusy(true)
    setError('')

    const walletId = wallet?.id
    const note = piutang
      ? `Pelunasan piutang dari ${debt.contact_name}`
      : `Pelunasan hutang ke ${debt.contact_name}`
    const res = applyPayment(debt, amt, now)

    const queuePay = (uid) => {
      const payment = {
        id: crypto.randomUUID(), debt_id: debt.id, user_id: uid, amount: amt,
        wallet_id: affects ? walletId : null, affects_cashflow: !!affects,
        note: null, paid_at: today(),
      }
      const cash = affects ? cashflowTx({
        userId: uid, walletId, kind: piutang ? 'pemasukan' : 'pengeluaran', amount: amt, note,
      }) : null
      saveOp(uid, 'debt_pay', {
        debtId: debt.id, payment, ...(cash ? { cashflow: cash } : {}),
        debtUpdate: { ...res.update, updated_at: new Date().toISOString() },
      })
      toast.success('Dicatat, akan dikirim saat online')
      onSaved()
    }

    try {
      const uid = userId || (await supabase.auth.getUser()).data?.user?.id
      if (!uid) throw new Error('Tidak ada sesi')
      if (!navigator.onLine) { queuePay(uid); return }

      const { data: payment, error: payErr } = await supabase.from('debt_payments').insert({
        debt_id: debt.id,
        user_id: uid,
        amount: amt,
        wallet_id: affects ? walletId : null,
        affects_cashflow: affects,
        note: null,
        paid_at: today(),
      }).select().single()
      if (payErr) {
        if (isNetworkError(payErr)) { queuePay(uid); return }
        throw payErr
      }

      if (affects) {
        const { error: txErr } = await supabase.from('transactions').insert(cashflowTx({
          userId: uid, walletId, kind: piutang ? 'pemasukan' : 'pengeluaran', amount: amt, note,
        }))
        if (txErr) {
          await supabase.from('debt_payments').delete().eq('id', payment.id)
          if (isNetworkError(txErr)) { queuePay(uid); return }
          throw new Error(`Gagal mencatat transaksi: ${txErr.message}`)
        }
      }

      const { error: debtErr } = await supabase.from('debts').update({
        ...res.update,
        updated_at: new Date().toISOString(),
      }).eq('id', debt.id)
      if (debtErr) throw new Error(`Pelunasan tercatat, tapi gagal memperbarui status: ${debtErr.message}`)

      toast.success(res.status === 'paid' ? 'Lunas!' : 'Pelunasan berhasil dicatat')
      onSaved()
    } catch (err) {
      if (isNetworkError(err)) {
        const uid = userId || (await supabase.auth.getUser().catch(() => ({}))).data?.user?.id
        if (uid) { queuePay(uid); return }
      }
      setError(err?.message || 'Gagal menyimpan')
    } finally {
      setBusy(false)
    }
  }

  const hint = !affects
    ? 'Hanya dicatat, saldo tidak berubah'
    : `Uang ${piutang ? 'masuk ke' : 'keluar dari'} ${wallet ? walletLabel(wallet, usable) : 'wallet'}`

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h3 className="m-0 min-w-0 flex-1 truncate text-[22px] font-extrabold tracking-tight">Catat pelunasan</h3>
        <span className="max-w-[40%] shrink-0 truncate rounded-full bg-[var(--chip)] px-4 py-1.5 text-[14px] font-bold text-brand-600">
          {debt.contact_name}
        </span>
      </div>

      <div className="mt-3 text-center">
        <div className="text-[15px] font-semibold text-muted">{piutang ? 'Jumlah dibayar' : 'Jumlah dilunasi'}</div>
        <div aria-live="polite"
             className={'mt-0.5 break-words text-[44px] font-extrabold leading-[1.1] tracking-tight tabular-nums ' + (amt ? '' : 'text-muted')}>
          {rupiah(amt)}
        </div>
        <div className="mt-1 text-[14px] text-muted">
          Sisa {rupiah(remaining)}{interest > 0 ? ` (termasuk bunga ${rupiah(interest)})` : ''} ·{' '}
          <button type="button" onClick={() => { setError(''); setDigits(String(remaining)) }}
                  className="cursor-pointer font-bold text-brand-600">
            Lunasi semua
          </button>
        </div>
      </div>

      <div className="mt-3 flex min-h-14 items-center justify-between gap-3 rounded-box bg-[var(--inset)] px-4 py-2">
        <div className="min-w-0">
          <div className="text-[15px] font-bold leading-tight">Masukkan ke saldo</div>
          <div className="truncate text-[13.5px] text-muted">{hint}</div>
        </div>
        <Switch checked={affects} onChange={(v) => { setAffects(v); setError('') }} label="Masukkan ke saldo" />
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label="Papan angka">
        {KEYS.map((k) => (
          <button key={k} type="button" className={keyCls} onClick={() => press(k)}
                  aria-label={k === 'back' ? 'Hapus satu angka' : k}>
            {k === 'back' ? <Icon name="backspace" size={22} /> : k}
          </button>
        ))}
      </div>

      <button type="button" onClick={submit} disabled={busy || amt <= 0}
              className={pillBtn + ' mt-3.5 w-full !min-h-14 !text-[17px]'}>
        {busy ? 'Menyimpan…' : 'Catat pelunasan'}
      </button>
    </div>
  )
}

/* Dialog Hapus di tengah layar. Teks konsekuensi dihitung dari pelunasan yang
   sudah dimuat halaman rincian, jadi ukuran dan kalimatnya final sejak frame
   pertama (tidak memuat dulu lalu berubah). `onConfirm` mengembalikan true bila
   berhasil; kegagalan ditampilkan pemanggil lewat toast dan dialog tetap terbuka. */
export function DeleteDebt({ debt, payments, accounts, onConfirm, onClose, closing = false }) {
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    lockScroll()
    return unlockScroll
  }, [])
  useEscape(onClose, { active: !busy && !closing, priority: 20 })

  const run = async () => {
    setBusy(true)
    try { await onConfirm() } finally { setBusy(false) }
  }

  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="dd-t" aria-describedby="dd-m"
         className={'fixed inset-0 z-[46] flex items-center justify-center scrim-dialog p-5 ' + (closing ? 'anim-fade-out' : 'anim-fade')}>
      <button type="button" aria-label="Tutup" onClick={busy || closing ? undefined : onClose}
              className="absolute inset-0 touch-none cursor-default" />
      <div className={'surface relative w-full max-w-sm rounded-[32px] border border-line bg-white p-6 overlay-flat ' + (closing ? 'anim-sheet-out' : 'anim-sheet')}>
        <IconTile icon="trash" tint="red" size={56} className="mx-auto" />
        <h3 id="dd-t" className="m-0 mt-4 text-center text-[22px] font-extrabold tracking-tight">
          Hapus data {debt.contact_name}?
        </h3>
        <p id="dd-m" className="mb-0 mt-2 text-center text-[15px] leading-snug text-muted">
          {deleteNote(debt, payments, accounts)}
        </p>
        <div className="mt-6 flex gap-3">
          <button type="button" className={pillBtn2 + ' min-w-0 flex-1'} onClick={onClose} disabled={busy}>Batal</button>
          <button type="button" className={pillDanger + ' min-w-0 flex-1'} onClick={run} disabled={busy}>
            {busy ? 'Menghapus…' : 'Hapus'}
          </button>
        </div>
      </div>
    </div>
  )
}
