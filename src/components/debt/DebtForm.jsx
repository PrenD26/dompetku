import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import { pillBtn } from '../../lib/view/ui'
import { toast, useToastFrom } from '../../lib/view/toast'
import { useViewLayer } from '../../lib/view/history'
import { useHeldPanel } from '../../lib/view/panel'
import { addMonths } from '../../lib/util/dates'
import { saveOp, isNetworkError } from '../../lib/data/offline'
import { cashflowTx, parseMoney } from '../../lib/finance/debts'
import DateField from '../ui/DateField'
import Icon from '../ui/Icon'
import MoneyInput from '../ui/MoneyInput'
import SegTabs from '../ui/SegTabs'
import WalletMark from '../wallet/WalletMark'
import KelolaHead, { KCARD } from '../layout/KelolaHead'
import { Switch } from '../ui/Controls'
import { BottomSheet } from '../wallet/WalletSheets'
import { orderByInduk, walletLabel } from '../../lib/finance/walletInduk'

/* Halaman Tambah dan Edit Hutang & Piutang (satu bentuk, gaya One UI): kartu
   berisi kolom-kolom bulat, kartu "Masukkan ke saldo" dengan baris Wallet, dan
   tombol Simpan yang menempel di kaki layar.

   Back: tombol kembali dan gestur sistem sama-sama menutup halaman ini (diatur
   induknya lewat `useViewLayer`). Pemilih wallet adalah lembar di atasnya dan
   punya entri riwayat sendiri (kunci `sheet`), jadi back pertama hanya menutup
   lembar itu. */

const BOX = 'rounded-box bg-[var(--inset)] px-4 py-3'
const LABEL = 'block text-[13px] font-semibold text-muted'
const BARE = 'mt-0.5 block w-full bg-transparent p-0 text-[20px] font-bold text-ink placeholder:font-semibold placeholder:text-muted focus:outline-none'
const BARE_AREA = 'mt-0.5 block min-h-[76px] w-full resize-none bg-transparent p-0 text-[17px] font-semibold leading-snug text-ink placeholder:font-medium placeholder:text-muted focus:outline-none'

function Field({ id, label, children }) {
  return (
    <div className={BOX}>
      <label htmlFor={id} className={LABEL}>{label}</label>
      {children}
    </div>
  )
}

function DueField({ value, onChange }) {
  const shortcuts = [
    { label: 'Minggu depan', date: new Date(Date.now() + 7 * 86400000).toLocaleDateString('en-CA') },
    { label: '1 bulan', date: addMonths(1) },
    { label: '3 bulan', date: addMonths(3) },
  ]
  return (
    <div className="rounded-box bg-[var(--inset)] px-4 py-0.5">
      <DateField bare label="Jatuh tempo (opsional)" title="Jatuh tempo" placeholder="Belum diatur"
                 value={value} shortcuts={shortcuts} onChange={onChange} onClear={() => onChange('')} />
    </div>
  )
}

/* Ruang untuk tombol Simpan yang menempel: latarnya `--base` supaya isi yang
   digulir di bawahnya tidak tembus pandang.

   `-mb-[…]` membatalkan padding bawah KelolaFrame (1.75rem / jarak aman): bilah
   ini sudah punya jarak aman sendiri, jadi padding itu hanya menambah rentang
   gulir yang isinya kosong. `mt-0` (dulu `mt-6`): jarak ke kartu di atasnya cukup
   dari `pt-3`; margin 24 px itu ikut dihitung sebagai tinggi halaman sehingga
   halaman yang sebenarnya muat tetap bisa digulir ±50 px. */
function SaveBar({ busy, disabled, label }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-3 -mb-[max(1.75rem,env(safe-area-inset-bottom))] mt-0 bg-[var(--base)] px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-3">
      <button type="submit" disabled={busy || disabled} className={pillBtn + ' w-full !min-h-14 !text-[17px]'}>
        {busy ? 'Menyimpan…' : label}
      </button>
    </div>
  )
}

const TYPE_HINT = {
  piutang: 'Saya menghutangi orang lain',
  hutang: 'Saya berhutang ke orang lain/bank',
}

