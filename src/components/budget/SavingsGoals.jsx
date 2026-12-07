import { useState } from 'react'
import { motion } from 'motion/react'
import { useViewLayer } from '../../lib/view/history'
import { navTransition } from '../../lib/view/vt'
import { supabase } from '../../lib/data/supabase'
import { ask } from '../../lib/view/confirm'
import { rupiah } from '../../lib/util/format'
import { addMonths } from '../../lib/util/dates'
import { targetInfo } from '../../lib/data/groups'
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

/* Isi panel Kelola → Tujuan tabungan. Panel dibungkus Modal oleh pemanggil.
   Satu tujuan memakai satu wallet, jadi pilihan wallet saat membuat/mengubah
   hanya wallet yang belum dipakai tujuan lain (plus wallet tujuan itu sendiri
   saat mengubah). Form Buat dan Ubah memakai komponen yang sama (`GoalForm`). */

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

function GoalForm({ editing, patch, options, wallets, balances, error, busy, canSave, onSubmit, onCancel, onDelete }) {
  const wallet = wallets.find((w) => w.id === editing.account_id)
  const balance = Number(balances[editing.account_id] ?? wallet?.balance ?? 0)
  const target = Number(editing.target) || 0
  const pct = target > 0 ? Math.min(100, (balance / target) * 100) : 0
  const tone = GOAL_COLORS.find((c) => c.key === editing.color)?.tone ?? ''
  const ti = editing.date && target > 0 ? targetInfo({ target_date: editing.date, target_amount: target }, balance) : null
  const shortcuts = SHORTCUTS.map(([n, label]) => ({ label, date: addMonths(n) }))

  return (
    <form onSubmit={onSubmit} className="mt-1">
      <p className="mb-0 mt-1 px-2 text-[14px] text-muted">Satu tujuan untuk satu wallet.</p>

      <div className={KCARD + ' mt-4 p-5'}>
        <div className="flex items-center gap-3.5">
          <IconTile icon={editing.icon} tint={editing.color} size={56} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[18px] font-bold">{editing.name.trim() || 'Nama tujuan'}</div>
            <div className="truncate text-[13px] tabular-nums text-muted">{rupiah(balance)} dari {rupiah(target)}</div>
          </div>
          <span className="shrink-0 rounded-full bg-brand-100 px-3 py-1 text-[13px] font-bold text-brand-600">{Math.round(pct)}%</span>
        </div>
        <div className="mt-3.5"><ProgressBar value={pct} tone={tone} /></div>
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
              ? 'Saldo wallet ini sudah mencukupi target.'
              : ti.perMonth > 0
                ? <>{ti.label} · sisihkan sekitar <b>{rupiah(ti.perMonth)}</b> per bulan untuk mencapai target.</>
                : `${ti.label}.`}
          </p>
        )}
      </div>

      <div className={KLABEL}>Wallet</div>
      <div className={KCARD} role="radiogroup" aria-label="Wallet tujuan">
        {options.map((w) => {
          const on = editing.account_id === w.id
          return (
            <button key={w.id} type="button" role="radio" aria-checked={on} onClick={() => patch({ account_id: w.id })}
                    className={ROW + ' w-full cursor-pointer py-2 text-left'}>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-semibold">{w.name}</span>
                <span className="block text-[13px] tabular-nums text-muted">Saldo {rupiah(Number(balances[w.id] ?? w.balance ?? 0))}</span>
              </span>
              <span aria-hidden="true" className={'h-6 w-6 shrink-0 rounded-full border-2 ' + (on ? 'border-[7px] border-brand-500' : 'border-muted/60')} />
            </button>
          )
        })}
        {options.length === 0 && (
          <p className="m-0 px-5 py-4 text-[13px] text-muted">Semua wallet sudah punya tujuan. Tambahkan wallet dulu.</p>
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

export default function SavingsGoals({ userId, goals = [], wallets = [], balances = {}, onChanged, onClose, onTransfer }) {
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  /* Masuk/keluar form memakai geseran yang sama dengan sub-halaman Profil. */
  const openForm = (value) => navTransition('push', () => setEditing(value))
  const closeForm = () => navTransition('back', () => setEditing(null))

  /* Form Buat/Ubah tujuan punya entri riwayat sendiri: back menutup form dan
     kembali ke daftar tujuan, bukan langsung ke menu Kelola. */
  useViewLayer(!!editing, () => closeForm())

  const freeWallets = (skipId) => {
    const used = new Set(goals.filter((g) => g.id !== skipId).map((g) => g.account_id))
    return wallets.filter((w) => !used.has(w.id))
  }

  const patch = (p) => { setEditing((e) => ({ ...e, ...p })); setError('') }

  const startCreate = () => {
    setError('')
    openForm({ id: null, name: '', target: '', date: '', account_id: freeWallets(null)[0]?.id ?? '', note: '', ...DEFAULT_LOOK })
  }

  const startEdit = (goal) => {
    setError('')
    const { icon, color } = goalLook(goal, goals.indexOf(goal))
    openForm({
      id: goal.id,
      name: goal.name ?? '',
      target: goal.target_amount ? String(goal.target_amount) : '',
      date: goal.target_date ?? '',
      account_id: goal.account_id,
      note: goal.note ?? '',
      icon,
      color,
    })
  }

  const save = async (e) => {
    e.preventDefault()
    if (!editing) return
    const name = editing.name.trim()
    const amount = Number(editing.target)
    if (!name || !(amount > 0) || !editing.account_id) return setError('Isi nama, target, dan wallet.')
    setBusy(true)
    setError('')
    try {
      const payload = {
        name,
        target_amount: amount,
        target_date: editing.date || null,
        account_id: editing.account_id,
        icon: editing.icon,
        color: editing.color,
        note: editing.note.trim() || null,
      }
      const query = editing.id
        ? supabase.from('savings_goals').update(payload).eq('id', editing.id)
        : supabase.from('savings_goals').insert({ user_id: userId, ...payload })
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

  const remove = async (goal) => {
    const ok = await ask('Hapus tujuan ini?', { title: 'Hapus tujuan', confirm: 'Hapus', danger: true })
    if (!ok) return false
    setBusy(true)
    setError('')
    const { error: err } = await supabase.from('savings_goals').delete().eq('id', goal.id)
    setBusy(false)
    if (err) { setError(err.message); return false }
    await onChanged?.()
    return true
  }

  const options = editing ? freeWallets(editing.id) : []
  const canSave = Boolean(editing?.name.trim())
    && Number(editing?.target) > 0
    && Boolean(editing?.account_id)
    && options.length > 0
    && !busy

  return (
    <div className="mx-auto w-full max-w-md">
      <KelolaHead title={editing ? (editing.id ? 'Ubah tujuan' : 'Buat tujuan') : 'Tujuan tabungan'}
                  onBack={editing ? closeForm : onClose}
                  onAdd={editing ? undefined : startCreate} addLabel="Buat tujuan" />

      {editing ? (
        <GoalForm editing={editing} patch={patch} options={options} wallets={wallets} balances={balances}
                  error={error} busy={busy} canSave={canSave} onSubmit={save} onCancel={closeForm}
                  onDelete={async () => { if (await remove({ id: editing.id })) closeForm() }} />
      ) : goals.length === 0 ? (
        <div className="mt-3 rounded-card border border-dashed border-line bg-white px-4 py-8 text-center">
          <span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-brand-100 text-brand-600">
            <Icon name="piggy-bank" size={20} />
          </span>
          <p className="mb-0 mt-3 text-[13px] leading-relaxed text-muted">
            Sisihkan saldo di wallet khusus supaya targetnya mudah dipantau.
          </p>
          <button type="button" className={btn + ' mt-4 w-full'} onClick={startCreate}>
            <Icon name="plus" size={16} />Buat tujuan
          </button>
        </div>
      ) : (
        <>
          <motion.div layout transition={SPRING_LIST} className="mt-4 space-y-3">
            {goals.map((goal, idx) => {
              const wallet = wallets.find((w) => w.id === goal.account_id)
              const balance = Number(balances[goal.account_id] ?? wallet?.balance ?? goal.balance ?? 0)
              const target = Number(goal.target_amount) || 0
              const pct = target > 0 ? Math.min(100, (balance / target) * 100) : 0
              const done = target > 0 && balance >= target
              const ti = targetInfo(goal, balance)
              const { icon, color, tone } = goalLook(goal, idx)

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

                  <div className="mt-3"><ProgressBar value={pct} tone={tone} /></div>
                  {ti && (
                    <p className="mb-0 mt-2 text-[11.5px] text-muted">
                      {ti.label}{ti.perMonth > 0 ? ` · ${rupiah(ti.perMonth)}/bulan` : ''}
                    </p>
                  )}
                  {goal.note && <p className="mb-0 mt-1 truncate text-[11.5px] text-muted">{goal.note}</p>}

                  <button type="button" onClick={() => onTransfer?.(goal)}
                          className="mt-3 min-h-11 cursor-pointer rounded-full bg-brand-100 px-6 text-[15px] font-bold text-brand-600">
                    Tambah dana
                  </button>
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
