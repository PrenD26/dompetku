import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah, walletMono } from '../../lib/util/format'
import { useToastFrom, toast } from '../../lib/view/toast'
import { useViewLayer } from '../../lib/view/history'
import { useHeldPanel } from '../../lib/view/panel'
import { navTransition } from '../../lib/view/vt'
import { isNetworkError } from '../../lib/data/offline'
import { cashflowTx, cashWalletIds, statusChip, subLine } from '../../lib/finance/debts'
import IconTile from '../ui/IconTile'
import SegTabs from '../ui/SegTabs'
import KelolaHead, { KCARD, KLABEL, useEmbedded } from '../layout/KelolaHead'
import { BottomSheet } from '../wallet/WalletSheets'
import { DebtForm, DebtEdit } from './DebtForm'
import DebtDetail from './DebtDetail'
import { DeleteDebt, PaymentSheet } from './DebtSheets'

/* Kelola → Hutang & Piutang (gaya One UI, sama dengan Wallet dan Kategori).

   Tiga lapis, masing-masing punya entri riwayat sendiri supaya back sistem
   (gestur/tombol) selalu mundur SATU langkah dari menu yang dibuka:

     daftar ── Tambah            (kunci `view`)
          └─── Rincian ── Edit   (`view`, lalu `sheet`)
                      ├── Catat pelunasan (lembar, `sheet`)
                      └── Hapus data      (dialog, `sheet`)

   Dulu semuanya berbagi satu entri `view`: dari Edit atau Pelunasan, back
   langsung melompat ke daftar. Kunci harus berbeda antar lapisan bersarang
   (lihat catatan `LAYER_KEYS` di lib/history.js). Pemilih wallet di form Tambah
   dan kalender jatuh tempo memakai kunci `sheet` dan `cal` mereka sendiri. */

const FILTERS = [
  { key: 'semua', label: 'Aktif' },
  { key: 'piutang', label: 'Piutang' },
  { key: 'hutang', label: 'Hutang' },
  { key: 'lunas', label: 'Lunas' },
]
const EMPTY = {
  semua: 'Belum ada hutang atau piutang aktif.',
  piutang: 'Belum ada piutang.',
  hutang: 'Belum ada hutang.',
  lunas: 'Belum ada yang lunas.',
}

const SEP = '[&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-4 '
  + '[&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 '
  + '[&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line'

const sum = (list) => list.reduce((s, i) => s + Number(i.remaining), 0)

function DebtRow({ item, onOpen }) {
  const chip = statusChip(item)
  const amount = Number(item.amount) || 0
  const paid = amount > 0 ? Math.min(100, Math.max(0, ((amount - Number(item.remaining)) / amount) * 100)) : 0
  const tone = item.type === 'piutang' ? 'bg-[var(--pos)]' : 'bg-[var(--a600)]'
  return (
    <button type="button" onClick={onOpen}
            className={'relative block w-full cursor-pointer px-4 py-3.5 text-left ' + SEP}>
      <span className="flex items-center gap-3">
        <span aria-hidden="true"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--chip)] text-[15px] font-extrabold text-brand-600">
          {walletMono(item.contact_name || '-')}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] font-bold leading-tight">{item.contact_name || '-'}</span>
          <span className="block truncate text-[13.5px] text-muted">{subLine(item)}</span>
        </span>
        <span className={'shrink-0 rounded-full px-3 py-0.5 text-[12.5px] font-bold ' + chip.cls}>
          {item.pending ? 'Menunggu' : chip.label}
        </span>
      </span>
      {/* Bilah = bagian yang sudah dilunasi; angka di bawahnya yang dibaca pembaca layar. */}
      <span aria-hidden="true" className="mt-3 block h-1.5 overflow-hidden rounded-full bg-[var(--chip)]">
        <span className={'block h-full rounded-full ' + tone} style={{ width: `${paid}%` }} />
      </span>
      <span className="mt-2 flex items-baseline text-[13px] text-muted">
        <span>Sisa <b className="font-semibold tabular-nums text-ink">{rupiah(item.remaining)}</b></span>
        <span className="ml-auto tabular-nums">dari {rupiah(amount)}</span>
      </span>
    </button>
  )
}