export function DebtForm({ accounts, userId, onSaved, onBack, prefill = null }) {
  const wallets = accounts.filter((a) => !a.archived_at)
  const [type, setType] = useState(prefill?.type ?? 'piutang') // piutang = orang berhutang ke saya, hutang = saya berhutang
  const [contactName, setContactName] = useState(prefill?.contact ?? '')
  const [amount, setAmount] = useState(prefill?.amount ? String(prefill.amount) : '')
  const [walletId, setWalletId] = useState(
    (prefill?.walletId && wallets.some((a) => a.id === prefill.walletId) ? prefill.walletId : wallets[0]?.id) || '',
  )
  const [affects, setAffects] = useState(true)
  const [dueDate, setDueDate] = useState('')
  const [description, setDescription] = useState(prefill?.note ?? '')
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)

  const [pick, setPick] = useState(false)
  /* `|| null`: useHeldPanel menganggap `false` sebagai nilai (bukan kosong), sehingga
     lembar langsung ter-mount saat halaman dibuka. */
  const held = useHeldPanel(pick || null)
  useViewLayer(pick, () => setPick(false), 'sheet')

  const wallet = wallets.find((a) => a.id === walletId)
  const piutang = type === 'piutang'

  const submit = async (e) => {
    e.preventDefault()
    if (!contactName.trim()) return setError('Nama orang/bank wajib diisi')
    const amt = parseMoney(amount)
    if (!amt || amt <= 0) return setError('Jumlah wajib diisi')
    if (affects) {
      if (!wallet) return setError('Pilih wallet')
      // Piutang = saya meminjamkan uang -> kas keluar.
      if (piutang && amt > Number(wallet.balance || 0)) return setError('Saldo wallet tidak mencukupi')
    }
    setBusy(true)
    setError('')

    const name = contactName.trim()
    const desc = description.trim()
    /* Dibangun sekali per kirim: jalur online dan antrean offline memakai id yang sama. */
    let pack = null
    const build = (uid) => {
      if (pack) return pack
      const debt = {
        id: crypto.randomUUID(),
        user_id: uid,
        type,
        contact_name: name,
        amount: amt,
        remaining: amt,
        wallet_id: affects ? walletId : null,
        affects_cashflow: affects,
        description: desc || null,
        due_date: dueDate || null,
        status: 'active',
      }
      const cash = affects ? cashflowTx({
        userId: uid,
        walletId,
        kind: piutang ? 'pengeluaran' : 'pemasukan',
        amount: amt,
        note: `${piutang ? 'Piutang ke' : 'Hutang dari'} ${name}${desc ? ' - ' + desc : ''}`,
      }) : null
      pack = { debt, cash }
      return pack
    }
    const queue = (uid) => {
      const { debt, cash } = build(uid)
      saveOp(uid, 'debt_create', { debt, ...(cash ? { cashflow: cash } : {}) })
      toast.success('Dicatat, akan dikirim saat online')
      onSaved()
    }

    try {
      const uid = userId || (await supabase.auth.getUser()).data?.user?.id
      if (!uid) throw new Error('Tidak ada sesi')
      const { debt, cash } = build(uid)

      if (!navigator.onLine) { queue(uid); return }

      const { error: debtErr } = await supabase.from('debts').insert(debt)
      if (debtErr) {
        if (isNetworkError(debtErr)) { queue(uid); return }
        throw debtErr
      }

      if (cash) {
        const { error: txErr } = await supabase.from('transactions').insert(cash)
        if (txErr) {
          await supabase.from('debts').delete().eq('id', debt.id)
          if (isNetworkError(txErr)) { queue(uid); return }
          throw new Error(`Gagal mencatat transaksi: ${txErr.message}`)
        }
      }

      toast.success('Berhasil disimpan')
      onSaved()
    } catch (err) {
      if (isNetworkError(err)) {
        const uid = userId || (await supabase.auth.getUser().catch(() => ({}))).data?.user?.id
        if (uid) { queue(uid); return }
      }
      setError(err?.message || 'Gagal menyimpan')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <KelolaHead title="Tambah" onBack={onBack} />

      <SegTabs className="mt-4" label="Tipe"
               items={[{ key: 'piutang', label: 'Piutang' }, { key: 'hutang', label: 'Hutang' }]}
               value={type} onChange={(k) => { setType(k); setError('') }} itemClass="min-h-11 text-[14px]" />
      <p className="mb-0 mt-2 px-2 text-[14px] text-muted">{TYPE_HINT[type]}</p>

      <div className={KCARD + ' mt-3 space-y-2 p-2.5'}>
        <Field id="debt-name" label={piutang ? 'Nama peminjam' : 'Nama pemberi pinjaman / bank'}>
          <input id="debt-name" className={BARE} value={contactName} maxLength={60} autoComplete="off"
                 placeholder="Contoh: Budi / Bank ABC" onChange={(e) => setContactName(e.target.value)} />
        </Field>
        <Field id="debt-amount" label="Jumlah">
          <MoneyInput bare large id="debt-amount" value={amount} onChange={(v) => { setAmount(v); setError('') }} />
        </Field>
        <DueField value={dueDate} onChange={setDueDate} />
        <Field id="debt-note" label="Catatan (opsional)">
          <textarea id="debt-note" className={BARE_AREA} rows={3} value={description} maxLength={120} autoComplete="off"
                    placeholder="Keterangan tambahan" onChange={(e) => setDescription(e.target.value)} />
        </Field>
      </div>

      <section className={KCARD + ' mt-3 px-4'}>
        <div className="flex min-h-[72px] items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <div className="text-[17px] font-bold leading-tight">Masukkan ke saldo</div>
            <div className="text-[14px] text-muted">
              {affects
                ? (piutang ? 'Uang keluar dari wallet' : 'Uang masuk ke wallet')
                : 'Hanya dicatat, saldo tidak berubah'}
            </div>
          </div>
          <Switch checked={affects} onChange={(v) => { setAffects(v); setError('') }} label="Masukkan ke saldo" />
        </div>
        {affects && (
          <>
            <div aria-hidden="true" className="h-px bg-line" />
            <button type="button" onClick={() => setPick(true)} disabled={wallets.length === 0}
                    className="flex min-h-16 w-full cursor-pointer items-center justify-between gap-3 py-3 text-left">
              <span className="text-[16px] text-muted">Wallet</span>
              <span className="flex min-w-0 items-center gap-2">
                {wallet && <WalletMark name={wallet.name} kind={wallet.kind} size={28} />}
                <b className="truncate text-[17px] font-extrabold">{wallet ? walletLabel(wallet, wallets) : 'Pilih wallet'}</b>
                <Icon name="chevron-right" size={16} className="shrink-0 text-muted opacity-70" />
              </span>
            </button>
          </>
        )}
      </section>

      <SaveBar busy={busy} label="Simpan" />

      {held.mounted && (
        <BottomSheet label="Pilih wallet" onClose={() => setPick(false)} closing={held.closing}>
          <h3 className="m-0 text-[22px] font-extrabold tracking-tight">Pilih wallet</h3>
          <div className="mt-4 overflow-hidden rounded-card bg-[var(--inset)]">
            {orderByInduk(wallets).map((a) => {
              const on = a.id === walletId
              return (
                <button key={a.id} type="button" aria-pressed={on}
                        onClick={() => { setWalletId(a.id); setError(''); setPick(false) }}
                        className="relative flex min-h-[68px] w-full cursor-pointer items-center gap-3 px-4 py-3 text-left [&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-4 [&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 [&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line">
                  <WalletMark name={a.name} kind={a.kind} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-bold leading-tight">{walletLabel(a, wallets)}</span>
                    <span className="block text-[13.5px] tabular-nums text-muted">{rupiah(a.balance)}</span>
                  </span>
                  {on && <Icon name="check" size={18} className="shrink-0 text-brand-600" />}
                </button>
              )
            })}
          </div>
        </BottomSheet>
      )}
    </form>
  )
}

