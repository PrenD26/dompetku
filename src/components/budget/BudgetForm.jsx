import { useEffect, useState } from 'react'
import { Switch } from '../ui/Controls'
import { cycleFor } from '../../lib/finance/budget'
import { askNotifPermission, notifState } from '../../lib/view/anggaranNotif'
import { useViewLayer } from '../../lib/view/history'
import { useHeldPanel } from '../../lib/view/panel'
import { gerakMs } from '../../lib/view/gerak'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import { ask } from '../../lib/view/confirm'
import { toast, friendlyError } from '../../lib/view/toast'
import { input as fieldCls, pillBtn, pillBtn2 } from '../../lib/view/ui'
import Icon from '../ui/Icon'
import Modal from '../ui/Modal'
import ProgressBar from '../ui/ProgressBar'
import MoneyInput from '../ui/MoneyInput'
import Ring from './BudgetRing'
import BudgetRow from './BudgetRow'
import KelolaHead, { CatTile, KCARD, KLABEL } from '../layout/KelolaHead'
import { DESK_COL, DESK_SPLIT } from '../layout/Desktop'
import PaydayCard from './PaydayCard'
import { BudgetHome } from './PlanHome'
import { sisaSiklus } from '../../lib/finance/rencana'
import { kategoriPilihan } from '../../lib/finance/kategoriSistem'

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

const CHIP = 'inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[13.5px] font-semibold '
const CHIP_ON = 'border-brand-500 bg-[var(--chip)] text-brand-600'
const CHIP_OFF = 'border-line bg-white text-ink'
const BUMPS = [[100000, '+100 rb'], [500000, '+500 rb'], [1000000, '+1 jt']]
const QCHIP = 'min-h-11 cursor-pointer rounded-full bg-[var(--inset)] px-3.5 text-[13px] font-bold text-brand-600'
const HEAD_BTN = 'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--inset)]'
const BOX = 'rounded-[24px] bg-[var(--inset)] '
/* Ubin kategori: grid 4 kolom, paling banyak 2 baris. Lebih dari ini: 7 kategori teratas + ubin "Semua"
   yang membuka daftar lengkap (bisa dicari), jadi lembar tidak memanjang atau digeser ke samping. */
const GRID_MAX = 8
const TILE = 'flex min-h-[88px] cursor-pointer flex-col items-center gap-1.5 rounded-[22px] border-2 px-1 pb-2 pt-2.5 text-[12.5px] font-semibold '

/* Isi lembar. `mode`: 'edit' (id = kategori yang diubah) atau 'add' (id = kategori
   terpilih, boleh kosong → yang pertama belum dibatasi). */
