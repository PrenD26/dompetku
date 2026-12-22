import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { rayakan } from '../../lib/view/rayakan'
import AnimatedRupiah from '../ui/AnimatedRupiah'
import { useViewLayer } from '../../lib/view/history'
import { useHeldPanel } from '../../lib/view/panel'
import { supabase } from '../../lib/data/supabase'
import { ask } from '../../lib/view/confirm'
import { rupiah } from '../../lib/util/format'
import { dayLabel } from '../../lib/util/dates'
import { targetInfo } from '../../lib/data/groups'
import {
  allocatedByWallet, checkAllocation, freeBalance, isAllocGoal, overAllocated,
} from '../../lib/finance/goals'
import { DEFAULT_LOOK, goalLook } from '../../lib/finance/goalLook'
import { SPRING_LIST } from '../../lib/view/motion'
import { btn } from '../../lib/view/ui'
import Icon from '../ui/Icon'
import GoalTile from './GoalTile'
import SavingsOptions from './SavingsOptions'
import ProgressBar from '../ui/ProgressBar'
import Collapse from '../ui/Collapse'
import Modal from '../ui/Modal'
import KelolaHead from '../layout/KelolaHead'
import { walletLabel } from '../../lib/finance/walletInduk'
import { SavingsHome } from './PlanHome'
import GoalSheet from './GoalSheet'
import FundSheet from './FundSheet'
import { orderGoals } from '../../lib/finance/rencana'
import { playSfx } from '../../lib/view/sfx'
import { done } from '../../lib/view/toast'

/* Isi panel Kelola → Tujuan tabungan. Panel dibungkus Modal oleh pemanggil.
   Uang sebuah tujuan adalah jumlah alokasinya: "Tambah dana" menyisihkan
   sebagian saldo wallet (boleh dari beberapa wallet, dan satu wallet boleh
   untuk beberapa tujuan), "Tarik" melepasnya lagi. Alokasi hanya label, jadi
   tidak ada transaksi dan Total Saldo tidak berubah. Form Buat dan Ubah tampil sebagai lembar
   (`GoalSheet`), bukan halaman; form dana (`FundSheet`) juga lembar. Tujuan lama yang
   masih memakai seluruh saldo satu wallet bisa diubah ke alokasi dari daftar. */

const today = () => new Date().toLocaleDateString('en-CA')

/* `home` = halaman utama menu Rencana (HP): total terkumpul + tiga tujuan (`SavingsHome`); mengetuk tujuan
   membuka form Tambah dana. Form Buat/Ubah/Dana tetap sama dan kembali ke halaman utama. Tanpa `home` =
   daftar lengkap berkartu (layar "Lihat semua"). `more` = bagian "Lainnya", `onSeeAll` membuka daftar lengkap. */