/* Edit: bentuk yang sama, tanpa tipe dan tanpa wallet (pengaruh kas ditetapkan
   saat dicatat). Jumlah terkunci bila sudah ada pelunasan (`locked`, dari data
   yang sudah dimuat induk); pemeriksaan di server di bawah tetap jadi sabuk
   pengaman bila data basi. */
export function DebtEdit({ debt, accounts = [], locked = false, onSaved, onBack }) {
  const [contactName, setContactName] = useState(debt.contact_name || '')
  const [amount, setAmount] = useState(String(debt.amount))
  const [dueDate, setDueDate] = useState(debt.due_date || '')
  const [description, setDescription] = useState(debt.description || '')
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (!contactName.trim()) return setError('Nama wajib diisi')
    const amt = parseMoney(amount)
    if (!amt || amt <= 0) return setError('Jumlah wajib diisi')
    if (!navigator.onLine) return setError('Butuh koneksi internet untuk mengubah data ini')
    setBusy(true)
    setError('')
    try {
      const { data: pays, error: paysErr } = await supabase.from('debt_payments').select('id').eq('debt_id', debt.id)
      if (paysErr) {
        if (isNetworkError(paysErr)) { setBusy(false); return setError('Butuh koneksi internet untuk mengubah data ini') }
        throw paysErr
      }
      if (pays && pays.length > 0 && amt !== Number(debt.amount)) {
        setBusy(false)
        return setError('Tidak bisa mengubah jumlah karena sudah ada pelunasan')
      }

      const noPayments = !pays || pays.length === 0
      const delta = amt - Number(debt.amount || 0)
      const needsCorrection = noPayments && delta !== 0 && debt.affects_cashflow && debt.wallet_id

      let correctionTxId = null
      if (needsCorrection) {
        // Piutang awal = kas keluar (pengeluaran). Hutang awal = kas masuk (pemasukan).
        const baseKind = debt.type === 'piutang' ? 'pengeluaran' : 'pemasukan'
        const reverseKind = baseKind === 'pengeluaran' ? 'pemasukan' : 'pengeluaran'
        const kind = delta > 0 ? baseKind : reverseKind
        const correctionAmt = Math.abs(delta)
        if (kind === 'pengeluaran') {
          const wallet = accounts.find((a) => a.id === debt.wallet_id)
          if (wallet && correctionAmt > Number(wallet.balance || 0)) {
            setBusy(false)
            return setError('Saldo wallet tidak mencukupi untuk menyesuaikan jumlah')
          }
        }
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) throw new Error('Tidak ada sesi')
        const tx = cashflowTx({
          userId: user.id,
          walletId: debt.wallet_id,
          kind,
          amount: correctionAmt,
          note: `Koreksi ${debt.type === 'piutang' ? 'piutang' : 'hutang'} - ${contactName.trim() || debt.contact_name || ''}`.trim(),
        })
        const { error: txErr } = await supabase.from('transactions').insert(tx)
        if (txErr) {
          if (isNetworkError(txErr)) { setBusy(false); return setError('Butuh koneksi internet untuk mengubah data ini') }
          throw new Error(`Gagal menyesuaikan saldo: ${txErr.message}`)
        }
        correctionTxId = tx.id
      }

      const update = {
        contact_name: contactName.trim(),
        amount: amt,
        description: description.trim() || null,
        due_date: dueDate || null,
        updated_at: new Date().toISOString(),
      }
      if (noPayments) {
        update.remaining = amt
        if (debt.status === 'paid' && amt > 0) update.status = 'active'
      } else {
        update.remaining = debt.remaining
      }
      const { error: upErr } = await supabase.from('debts').update(update).eq('id', debt.id)
      if (upErr) {
        if (correctionTxId) await supabase.from('transactions').delete().eq('id', correctionTxId)
        if (isNetworkError(upErr)) { setBusy(false); return setError('Butuh koneksi internet untuk mengubah data ini') }
        throw upErr
      }
      toast.success('Berhasil diperbarui')
      onSaved()
    } catch (err) {
      if (isNetworkError(err)) setError('Butuh koneksi internet untuk mengubah data ini')
      else setError(err?.message || 'Gagal memperbarui')
    } finally {
      setBusy(false)
    }
  }

  const piutang = debt.type === 'piutang'
  return (
    <form onSubmit={submit} noValidate>
      <KelolaHead title="Edit" onBack={onBack} />
      <p className="mb-0 mt-2 px-2 text-[14px] text-muted">
        {piutang ? 'Piutang' : 'Hutang'} · {TYPE_HINT[debt.type]}
      </p>

      <div className={KCARD + ' mt-3 space-y-2 p-2.5'}>
        <Field id="debt-name" label={piutang ? 'Nama peminjam' : 'Nama pemberi pinjaman / bank'}>
          <input id="debt-name" className={BARE} value={contactName} maxLength={60} autoComplete="off"
                 onChange={(e) => setContactName(e.target.value)} />
        </Field>
        <Field id="debt-amount" label={locked ? 'Jumlah · terkunci karena sudah ada pelunasan' : 'Jumlah'}>
          {locked
            ? <div className="mt-0.5 text-[26px] font-extrabold tabular-nums text-muted">{rupiah(debt.amount)}</div>
            : <MoneyInput bare large id="debt-amount" value={amount} onChange={(v) => { setAmount(v); setError('') }} />}
        </Field>
        <DueField value={dueDate} onChange={setDueDate} />
        <Field id="debt-note" label="Catatan (opsional)">
          <textarea id="debt-note" className={BARE_AREA} rows={3} value={description} maxLength={120} autoComplete="off"
                    placeholder="Keterangan tambahan" onChange={(e) => setDescription(e.target.value)} />
        </Field>
      </div>

      <SaveBar busy={busy} label="Simpan" />
    </form>
  )
}
