import { useState } from 'react'
import { useViewLayer } from '../../lib/view/history'
import { useHeldPanel } from '../../lib/view/panel'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import { toast, friendlyError } from '../../lib/view/toast'
import { pillBtn, pillBtn2 } from '../../lib/view/ui'
import Icon from '../ui/Icon'
import Modal from '../ui/Modal'
import MoneyInput from '../ui/MoneyInput'
import { EYEBROW } from '../ui/PanelParts'
import ProgressBar from '../ui/ProgressBar'
import Ring from './BudgetRing'
import KelolaHead, { KCARD, KLABEL, KROW, CatTile } from '../layout/KelolaHead'
import PaydayCard from './PaydayCard'
import { BudgetHome } from './PlanHome'
import { sisaSiklus } from '../../lib/finance/rencana'

/* Halaman Anggaran gaya One UI.

   Dulu "Atur anggaran" adalah satu formulir panjang: satu kolom nominal untuk
   SETIAP kategori pengeluaran, digulir ke bawah, disimpan sekaligus. Sekarang
   daftar ringkasan itulah satu-satunya layar, dan semua perubahan lewat lembar
   (bottom sheet) per kategori:
   - ketuk baris kategori  → lembar "Batas <kategori>" (ubah atau hapus batas),
   - ketuk chip "Belum dibatasi" atau tombol "+" di kanan atas → lembar
     "Tambah anggaran" (pilih kategori yang belum punya batas, isi nominal).
   Setiap lembar menyimpan satu kategori saja (upsert / delete satu baris), jadi
   tidak ada lagi tombol "Simpan semua". Lembar punya entri riwayat sendiri
   (kunci `sheet`): back menutup lembar, bukan panel Anggaran. */

const tone = (pct) => (pct >= 100 ? 'pfill-bad' : pct >= 80 ? 'pfill-warn' : '')
const txt = (pct) => (pct >= 100 ? 'text-neg' : pct >= 80 ? 'text-[var(--amber)]' : 'text-muted')

const CHIP = 'inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[13.5px] font-semibold '
const CHIP_ON = 'border-brand-500 bg-[var(--chip)] text-brand-600'
const CHIP_OFF = 'border-line bg-white text-ink'
const BUMPS = [[100000, '+100 rb'], [500000, '+500 rb'], [1000000, '+1 jt']]

/* Isi lembar. `mode`: 'edit' (id = kategori yang diubah) atau 'add' (id = kategori
   terpilih, boleh kosong → yang pertama belum dibatasi). */