function BudgetSheet({ mode, id, cats, limitOf, budgetOf = {}, cycleStart = null, spent, userId, defaultAmount = null, onClose, onDone, onOpenCategories, closable = true, closing = false }) {
  /* Yang belum dibatasi, diurutkan dari pemakaian siklus ini yang terbesar: itu yang paling mungkin dibatasi. */
  const free = cats.filter((c) => !(limitOf[c.id] > 0)).sort((a, b) => (spent[b.id] ?? 0) - (spent[a.id] ?? 0))
  const [pick, setPick] = useState(mode === 'add' ? (id ?? free[0]?.id ?? null) : id)
  const [val, setVal] = useState(
    mode === 'edit' && limitOf[id] ? String(limitOf[id])
      : (defaultAmount != null && defaultAmount > 0 ? String(defaultAmount) : ''),
  )
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  /* "Bawa sisa" (fase 5): menyala bila `rollover_since` terisi. Menyalakannya mencatat awal siklus ini; sisa baru ikut
     mulai siklus berikutnya. */
  const [roll, setRoll] = useState(Boolean(mode === 'edit' && budgetOf[id]?.rollover_since))
  const [all, setAll] = useState(false) // daftar lengkap kategori (ubin "Semua")
  const [q, setQ] = useState('')
  const [dir, setDir] = useState(null)
  const closeAllCats = () => { setDir('prev'); setAll(false); setQ('') }
  /* Daftar kategori punya entri riwayat sendiri: back kembali ke form, bukan menutup lembarnya. */
  useViewLayer(all, closeAllCats, 'pilih')
  /* Lembar ditutup (ketuk latar/tarik) saat daftar terbuka: entri riwayatnya ikut dilepas. */
  useEffect(() => { if (closing) setAll(false) }, [closing])
  const cat = cats.find((c) => c.id === pick)

  if (!cat) {
    const none = cats.length === 0
    return (
      <div>
        <h3 className="m-0 text-[18px] font-extrabold">Tambah anggaran</h3>
        <p className="mb-0 mt-2 text-sm text-muted">
          {none
            ? 'Belum ada kategori pengeluaran. Tambahkan dulu di Wallet dan kategori.'
            : 'Semua kategori pengeluaran sudah punya batas. Ketuk salah satu di daftar untuk mengubahnya.'}
        </p>
        <button type="button" className={pillBtn + ' mt-5 w-full'} onClick={none ? onOpenCategories : onClose}>
          {none ? 'Buka kategori' : 'Tutup'}
        </button>
      </div>
    )
  }

  const used = spent[cat.id] ?? 0
  const limit = Number(val) || 0
  /* Sisa/kelebihan siklus lalu yang sudah menambah (atau mengurangi) batas siklus ini. */
  const carry = limit > 0 ? (budgetOf[cat.id]?.carry ?? 0) : 0
  const effLimit = limit > 0 ? Math.max(1, limit + carry) : 0
  const pct = effLimit > 0 ? (used / effLimit) * 100 : 0
  const tone = pct >= 100 ? 'pfill-bad' : pct >= 80 ? 'pfill-warn' : ''

  const bump = (n) => { setVal(String(Math.min((Number(val) || 0) + n, 9999999999999))); setError('') }
  const same = () => { setVal(String(Math.min(Math.round(used), 9999999999999))); setError('') }

  const save = async () => {
    const amount = Number(val)
    if (!(amount > 0)) return setError(mode === 'edit' ? 'Isi batas lebih dari 0, atau pilih Hapus batas.' : 'Isi batas lebih dari 0.')
    setBusy(true)
    const since = budgetOf[cat.id]?.rollover_since ?? null
    const row = { user_id: userId, category_id: cat.id, amount }
    if (roll) row.rollover_since = since ?? cycleStart
    else if (since) row.rollover_since = null
    const { error: err } = await supabase.from('budgets')
      .upsert(row, { onConflict: 'user_id,category_id' })
    setBusy(false)
    if (err) return setError(/rollover_since|column|schema cache/i.test(err.message || '') ? 'Jalankan migrasi terbaru dulu' : friendlyError(err))
    onDone(`Batas ${cat.name} disimpan`)
  }

  const remove = async () => {
    if (!await ask(`Hapus batas ${cat.name}? Transaksi yang sudah tercatat tetap aman.`)) return
    setBusy(true)
    const { error: err } = await supabase.from('budgets').delete().eq('category_id', cat.id)
    setBusy(false)
    if (err) return setError(friendlyError(err))
    onDone(`Batas ${cat.name} dihapus`)
  }

  /* Daftar lengkap: kembali ke lembar utama setelah memilih. */
  if (all) {
    const needle = q.trim().toLowerCase()
    const hits = free.filter((c) => c.name.toLowerCase().includes(needle))
    const choose = (cid) => { setPick(cid); setError(''); closeAllCats() }
    return (
      <div key="all" className="wf-swap" data-dir={dir}>
      <div>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Kembali" onClick={closeAllCats}
                  className="-ml-2 grid h-11 w-11 cursor-pointer place-items-center rounded-full">
            <Icon name="chevron-left" size={24} />
          </button>
          <h3 className="m-0 text-[20px] font-extrabold">Pilih kategori</h3>
        </div>
        <div className="relative mt-3">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"><Icon name="search" size={18} /></span>
          <input className={fieldCls + ' pl-10'} placeholder="Cari kategori" aria-label="Cari kategori"
                 value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="mt-3 max-h-[52svh] overflow-y-auto overscroll-contain">
          {hits.length === 0 && <p className="m-0 py-6 text-center text-sm text-muted">Tidak ada kategori yang cocok.</p>}
          {[['Sudah terpakai siklus ini', hits.filter((c) => (spent[c.id] ?? 0) > 0)],
            ['Belum terpakai', hits.filter((c) => !((spent[c.id] ?? 0) > 0))]]
            .filter(([, list]) => list.length > 0)
            .map(([title, list]) => (
              <section key={title} className="mb-3">
                <h4 className="m-0 mb-1.5 ml-3 text-[13px] font-bold text-muted">{title}</h4>
                <div className={BOX + 'p-1.5'}>
                  {list.map((c) => (
                    <button key={c.id} type="button" aria-pressed={c.id === pick} onClick={() => choose(c.id)}
                            className={'flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-[18px] px-2.5 py-2 text-left '
                              + (c.id === pick ? 'bg-[var(--chip)]' : '')}>
                      <CatTile name={c.name} icon={c.icon} size={40} />
                      <span className="min-w-0 flex-1 truncate text-[15px] font-bold">{c.name}</span>
                      {(spent[c.id] ?? 0) > 0 && <span className="shrink-0 text-[12.5px] tabular-nums text-muted">{rupiah(spent[c.id])}</span>}
                      {c.id === pick && <span className="shrink-0 text-brand-600"><Icon name="check" size={18} /></span>}
                    </button>
                  ))}
                </div>
              </section>
            ))}
          <p className="m-0 pb-1 text-center text-[12.5px] text-muted">Kategori yang sudah punya batas tidak ditampilkan.</p>
        </div>
      </div>
      </div>
    )
  }

  const more = free.length > GRID_MAX
  /* Kategori terpilih dari daftar lengkap selalu tampil di grid (di slot pertama). */
  const shown = !more ? free : (() => {
    const head = free.slice(0, GRID_MAX - 1)
    return head.some((c) => c.id === cat.id) ? head : [cat, ...head.slice(0, GRID_MAX - 2)]
  })()

  const edit = mode === 'edit'
  const over = used > effLimit
  const chips = (
    <div className="mt-3 flex flex-wrap justify-center gap-2">
      {BUMPS.map(([n, label]) => (
        <button key={n} type="button" onClick={() => bump(n)} className={QCHIP}>{label}</button>
      ))}
      {used > 0 && <button type="button" onClick={same} className={QCHIP}>Pas terpakai</button>}
    </div>
  )

  return (
    <div key="form" className={dir ? 'wf-swap' : undefined} data-dir={dir}>
    <div>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="m-0 truncate text-[22px] font-extrabold">{edit ? cat.name : 'Tambah anggaran'}</h3>
          <p className="m-0 text-[13px] text-muted">{edit ? 'Ubah batas anggaran' : 'Batas pengeluaran per siklus'}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          {edit && (
            <button type="button" className={HEAD_BTN + ' text-neg'} disabled={busy} onClick={remove} aria-label="Hapus batas">
              <Icon name="trash" size={18} />
            </button>
          )}
          {closable && (
            <button type="button" className={HEAD_BTN + ' text-ink'} onClick={onClose} aria-label="Tutup">
              <Icon name="x" size={16} />
            </button>
          )}
        </div>
      </div>

      <div data-guide="anggaran-batas" className="mt-5">
        <label htmlFor="budget-amount" className="sr-only">Batas per siklus</label>
        <MoneyInput id="budget-amount" bare xl big center value={val} onChange={(v) => { setVal(v); setError('') }} />
        {!edit && (
          <div className="mt-3 px-5 text-center">
            <ProgressBar thin value={Math.min(100, pct)} tone={tone} />
            <p className={'mb-0 mt-1.5 text-[12.5px] tabular-nums ' + (limit > 0 && over ? 'font-bold text-neg' : 'text-muted')}>
              {cat.name} sudah terpakai {rupiah(used)}{limit > 0 ? ` (${Math.round(pct)}%)` : ''}
            </p>
          </div>
        )}
      </div>
      {chips}

      {!edit && (
        <div className={BOX + 'mt-4 px-2 pb-2.5 pt-3'}>
          <p className="m-0 mb-2 px-2 text-[14px] font-bold">Kategori</p>
          <div className="grid grid-cols-4 gap-1" role="group" aria-label="Kategori">
            {shown.map((c) => (
              <button key={c.id} type="button" aria-pressed={pick === c.id}
                      className={TILE + (pick === c.id ? CHIP_ON : 'border-transparent text-ink')}
                      onClick={() => { setPick(c.id); setError('') }}>
                <CatTile name={c.name} icon={c.icon} size={40} />
                <span className="w-full truncate text-center">{c.name}</span>
              </button>
            ))}
            {more && (
              <button type="button" aria-label={`Semua kategori, ${free.length - shown.length} lagi`}
                      className={TILE + 'border-transparent text-ink'} onClick={() => { setDir('next'); setAll(true) }}>
                <span className="grid h-10 w-10 place-items-center rounded-full bg-[var(--chip)] text-brand-600"><Icon name="grid" size={22} /></span>
                <span className="w-full truncate text-center">Semua</span>
              </button>
            )}
          </div>
        </div>
      )}

      {edit && (
        <div className={BOX + 'mt-4 p-4'}>
          <div className="mb-3 flex gap-3 tabular-nums">
            <div className="min-w-0 flex-1">
              <span className="block text-[12.5px] text-muted">Terpakai</span>
              <span className="block truncate text-[18px] font-extrabold">{rupiah(used)}</span>
            </div>
            <div className="min-w-0 flex-1">
              <span className="block text-[12.5px] text-muted">{limit > 0 && over ? 'Lewat' : 'Sisa'}</span>
              <span className={'block truncate text-[18px] font-extrabold ' + (limit > 0 && over ? 'text-neg' : 'text-brand-600')}>
                {limit > 0 ? rupiah(Math.abs(effLimit - used)) : '-'}
              </span>
            </div>
          </div>
          <ProgressBar thin value={Math.min(100, pct)} tone={tone} />
          {limit > 0 && (
            <p className="mb-0 mt-2 text-[12.5px] tabular-nums text-muted">
              {Math.round(pct)}% dari {carry !== 0 ? `batas efektif ${rupiah(effLimit)}` : 'batas'}
            </p>
          )}
        </div>
      )}

      <div className={BOX + 'mt-3 flex items-center gap-3 px-4 py-3'}>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold">Bawa sisa</span>
          <span className="block text-[12.5px] text-muted">
            {carry > 0 ? `Sisa ${rupiah(carry)} dari siklus lalu ikut ditambahkan.`
              : carry < 0 ? `Kelebihan ${rupiah(-carry)} dari siklus lalu dikurangkan.`
                : 'Sisa atau kelebihan ikut ke siklus berikutnya.'}
          </span>
        </span>
        <Switch checked={roll} onChange={setRoll} label="Bawa sisa ke siklus berikutnya" />
      </div>

      {error && <p role="alert" className="mb-0 mt-3 text-sm text-neg">{error}</p>}

      <button type="button" data-guide="anggaran-simpan" className={pillBtn + ' mt-5 w-full !min-h-[54px] text-base'} disabled={busy} onClick={save}>
        {busy ? 'Menyimpan...' : edit ? 'Simpan perubahan' : 'Simpan anggaran'}
      </button>
    </div>
    </div>
  )
}

