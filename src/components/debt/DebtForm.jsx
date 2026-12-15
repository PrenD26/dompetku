import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import { pillBtn } from '../../lib/view/ui'
import { toast, useToastFrom } from '../../lib/view/toast'
import { useViewLayer } from '../../lib/view/history'
import { addMonths } from '../../lib/util/dates'
import { saveOp, isNetworkError } from '../../lib/data/offline'
import { cashflowTx, installmentOn, parseMoney, rateOf, settleInterest, today } from '../../lib/finance/debts'
import DateField from '../ui/DateField'
import Icon from '../ui/Icon'
import MoneyInput from '../ui/MoneyInput'
import WalletMark from '../wallet/WalletMark'
import { Switch } from '../ui/Controls'
import { orderByInduk, walletLabel } from '../../lib/finance/walletInduk'
import { isPaylater } from '../../lib/finance/paylater'

/* Tambah dan Edit Hutang & Piutang sebagai modal (isi `Modal` dipasang
   `DebtReceivable`): jumlah besar di tengah, satu kartu baris untuk Nama,
   Jatuh tempo (dengan chip pintasan) dan Catatan, lalu kartu "Masukkan ke saldo".

   Pemilih wallet bukan lembar bertumpuk: ia menggantikan isi modal yang sama
   (entri riwayat `sheet` sendiri, jadi back pertama hanya kembali ke form). */

const CARD = 'divide-y divide-line overflow-hidden rounded-box bg-[var(--inset)]'
const ROW = 'flex min-h-14 items-center justify-between gap-3 px-4'
const TXT = 'min-w-0 flex-1 bg-transparent p-0 text-right text-[16px] font-bold text-ink placeholder:font-medium placeholder:text-muted focus:outline-none'

function Head({ title, onClose }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h3 className="m-0 min-w-0 flex-1 truncate text-[22px] font-extrabold tracking-tight">{title}</h3>
      <button type="button" onClick={onClose} aria-label="Tutup"
              className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--inset)] text-ink">
        <Icon name="x" size={18} />
      </button>
    </div>
  )
}

function Hero({ id, children }) {
  return (
    <div className="pb-4 pt-4 text-center">
      <label htmlFor={id} className="block text-[15px] font-semibold text-muted">Jumlah</label>
      {children}
    </div>
  )
}

function InRow({ id, label, children }) {
  return (
    <label htmlFor={id} className={ROW + ' cursor-text'}>
      <span className="shrink-0 text-[15px] text-muted">{label}</span>
      {children}
    </label>
  )
}