export default function DebtReceivable({ accounts = [], debts: propDebts, userId, onClose, focusDebt = null, voice = null, tabs = null, reload }) {
  /* null = daftar | { type: 'add' } | { type: 'detail', id, item, root }.
     `root`: rincian dibuka langsung dari kartu Beranda (atau dari suara), jadi
     mundur dari sana menutup panel (kembali ke Beranda), bukan lewat daftar.
     `voice`: perintah suara membuka form baru atau lembar pelunasan yang sudah terisi. */
  const [screen, setScreen] = useState(() => {
    if (voice?.action === 'add') return { type: 'add', root: true }
    if (voice?.action === 'pay') {
      const item = (propDebts ?? []).find((d) => d.id === voice.debtId)
      if (item) return { type: 'detail', id: item.id, item, root: true }
    }
    return focusDebt ? { type: 'detail', id: focusDebt.id, item: focusDebt, root: true } : null
  })
  /* Lapis di atas rincian: { type: 'pay' | 'delete' | 'edit' }. Dari kartu
     Beranda, lembar pelunasan sudah terbuka. */
  const [sub, setSub] = useState(() => {
    if (voice?.action === 'pay') return { type: 'pay', amount: voice.amount, walletId: voice.walletId }
    return focusDebt ? { type: 'pay' } : null
  })
  /* Entri riwayat baru boleh didorong setelah panel Dashboard mendorong entrinya
     sendiri. Efek anak jalan SEBELUM efek induk dalam satu commit; tanpa jeda
     satu commit ini urutan riwayatnya terbalik (rincian lebih dulu daripada panel). */
  const [ready, setReady] = useState(!focusDebt)
  useEffect(() => { if (!ready) setReady(true) }, [ready])
  const embedded = useEmbedded()
  const [filter, setFilter] = useState('semua')
  const [fetched, setFetched] = useState(null)
  const [loading, setLoading] = useState(!propDebts)
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [payments, setPayments] = useState({ id: null, rows: [], loading: false })

  const items = propDebts ?? fetched ?? []
  const lastCurrent = useRef(null)
  const current = screen?.type === 'detail' ? (items.find((d) => d.id === screen.id) ?? screen.item) : null
  if (current) lastCurrent.current = current
  const debt = current ?? lastCurrent.current

  const load = async () => {
    try {
      if (!propDebts) setLoading(true)
      const uid = userId || (await supabase.auth.getUser()).data?.user?.id
      if (!uid) { setLoading(false); return }
      const { data, error: err } = await supabase.from('debts').select('*').eq('user_id', uid).order('created_at', { ascending: false })
      if (err) {
        if (isNetworkError(err) && propDebts) { setLoading(false); return }
        if (err.message?.includes('relation') || err.message?.includes('does not exist')) {
          setError('Tabel belum dibuat di Supabase. Jalankan SQL yang sudah diberikan.')
        } else if (!isNetworkError(err) || !propDebts) {
          setError(err.message)
        }
      } else {
        setFetched(data || [])
      }
    } catch (e) {
      if (!isNetworkError(e) || !propDebts) setError(e.message || 'Gagal memuat data')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  /* Pelunasan satu data dimuat begitu rincian dibuka (dan dimuat ulang bila sisa
     berubah). Dialog Hapus memakainya untuk teks konsekuensi, jadi dimuat SEBELUM
     dialog dibuka, bukan di dalamnya. */
  const payId = current?.id ?? null
  const payKey = current ? `${current.remaining}:${current.status}` : null
  useEffect(() => {
    if (!payId) return undefined
    let alive = true
    setPayments((p) => (p.id === payId ? { ...p, loading: p.rows.length === 0 && p.loading } : { id: payId, rows: [], loading: true }))
    supabase.from('debt_payments').select('*').eq('debt_id', payId).order('paid_at', { ascending: false })
      .then(({ data, error: err }) => {
        if (!alive) return
        setPayments({ id: payId, rows: err ? [] : (data || []), loading: false })
      })
      .catch(() => { if (alive) setPayments({ id: payId, rows: [], loading: false }) })
    return () => { alive = false }
  }, [payId, payKey])
  const pays = payments.id === payId ? payments : { rows: [], loading: !!payId }
  const lastPays = useRef(pays)
  if (payId) lastPays.current = pays

  /* ---- Navigasi ---- */
  const swap = (next) => navTransition(next ? 'push' : 'back', () => setScreen(next))
  /* Satu langkah mundur dari halaman yang terbuka. Dipakai tombol kembali DAN
     popstate (gestur/tombol sistem) — keduanya harus sama persis. */
  const leave = () => {
    if (screen?.root) onClose?.()
    else swap(null)
  }
  useViewLayer(!!screen && ready, leave)

  const closeSub = () => {
    if (sub?.type === 'edit') navTransition('back', () => setSub(null))
    else setSub(null)
  }
  useViewLayer(!!sub && ready, closeSub, 'sheet')
  const openSub = (next) => {
    if (next.type === 'edit') navTransition('push', () => setSub(next))
    else setSub(next)
  }

  /* Setelah Hapus berhasil, dialog menutup dulu; baru setelah animasinya habis
     halaman rincian mundur ke daftar. Dua entri riwayat (`sheet`, lalu `view`)
     dilepas satu per satu, bukan sekaligus. */
  const leaveAfter = useRef(false)
  const held = useHeldPanel(sub && sub.type !== 'edit' ? sub : null, 260, () => {
    if (leaveAfter.current) { leaveAfter.current = false; swap(null) }
  })
  const hs = held.data

  const synced = async () => { await load(); await reload?.() }
  const addDone = async () => { await synced(); swap(null) }
  /* Pelunasan/ubah berhasil: tetap di rincian (datanya sudah diperbarui). */
  const subDone = async () => { await synced(); closeSub() }

  const remove = async (item) => {
    if (!navigator.onLine) { setError('Butuh koneksi internet untuk menghapus data ini'); return false }
    try {
      setError('')
      const uid = userId || (await supabase.auth.getUser()).data?.user?.id
      if (!uid) throw new Error('Tidak ada sesi')

      const { data: rows, error: paysErr } = await supabase
        .from('debt_payments')
        .select('id, amount, wallet_id, affects_cashflow')
        .eq('debt_id', item.id)
      if (paysErr) {
        if (isNetworkError(paysErr)) { setError('Butuh koneksi internet untuk menghapus data ini'); return false }
        throw paysErr
      }

      const initialImpact = item.affects_cashflow && item.wallet_id
      const paymentImpacts = (rows || []).filter((p) => p.affects_cashflow && p.wallet_id)
      const hasCashflow = cashWalletIds(item, rows || []).length > 0

      const reversals = []
      if (initialImpact) {
        // Piutang dibuat = kas keluar -> balikkan dengan pemasukan. Hutang dibuat = kas masuk -> balikkan dengan pengeluaran.
        reversals.push({
          walletId: item.wallet_id,
          kind: item.type === 'piutang' ? 'pemasukan' : 'pengeluaran',
          amount: Number(item.amount) || 0,
          note: `Pembatalan ${item.type === 'piutang' ? 'piutang' : 'hutang'} - ${item.contact_name || ''}`.trim(),
        })
      }
      for (const p of paymentImpacts) {
        // Pelunasan piutang = kas masuk -> balikkan dengan pengeluaran. Pelunasan hutang = kas keluar -> balikkan dengan pemasukan.
        reversals.push({
          walletId: p.wallet_id,
          kind: item.type === 'piutang' ? 'pengeluaran' : 'pemasukan',
          amount: Number(p.amount) || 0,
          note: `Pembatalan pelunasan ${item.type === 'piutang' ? 'piutang' : 'hutang'} - ${item.contact_name || ''}`.trim(),
        })
      }

      const insertedTxIds = []
      try {
        for (const r of reversals) {
          if (!r.amount) continue
          const tx = cashflowTx({ userId: uid, walletId: r.walletId, kind: r.kind, amount: r.amount, note: r.note })
          const { error: txErr } = await supabase.from('transactions').insert(tx)
          if (txErr) {
            if (isNetworkError(txErr)) throw new Error('Butuh koneksi internet untuk menghapus data ini')
            throw new Error(`Gagal mengembalikan saldo: ${txErr.message}`)
          }
          insertedTxIds.push(tx.id)
        }

        if ((rows || []).length > 0) {
          const { error: delPayErr } = await supabase.from('debt_payments').delete().eq('debt_id', item.id)
          if (delPayErr) {
            if (isNetworkError(delPayErr)) throw new Error('Butuh koneksi internet untuk menghapus data ini')
            throw delPayErr
          }
        }

        const { error: delErr } = await supabase.from('debts').delete().eq('id', item.id)
        if (delErr) {
          if (isNetworkError(delErr)) throw new Error('Butuh koneksi internet untuk menghapus data ini')
          throw delErr
        }
      } catch (inner) {
        if (insertedTxIds.length > 0) await supabase.from('transactions').delete().in('id', insertedTxIds)
        throw inner
      }

      toast.success(hasCashflow ? 'Dihapus dan saldo dikembalikan' : 'Dihapus')
      await synced()
      return true
    } catch (e) {
      if (isNetworkError(e)) setError('Butuh koneksi internet untuk menghapus data ini')
      else setError(e?.message || 'Gagal menghapus')
      return false
    }
  }

  /* Daftar adalah dasar tumpukan, jadi rincian `root` pun mendarat di daftar. */
  const confirmDelete = async () => {
    if (!debt || !(await remove(debt))) return false
    leaveAfter.current = true
    setSub(null)
    return true
  }

  /* ---- Tampilan ---- */
  let body
  if (screen?.type === 'add') {
    body = <DebtForm accounts={accounts} userId={userId} prefill={voice?.action === 'add' ? voice.prefill : null}
                     onSaved={addDone} onBack={leave} />
  } else if (screen?.type === 'detail' && sub?.type === 'edit' && current) {
    body = <DebtEdit debt={current} accounts={accounts} locked={pays.rows.length > 0} onSaved={subDone} onBack={closeSub} />
  } else if (screen?.type === 'detail' && current) {
    body = (
      <DebtDetail debt={current} accounts={accounts} payments={pays} onBack={leave}
                  onPay={() => openSub({ type: 'pay' })} onEdit={() => openSub({ type: 'edit' })}
                  onDelete={() => openSub({ type: 'delete' })} />
    )
  } else {
    const filtered = items.filter((item) => {
      if (filter === 'piutang') return item.type === 'piutang'
      if (filter === 'hutang') return item.type === 'hutang'
      if (filter === 'lunas') return item.status === 'paid'
      return item.status !== 'paid'
    })
    const active = items.filter((i) => i.status !== 'paid')
    const totalPiutang = sum(active.filter((i) => i.type === 'piutang'))
    const totalHutang = sum(active.filter((i) => i.type === 'hutang'))
    const selisih = totalPiutang - totalHutang

    body = (
      <div>
        <KelolaHead title="Hutang & Piutang" onBack={onClose}
                    onAdd={embedded ? undefined : () => { setError(''); swap({ type: 'add' }) }} addLabel="Tambah hutang/piutang" addTone="chip" />
        {tabs}

        <SegTabs className="my-4" label="Filter" items={FILTERS} value={filter} onChange={setFilter}
                 itemClass="min-h-11 text-[13px]" />

        {embedded && (
          <div className={KLABEL + ' flex items-center'}>
            <h2 className="m-0 text-[13px] font-semibold">Ringkasan</h2>
            <button type="button" onClick={() => { setError(''); swap({ type: 'add' }) }} aria-label="Tambah hutang/piutang"
                    className="-my-3 -mr-2 ml-auto min-h-11 cursor-pointer px-2 text-[13px] font-semibold text-brand-600">
              + Catat
            </button>
          </div>
        )}

        <section className={KCARD + ' px-5 pt-5'}>
          <div className="grid grid-cols-2">
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.09em] text-muted">Hutang saya</div>
              <div className="mt-1 break-words text-[22px] font-extrabold leading-tight tabular-nums text-neg">{rupiah(totalHutang)}</div>
            </div>
            <div className="min-w-0 border-l border-line pl-5">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.09em] text-muted">Piutang</div>
              <div className="mt-1 break-words text-[22px] font-extrabold leading-tight tabular-nums text-pos">{rupiah(totalPiutang)}</div>
            </div>
          </div>
          <div className="mt-4 flex min-h-[52px] items-center border-t border-line text-[13px] text-muted">
            Selisih
            <b className={'ml-auto text-[15px] font-extrabold tabular-nums ' + (selisih < 0 ? 'text-neg' : 'text-ink')}>
              {selisih < 0 ? '\u2212' : ''}{rupiah(Math.abs(selisih))}
            </b>
          </div>
        </section>

        {loading && <p className="mt-4 text-center text-[14px] text-muted">Memuat…</p>}

        {[['hutang', 'Hutang saya'], ['piutang', 'Piutang']].map(([t, text]) => {
          const list = filtered.filter((it) => it.type === t)
          if (list.length === 0) return null
          return (
            <section key={t}>
              <div className={KLABEL + ' flex items-baseline'}>
                <h2 className="m-0 text-[13px] font-semibold">{text}</h2>
                <span className="ml-auto">{list.length} {filter === 'lunas' ? 'lunas' : 'aktif'}</span>
              </div>
              <div className={KCARD}>
                {list.map((item) => (
                  <DebtRow key={item.id} item={item}
                           onOpen={() => { setError(''); swap({ type: 'detail', id: item.id, item }) }} />
                ))}
              </div>
            </section>
          )
        })}

        {!loading && filtered.length === 0 && (
          <div className="mt-5 rounded-card border border-dashed border-line bg-white px-4 py-8 text-center">
            <IconTile icon="file" tint="accent" size={52} className="mx-auto" />
            <p className="mb-0 mt-3 text-[14px] text-muted">{EMPTY[filter]}</p>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-md">
      {body}

      {hs?.type === 'pay' && debt && (
        <BottomSheet label="Catat pelunasan" onClose={closeSub} closing={held.closing} contentKey="pay">
          <PaymentSheet debt={debt} accounts={accounts} userId={userId} onSaved={subDone}
                        initialAmount={hs.amount} payWalletId={hs.walletId} />
        </BottomSheet>
      )}
      {hs?.type === 'delete' && debt && (
        <DeleteDebt debt={debt} payments={lastPays.current.rows} accounts={accounts}
                    onConfirm={confirmDelete} onClose={closeSub} closing={held.closing} />
      )}
    </div>
  )
}