/* Notifikasi sistem untuk peringatan 80% dan 100%: izin hanya diminta dari tombol ini. Peringatan di dalam aplikasi
   (toast) tetap muncul tanpa izin. Kartu hilang setelah izin diberikan atau ditolak. */
function AlertCard() {
  const [state, setState] = useState(notifState)
  if (state !== 'default') return null
  return (
    <>
      <h2 className={KLABEL}>Peringatan anggaran</h2>
      <div className={KCARD + ' p-4'}>
        <p className="m-0 text-[14px] text-muted">Dapat notifikasi saat anggaran kategori mencapai 80% dan 100%.</p>
        <button type="button" className={pillBtn2 + ' mt-3 w-full'} onClick={async () => setState(await askNotifPermission())}>
          Nyalakan notifikasi
        </button>
      </div>
    </>
  )
}

/* Isi modal "Semua kategori" (menu Rencana, HP). Menggantikan layar penuh lama: daftar ringkas dalam
   jendela di atas halaman Anggaran, tanpa tombol "+" karena "Tambah" sudah ada di halamannya (chip
   "Belum dibatasi" tetap jalan pintas). Ketuk baris atau chip membuka lembar ubah/tambah di jendela yang
   sama (tombol kembali, bukan lembar bertumpuk), dengan entri riwayat sendiri: back kembali ke daftar.
   Kolom cari muncul bila kategorinya banyak. */
