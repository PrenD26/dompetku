import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { useViewLayer } from '../../lib/view/history'
import { navTransition } from '../../lib/view/vt'
import { supabase } from '../../lib/data/supabase'
import { ask } from '../../lib/view/confirm'
import { rupiah } from '../../lib/util/format'
import { addMonths, dayLabel } from '../../lib/util/dates'
import { targetInfo } from '../../lib/data/groups'
import {
  allocatedByWallet, checkAllocation, freeBalance, isAllocGoal, overAllocated,
} from '../../lib/finance/goals'
import { DEFAULT_LOOK, GOAL_COLORS, GOAL_ICONS, goalLook } from '../../lib/finance/goalLook'
import { SPRING_LIST } from '../../lib/view/motion'
import { btn, pillBtn, pillBtn2 } from '../../lib/view/ui'
import DateField from '../ui/DateField'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import MoneyInput from '../ui/MoneyInput'
import ProgressBar from '../ui/ProgressBar'
import KelolaHead, { KCARD, KLABEL } from '../layout/KelolaHead'
import { TINTS } from '../../lib/view/tints'
import { walletLabel } from '../../lib/finance/walletInduk'
import { SavingsHome } from './PlanHome'
import { orderGoals } from '../../lib/finance/rencana'

/* Isi panel Kelola → Tujuan tabungan. Panel dibungkus Modal oleh pemanggil.
   Uang sebuah tujuan adalah jumlah alokasinya: "Tambah dana" menyisihkan
   sebagian saldo wallet (boleh dari beberapa wallet, dan satu wallet boleh
   untuk beberapa tujuan), "Tarik" melepasnya lagi. Alokasi hanya label, jadi
   tidak ada transaksi dan Total Saldo tidak berubah. Form Buat dan Ubah memakai
   komponen yang sama (`GoalForm`); form dana memakai `FundForm`. Tujuan lama yang
   masih memakai seluruh saldo satu wallet bisa diubah ke alokasi dari daftar. */

const ROW = 'flex min-h-14 items-center gap-3 border-b border-line px-5 last:border-b-0 focus-within:bg-[var(--chip2)]'
const BARE = 'w-full bg-transparent p-0 text-[17px] font-semibold text-ink placeholder:font-medium placeholder:text-muted focus:outline-none'
const BARE_AREA = 'w-full resize-none bg-transparent p-0 text-[15px] font-semibold leading-snug text-ink placeholder:font-medium placeholder:text-muted focus:outline-none'
const SHORTCUTS = [[3, '3 bulan'], [6, '6 bulan'], [12, '1 tahun']]

function FieldRow({ id, label, children }) {
  return (
    <div className={ROW}>
      <div className="flex min-w-0 flex-1 flex-col py-2.5">
        <label htmlFor={id} className="text-xs font-semibold text-muted">{label}</label>
        {children}
      </div>
    </div>
  )
}