export default function SavingsGoals({
  userId, goals = [], entries = [], wallets = [], balances = {}, tabs = null,
  focusGoalId = null, home = false, more = null, listTitle = 'Tabungan', onSeeAll, onFocusHandled, onChanged, onClose,
  focusMore = false, sharedCount = 0, onAddShared,
}) {
  const [editing, setEditing] = useState(null)
  const [funding, setFunding] = useState(null)
  const [showLog, setShowLog] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  /* Tombol + di atas halaman Tabungan: lembar pilihan Tujuan pribadi, Tabungan bersama, atau Gabung kode.
     Dua pilihan terakhir hanya ada bila `onAddShared` diberikan (butuh internet). Lembar pilihan ditutup
     dulu, baru pilihannya dibuka, supaya dua lapisan riwayat tidak berebut. */
  const [chooseOpen, setChooseOpen] = useState(false)
  const choose = useHeldPanel(chooseOpen || null)
  const closeChoose = () => setChooseOpen(false)
  useViewLayer(chooseOpen, closeChoose, 'sheet')
  const pick = (act) => { closeChoose(); setTimeout(act, 320) }

  /* Form Buat/Ubah tujuan (`GoalSheet`) dan form dana (`FundSheet`) adalah lembar: muncul dan tutup lewat animasi
     `Modal`, ditahan `useHeldPanel` selama menutup. */
  const sheet = useHeldPanel(editing)
  const fundSheet = useHeldPanel(funding)
  const openForm = (value) => setEditing(value)
  const openFund = (value) => setFunding(value)
  const closeForm = () => { setEditing(null); setFunding(null); setError('') }

  /* Kedua lembar tidak pernah terbuka bersamaan, jadi berbagi satu entri riwayat: back menutup lembar dan
     kembali ke daftar tujuan, bukan langsung ke menu Kelola. */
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
  const bestAccount = (goal, mode) => {
    const ranked = mode === 'tarik'
      ? Object.entries(goal.byWallet).sort((a, b) => b[1] - a[1]).map(([id]) => id)
      : wallets
        .map((w) => ({ id: w.id, free: freeBalance(w.id, balances, allocated) }))
        .filter((w) => w.free > 0).sort((a, b) => b.free - a.free).map((w) => w.id)
    return ranked[0] ?? ''
  }
  const startFund = (goal, mode = 'tambah') => {
    setError('')
    openFund({ goalId: goal.id, mode, accountId: bestAccount(goal, mode), amount: '', note: '' })
  }
  /* Ganti Tambah <-> Tarik di dalam lembar: jumlah dikosongkan, wallet dipilih ulang untuk mode barunya. */
  const switchFund = (goal, mode) => {
    setError('')
    setFunding((f) => ({ ...f, mode, accountId: bestAccount(goal, mode), amount: '' }))
  }
  /* Pilihan wallet di lembar dana. Tambah: wallet dengan saldo bebas. Tarik: wallet tempat tujuan ini punya dana. */
  const fundOptions = (goal, mode) => (mode === 'tarik'
    ? Object.entries(goal.byWallet).map(([id, amount]) => ({
      id, name: id ? walletName(id) : 'Wallet yang sudah dihapus', note: `Dialokasikan ${rupiah(amount)}`, limit: amount,
      disabled: false, wallet: wallets.find((x) => x.id === id) ?? null,
    }))
    : wallets.map((w) => {
      const free = freeBalance(w.id, balances, allocated)
      return {
        id: w.id, name: walletLabel(w, wallets), limit: Math.max(0, free), disabled: free <= 0, wallet: w,
        note: free > 0 ? `Saldo bebas ${rupiah(free)}` : 'Tidak ada saldo bebas',
      }
    }))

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
      done(editing.id ? 'Tujuan diperbarui' : 'Tujuan dibuat')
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
      /* Tujuan baru tercapai oleh setoran ini (bukan sudah tercapai sebelumnya, bukan penarikan). */
      const goalTarget = Number(goal.target_amount) || 0
      const before = goal.saved ?? 0
      const reached = funding.mode !== 'tarik' && goalTarget > 0 && before < goalTarget && before + value >= goalTarget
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
      if (reached) { playSfx('goal_done'); rayakan() }
      closeForm()
      /* Saat target tuntas, bunyi perayaan sudah diputar: toastnya senyap supaya tidak bertumpuk. */
      if (reached) done('Target tabungan tercapai!', { sfx: false, icon: 'piggy-bank' })
      else done(funding.mode === 'tarik' ? 'Dana ditarik dari tabungan' : 'Dana ditambahkan ke tabungan')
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
    done('Tujuan dihapus')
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
      done('Tujuan diubah ke alokasi')
    } catch (err) {
      setError(err.message || 'Gagal mengubah tujuan')
    } finally {
      setBusy(false)
    }
  }

  const fundData = fundSheet.data
  const fundGoal = fundData ? goals.find((g) => g.id === fundData.goalId) : null
  const canSave = Boolean(editing?.name.trim()) && Number(editing?.target) > 0 && !busy

  return (
    <div className="mx-auto w-full max-w-md lg:mx-0 lg:max-w-none">
      {!home && <KelolaHead title={listTitle} onBack={onClose} onAdd={startCreate} addLabel="Buat tujuan" />}
      {home && !focusMore && <KelolaHead onAdd={() => setChooseOpen(true)} addLabel="Tabungan baru" />}
      {tabs}

      {home ? (
        <SavingsHome goals={orderGoals(goals)} total={goals.reduce((sum, g) => sum + (g.saved ?? 0), 0)}
                     perMonth={goals.reduce((sum, g) => sum + (targetInfo(g, g.saved ?? 0)?.perMonth ?? 0), 0)}
                     warning={over.length > 0
                       ? over.map((w) => `Saldo ${walletName(w.id)} kurang ${rupiah(w.over)} dari dana yang dialokasikan.`).join(' ')
                       : ''}
                     lookOf={(goal) => goalLook(goal, goals.indexOf(goal))}
                     onOpenGoal={(goal) => (isAllocGoal(goal) ? startFund(goal) : onSeeAll?.())}
                     onSeeAll={onSeeAll} onCreate={startCreate} more={more} focusMore={focusMore}
                     sharedCount={sharedCount}
                     onShared={onAddShared && (() => onAddShared('create'))}
                     onJoin={onAddShared && (() => onAddShared('join'))} />
      ) : goals.length === 0 ? (
        <div className="mt-3 rounded-card border border-dashed border-line bg-white px-4 py-8 text-center">
          <span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-brand-100 text-brand-600">
            <Icon name="piggy-bank" size={20} />
          </span>
          <p className="mb-0 mt-3 text-[13px] leading-relaxed text-muted">
            Sisihkan saldo wallet untuk tujuanmu. Satu wallet bisa dipakai untuk beberapa tujuan.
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

          <motion.div layout transition={SPRING_LIST} className="mt-4 space-y-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:space-y-0">
            {goals.map((goal, idx) => {
              const alloc = isAllocGoal(goal)
              const balance = goal.saved ?? 0
              const target = Number(goal.target_amount) || 0
              const pct = target > 0 ? Math.min(100, (balance / target) * 100) : 0
              const done = target > 0 && balance >= target
              const ti = targetInfo(goal, balance)
              const { icon, color, tone } = goalLook(goal, idx)
              const sources = Object.entries(goal.byWallet ?? {})
              const rows = entries.filter((x) => x.goal_id === goal.id)
                .sort((a, b) => String(b.entry_date).localeCompare(String(a.entry_date)) || String(b.created_at).localeCompare(String(a.created_at)))
                .slice(0, 8)

              return (
                <motion.div key={goal.id} layout transition={SPRING_LIST} className="rounded-card border border-line bg-white p-4">
                  <div className="flex items-center gap-3">
                    <GoalTile icon={icon} tint={color} size={48} />
                    <button type="button" disabled={busy} onClick={() => startEdit(goal)}
                            aria-label={`Ubah tujuan ${goal.name}`}
                            className="min-w-0 flex-1 cursor-pointer text-left">
                      <span className="block truncate text-[17px] font-semibold">{goal.name}</span>
                      <span className="block truncate text-[13px] tabular-nums text-muted">
                        <AnimatedRupiah value={balance} /> dari {rupiah(target)}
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
                    <Collapse open={showLog === goal.id}>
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
                    </Collapse>
                  )}
                </motion.div>
              )
            })}
          </motion.div>

          {error && !editing && !funding && <p role="alert" className="mb-0 mt-3 text-sm text-neg">{error}</p>}
        </>
      )}

      {choose.mounted && (
        <Modal closing={choose.closing} label="Tabungan baru" onClose={closeChoose}>
          <h2 className="m-0 text-[20px] font-bold">Tabungan baru</h2>
          <div className="mt-4">
            <SavingsOptions onPersonal={() => pick(startCreate)}
                            onShared={onAddShared && (() => pick(() => onAddShared('create')))}
                            onJoin={onAddShared && (() => pick(() => onAddShared('join')))} />
          </div>
        </Modal>
      )}
      {sheet.mounted && createPortal(
        <GoalSheet editing={sheet.data} patch={patchEdit} closing={sheet.closing}
                   error={error} busy={busy} canSave={canSave} onSubmit={save} onClose={closeForm}
                   onDelete={async () => { if (await remove({ id: sheet.data.id })) closeForm() }} />,
        document.body,
      )}
      {fundSheet.mounted && fundGoal && createPortal(
        <FundSheet funding={fundData} patch={patchFund} goal={fundGoal} look={goalLook(fundGoal, goals.indexOf(fundGoal))}
                   options={fundOptions(fundGoal, fundData.mode)} closing={fundSheet.closing}
                   error={error} busy={busy} onMode={(mode) => switchFund(fundGoal, mode)} onSubmit={saveFund} onClose={closeForm} />,
        document.body,
      )}
    </div>
  )
}