const BTN_ROUND = 'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-[var(--surface)] text-ink'
const SEARCH_AT = 8

export function BudgetAll({ userId, categories, budgets, spent = {}, payday = null, online = true, onChanged, onOpenCategories, onClose }) {
  const cats = kategoriPilihan(categories, 'pengeluaran')
  /* `budgets` membawa batas efektif (`amount`, termasuk sisa siklus lalu); lembar ubah batas memakai `base_amount`. */
  const limitOf = Object.fromEntries(budgets.map((b) => [b.category_id, Number(b.amount)]))
  const baseOf = Object.fromEntries(budgets.map((b) => [b.category_id, Number(b.base_amount ?? b.amount)]))
  const budgetOf = Object.fromEntries(budgets.map((b) => [b.category_id, b]))
  const cycleStart = cycleFor(payday).start
  const [target, setTarget] = useState(null) // { mode: 'edit' | 'add', id }
  const [moved, setMoved] = useState(false) // animasi isi hanya setelah berpindah
  if (target && !moved) setMoved(true)
  const [q, setQ] = useState('')
  const toList = () => setTarget(null)
  useViewLayer(!!target, toList)

  const rows = cats
    .filter((c) => limitOf[c.id] > 0)
    .map((c) => {
      const limit = limitOf[c.id]
      const used = spent[c.id] ?? 0
      return { id: c.id, name: c.name, icon: c.icon, limit, used, pct: (used / limit) * 100, carry: budgetOf[c.id]?.carry ?? 0 }
    })
    .sort((a, b) => b.pct - a.pct)
  const free = cats.filter((c) => !(limitOf[c.id] > 0))
  const totalLimit = rows.reduce((s, r) => s + r.limit, 0)
  const totalUsed = rows.reduce((s, r) => s + r.used, 0)
  const left = totalLimit - totalUsed
  const totalPct = totalLimit ? (totalUsed / totalLimit) * 100 : 0
  const needle = q.trim().toLowerCase()
  const match = (name) => String(name ?? '').toLowerCase().includes(needle)
  const shownRows = rows.filter((r) => match(r.name))
  const shownFree = free.filter((c) => match(c.name))

  const done = async (message) => {
    setTarget(null)
    await onChanged?.()
    toast.success(message, { id: 'saved', duration: 2500 })
  }
  /* Tutup jendela dulu, baru pindah ke Kategori (popstate lembar harus tiba lebih dulu). */
  const toCategories = () => { onClose(); setTimeout(() => onOpenCategories?.(), gerakMs(320)) }

  if (target) {
    return (
      <div key="target" className="wf-swap" data-dir="next">
      <div>
        <div className="flex h-12 items-center justify-between gap-2.5">
          <button type="button" className={BTN_ROUND} onClick={toList} aria-label="Kembali ke daftar">
            <Icon name="chevron-left" size={18} />
          </button>
          <button type="button" className={BTN_ROUND + ' !text-muted'} onClick={onClose} aria-label="Tutup">
            <Icon name="x" size={15} />
          </button>
        </div>
        <div className="mt-2">
          <BudgetSheet closable={false} key={target.mode + (target.id ?? '')} mode={target.mode} id={target.id}
                       cats={cats} limitOf={baseOf} budgetOf={budgetOf} cycleStart={cycleStart} spent={spent} userId={userId}
                       onClose={toList} onDone={done} onOpenCategories={toCategories} />
        </div>
      </div>
      </div>
    )
  }

  return (
    <div key="list" className={moved ? 'wf-swap' : undefined} data-dir="prev">
    <div>
      <div className="flex h-12 items-center gap-2.5">
        <h2 className="m-0 min-w-0 flex-1 truncate pl-2 text-[20px] font-bold">Semua kategori</h2>
        <button type="button" className={BTN_ROUND + ' !text-muted'} onClick={onClose} aria-label="Tutup">
          <Icon name="x" size={15} />
        </button>
      </div>

      {cats.length === 0 && (
        <div className={KCARD + ' mt-3 p-5'}>
          <p className="m-0 text-[17px] font-semibold">Belum ada kategori pengeluaran</p>
          <p className="mb-0 mt-1 text-sm text-muted">Anggaran dipasang per kategori. Tambahkan kategorinya dulu.</p>
          <button type="button" className={pillBtn + ' mt-4 w-full'} onClick={toCategories}>Buka kategori</button>
        </div>
      )}

      {rows.length > 0 && (
        <div className={KCARD + ' mt-3 p-[18px]'}>
          <div className="flex items-center justify-between gap-2">
            <span className="min-w-0 truncate text-[13px] text-muted">Terpakai siklus ini</span>
            <span className={'plan-pill ' + (left < 0 ? 'plan-pill-bad' : totalPct >= 80 ? 'plan-pill-warn' : 'plan-pill-ok')}>
              {left >= 0 ? `Sisa ${rupiah(left)}` : `Lewat ${rupiah(-left)}`}
            </span>
          </div>
          <div className="mt-0.5 text-[24px] font-extrabold leading-tight tracking-tight tabular-nums">
            {rupiah(totalUsed)} <span className="text-[13px] font-normal tracking-normal text-muted">dari {rupiah(totalLimit)}</span>
          </div>
          <div className="mt-2.5">
            <ProgressBar thin value={Math.min(100, totalPct)} tone={totalPct >= 100 ? 'pfill-bad' : totalPct >= 80 ? 'pfill-warn' : ''} />
          </div>
        </div>
      )}

      {rows.length + free.length > SEARCH_AT && (
        <div className="relative mt-3">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"><Icon name="search" size={18} /></span>
          <input className={fieldCls + ' pl-10'} placeholder="Cari kategori" aria-label="Cari kategori"
                 value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      )}

      {shownRows.length > 0 && (
        <>
          <div className="mb-2 mt-5 flex items-baseline justify-between gap-3 px-2">
            <h3 className="m-0 text-[13px] font-semibold text-muted">Per kategori</h3>
            <span className="text-[13px] text-muted">{rows.length} kategori</span>
          </div>
          <div className={KCARD}>
            {shownRows.map((r) => (
              <BudgetRow key={r.id} row={r} chevron onClick={() => setTarget({ mode: 'edit', id: r.id })} />
            ))}
          </div>
        </>
      )}

      {cats.length > 0 && rows.length === 0 && !needle && (
        <p className="mb-0 mt-4 px-2 text-sm text-muted">Belum ada anggaran. Pilih kategori di bawah untuk memberinya batas.</p>
      )}

      {shownFree.length > 0 && (
        <>
          <h2 className={KLABEL}>Belum dibatasi · {free.length}</h2>
          <div className="flex flex-wrap gap-2">
            {shownFree.map((c) => (
              <button key={c.id} type="button" className={CHIP + CHIP_OFF}
                      onClick={() => setTarget({ mode: 'add', id: c.id })}>
                <Icon name="plus" size={11} className="text-brand-600" />{c.name}
              </button>
            ))}
          </div>
        </>
      )}

      {needle && shownRows.length === 0 && shownFree.length === 0 && (
        <p className="m-0 py-6 text-center text-sm text-muted">Tidak ada kategori yang cocok.</p>
      )}

      <AlertCard />

      <PaydayCard userId={userId} payday={payday} online={online} onChanged={onChanged} />
    </div>
    </div>
  )
}