function GoalForm({ editing, patch, error, busy, canSave, onSubmit, onCancel, onDelete }) {
  const balance = Number(editing.saved) || 0
  const target = Number(editing.target) || 0
  const pct = target > 0 ? Math.min(100, (balance / target) * 100) : 0
  const tone = GOAL_COLORS.find((c) => c.key === editing.color)?.tone ?? ''
  const ti = editing.date && target > 0 ? targetInfo({ target_date: editing.date, target_amount: target }, balance) : null
  const shortcuts = SHORTCUTS.map(([n, label]) => ({ label, date: addMonths(n) }))

  return (
    <form onSubmit={onSubmit} className="mt-1">
      <p className="mb-0 mt-1 px-2 text-[14px] text-muted">Dana diisi lewat Tambah dana. Saldo wallet tidak berubah.</p>

      <div className={KCARD + ' mt-4 p-5'}>
        <div className="flex items-center gap-3.5">
          <IconTile icon={editing.icon} tint={editing.color} size={56} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[18px] font-bold">{editing.name.trim() || 'Nama tujuan'}</div>
            <div className="truncate text-[13px] tabular-nums text-muted">{rupiah(balance)} dari {rupiah(target)}</div>
          </div>
          <span className="shrink-0 rounded-full bg-brand-100 px-3 py-1 text-[13px] font-bold text-brand-600">{Math.round(pct)}%</span>
        </div>
        <div className="mt-3.5"><ProgressBar variant="wave" value={pct} tone={tone} /></div>
      </div>

      <div className={KLABEL}>Tampilan</div>
      <div className={KCARD + ' p-5'}>
        <div className="grid grid-cols-5 justify-items-center gap-y-3" role="group" aria-label="Ikon tujuan">
          {GOAL_ICONS.map((i) => {
            const on = editing.icon === i.key
            return (
              <button key={i.key} type="button" aria-label={i.label} aria-pressed={on} onClick={() => patch({ icon: i.key })}
                      data-on={on ? '' : undefined}
                      className="oui-slot -m-[5px] h-[58px] w-[58px] cursor-pointer">
                <IconTile icon={i.key} tint={on ? editing.color : null} size={48}
                          className={on ? '' : 'bg-[var(--chip)] text-brand-600'} />
              </button>
            )
          })}
        </div>
        <div className="mt-3 flex justify-between" role="group" aria-label="Warna tujuan">
          {GOAL_COLORS.map((c) => {
            const on = editing.color === c.key
            return (
              <button key={c.key} type="button" aria-label={c.label} aria-pressed={on} onClick={() => patch({ color: c.key })}
                      className="grid h-11 w-11 cursor-pointer place-items-center">
                <span className={'h-8 w-8 rounded-full ' + TINTS[c.key] + (on ? ' ring-2 ring-ink ring-offset-2 ring-offset-[var(--surface)]' : '')} />
              </button>
            )
          })}
        </div>
      </div>

      <div className={KLABEL}>Detail</div>
      <div className={KCARD}>
        <FieldRow id="goal-name" label="Nama tujuan">
          <input id="goal-name" className={BARE} value={editing.name} maxLength={60} placeholder="misal: Dana liburan"
                 onChange={(e) => patch({ name: e.target.value })} />
        </FieldRow>
        <FieldRow id="goal-target" label="Target">
          <MoneyInput bare id="goal-target" value={editing.target} onChange={(v) => patch({ target: v })} />
        </FieldRow>
      </div>

      <div className={KLABEL}>Target waktu</div>
      <div className={KCARD + ' px-5'}>
        <DateField bare label="Tanggal target (opsional)" title="Tanggal target" placeholder="Belum diatur"
                   value={editing.date} shortcuts={shortcuts}
                   onChange={(d) => patch({ date: d })} onClear={() => patch({ date: '' })} />
        <div className="flex flex-wrap gap-2 border-t border-line py-3.5">
          {shortcuts.map((s) => {
            const on = editing.date === s.date
            return (
              <button key={s.label} type="button" aria-pressed={on} onClick={() => patch({ date: s.date })}
                      className={'min-h-11 cursor-pointer rounded-full px-4 text-[13px] font-bold '
                        + (on ? 'bg-brand-500 text-white' : 'bg-[var(--chip)] text-brand-600')}>
                {s.label}
              </button>
            )
          })}
        </div>
        {ti && (
          <p className="mx-0 mb-4 mt-0 rounded-box bg-brand-100 px-4 py-3 text-[13px] font-semibold leading-relaxed text-brand-600">
            {ti.left === 0
              ? 'Dana tujuan ini sudah mencukupi target.'
              : ti.perMonth > 0
                ? <>{ti.label} · sisihkan sekitar <b>{rupiah(ti.perMonth)}</b> per bulan untuk mencapai target.</>
                : `${ti.label}.`}
          </p>
        )}
      </div>

      <div className={KLABEL}>Catatan</div>
      <div className={KCARD}>
        <FieldRow id="goal-note" label="Catatan (opsional)">
          <textarea id="goal-note" className={BARE_AREA} rows={3} value={editing.note} maxLength={200} placeholder="misal: tiket + hotel 5 malam"
                    onChange={(e) => patch({ note: e.target.value })} />
        </FieldRow>
      </div>

      {error && <p role="alert" className="mb-0 mt-4 px-2 text-sm text-neg">{error}</p>}

      <div className="mt-6 flex gap-3">
        <button type="button" className={pillBtn2 + ' !min-h-14 flex-1 !text-base'} onClick={onCancel} disabled={busy}>Batal</button>
        <button type="submit" className={pillBtn + ' !min-h-14 flex-1 !text-base'} disabled={!canSave}>
          {busy ? 'Menyimpan...' : 'Simpan'}
        </button>
      </div>
      {editing.id && (
        <button type="button" className={pillBtn2 + ' mt-3 w-full !text-neg'} disabled={busy} onClick={onDelete}>
          Hapus tujuan
        </button>
      )}
    </form>
  )
}