function DueRow({ value, onChange, chips = true }) {
  const shortcuts = [
    { label: 'Minggu depan', date: new Date(Date.now() + 7 * 86400000).toLocaleDateString('en-CA') },
    { label: '1 bulan', date: addMonths(1) },
    { label: '3 bulan', date: addMonths(3) },
  ]
  return (
    <div className="px-4 py-0.5">
      <DateField bare label="Jatuh tempo (opsional)" title="Jatuh tempo" placeholder="Belum diatur" short
                 value={value} shortcuts={shortcuts} onChange={onChange} onClear={() => onChange('')} />
      {chips && (
        <div className="flex flex-wrap gap-2 pb-3">
          {shortcuts.map((c) => (
            <button key={c.label} type="button" onClick={() => onChange(c.date)}
                    className={'min-h-10 cursor-pointer rounded-full px-3.5 text-[13px] font-bold '
                      + (value === c.date ? 'bg-brand-500 text-white' : 'bg-[var(--chip)] text-brand-600')}>
              {c.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/* Cicilan bulanan dan bunga sederhana (opsional; docs/peningkatan-kualitas.md, fase 4). `plan` = { on, inst, first, rate }
   dalam teks isian; `planFields` mengubahnya jadi kolom `debts` atau pesan galat. */
const planOf = (debt) => ({
  on: installmentOn(debt) || rateOf(debt) > 0,
  inst: debt?.installment_amount ? String(debt.installment_amount) : '',
  first: debt?.installment_next || '',
  rate: rateOf(debt) > 0 ? String(rateOf(debt)).replace('.', ',') : '',
})
const parseRate = (s) => Math.round((Number(String(s ?? '').replace(',', '.')) || 0) * 100) / 100

/* Awal hitung bunga: hari ini, harinya dibatasi 28 supaya bulan pendek tidak menggeser tanggal hitung. */
const interestAnchor = () => {
  const t = today()
  return t.slice(0, 8) + String(Math.min(28, Number(t.slice(8, 10)))).padStart(2, '0')
}

function planFields(plan, amount) {
  if (!plan.on) return { fields: { installment_amount: null, installment_next: null, installment_day: null, rate: 0 } }
  const inst = parseMoney(plan.inst)
  const rate = parseRate(plan.rate)
  if (rate < 0 || rate > 100) return { error: 'Bunga harus antara 0 dan 100 persen' }
  if (inst > 0 && inst > amount) return { error: 'Cicilan tidak boleh lebih besar dari jumlah' }
  if (inst > 0 && !plan.first) return { error: 'Isi tanggal cicilan pertama' }
  return {
    fields: inst > 0
      ? { installment_amount: inst, installment_next: plan.first, installment_day: Number(plan.first.slice(8, 10)), rate }
      : { installment_amount: null, installment_next: null, installment_day: null, rate },
  }
}

const migrasiMsg = (err) => (/column|schema cache/i.test(err?.message || '') ? 'Jalankan migrasi terbaru dulu' : null)

function PlanCard({ plan, setPlan, onTouch }) {
  const set = (patch) => { setPlan((p) => ({ ...p, ...patch })); onTouch?.() }
  return (
    <div className={CARD + ' mt-3'}>
      <div className="flex min-h-16 items-center justify-between gap-3 px-4 py-2.5">
        <div className="min-w-0">
          <div className="text-[16px] font-bold leading-tight">Cicilan dan bunga</div>
          <div className="text-[13.5px] text-muted">{plan.on ? 'Opsional, isi yang perlu saja' : 'Bayar sekali atau tanpa bunga'}</div>
        </div>
        <Switch checked={plan.on} onChange={(v) => set({ on: v, first: v && !plan.first ? addMonths(1) : plan.first })} label="Cicilan dan bunga" />
      </div>
      {plan.on && (
        <>
          <InRow id="debt-inst" label="Cicilan per bulan">
            <input id="debt-inst" className={TXT} inputMode="numeric" value={plan.inst} maxLength={13} autoComplete="off"
                   placeholder="Rp" onChange={(e) => set({ inst: e.target.value.replace(/\D/g, '') })} />
          </InRow>
          <div className="px-4 py-0.5">
            <DateField bare label="Cicilan pertama" title="Cicilan pertama" placeholder="Belum diatur" short
                       value={plan.first} shortcuts={[{ label: 'Bulan depan', date: addMonths(1) }]}
                       onChange={(v) => set({ first: v })} onClear={() => set({ first: '' })} />
          </div>
          <InRow id="debt-rate" label="Bunga per bulan (%)">
            <input id="debt-rate" className={TXT} inputMode="decimal" value={plan.rate} maxLength={5} autoComplete="off"
                   placeholder="0" onChange={(e) => set({ rate: e.target.value.replace(/[^\d.,]/g, '') })} />
          </InRow>
        </>
      )}
    </div>
  )
}

const TYPE_HINT = {
  piutang: 'Saya menghutangi orang lain',
  hutang: 'Saya berhutang ke orang lain/bank',
}

export function DebtForm({ accounts, userId, onSaved, onBack, prefill = null }) {
  /* Paylater bukan sumber/tujuan uang untuk hutang-piutang. */
  const wallets = accounts.filter((a) => !a.archived_at && !isPaylater(a))
  const [type, setType] = useState(prefill?.type ?? 'piutang') // piutang = orang berhutang ke saya, hutang = saya berhutang
  const [contactName, setContactName] = useState(prefill?.contact ?? '')
  const [amount, setAmount] = useState(prefill?.amount ? String(prefill.amount) : '')
  const [walletId, setWalletId] = useState(
    (prefill?.walletId && wallets.some((a) => a.id === prefill.walletId) ? prefill.walletId : wallets[0]?.id) || '',
  )
  const [affects, setAffects] = useState(true)
  const [dueDate, setDueDate] = useState('')
  const [description, setDescription] = useState(prefill?.note ?? '')
  const [plan, setPlan] = useState(() => planOf(null))
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)

  const [pick, setPick] = useState(false)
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
    const extra = planFields(plan, amt)
    if (extra.error) return setError(extra.error)
    /* Kolom baru hanya ikut dikirim bila dipakai, supaya database yang belum dimigrasi tetap menerima hutang biasa. */
    const planCols = {}
    if (extra.fields.installment_amount) Object.assign(planCols, extra.fields)
    delete planCols.rate
    if (extra.fields.rate > 0) Object.assign(planCols, { interest_rate: extra.fields.rate, interest_from: interestAnchor() })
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
        ...planCols,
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
        if (Object.keys(planCols).length && migrasiMsg(debtErr)) throw new Error(migrasiMsg(debtErr))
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

  if (pick) {
    return (
      <div className="anim-sheet-body">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setPick(false)} aria-label="Kembali"
                  className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--inset)] text-ink">
            <Icon name="chevron-right" size={18} className="rotate-180" />
          </button>
          <h3 className="m-0 text-[22px] font-extrabold tracking-tight">Pilih wallet</h3>
        </div>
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
      </div>
    )
  }

  return (
    <form onSubmit={submit} noValidate>
      <Head title="Catat hutang" onClose={onBack} />

      <Hero id="debt-amount">
        <MoneyInput bare hero center id="debt-amount" value={amount} onChange={(v) => { setAmount(v); setError('') }} />
      </Hero>

      <div className={CARD}>
        <div className="px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[15px] text-muted">Jenis</span>
            <div className="flex gap-2" role="group" aria-label="Jenis">
              {[['piutang', 'Piutang'], ['hutang', 'Hutang']].map(([k, l]) => (
                <button key={k} type="button" aria-pressed={type === k} onClick={() => { setType(k); setError('') }}
                        className={'min-h-10 cursor-pointer rounded-full px-4 text-[14px] font-bold '
                          + (type === k ? 'bg-brand-500 text-white' : 'bg-white text-muted')}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <p className="mb-0 mt-1 text-[13px] text-muted">{TYPE_HINT[type]}</p>
        </div>
        <InRow id="debt-name" label={piutang ? 'Nama peminjam' : 'Pemberi pinjaman'}>
          <input id="debt-name" className={TXT} value={contactName} maxLength={60} autoComplete="off"
                 placeholder="Budi / Bank ABC" onChange={(e) => setContactName(e.target.value)} />
        </InRow>
        <DueRow value={dueDate} onChange={setDueDate} />
        <InRow id="debt-note" label="Catatan">
          <input id="debt-note" className={TXT} value={description} maxLength={120} autoComplete="off"
                 placeholder="Opsional" onChange={(e) => setDescription(e.target.value)} />
        </InRow>
      </div>

      <PlanCard plan={plan} setPlan={setPlan} onTouch={() => setError('')} />

      <div className={CARD + ' mt-3'}>
        <div className="flex min-h-16 items-center justify-between gap-3 px-4 py-2.5">
          <div className="min-w-0">
            <div className="text-[16px] font-bold leading-tight">Masukkan ke saldo</div>
            <div className="text-[13.5px] text-muted">
              {affects
                ? (piutang ? 'Uang keluar dari wallet' : 'Uang masuk ke wallet')
                : 'Hanya dicatat, saldo tidak berubah'}
            </div>
          </div>
          <Switch checked={affects} onChange={(v) => { setAffects(v); setError('') }} label="Masukkan ke saldo" />
        </div>
        {affects && (
          <button type="button" onClick={() => setPick(true)} disabled={wallets.length === 0}
                  className={ROW + ' w-full cursor-pointer text-left'}>
            <span className="text-[15px] text-muted">Wallet</span>
            <span className="flex min-w-0 items-center gap-2">
              {wallet && <WalletMark name={wallet.name} kind={wallet.kind} size={28} />}
              <b className="truncate text-[16px] font-bold">{wallet ? walletLabel(wallet, wallets) : 'Pilih wallet'}</b>
              <Icon name="chevron-right" size={16} className="shrink-0 text-muted opacity-70" />
            </span>
          </button>
        )}
      </div>

      <button type="submit" disabled={busy} className={pillBtn + ' mt-4 w-full !min-h-14 !text-[17px]'}>
        {busy ? 'Menyimpan…' : 'Simpan'}
      </button>
    </form>
  )
}

/* Edit (modal): bentuk yang sama, tanpa tipe dan tanpa wallet (pengaruh kas ditetapkan
   saat dicatat). Jumlah terkunci bila sudah ada pelunasan (`locked`, dari data
   yang sudah dimuat induk); pemeriksaan di server di bawah tetap jadi sabuk
   pengaman bila data basi. */
export function DebtEdit({ debt, accounts = [], locked = false, onSaved, onBack }) {
  const [contactName, setContactName] = useState(debt.contact_name || '')
  const [amount, setAmount] = useState(String(debt.amount))
  const [dueDate, setDueDate] = useState(debt.due_date || '')
  const [description, setDescription] = useState(debt.description || '')
  const [plan, setPlan] = useState(() => planOf(debt))
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)

  /* Hanya kolom cicilan/bunga yang berubah ikut dikirim. Mengubah tarif membukukan bunga yang sudah jatuh lebih dulu,
     jadi tarif baru tidak menulis ulang bulan-bulan yang lewat. */
  const planUpdate = (amt) => {
    const { fields, error: bad } = planFields(plan, amt)
    if (bad) return { error: bad }
    const out = {}
    const had = Number(debt.installment_amount) > 0
    if (fields.installment_amount) {
      if (!had || fields.installment_amount !== Number(debt.installment_amount)) out.installment_amount = fields.installment_amount
      if (fields.installment_next !== debt.installment_next) {
        out.installment_next = fields.installment_next
        out.installment_day = fields.installment_day
      }
    } else if (had) {
      Object.assign(out, { installment_amount: null, installment_next: null, installment_day: null })
    }
    if (fields.rate !== rateOf(debt)) {
      const settled = settleInterest(debt)
      out.interest_booked = settled.interest_booked
      out.interest_rate = fields.rate > 0 ? fields.rate : null
      out.interest_from = fields.rate > 0 ? (rateOf(debt) > 0 ? settled.interest_from : interestAnchor()) : settled.interest_from
    }
    return { out }
  }

  const submit = async (e) => {
    e.preventDefault()
    if (!contactName.trim()) return setError('Nama wajib diisi')
    const amt = parseMoney(amount)
    if (!amt || amt <= 0) return setError('Jumlah wajib diisi')
    const planned = planUpdate(amt)
    if (planned.error) return setError(planned.error)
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
      Object.assign(update, planned.out)
      const { error: upErr } = await supabase.from('debts').update(update).eq('id', debt.id)
      if (upErr) {
        if (correctionTxId) await supabase.from('transactions').delete().eq('id', correctionTxId)
        if (isNetworkError(upErr)) { setBusy(false); return setError('Butuh koneksi internet untuk mengubah data ini') }
        if (Object.keys(planned.out).length && migrasiMsg(upErr)) throw new Error(migrasiMsg(upErr))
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
      <Head title={piutang ? 'Edit piutang' : 'Edit hutang'} onClose={onBack} />

      <Hero id="debt-amount">
        {locked
          ? <div className="mt-0.5 text-[44px] font-extrabold leading-[1.1] tracking-tight tabular-nums text-muted">{rupiah(debt.amount)}</div>
          : <MoneyInput bare hero center id="debt-amount" value={amount} onChange={(v) => { setAmount(v); setError('') }} />}
      </Hero>

      <div className={CARD}>
        <InRow id="debt-name" label={piutang ? 'Nama peminjam' : 'Pemberi pinjaman'}>
          <input id="debt-name" className={TXT} value={contactName} maxLength={60} autoComplete="off"
                 onChange={(e) => setContactName(e.target.value)} />
        </InRow>
        <DueRow value={dueDate} onChange={setDueDate} chips={false} />
        <InRow id="debt-note" label="Catatan">
          <input id="debt-note" className={TXT} value={description} maxLength={120} autoComplete="off"
                 placeholder="Opsional" onChange={(e) => setDescription(e.target.value)} />
        </InRow>
      </div>
      <PlanCard plan={plan} setPlan={setPlan} onTouch={() => setError('')} />
      {locked && <p className="mb-0 mt-2.5 px-2 text-center text-[13px] text-muted">Jumlah terkunci karena sudah ada pelunasan</p>}

      <button type="submit" disabled={busy} className={pillBtn + ' mt-5 w-full !min-h-14 !text-[17px]'}>
        {busy ? 'Menyimpan…' : 'Simpan perubahan'}
      </button>
    </form>
  )
}