/* `home` = halaman utama menu Rencana (HP): angka sisa + tiga kategori teratas (`BudgetHome`), dengan
   lembar ubah/tambah yang sama. Tanpa `home` = daftar lengkap per kategori (layar "Lihat semua").
   `cycle` memberi sisa hari siklus, `more` = bagian "Lainnya", `plan` = perkiraan akhir siklus + saran teratas
   (lihat `BudgetHome`), `onSeeAll` membuka daftar lengkap. */
export default function BudgetForm({ userId, categories, budgets, spent = {}, voicePrefill = null, tabs = null, payday = null, online = true, home = false, cycle = null, more = null, plan = null, title = 'Anggaran', onSeeAll, onChanged, onOpenCategories, onClose }) {
  const cats = kategoriPilihan(categories, 'pengeluaran')
  /* `budgets` membawa batas efektif (`amount`, termasuk sisa siklus lalu); lembar ubah batas memakai `base_amount`. */
  const limitOf = Object.fromEntries(budgets.map((b) => [b.category_id, Number(b.amount)]))
  const baseOf = Object.fromEntries(budgets.map((b) => [b.category_id, Number(b.base_amount ?? b.amount)]))
  const budgetOf = Object.fromEntries(budgets.map((b) => [b.category_id, b]))
  const cycleStart = cycleFor(payday).start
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
      return { id: c.id, name: c.name, icon: c.icon, limit, used, pct: (used / limit) * 100, carry: budgetOf[c.id]?.carry ?? 0 }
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
  const toCategories = () => { closeSheet(); setTimeout(() => onOpenCategories?.(), gerakMs(320)) }

  const sheetNode = sheet.mounted && (
    <Modal closing={sheet.closing} label={sheet.data.mode === 'edit' ? 'Ubah batas anggaran' : 'Tambah anggaran'} onClose={closeSheet} smooth>
      <BudgetSheet closing={sheet.closing} key={sheet.data.mode + (sheet.data.id ?? '') + String(sheet.data.amount ?? '')}
                   mode={sheet.data.mode} id={sheet.data.id}
                   cats={cats} limitOf={baseOf} budgetOf={budgetOf} cycleStart={cycleStart} spent={spent} userId={userId}
                   defaultAmount={sheet.data.amount ?? null}
                   onClose={closeSheet} onDone={done} onOpenCategories={toCategories} />
    </Modal>
  )

  if (home) {
    return (
      <div className="mx-auto w-full max-w-md lg:mx-0 lg:max-w-none">
        <BudgetHome rows={rows} sisa={sisaSiklus(totalLimit, totalUsed, cycle?.daysLeft)}
                    categoryCount={cats.length} monthly={!payday || payday === 1}
                    onEdit={(id) => setTarget({ mode: 'edit', id })}
                    onAdd={() => setTarget({ mode: 'add', id: null })}
                    onCategories={onOpenCategories} onSeeAll={onSeeAll} more={more} plan={plan} />
        {sheetNode}
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-md lg:mx-0 lg:max-w-none">
      <KelolaHead title={title} onBack={onClose} onAdd={() => setTarget({ mode: 'add', id: null })} addLabel="Tambah anggaran" />
      {tabs}

      {cats.length === 0 && (
        <div className={KCARD + ' mt-4 p-5'}>
          <p className="m-0 text-[17px] font-semibold">Belum ada kategori pengeluaran</p>
          <p className="mb-0 mt-1 text-sm text-muted">Anggaran dipasang per kategori. Tambahkan kategorinya dulu.</p>
          <button type="button" className={pillBtn + ' mt-4 w-full'} onClick={onOpenCategories}>Buka kategori</button>
        </div>
      )}

      {cats.length > 0 && rows.length === 0 && (
        <div className={KCARD + ' mt-4 p-5'}>
          <p className="m-0 text-[17px] font-semibold">Belum ada anggaran</p>
          <p className="mb-0 mt-1 text-sm text-muted">Batasi pengeluaran per kategori supaya terpantau tiap siklus.</p>
          <button type="button" className={pillBtn + ' mt-4 w-full'} onClick={() => setTarget({ mode: 'add', id: null })}>
            <Icon name="plus" size={13} />Tambah anggaran
          </button>
        </div>
      )}

      {rows.length > 0 ? (
        <div className={DESK_SPLIT}>
          <div className={DESK_COL}>
            <div className={KCARD + ' mt-4 flex items-center gap-5 p-5'}>
              <Ring pct={totalPct} size={112} caption="terpakai" className="max-[359px]:h-[92px] max-[359px]:w-[92px]" />
              <div className="min-w-0 flex-1">
                <p className="m-0 text-[14px] text-muted">Terpakai siklus ini</p>
                <div className="mt-0.5 text-[24px] font-extrabold leading-tight tracking-tight tabular-nums">{rupiah(totalUsed)}</div>
                <p className="m-0 mt-1 text-[13.5px] text-muted">dari {rupiah(totalLimit)}</p>
                <span className={'plan-pill mt-2.5 ' + (left < 0 ? 'plan-pill-bad' : totalPct >= 80 ? 'plan-pill-warn' : 'plan-pill-ok')}>
                  {left >= 0 ? `Sisa ${rupiah(left)}` : `Lewat ${rupiah(-left)}`}
                </span>
              </div>
            </div>

            {hot && (
              <div role="status" className={'mt-3 flex items-start gap-2 rounded-[18px] px-4 py-3 text-[13.5px] font-semibold '
                + (hot.pct >= 100 ? 'bg-[var(--alert-bg)] text-neg' : 'bg-[var(--warn-bg)] text-[var(--amber)]')}>
                <svg className="mt-px shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
                  <path d="M12 9v4M12 17h.01" />
                </svg>
                <span>{hot.name} {hot.pct >= 100 ? 'melewati batas' : 'hampir mencapai batas'}</span>
              </div>
            )}

            <h2 className={KLABEL}>Per kategori</h2>
            <div className={KCARD}>
              {rows.map((r) => (
                <BudgetRow key={r.id} row={r} chevron onClick={() => setTarget({ mode: 'edit', id: r.id })} />
              ))}
            </div>
          </div>

          <div className={DESK_COL}>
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

            <AlertCard />

            <PaydayCard userId={userId} payday={payday} online={online} onChanged={onChanged} />
          </div>
        </div>
      ) : (
        <>
          <AlertCard />

          <PaydayCard userId={userId} payday={payday} online={online} onChanged={onChanged} />
        </>
      )}

      {sheetNode}
    </div>
  )
}