/* Form Tambah/Tarik dana. `funding` = { goalId, mode, accountId, amount, note }.
   Tambah: pilih wallet yang masih punya saldo bebas (saldo dikurangi semua
   alokasi). Tarik: pilih wallet tempat tujuan ini punya dana. Aturannya sama
   dengan `checkAllocation`, yang dipakai juga saat menyimpan. */
function FundForm({ funding, patch, goal, wallets, balances, allocated, error, busy, onSubmit, onCancel }) {
  const tarik = funding.mode === 'tarik'
  const walletName = (id) => { const w = wallets.find((x) => x.id === id); return w ? walletLabel(w, wallets) : 'Wallet lama' }
  const options = tarik
    ? Object.entries(goal.byWallet).map(([id, amount]) => ({
      id, name: id ? walletName(id) : 'Wallet yang sudah dihapus', note: `Dialokasikan ${rupiah(amount)}`, limit: amount, disabled: false,
    }))
    : wallets.map((w) => {
      const free = freeBalance(w.id, balances, allocated)
      return {
        id: w.id, name: walletLabel(w, wallets), limit: Math.max(0, free), disabled: free <= 0,
        note: free > 0 ? `Saldo bebas ${rupiah(free)}` : 'Tidak ada saldo bebas',
      }
    })
  const current = options.find((o) => o.id === funding.accountId)
  const amount = Number(funding.amount) || 0
  const target = Number(goal.target_amount) || 0
  const left = Math.max(0, target - goal.saved)
  const after = Math.max(0, goal.saved + (tarik ? -amount : amount))
  const pct = target > 0 ? Math.min(100, (goal.saved / target) * 100) : 0
  const { tone } = goalLook(goal, 0)
  const canSave = amount > 0 && Boolean(current) && !current.disabled && !busy

  return (
    <form onSubmit={onSubmit} className="mt-1">
      <p className="mb-0 mt-1 px-2 text-[14px] text-muted">
        {tarik
          ? 'Dana kembali jadi saldo bebas di wallet asalnya. Tidak ada transaksi.'
          : 'Menyisihkan sebagian saldo wallet. Uangnya tetap di wallet; hanya ditandai untuk tujuan ini.'}
      </p>

      <div className={KCARD + ' mt-4 p-5'}>
        <div className="flex items-center gap-3.5">
          <IconTile icon={goalLook(goal, 0).icon} tint={goalLook(goal, 0).color} size={48} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[17px] font-bold">{goal.name}</div>
            <div className="truncate text-[13px] tabular-nums text-muted">{rupiah(goal.saved)} dari {rupiah(target)}</div>
          </div>
        </div>
        <div className="mt-3.5"><ProgressBar variant="wave" value={pct} tone={tone} /></div>
      </div>

      <div className="mt-4 flex gap-2" role="group" aria-label="Jenis">
        {[['tambah', 'Tambah dana'], ['tarik', 'Tarik dana']].map(([mode, label]) => {
          const on = funding.mode === mode
          const off = mode === 'tarik' && goal.saved <= 0
          return (
            <button key={mode} type="button" aria-pressed={on} disabled={off || busy}
                    onClick={() => patch({ mode, accountId: '', amount: '' })}
                    className={'min-h-11 flex-1 cursor-pointer rounded-full px-4 text-[14px] font-bold disabled:cursor-not-allowed disabled:opacity-50 '
                      + (on ? 'bg-brand-500 text-white' : 'bg-[var(--chip)] text-brand-600')}>
              {label}
            </button>
          )
        })}
      </div>

      <div className={KLABEL}>{tarik ? 'Tarik dari' : 'Ambil dari wallet'}</div>
      <div className={KCARD} role="radiogroup" aria-label="Wallet">
        {options.map((o) => {
          const on = funding.accountId === o.id
          return (
            <button key={o.id || 'lama'} type="button" role="radio" aria-checked={on} disabled={o.disabled || busy}
                    onClick={() => patch({ accountId: o.id })}
                    className={ROW + ' w-full cursor-pointer py-2 text-left disabled:cursor-not-allowed disabled:opacity-50'}>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-semibold">{o.name}</span>
                <span className="block text-[13px] tabular-nums text-muted">{o.note}</span>
              </span>
              <span aria-hidden="true" className={'h-6 w-6 shrink-0 rounded-full border-2 ' + (on ? 'border-[7px] border-brand-500' : 'border-muted/60')} />
            </button>
          )
        })}
        {options.length === 0 && (
          <p className="m-0 px-5 py-4 text-[13px] text-muted">Belum ada wallet. Tambahkan wallet dulu.</p>
        )}
      </div>

      <div className={KLABEL}>Jumlah</div>
      <div className={KCARD}>
        <FieldRow id="fund-amount" label={tarik ? 'Jumlah yang ditarik' : 'Jumlah yang disisihkan'}>
          <MoneyInput bare large id="fund-amount" value={funding.amount} onChange={(v) => patch({ amount: v })} />
        </FieldRow>
        {current && !current.disabled && (
          <div className="flex flex-wrap gap-2 border-t border-line px-5 py-3.5">
            <button type="button" className="min-h-11 cursor-pointer rounded-full bg-[var(--chip)] px-4 text-[13px] font-bold text-brand-600"
                    onClick={() => patch({ amount: String(current.limit) })}>
              Semua · {rupiah(current.limit)}
            </button>
            {!tarik && left > 0 && (
              <button type="button" className="min-h-11 cursor-pointer rounded-full bg-[var(--chip)] px-4 text-[13px] font-bold text-brand-600"
                      onClick={() => patch({ amount: String(Math.min(left, current.limit)) })}>
                Sisa target · {rupiah(Math.min(left, current.limit))}
              </button>
            )}
          </div>
        )}
      </div>
      {amount > 0 && (
        <p className="mb-0 mt-3 rounded-box bg-brand-100 px-4 py-3 text-[13px] font-semibold leading-relaxed text-brand-600">
          Setelah disimpan: {rupiah(after)} dari {rupiah(target)}.
        </p>
      )}

      <div className={KLABEL}>Catatan</div>
      <div className={KCARD}>
        <FieldRow id="fund-note" label="Catatan (opsional)">
          <input id="fund-note" className={BARE} value={funding.note} maxLength={120} placeholder={tarik ? 'misal: dipakai untuk tiket' : 'misal: sisa gaji'}
                 onChange={(e) => patch({ note: e.target.value })} />
        </FieldRow>
      </div>

      {error && <p role="alert" className="mb-0 mt-4 px-2 text-sm text-neg">{error}</p>}

      <div className="mt-6 flex gap-3">
        <button type="button" className={pillBtn2 + ' !min-h-14 flex-1 !text-base'} onClick={onCancel} disabled={busy}>Batal</button>
        <button type="submit" className={pillBtn + ' !min-h-14 flex-1 !text-base'} disabled={!canSave}>
          {busy ? 'Menyimpan...' : 'Simpan'}
        </button>
      </div>
    </form>
  )
}

