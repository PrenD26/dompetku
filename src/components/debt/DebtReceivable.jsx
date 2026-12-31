import AnimatedRupiah from '../ui/AnimatedRupiah'
import EmptyState from '../ui/EmptyState'
import Icon from '../ui/Icon'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah, walletMono } from '../../lib/util/format'
import { useToastFrom, toast } from '../../lib/view/toast'
import { useViewLayer } from '../../lib/view/history'
import { useHeldPanel } from '../../lib/view/panel'
import { navTransition } from '../../lib/view/vt'
import { isNetworkError, saveOp } from '../../lib/data/offline'
import { cashflowTx, cashWalletIds, dueAmount, dueOf, dueShort, isOverdue, isUncollectible, owed, subLine } from '../../lib/finance/debts'
import Collapse from '../ui/Collapse'
import KelolaHead, { KCARD, KLABEL, useEmbedded } from '../layout/KelolaHead'
import { useIsDesktop } from '../layout/OneHeader'
import { DESK_COL, DESK_MAIN, DESK_SPLIT } from '../layout/Desktop'
import Modal from '../ui/Modal'
import { DebtForm, DebtEdit } from './DebtForm'
import DebtDetail from './DebtDetail'
import DebtSimulation from './DebtSimulation'
import { DeleteDebt, PaymentSheet } from './DebtSheets'
import { tagihanPerOrang, teksGabungan } from '../../lib/finance/patungan'
import { kirimWa } from '../../lib/view/wa'

/* Kelola → Hutang & Piutang (gaya One UI, sama dengan Wallet dan Kategori).

   Form Tambah, Edit, dan Pelunasan adalah modal (`Modal` sheet) di atas
   daftar/rincian. Tiga lapis, masing-masing punya entri riwayat sendiri supaya back sistem
   (gestur/tombol) selalu mundur SATU langkah dari menu yang dibuka:

     daftar ── Tambah            (kunci `view`)
          └─── Rincian ── Edit   (`view`, lalu `sheet`)
                      ├── Catat pelunasan (lembar, `sheet`)
                      └── Hapus data      (dialog, `sheet`)

   Dulu semuanya berbagi satu entri `view`: dari Edit atau Pelunasan, back
   langsung melompat ke daftar. Kunci harus berbeda antar lapisan bersarang
   (lihat catatan `LAYER_KEYS` di lib/history.js). Pemilih wallet di form Tambah
   dan kalender jatuh tempo memakai kunci `sheet` dan `cal` mereka sendiri. */

const SEP = '[&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-4 '
  + '[&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 '
  + '[&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line'

/* Piutang tak tertagih tidak ikut total (catatannya tetap tampil di daftar). */
const sum = (list) => list.filter((i) => !isUncollectible(i)).reduce((s, i) => s + owed(i), 0)

/* Baris ringkas: nama + keterangan di kiri, sisa di kanan. Status "Belum lunas"
   tidak ditulis (itu keadaan biasa); hanya jatuh tempo (teks merah) dan cicilan
   ("dari ...") yang diberi tanda. */
function DebtRow({ item, onOpen }) {
  const amount = Number(item.amount) || 0
  const remaining = owed(item)
  const paid = item.status === 'paid'
  const dead = isUncollectible(item)
  const late = !paid && !dead && !item.pending && isOverdue(dueOf(item))
  const partial = !paid && Number(item.remaining) < amount
  const sub = item.pending ? 'Menunggu' : dead ? 'Tak tertagih · tidak dihitung' : late ? `Jatuh tempo ${dueShort(dueOf(item))}` : subLine(item)
  return (
    <button type="button" onClick={onOpen}
            className={'relative block w-full cursor-pointer px-4 py-3.5 text-left ' + SEP}>
      <span className="flex items-center gap-3">
        <span aria-hidden="true"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--chip)] text-[15px] font-extrabold text-brand-600">
          {walletMono(item.contact_name || '-')}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-bold leading-tight">{item.contact_name || '-'}</span>
          <span className={'mt-0.5 block truncate text-[13.5px] ' + (late ? 'font-semibold text-neg' : 'text-muted')}>{sub}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className={'block text-[15px] font-extrabold tabular-nums ' + (dead ? 'text-muted' : '')}>{rupiah(paid ? amount : remaining)}</span>
          {partial && <span className="mt-0.5 block text-[12.5px] tabular-nums text-muted">dari {rupiah(amount)}</span>}
        </span>
      </span>
    </button>
  )
}