function BudgetSheet({ mode, id, cats, limitOf, spent, userId, defaultAmount = null, onClose, onDone, onOpenCategories }) {
  const free = cats.filter((c) => !(limitOf[c.id] > 0))
  const [pick, setPick] = useState(mode === 'add' ? (id ?? free[0]?.id ?? null) : id)
  const [val, setVal] = useState(
    mode === 'edit' && limitOf[id] ? String(limitOf[id])
      : (defaultAmount != null && defaultAmount > 0 ? String(defaultAmount) : ''),
  )
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const cat = cats.find((c) => c.id === pick)

  if (!cat) {
    const none = cats.length === 0
    return (
      <div>
        <h3 className="m-0 text-[18px] font-extrabold">Tambah anggaran</h3>
        <p className="mb-0 mt-2 text-sm text-muted">
          {none
            ? 'Belum ada kategori pengeluaran. Tambahkan dulu di Kelola → Wallet dan kategori.'
            : 'Semua kategori pengeluaran sudah punya batas. Ketuk salah satu di daftar untuk mengubahnya.'}
        </p>
        <button type="button" className={pillBtn + ' mt-5 w-full'} onClick={none ? onOpenCategories : onClose}>
          {none ? 'Buka kategori' : 'Tutup'}
        </button>
      </div>
    )
  }

  const bump = (n) => { setVal(String(Math.min((Number(val) || 0) + n, 9999999999999))); setError('') }

  const save = async () => {
    const amount = Number(val)
    if (!(amount > 0)) return setError(mode === 'edit' ? 'Isi batas lebih dari 0, atau pilih Hapus batas.' : 'Isi batas lebih dari 0.')
    setBusy(true)
    const { error: err } = await supabase.from('budgets')
      .upsert({ user_id: userId, category_id: cat.id, amount }, { onConflict: 'user_id,category_id' })
    setBusy(false)
    if (err) return setError(friendlyError(err))
    onDone(`Batas ${cat.name} disimpan`)
  }

  const remove = async () => {
    setBusy(true)
    const { error: err } = await supabase.from('budgets').delete().eq('category_id', cat.id)
    setBusy(false)
    if (err) return setError(friendlyError(err))
    onDone(`Batas ${cat.name} dihapus`)
  }

  return (
    <div>
      <h3 className="m-0 text-[18px] font-extrabold">{mode === 'edit' ? `Batas ${cat.name}` : 'Tambah anggaran'}</h3>
      {mode === 'add' && (
        <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Kategori">
          {free.map((c) => (
            <button key={c.id} type="button" role="radio" aria-checked={pick === c.id}
                    className={CHIP + (pick === c.id ? CHIP_ON : CHIP_OFF)}
                    onClick={() => { setPick(c.id); setError('') }}>
              {c.name}
            </button>
          ))}
        </div>
      )}
      <p className="mb-0 mt-2 text-[13px] text-muted">
        {mode === 'add' ? `${cat.name}: ` : ''}terpakai {rupiah(spent[cat.id] ?? 0)} siklus ini
      </p>

      <div className="mt-3">
        <MoneyInput value={val} onChange={(v) => { setVal(v); setError('') }} />
      </div>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {BUMPS.map(([n, label]) => (
          <button key={n} type="button" onClick={() => bump(n)}
                  className="min-h-9 cursor-pointer rounded-full border border-line bg-white px-3.5 text-[13px] font-semibold text-ink">
            {label}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="mb-0 mt-3 text-sm text-neg">{error}</p>}

      <div className="mt-5 grid grid-cols-2 gap-3">
        {mode === 'edit'
          ? <button type="button" className={pillBtn2 + ' !text-neg'} disabled={busy} onClick={remove}>Hapus batas</button>
          : <button type="button" className={pillBtn2} disabled={busy} onClick={onClose}>Batal</button>}
        <button type="button" className={pillBtn} disabled={busy} onClick={save}>
          {busy ? 'Menyimpan...' : 'Simpan'}
        </button>
      </div>
    </div>
  )
}

/* `home` = halaman utama menu Rencana (HP): angka sisa + tiga kategori teratas (`BudgetHome`), dengan
   lembar ubah/tambah yang sama. Tanpa `home` = daftar lengkap per kategori (layar "Lihat semua").
   `cycle` memberi sisa hari siklus, `more` = bagian "Lainnya", `onSeeAll` membuka daftar lengkap. */
export default function BudgetForm({ userId, categories, budgets, spent = {}, voicePrefill = null, tabs = null, payday = null, online = true, home = false, cycle = null, more = null, title = 'Anggaran', onSeeAll, onChanged, onOpenCategories, onClose }) {
  const cats = categories.filter((c) => c.kind === 'pengeluaran')
  const limitOf = Object.fromEntries(budgets.map((b) => [b.category_id, Number(b.amount)]))
  /* voicePrefill: { name, amount } dari asisten suara — buka lembar tambah dengan kategori terdekat. */
  const voiceId = (() => {
    if (!voicePrefill?.name) return null
    const q = String(voicePrefill.name).toLowerCase()
    const hit = cats.find((c) => c.name.toLowerCase() === q)
      || cats.find((c) => c.name.toLowerCase().includes(q) || q.includes(c.name.toLowerCase()))
    return hit?.id ?? null
  })()
  const [target, setTarget] = useState(
    voicePrefill
      ? {
          mode: voiceId && limitOf[voiceId] > 0 ? 'edit' : 'add',
          id: voiceId,
          amount: voicePrefill.amount > 0 ? voicePrefill.amount : null,
        }
      : null,
  ) // { mode: 'edit' | 'add', id, amount? }
  const sheet = useHeldPanel(target)
  const closeSheet = () => setTarget(null)
  useViewLayer(!!target, closeSheet, 'sheet')

  const rows = cats
    .filter((c) => limitOf[c.id] > 0)
    .map((c) => {
      const limit = limitOf[c.id]
      const used = spent[c.id] ?? 0
      return { id: c.id, name: c.name, icon: c.icon, limit, used, pct: (used / limit) * 100 }
    })
    /* Yang paling dekat atau melewati batas di atas: itu yang perlu dilihat dulu. */
    .sort((a, b) => b.pct - a.pct)
  const free = cats.filter((c) => !(limitOf[c.id] > 0))
  const totalLimit = rows.reduce((s, r) => s + r.limit, 0)
  const totalUsed = rows.reduce((s, r) => s + r.used, 0)
  const left = totalLimit - totalUsed
  const totalPct = totalLimit ? (totalUsed / totalLimit) * 100 : 0
  const hot = rows.find((r) => r.pct >= 100) ?? rows.find((r) => r.pct >= 80)

  /* Simpan/hapus selesai: tutup lembar, muat ulang data, panel Anggaran tetap
     terbuka (dulu menyimpan menutup seluruh panel). */
  const done = async (message) => {
    setTarget(null)
    await onChanged?.()
    toast.success(message, { id: 'saved', duration: 2500 })
  }
  /* Pindah ke Kategori setelah lembar selesai menutup: popstate dari entri
     `sheet` harus tiba dulu, kalau tidak entri itu tertinggal di riwayat. */
  const toCategories = () => { closeSheet(); setTimeout(() => onOpenCategories?.(), 320) }

  const sheetNode = sheet.mounted && (
    <Modal closing={sheet.closing} label={sheet.data.mode === 'edit' ? 'Ubah batas anggaran' : 'Tambah anggaran'} onClose={closeSheet}>
      <BudgetSheet key={sheet.data.mode + (sheet.data.id ?? '') + String(sheet.data.amount ?? '')}
                   mode={sheet.data.mode} id={sheet.data.id}
                   cats={cats} limitOf={limitOf} spent={spent} userId={userId}
                   defaultAmount={sheet.data.amount ?? null}
                   onClose={closeSheet} onDone={done} onOpenCategories={toCategories} />
    </Modal>
  )

  if (home) {
    return (
      <div className="mx-auto w-full max-w-md">
        <BudgetHome rows={rows} sisa={sisaSiklus(totalLimit, totalUsed, cycle?.daysLeft)}
                    categoryCount={cats.length} monthly={!payday || payday === 1}
                    onEdit={(id) => setTarget({ mode: 'edit', id })}
                    onAdd={() => setTarget({ mode: 'add', id: null })}
                    onCategories={onOpenCategories} onSeeAll={onSeeAll} more={more} />
        {sheetNode}
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-md">
      <KelolaHead title={title} onBack={onClose} onAdd={() => setTarget({ mode: 'add', id: null })} addLabel="Tambah anggaran" />
      {tabs}

      {cats.length === 0 && (
        <div className={KCARD + ' mt-4 p-5'}>
          <p className="m-0 text-[15px] font-semibold">Belum ada kategori pengeluaran</p>
          <p className="mb-0 mt-1 text-sm text-muted">Anggaran dipasang per kategori. Tambahkan kategorinya dulu.</p>
          <button type="button" className={pillBtn + ' mt-4 w-full'} onClick={onOpenCategories}>Buka kategori</button>
        </div>
      )}

      {cats.length > 0 && rows.length === 0 && (
        <div className={KCARD + ' mt-4 p-5'}>
          <p className="m-0 text-[15px] font-semibold">Belum ada anggaran</p>
          <p className="mb-0 mt-1 text-sm text-muted">Batasi pengeluaran per kategori supaya terpantau tiap siklus.</p>
          <button type="button" className={pillBtn + ' mt-4 w-full'} onClick={() => setTarget({ mode: 'add', id: null })}>
            <Icon name="plus" size={13} />Tambah anggaran
          </button>
        </div>
      )}

      {rows.length > 0 && (
        <>
          <div className={KCARD + ' mt-4 flex items-center gap-4 p-4'}>
            <Ring pct={totalPct} />
            <div className="min-w-0">
              <div className={EYEBROW}>Terpakai siklus ini</div>
              <div className="mt-1 text-[24px] font-extrabold leading-tight tracking-tight tabular-nums">{rupiah(totalUsed)}</div>
              <p className="mb-0 mt-1 text-[13.5px] text-muted">dari {rupiah(totalLimit)}</p>
              <p className={'mb-0 mt-0.5 text-[13.5px] font-semibold tabular-nums ' + (left < 0 ? 'text-neg' : '')}>
                {left >= 0 ? `Sisa ${rupiah(left)}` : `Lewat ${rupiah(-left)}`}
              </p>
            </div>
          </div>

          {hot && (
            <p className={'mb-0 mt-3 flex items-center gap-2 px-2 text-[13.5px] font-semibold ' + (hot.pct >= 100 ? 'text-neg' : 'text-[var(--amber)]')}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
                <path d="M12 9v4M12 17h.01" />
              </svg>
              {hot.name} {hot.pct >= 100 ? 'melewati batas' : 'hampir mencapai batas'}
            </p>
          )}

          <h2 className={KLABEL}>Per kategori · ketuk untuk ubah</h2>
          <div className={KCARD}>
            {rows.map((r) => (
              <button key={r.id} type="button" onClick={() => setTarget({ mode: 'edit', id: r.id })}
                      className={KROW + ' cursor-pointer !items-center'}>
                <CatTile name={r.name} icon={r.icon} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate text-[15.5px] font-semibold">{r.name}</span>
                    <span className={'shrink-0 text-[12.5px] font-bold tabular-nums ' + txt(r.pct)}>{Math.round(r.pct)}%</span>
                  </span>
                  <span className="mt-1.5 block"><ProgressBar thin value={Math.min(100, r.pct)} tone={tone(r.pct)} /></span>
                  <span className="mt-1 block text-[12.5px] tabular-nums text-muted">{rupiah(r.used)} dari {rupiah(r.limit)}</span>
                </span>
                <Icon name="chevron-right" size={12} className="shrink-0 text-muted" />
              </button>
            ))}
          </div>

          {free.length > 0 && (
            <>
              <h2 className={KLABEL}>Belum dibatasi</h2>
              <div className="flex flex-wrap gap-2">
                {free.map((c) => (
                  <button key={c.id} type="button" className={CHIP + CHIP_OFF}
                          onClick={() => setTarget({ mode: 'add', id: c.id })}>
                    <Icon name="plus" size={11} className="text-brand-600" />{c.name}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}

      <PaydayCard userId={userId} payday={payday} online={online} onChanged={onChanged} />

      {sheetNode}
    </div>
  )
}