const today = () => new Date().toLocaleDateString('en-CA')

/* `home` = halaman utama menu Rencana (HP): total terkumpul + tiga tujuan (`SavingsHome`); mengetuk tujuan
   membuka form Tambah dana. Form Buat/Ubah/Dana tetap sama dan kembali ke halaman utama. Tanpa `home` =
   daftar lengkap berkartu (layar "Lihat semua"). `more` = bagian "Lainnya", `onSeeAll` membuka daftar lengkap. */
export default function SavingsGoals({
  userId, goals = [], entries = [], wallets = [], balances = {}, tabs = null,
  focusGoalId = null, home = false, more = null, listTitle = 'Tabungan', onSeeAll, onFocusHandled, onChanged, onClose,
}) {
  const [editing, setEditing] = useState(null)
  const [funding, setFunding] = useState(null)
  const [showLog, setShowLog] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  /* Masuk/keluar form memakai geseran yang sama dengan sub-halaman Profil. */
  const openForm = (value) => navTransition('push', () => setEditing(value))
  const openFund = (value) => navTransition('push', () => setFunding(value))
  const closeForm = () => navTransition('back', () => { setEditing(null); setFunding(null) })

  /* Form Buat/Ubah tujuan dan form dana tidak pernah terbuka bersamaan, jadi
     keduanya berbagi satu entri riwayat: back menutup form dan kembali ke daftar
     tujuan, bukan langsung ke menu Kelola. */
  useViewLayer(!!(editing || funding), () => closeForm())

  const allocated = useMemo(() => allocatedByWallet(entries), [entries])
  const over = useMemo(
    () => overAllocated(balances, allocated).filter((w) => wallets.some((x) => x.id === w.id)),
    [balances, allocated, wallets],
  )
  const walletName = (id) => { const w = wallets.find((x) => x.id === id); return w ? walletLabel(w, wallets) : 'Wallet lama' }
  const patchEdit = (p) => { setEditing((e) => ({ ...e, ...p })); setError('') }
  const patchFund = (p) => { setFunding((f) => ({ ...f, ...p })); setError('') }

  const startCreate = () => {
    setError('')
    openForm({ id: null, name: '', target: '', date: '', note: '', saved: 0, ...DEFAULT_LOOK })
  }

  const startEdit = (goal) => {
    setError('')
    const { icon, color } = goalLook(goal, goals.indexOf(goal))
    openForm({
      id: goal.id,
      name: goal.name ?? '',
      target: goal.target_amount ? String(goal.target_amount) : '',
      date: goal.target_date ?? '',
      note: goal.note ?? '',
      saved: goal.saved ?? 0,
      icon,
      color,
    })
  }

  /* Wallet awal: yang paling banyak saldo bebasnya (tambah) atau yang paling
     banyak dana tujuan ini (tarik), supaya kasus umum cukup mengisi jumlah. */
  const startFund = (goal, mode = 'tambah') => {
    setError('')
    const ranked = mode === 'tarik'
      ? Object.entries(goal.byWallet).sort((a, b) => b[1] - a[1]).map(([id]) => id)
      : wallets
        .map((w) => ({ id: w.id, free: freeBalance(w.id, balances, allocated) }))
        .filter((w) => w.free > 0).sort((a, b) => b.free - a.free).map((w) => w.id)
    openFund({ goalId: goal.id, mode, accountId: ranked[0] ?? '', amount: '', note: '' })
  }

  /* Dibuka dari kartu Ringkasan atau saran: langsung ke form Tambah dana. */
  const focused = useRef(false)
  useEffect(() => {
    if (!focusGoalId || focused.current) return
    focused.current = true
    const goal = goals.find((g) => g.id === focusGoalId)
    if (goal && isAllocGoal(goal)) startFund(goal)
    onFocusHandled?.()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusGoalId])

  const save = async (e) => {
    e.preventDefault()
    if (!editing) return
    const name = editing.name.trim()
    const amount = Number(editing.target)
    if (!name || !(amount > 0)) return setError('Isi nama dan target.')
    setBusy(true)
    setError('')
    try {
      const payload = {
        name,
        target_amount: amount,
        target_date: editing.date || null,
        icon: editing.icon,
        color: editing.color,
        note: editing.note.trim() || null,
      }
      /* `account_id` tidak disentuh saat mengubah: tujuan lama tetap tujuan lama
         sampai diubah ke alokasi lewat daftar. */
      const query = editing.id
        ? supabase.from('savings_goals').update(payload).eq('id', editing.id)
        : supabase.from('savings_goals').insert({ user_id: userId, account_id: null, ...payload })
      const { error: err } = await query
      if (err) throw err
      await onChanged?.()
      closeForm()
    } catch (err) {
      setError(err.message || 'Gagal menyimpan tujuan')
    } finally {
      setBusy(false)
    }
  }

  const saveFund = async (e) => {
    e.preventDefault()
    if (!funding) return
    const goal = goals.find((g) => g.id === funding.goalId)
    if (!goal) return setError('Tujuan tidak ditemukan.')
    const verdict = checkAllocation({
      mode: funding.mode, amount: funding.amount, accountId: funding.accountId, goal, balances, allocated,
    })
    if (!verdict.ok) return setError(verdict.error)
    if (!navigator.onLine) return setError('Menyimpan dana butuh internet.')
    setBusy(true)
    setError('')
    try {
      const value = Number(funding.amount)
      const { error: err } = await supabase.from('savings_goal_entries').insert({
        user_id: userId,
        goal_id: goal.id,
        account_id: funding.accountId || null,
        amount: funding.mode === 'tarik' ? -value : value,
        entry_date: today(),
        note: funding.note.trim() || null,
      })
      if (err) throw err
      await onChanged?.()
      closeForm()
    } catch (err) {
      setError(err.message || 'Gagal menyimpan dana')
    } finally {
      setBusy(false)
    }
  }

  const remove = async (goal) => {
    const ok = await ask('Hapus tujuan ini? Dana yang dialokasikan kembali menjadi saldo bebas di walletnya.', { title: 'Hapus tujuan', confirm: 'Hapus', danger: true })
    if (!ok) return false
    setBusy(true)
    setError('')
    const { error: err } = await supabase.from('savings_goals').delete().eq('id', goal.id)
    setBusy(false)
    if (err) { setError(err.message); return false }
    await onChanged?.()
    return true
  }

  /* Tujuan lama -> alokasi: saldo wallet saat ini dicatat sebagai alokasi awal,
     jadi progres yang tampil tidak berubah. Catatan lama dibersihkan dulu supaya
     mencoba ulang setelah gagal di tengah jalan tidak menggandakan alokasi. */
  const convert = async (goal) => {
    const balance = Math.max(0, Number(balances[goal.account_id]) || 0)
    const ok = await ask(
      `Saldo ${walletName(goal.account_id)} (${rupiah(balance)}) dicatat sebagai dana awal tujuan ini. Setelah itu wallet bisa dipakai tujuan lain.`,
      { title: 'Ubah ke alokasi', confirm: 'Ubah' },
    )
    if (!ok) return
    setBusy(true)
    setError('')
    try {
      const wipe = await supabase.from('savings_goal_entries').delete().eq('goal_id', goal.id)
      if (wipe.error) throw wipe.error
      if (balance > 0) {
        const ins = await supabase.from('savings_goal_entries').insert({
          user_id: userId, goal_id: goal.id, account_id: goal.account_id, amount: balance,
          entry_date: today(), note: 'Saldo awal dari wallet',
        })
        if (ins.error) throw ins.error
      }
      const upd = await supabase.from('savings_goals').update({ account_id: null }).eq('id', goal.id)
      if (upd.error) throw upd.error
      await onChanged?.()
    } catch (err) {
      setError(err.message || 'Gagal mengubah tujuan')
    } finally {
      setBusy(false)
    }
  }

  const fundGoal = funding ? goals.find((g) => g.id === funding.goalId) : null
  const title = funding ? (funding.mode === 'tarik' ? 'Tarik dana' : 'Tambah dana')
    : editing ? (editing.id ? 'Ubah tujuan' : 'Buat tujuan') : listTitle
  const canSave = Boolean(editing?.name.trim()) && Number(editing?.target) > 0 && !busy

  return (
    <div className="mx-auto w-full max-w-md">
      {!(home && !editing && !funding) && (
        <KelolaHead title={title}
                    onBack={editing || funding ? closeForm : onClose}
                    onAdd={editing || funding ? undefined : startCreate} addLabel="Buat tujuan" />
      )}
      {!editing && !funding && tabs}

      {editing ? (
        <GoalForm editing={editing} patch={patchEdit}
                  error={error} busy={busy} canSave={canSave} onSubmit={save} onCancel={closeForm}
                  onDelete={async () => { if (await remove({ id: editing.id })) closeForm() }} />
      ) : funding && fundGoal ? (
        <FundForm funding={funding} patch={patchFund} goal={fundGoal} wallets={wallets} balances={balances}
                  allocated={allocated} error={error} busy={busy} onSubmit={saveFund} onCancel={closeForm} />
      ) : home ? (
        <SavingsHome goals={orderGoals(goals)} total={goals.reduce((sum, g) => sum + (g.saved ?? 0), 0)}
                     perMonth={goals.reduce((sum, g) => sum + (targetInfo(g, g.saved ?? 0)?.perMonth ?? 0), 0)}
                     warning={over.length > 0
                       ? over.map((w) => `Saldo ${walletName(w.id)} kurang ${rupiah(w.over)} dari dana yang dialokasikan.`).join(' ')
                       : ''}
                     lookOf={(goal) => goalLook(goal, goals.indexOf(goal))}
                     onOpenGoal={(goal) => (isAllocGoal(goal) ? startFund(goal) : onSeeAll?.())}
                     onSeeAll={onSeeAll} onCreate={startCreate} more={more} />
      ) : goals.length === 0 ? (
        <div className="mt-3 rounded-card border border-dashed border-line bg-white px-4 py-8 text-center">
          <span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-brand-100 text-brand-600">
            <Icon name="piggy-bank" size={20} />
          </span>
          <p className="mb-0 mt-3 text-[13px] leading-relaxed text-muted">
            Sisihkan sebagian saldo wallet untuk tujuanmu. Satu wallet bisa dipakai beberapa tujuan.
          </p>
          <button type="button" className={btn + ' mt-4 w-full'} onClick={startCreate}>
            <Icon name="plus" size={16} />Buat tujuan
          </button>
        </div>
      ) : (
        <>
          {over.length > 0 && (
            <p role="status" className="mb-0 mt-4 rounded-box bg-[#FDECEA] px-4 py-3 text-[13px] font-semibold leading-relaxed text-neg">
              {over.map((w) => `Saldo ${walletName(w.id)} kurang ${rupiah(w.over)} dari dana yang dialokasikan.`).join(' ')}{' '}
              Tarik sebagian dana tujuan atau isi lagi saldonya.
            </p>
          )}

          <motion.div layout transition={SPRING_LIST} className="mt-4 space-y-3">
            {goals.map((goal, idx) => {
              const alloc = isAllocGoal(goal)
              const balance = goal.saved ?? 0
              const target = Number(goal.target_amount) || 0
              const pct = target > 0 ? Math.min(100, (balance / target) * 100) : 0
              const done = target > 0 && balance >= target
              const ti = targetInfo(goal, balance)
              const { icon, color, tone } = goalLook(goal, idx)
              const sources = Object.entries(goal.byWallet ?? {})
              const rows = showLog === goal.id
                ? entries.filter((x) => x.goal_id === goal.id)
                  .sort((a, b) => String(b.entry_date).localeCompare(String(a.entry_date)) || String(b.created_at).localeCompare(String(a.created_at)))
                  .slice(0, 8)
                : []

              return (
                <motion.div key={goal.id} layout transition={SPRING_LIST} className="rounded-card border border-line bg-white p-4">
                  <div className="flex items-center gap-3">
                    <IconTile icon={icon} tint={color} size={48} />
                    <button type="button" disabled={busy} onClick={() => startEdit(goal)}
                            aria-label={`Ubah tujuan ${goal.name}`}
                            className="min-w-0 flex-1 cursor-pointer text-left">
                      <span className="block truncate text-[17px] font-semibold">{goal.name}</span>
                      <span className="block truncate text-[13px] tabular-nums text-muted">
                        {rupiah(balance)} dari {rupiah(target)}
                      </span>
                    </button>
                    <span className={'shrink-0 rounded-full px-3 py-1 text-[13px] font-bold '
                      + (done ? 'bg-[#E3F4EC] text-pos' : 'bg-brand-100 text-brand-600')}>
                      {done ? 'Tercapai' : `${Math.round(pct)}%`}
                    </span>
                  </div>

                  <div className="mt-3"><ProgressBar variant="wave" value={pct} tone={tone} /></div>
                  {ti && (
                    <p className="mb-0 mt-2 text-[11.5px] text-muted">
                      {ti.label}{ti.perMonth > 0 ? ` · ${rupiah(ti.perMonth)}/bulan` : ''}
                    </p>
                  )}
                  {alloc && sources.length > 0 && (
                    <p className="mb-0 mt-1 truncate text-[11.5px] text-muted">
                      {sources.map(([id, amount]) => `${id ? walletName(id) : 'Wallet lama'} ${rupiah(amount)}`).join(' · ')}
                    </p>
                  )}
                  {goal.note && <p className="mb-0 mt-1 truncate text-[11.5px] text-muted">{goal.note}</p>}

                  {alloc ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" disabled={busy} onClick={() => startFund(goal)}
                              className="min-h-11 cursor-pointer rounded-full bg-brand-100 px-6 text-[15px] font-bold text-brand-600">
                        Tambah dana
                      </button>
                      {balance > 0 && (
                        <button type="button" disabled={busy} onClick={() => startFund(goal, 'tarik')}
                                className="min-h-11 cursor-pointer rounded-full bg-[var(--chip)] px-5 text-[15px] font-bold text-brand-600">
                          Tarik
                        </button>
                      )}
                      {goal.entryCount > 0 && (
                        <button type="button" aria-expanded={showLog === goal.id}
                                onClick={() => setShowLog((h) => (h === goal.id ? null : goal.id))}
                                className="min-h-11 cursor-pointer rounded-full px-3 text-[13px] font-bold text-muted">
                          Riwayat
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="mt-3 rounded-box bg-[var(--chip)] px-4 py-3">
                      <p className="m-0 text-[12.5px] leading-relaxed text-muted">
                        Masih memakai seluruh saldo {walletName(goal.account_id)}. Ubah ke alokasi supaya wallet ini bisa dipakai beberapa tujuan.
                      </p>
                      <button type="button" disabled={busy} onClick={() => convert(goal)}
                              className="mt-2 min-h-11 cursor-pointer rounded-full bg-brand-100 px-5 text-[14px] font-bold text-brand-600">
                        Ubah ke alokasi
                      </button>
                    </div>
                  )}

                  {rows.length > 0 && (
                    <ul className="m-0 mt-3 list-none space-y-1.5 border-t border-line p-0 pt-3">
                      {rows.map((x) => (
                        <li key={x.id} className="flex items-baseline justify-between gap-3 text-[12.5px]">
                          <span className="min-w-0 truncate text-muted">
                            {dayLabel(x.entry_date)} · {x.account_id ? walletName(x.account_id) : 'Wallet lama'}{x.note ? ` · ${x.note}` : ''}
                          </span>
                          <span className={'shrink-0 font-bold tabular-nums ' + (Number(x.amount) > 0 ? 'text-pos' : 'text-neg')}>
                            {Number(x.amount) > 0 ? '+' : '−'}{rupiah(Math.abs(Number(x.amount)))}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </motion.div>
              )
            })}
          </motion.div>

          {error && <p role="alert" className="mb-0 mt-3 text-sm text-neg">{error}</p>}
        </>
      )}
    </div>
  )
}