/* Jatuh tempo naik ke atas; sisanya tetap urut dari yang terbaru (sort stabil). */
const urgentFirst = (list) => [...list].sort((a, b) => Number(isOverdue(dueOf(b)) && !isUncollectible(b)) - Number(isOverdue(dueOf(a)) && !isUncollectible(a)))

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
  const isDesktop = useIsDesktop()
  const desk = isDesktop
  const [showPaid, setShowPaid] = useState(false)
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
  const payKey = current ? `${current.remaining}:${current.status}:${current.interest_booked ?? 0}` : null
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
    else if (screen?.type === 'add' || screen?.type === 'sim') setScreen(null) // modal: tanpa transisi halaman
    else swap(null)
  }
  useViewLayer(!!screen && ready, leave)

  const closeSub = () => setSub(null)
  useViewLayer(!!sub && ready, closeSub, 'sheet')
  const openSub = (next) => setSub(next)

  /* Setelah Hapus berhasil, dialog menutup dulu; baru setelah animasinya habis
     halaman rincian mundur ke daftar. Dua entri riwayat (`sheet`, lalu `view`)
     dilepas satu per satu, bukan sekaligus. */
  const leaveAfter = useRef(false)
  const held = useHeldPanel(sub, 320, () => {
    if (leaveAfter.current) { leaveAfter.current = false; swap(null) }
  })
  const hs = held.data
  /* Tambah dan simulasi juga modal: daftar tetap terlihat di belakangnya. */
  const addHeld = useHeldPanel(screen?.type === 'add' ? screen : null)
  const simHeld = useHeldPanel(screen?.type === 'sim' ? screen : null)

  const synced = async () => { await load(); await reload?.() }
  const addDone = async () => { await synced(); setScreen(null) }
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

      /* Pembalikan saldo, hapus pelunasan, dan hapus hutang berjalan sebagai SATU operasi (fase 6):
         berhasil semua atau tidak sama sekali. Terputus di tengah jalan = masuk antrean. */
      const txs = reversals.filter((r) => r.amount)
        .map((r) => cashflowTx({ userId: uid, walletId: r.walletId, kind: r.kind, amount: r.amount, note: r.note }))
      const res = await saveOp(uid, 'debt_delete', { debtId: item.id, reversals: txs })
      if (res.error) throw res.error

      toast.success(res.queued ? 'Dihapus, akan dikirim saat online' : hasCashflow ? 'Dihapus dan saldo dikembalikan' : 'Dihapus')
      await synced()
      return true
    } catch (e) {
      if (isNetworkError(e)) setError('Butuh koneksi internet untuk menghapus data ini')
      else setError(e?.message || 'Gagal menghapus')
      return false
    }
  }

  /* Tandai/batalkan tak tertagih: hanya mengubah satu kolom, tanpa transaksi dan tanpa menyentuh saldo wallet. */
  const toggleUncollectible = async (item) => {
    if (!navigator.onLine) { setError('Butuh koneksi internet untuk mengubah data ini'); return }
    const on = !isUncollectible(item)
    try {
      setError('')
      const { error: upErr } = await supabase.from('debts')
        .update({ uncollectible: on, updated_at: new Date().toISOString() }).eq('id', item.id)
      if (upErr) {
        if (isNetworkError(upErr)) setError('Butuh koneksi internet untuk mengubah data ini')
        else setError(/column|schema cache/i.test(upErr.message || '') ? 'Jalankan migrasi terbaru dulu' : upErr.message)
        return
      }
      toast.success(on ? 'Ditandai tak tertagih' : 'Dihitung lagi')
      await synced()
    } catch (e) {
      setError(isNetworkError(e) ? 'Butuh koneksi internet untuk mengubah data ini' : (e?.message || 'Gagal memperbarui'))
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
  if (screen?.type === 'detail' && current) {
    body = (
      <div className={DESK_MAIN}>
        <DebtDetail debt={current} accounts={accounts}
                    tagihan={tagihanPerOrang(items).find((o) => o.nama.toLowerCase() === String(current.contact_name ?? '').trim().toLowerCase())} payments={pays} onBack={leave}
                    onPay={() => openSub({ type: 'pay' })} onEdit={() => openSub({ type: 'edit' })}
                    onDelete={() => openSub({ type: 'delete' })} onToggleUncollectible={() => toggleUncollectible(current)} />
      </div>
    )
  } else {
    const active = items.filter((i) => i.status !== 'paid')
    const paidList = items.filter((i) => i.status === 'paid')
    const totalPiutang = sum(active.filter((i) => i.type === 'piutang'))
    const totalHutang = sum(active.filter((i) => i.type === 'hutang'))
    const adaHutang = active.some((i) => i.type === 'hutang')
    const selisih = totalPiutang - totalHutang
    const openAdd = () => { setError(''); setScreen({ type: 'add' }) }
    const openSim = () => { setError(''); setScreen({ type: 'sim' }) }

    const summary = (
      <section className={KCARD + ' p-5'}>
        <div className="text-[12px] font-bold text-muted">Selisih bersih</div>
        <div className={'mt-1 break-words text-[30px] font-extrabold leading-tight tabular-nums ' + (selisih < 0 ? 'text-neg' : '')}>
          {selisih < 0 ? '\u2212' : ''}{rupiah(Math.abs(selisih))}
        </div>
        {(totalPiutang > 0 || totalHutang > 0) && (
          <div aria-hidden="true" className="mt-4 flex h-2 gap-0.5 overflow-hidden rounded-full">
            {totalPiutang > 0 && <span className="bg-[var(--pos)]" style={{ flex: totalPiutang }} />}
            {totalHutang > 0 && <span className="bg-[var(--neg)]" style={{ flex: totalHutang }} />}
          </div>
        )}
        <div className="mt-4 grid grid-cols-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-muted">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--pos)]" />Piutang
            </div>
            <div className="mt-0.5 break-words text-[16px] font-extrabold tabular-nums text-pos"><AnimatedRupiah value={totalPiutang} /></div>
          </div>
          <div className="min-w-0 border-l border-line pl-4">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-muted">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--neg)]" />Hutang saya
            </div>
            <div className="mt-0.5 break-words text-[16px] font-extrabold tabular-nums text-neg"><AnimatedRupiah value={totalHutang} /></div>
          </div>
        </div>
      </section>
    )

    const addButton = embedded && (
      <button type="button" data-guide="hutang-tambah" onClick={openAdd}
              style={{ borderColor: 'color-mix(in srgb, var(--a600) 35%, transparent)' }}
              className="mt-3.5 flex min-h-[52px] w-full cursor-pointer items-center gap-3 rounded-card border border-dashed bg-[var(--chip2)] px-4 text-left text-[14px] font-bold text-brand-600">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
        Catat hutang atau piutang
      </button>
    )

    const simButton = adaHutang && (
      <button type="button" onClick={openSim}
              className={KCARD + ' mt-3.5 flex min-h-[52px] w-full cursor-pointer items-center gap-3 px-4 text-left'}>
        <Icon name="trend" size={20} />
        <span className="text-[14px] font-bold">Simulasi pelunasan</span>
        <span className="ml-auto text-[13px] text-muted">Bandingkan strategi</span>
        <Icon name="chevron-right" size={18} />
      </button>
    )

    const loadingNode = loading && <p className="mt-4 text-center text-[14px] text-muted">Memuat…</p>

    const lists = [['hutang', 'Hutang saya', 'var(--neg)'], ['piutang', 'Piutang', 'var(--pos)']].map(([t, text, dot]) => {
      const list = urgentFirst(active.filter((it) => it.type === t))
      if (list.length === 0) return null
      return (
        <section key={t}>
          <div className={KLABEL + ' flex items-center gap-2'}>
            <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: dot }} />
            <h2 className="m-0 text-[13px] font-semibold">{text}</h2>
            <span className="ml-auto">{list.length}</span>
          </div>
          <div className={KCARD}>
            {list.map((item) => (
              <DebtRow key={item.id} item={item}
                       onOpen={() => { setError(''); swap({ type: 'detail', id: item.id, item }) }} />
            ))}
          </div>
        </section>
      )
    })

    /* Orang dengan dua piutang atau lebih bisa ditagih sekaligus dalam satu pesan. */
    const gabungan = tagihanPerOrang(items).filter((o) => o.rincian.length > 1)
    const billNode = gabungan.length > 0 && (
      <section>
        <h2 className={KLABEL}>Tagihan gabungan</h2>
        <div className={KCARD}>
          {gabungan.map((o) => (
            <div key={o.nama} className={'relative flex min-h-16 items-center gap-3 px-4 py-3 ' + SEP}>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-bold">{o.nama}</span>
                <span className="block text-[13.5px] tabular-nums text-muted">{o.rincian.length} catatan · {rupiah(o.total)}</span>
              </span>
              <button type="button" onClick={() => kirimWa(teksGabungan(o))}
                      className="min-h-10 shrink-0 cursor-pointer rounded-full bg-[var(--chip)] px-4 text-[13px] font-bold text-brand-600">
                Kirim tagihan
              </button>
            </div>
          ))}
        </div>
      </section>
    )

    const emptyNode = !loading && active.length === 0 && (
      <EmptyState art="hutang" title="Tidak ada hutang piutang" hint="Catat pinjaman supaya tidak terlupa."
                  className="mt-5 rounded-card border border-line bg-white" />
    )

    const paidNode = paidList.length > 0 && (
      <section className="mt-5">
        <button type="button" aria-expanded={showPaid} onClick={() => setShowPaid((v) => !v)}
                className={KCARD + ' flex min-h-[52px] w-full cursor-pointer items-center gap-2 px-4 text-left text-[14px] font-bold text-muted'}>
          Sudah lunas<span className="font-semibold">· {paidList.length}</span>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"
               className={'ml-auto transition-transform ' + (showPaid ? 'rotate-180' : '')}><path d="M6 9l6 6 6-6" /></svg>
        </button>
        <Collapse open={showPaid}>
          <div className={KCARD + ' mt-2'}>
            {paidList.map((item) => (
              <DebtRow key={item.id} item={item}
                       onOpen={() => { setError(''); swap({ type: 'detail', id: item.id, item }) }} />
            ))}
          </div>
        </Collapse>
      </section>
    )

    const head = (
      <>
        <KelolaHead title="Hutang & piutang" onBack={onClose}
                    onAdd={embedded ? undefined : openAdd} addLabel="Tambah hutang/piutang" />
        {tabs}
      </>
    )

    if (desk) {
      /* Desktop: tiga kartu ringkasan di atas; daftar di kiri, jatuh tempo terdekat dan yang lunas di kanan. */
      const openItem = (item) => { setError(''); swap({ type: 'detail', id: item.id, item }) }
      const soon = active.filter((i) => dueOf(i) && !isUncollectible(i))
        .sort((a, b) => dueOf(a).localeCompare(dueOf(b))).slice(0, 3)
      const stats = [
        ['Selisih bersih', selisih, selisih < 0 ? 'text-neg' : ''],
        ['Piutang', totalPiutang, 'text-pos'],
        ['Hutang saya', totalHutang, 'text-neg'],
      ]
      body = (
        <div>
          {head}
          {(embedded || adaHutang) && (
            <div className="mt-4 flex justify-end gap-2">
              {adaHutang && (
                <button type="button" onClick={openSim}
                        className="h-11 cursor-pointer rounded-full bg-[var(--inset)] px-5 text-[14px] font-extrabold text-brand-600">
                  Simulasi pelunasan
                </button>
              )}
              {embedded && (
                <button type="button" data-guide="hutang-tambah" onClick={openAdd}
                        className="h-11 cursor-pointer rounded-full bg-[var(--chip)] px-5 text-[14px] font-extrabold text-brand-600">
                  + Catat baru
                </button>
              )}
            </div>
          )}
          <div className="mt-4 grid grid-cols-3 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_380px] xl:gap-5">
            {stats.map(([label, value, tone]) => (
              <section key={label} className={KCARD + ' min-w-0 px-5 py-4'}>
                <div className="text-[12px] font-bold text-muted">{label}</div>
                <div className={'mt-1 break-words text-[26px] font-extrabold leading-tight tabular-nums ' + tone}>
                  {value < 0 ? '\u2212' : ''}<AnimatedRupiah value={Math.abs(value)} />
                </div>
              </section>
            ))}
          </div>
          <div className={DESK_SPLIT + ' mt-4'}>
            <div className="min-w-0 lg:[&>*:first-child]:mt-0 lg:[&>section:first-child>*:first-child]:mt-0">
              {loadingNode}
              {emptyNode}
              {lists}
              {billNode}
            </div>
            <div className={DESK_COL}>
              {soon.length > 0 && (
                <section className={KCARD}>
                  <h2 className="m-0 px-4 pb-1 pt-4 text-[14px] font-bold">Jatuh tempo terdekat</h2>
                  {soon.map((item) => (
                    <button key={item.id} type="button" onClick={() => openItem(item)}
                            className="flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 px-4 text-left">
                      <span className="min-w-0">
                        <span className="block truncate text-[14px] font-bold">{item.contact_name || '-'}</span>
                        <span className={'block text-[12.5px] ' + (isOverdue(dueOf(item)) ? 'font-semibold text-neg' : 'text-muted')}>
                          {isOverdue(dueOf(item)) ? 'Lewat ' : ''}{dueShort(dueOf(item))}
                        </span>
                      </span>
                      <span className={'shrink-0 text-[14px] font-extrabold tabular-nums ' + (item.type === 'piutang' ? 'text-pos' : 'text-neg')}>
                        {rupiah(dueAmount(item))}
                      </span>
                    </button>
                  ))}
                </section>
              )}
              {paidNode}
            </div>
          </div>
        </div>
      )
    } else {
      body = (
        <div>
          {head}
          <div className="mt-4">{summary}</div>
          {simButton}
          {addButton}
          {loadingNode}
          {lists}
          {billNode}
          {emptyNode}
          {paidNode}
        </div>
      )
    }
  }

  return (
    <div className={'mx-auto w-full max-w-md' + (isDesktop ? ' lg:mx-0 lg:max-w-none' : '')}>
      {body}

      {addHeld.mounted && (
        <Modal label="Catat hutang" closing={addHeld.closing} onClose={leave}>
          <DebtForm accounts={accounts} userId={userId} prefill={voice?.action === 'add' ? voice.prefill : null}
                    onSaved={addDone} onBack={leave} />
        </Modal>
      )}
      {simHeld.mounted && (
        <Modal label="Simulasi pelunasan" closing={simHeld.closing} onClose={leave}>
          <DebtSimulation debts={items} onClose={leave} />
        </Modal>
      )}
      {hs?.type === 'edit' && debt && (
        <Modal label="Edit hutang" closing={held.closing} onClose={closeSub}>
          <DebtEdit debt={debt} accounts={accounts} locked={lastPays.current.rows.length > 0} onSaved={subDone} onBack={closeSub} />
        </Modal>
      )}
      {hs?.type === 'pay' && debt && (
        <Modal label="Catat pelunasan" closing={held.closing} onClose={closeSub}>
          <PaymentSheet debt={debt} accounts={accounts} userId={userId} onSaved={subDone}
                        initialAmount={hs.amount} payWalletId={hs.walletId} />
        </Modal>
      )}
      {hs?.type === 'delete' && debt && (
        <DeleteDebt debt={debt} payments={lastPays.current.rows} accounts={accounts}
                    onConfirm={confirmDelete} onClose={closeSub} closing={held.closing} />
      )}
    </div>
  )
}
