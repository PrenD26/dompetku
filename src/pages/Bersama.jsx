import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/data/supabase'
import { rupiah } from '../lib/util/format'
import { share, when, targetInfo } from '../lib/data/groups'
import { kategoriPilihan } from '../lib/finance/kategoriSistem'
import { shareSplit } from '../lib/finance/tile'
import { btn2, card, pillBtn, pillBtn2 } from '../lib/view/ui'
import { useToastFrom, done } from '../lib/view/toast'
import Modal from '../components/ui/Modal'
import GroupStart from '../components/group/GroupStart'
import GroupTxForm from '../components/group/GroupTxForm'
import GroupSettings from '../components/group/GroupSettings'
import GroupLeave from '../components/group/GroupLeave'
import Icon from '../components/ui/Icon'
import Avatar, { AvatarStack } from '../components/ui/Avatar'
import GroupTxRow from '../components/group/GroupTxRow'
import { groupByDay, dayLabel } from '../lib/util/dates'
import ProgressBar from '../components/ui/ProgressBar'
import { toast } from '../lib/view/toast'
import { ask } from '../lib/view/confirm'
import GroupWithdrawForm from '../components/group/GroupWithdrawForm'
import { useViewLayer } from '../lib/view/history'
import { useHeldPanel } from '../lib/view/panel'
import { navTransition } from '../lib/view/vt'
import Reveal from '../components/ui/Reveal'
import { motion } from 'motion/react'
import { SPRING_LIST } from '../lib/view/motion'
import { ListSkeleton, TxSkeleton } from '../components/group/BersamaSkeleton'
import { DESK_COL, DESK_SPLIT } from '../components/layout/Desktop'
const EMPTY = { groups: [], members: [], invites: [], profiles: {}, stats: {} }

/* Kerangka muat ditahan sebentar supaya tidak berkedip saat jaringan cepat: tanpa ini
   kerangka bisa muncul 80 ms lalu lenyap, dan itu justru terbaca sebagai kedipan.
   Kalau datanya lambat, kerangka tetap tampil sampai datanya benar-benar siap. */
const MIN_LOAD_MS = 320
const MIN_TX_MS = 240
const wait = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)))

/* `embed` = dipasang di halaman Tabungan (menu Rencana): daftar jadi bagian "Tabungan bersama" tanpa kartu
   ringkasan dan tanpa tombol +, karena tombol + ada di atas halaman Tabungan. `request` = `{ type, n }` dari
   luar untuk membuka lembar Buat atau Gabung kode. `onCount` = jumlah tabunganmu (null selagi dimuat), supaya
   halaman Tabungan tahu kapan harus menampilkan kartu kosong gabungan. `categories` = kategori aplikasi,
   dipakai untuk kategori pengeluaran. */
export default function Bersama({ userId, wallets, categories = [], onDetail, onCount, embed = false, request = null }) {
  const [data, setData] = useState(EMPTY)
  const [loaded, setLoaded] = useState(false)
  const [selected, setSelected] = useState(null)
  const [txs, setTxs] = useState([])
  const [txLoading, setTxLoading] = useState(false)
  const [txError, setTxError] = useState('')
  /* Grup yang riwayatnya sudah diminta (state, bukan ref, karena ikut dibaca saat render):
     selama nilainya belum sama dengan grup yang dibuka, kerangka riwayat yang tampil. */
  const [txFor, setTxFor] = useState(null)
  const [panel, setPanel] = useState(null)
  const [error, setError] = useState('')
  /* Galat muat dipisah dari `error` (toast aksi): kalau `load()` gagal dulu halaman
     menampilkan "Belum ada tabungan bersama", padahal tabungannya ada dan cuma jaringan
     yang putus. Sekarang galatnya punya kartu sendiri + tombol "Coba lagi". */
  const [loadError, setLoadError] = useState('')
  /* Grup yang sedang diminta. Dipakai untuk membuang jawaban basi (pindah grup cepat)
     dan untuk tahu kapan kerangka riwayat masih perlu ditampilkan. */
  const txGid = useRef(null)
  useToastFrom(error, setError)

  /* Dua lapisan di halaman ini: detail tabungan (dipilih) dan modal aksi.
     Kunci dipisah supaya back menutup modal dulu, lalu kembali ke daftar tabungan. */
  /* Buka/tutup detail tabungan: silang-pudar. Geser horizontal (`push`/`back`) sengaja tidak
     dipakai karena dock masih terlihat di halaman ini (lihat catatan di lib/vt.js). */
  const goBack = () => navTransition('fade', () => setSelected(null))

  /* Saat detail terbuka, OneHeader milik Dashboard memakai nama tabungan sebagai judul
     dan `back` sebagai panah kembali (satu kepala saja, tidak ada kepala kedua di sini).
     Nilainya objek `{ name, back }` selagi detail terbuka, `false` bila tidak. */
  const detailName = data.groups.find((g) => g.id === selected)?.name ?? ''
  useEffect(() => {
    onDetail?.(selected ? { name: detailName, back: goBack } : false)
    return () => onDetail?.(false)
  }, [selected, detailName, onDetail])

  useViewLayer(!!selected, goBack, 'grup')
  /* Permintaan dari luar (tombol + di halaman Tabungan): buka lembar Buat atau Gabung kode. Dibaca saat
     render (bukan di efek): permintaan yang sudah ada waktu dipasang tidak dianggap baru. */
  const [seenRequest, setSeenRequest] = useState(request)
  if (request !== seenRequest) {
    setSeenRequest(request)
    if (request?.type) setPanel({ type: request.type })
  }

  const load = useCallback(async () => {
    const started = Date.now()
    const [g, m, inv] = await Promise.all([
      supabase.from('groups').select('*').order('created_at'),
      supabase.from('group_members').select('*'),
      supabase.from('group_invites').select('*'),
    ])
    const err = g.error || m.error || inv.error
    if (err) {
      /* Kerangka ditahan dulu baru diganti kartu galat, supaya urutannya tidak berkedip. */
      await wait(MIN_LOAD_MS - (Date.now() - started))
      setLoadError(err.message)
      setLoaded(true)
      return
    }
    const groups = g.data ?? []
    const members = m.data ?? []
    const ids = [...new Set(members.map((x) => x.user_id))]
    const [p, ...st] = await Promise.all([
      ids.length ? supabase.from('profiles').select('id, full_name, avatar_url').in('id', ids) : { data: [] },
      ...groups.map((x) => supabase.rpc('group_stats', { p_gid: x.id })),
    ])
    const stats = {}
    groups.forEach((x, i) => {
      stats[x.id] = Object.fromEntries((st[i].data ?? []).map((r) => [r.user_id, r]))
    })
    setData({
      groups, members, invites: inv.data ?? [],
      profiles: Object.fromEntries((p.data ?? []).map((x) => [x.id, x])), stats,
    })
    setLoadError('')
    await wait(MIN_LOAD_MS - (Date.now() - started))
    setLoaded(true)
  }, [])

  const loadTxs = useCallback(async (gid) => {
    const next = gid ?? null
    /* Muat ulang grup yang SAMA (mis. sesudah menyimpan catatan) tidak memunculkan
       kerangka lagi: baris lama dibiarkan sampai data baru siap, jadi layar tidak
       berkedip setiap kali menyimpan. Kerangka hanya untuk grup yang benar-benar baru. */
    const changed = txGid.current !== next
    txGid.current = next
    setTxFor(next)
    if (!next) { setTxs([]); setTxError(''); setTxLoading(false); return }
    const started = Date.now()
    if (changed) {
      /* Dikosongkan dulu: tanpa ini riwayat grup sebelumnya sempat tampil di grup yang baru. */
      setTxs([])
      setTxError('')
      setTxLoading(true)
    }
    const { data: rows, error } = await supabase.from('group_transactions').select('*')
      .eq('group_id', next)
      .order('occurred_on', { ascending: false })
      .order('occurred_time', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false })
      .limit(300)
    /* Pindah grup sebelum jawaban datang: jawaban ini basi, jangan menimpa grup baru. */
    if (txGid.current !== next) return
    if (error) setTxError(error.message)
    else setTxs(rows ?? [])
    await wait(MIN_TX_MS - (Date.now() - started))
    if (txGid.current !== next) return
    setTxLoading(false)
  }, [])

  useEffect(() => { load() }, [load])
  const myCount = data.groups.filter((g) => data.members.some((m) => m.group_id === g.id && m.user_id === userId && !m.left_at)).length
  const countKnown = loaded && !(loadError && data.groups.length === 0)
  useEffect(() => {
    if (!embed) return undefined
    onCount?.(countKnown ? myCount : null)
    return () => onCount?.(null)
  }, [embed, countKnown, myCount, onCount])
  useEffect(() => { loadTxs(selected) }, [selected, loadTxs])

  const reloadAll = async () => { await load(); await loadTxs(selected) }
  const close = () => setPanel(null)
  const open = (id) => navTransition('fade', () => setSelected(id))
  /* Setor/Tarik dari kartu daftar: lembar dibuka langsung di atas daftar (tanpa masuk detail);
     `gid` menunjuk grupnya. `next` = { type: 'tx', item: null } atau { type: 'withdraw' }. */
  const openQuick = (id, next) => setPanel({ ...next, gid: id })
  const stdCats = kategoriPilihan(categories, 'pengeluaran').filter((c) => !c.user_id)
  /* Ditahan sebentar saat ditutup supaya `anim-swipe-out` sempat tergambar. */
  const sheet = useHeldPanel(panel)
  useViewLayer(!!panel, close, 'view')

  const nameOf = (id) => data.profiles[id]?.full_name ?? 'Anggota'
  const balanceOf = (gid) =>
    Object.values(data.stats[gid] ?? {}).reduce((s, r) => s + Number(r.deposits) - Number(r.spent) - Number(r.withdrawn), 0)
  const group = data.groups.find((g) => g.id === selected)
  const activeOf = (gid) => data.members.filter((m) => m.group_id === gid && !m.left_at)
  const pendingOf = (gid) => data.members.filter((m) => m.group_id === gid && m.left_at && !m.payout_done_at)

  const Pending = ({ gid }) =>
    pendingOf(gid).map((m) => (
      <p key={m.user_id} className="mt-3 rounded-xl bg-[#FFF4D6] px-3 py-2 text-xs text-[#6B4A00]">
        {nameOf(m.user_id)} keluar. Setoran bersih {rupiah(Math.max(0, share(data.stats[gid]?.[m.user_id])))} ditarik
        dari tabungan pada {when(m.payout_due_at)}. Perbarui data tabungan segera.
      </p>
    ))

  /* Kerangka daftar, bukan satu baris "Memuat..." — geometrinya sama dengan isi akhir
     supaya halaman tidak melompat saat data datang. */
  if (!loaded) return <ListSkeleton />

  /* Galat muat dengan data kosong: jangan pernah tampil sebagai "Belum ada tabungan
     bersama" (dulu begitu, padahal tabungannya ada dan hanya jaringan yang putus). */
  if (loadError && data.groups.length === 0) {
    return (
      <section className="mt-5 rounded-card border border-line bg-white px-4 py-8 text-center" role="alert">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[var(--alert-bg)] text-neg">
          <Icon name="alert" size={22} />
        </span>
        <h2 className="mt-3 text-[15px] font-bold">Gagal memuat tabungan bersama</h2>
        <p className="mx-auto mt-1 max-w-[30rem] text-sm text-muted">{loadError}</p>
        <button className={btn2 + ' mt-4'} onClick={() => { setLoadError(''); setLoaded(false); load() }}>
          Coba lagi
        </button>
      </section>
    )
  }

  // ===== Detail =====
  if (selected && group) {
    /* Kerangka riwayat tampil sejak frame pertama grup ini dibuka: `txFor` masih menunjuk
       grup sebelumnya (atau null), jadi riwayat grup lama tidak sempat terlihat. */
    const txPending = txLoading || txFor !== selected
    const isLeader = group.owner_id === userId
    const balance = balanceOf(group.id)
    const active = activeOf(group.id)
    const myShare = share(data.stats[group.id]?.[userId])
    const ti = targetInfo(group, balance)
    const pct = group.target_amount ? Math.min(100, Math.round((balance / group.target_amount) * 100)) : 0
    /* Kategori pengeluaran = kategori aplikasi: formulir hanya menawarkan yang bawaan (anggota lain tidak punya
       kategori buatanmu); baris riwayat mencocokkan nama dengan kategori mana pun yang kamu punya. */
    const pilihan = kategoriPilihan(categories, 'pengeluaran')
    const catOf = (name) => {
      const n = (name ?? '').trim().toLowerCase()
      return n ? pilihan.find((c) => c.name.toLowerCase() === n) ?? null : null
    }

    const removeTx = async (t) => {
      if (!await ask('Hapus catatan ini?')) return
      const { error } = await supabase.from('group_transactions').delete().eq('id', t.id)
      if (error) setError(error.message)
      else { close(); reloadAll(); done('Catatan dihapus') }
    }

    return (
      <div className="anim-fade">
        <div className={DESK_SPLIT}>
        <div className={DESK_COL}>
                          {/* Hero: satu kartu ringkas (saldo, progres, anggota, bagianmu). Blok "Tenggat" dan
                 "Perlu per bulan" dilipat jadi satu baris supaya riwayat langsung terlihat. */}
             <section className="mt-3 rounded-card border border-line bg-white p-5">
               <div className="text-[13px] font-semibold text-muted">Saldo tabungan</div>
               <div className="mt-1 text-[clamp(26px,8vw,34px)] font-extrabold leading-tight tracking-tight tabular-nums">
                 {rupiah(balance)}
               </div>
               {group.target_amount ? (
                 <>
                   <div className="mt-3.5"><ProgressBar thin value={(balance / group.target_amount) * 100} /></div>
                   <div className="mt-2 flex justify-between gap-2 text-xs text-muted tabular-nums">
                     <span><b className="text-ink">{pct}%</b> dari {rupiah(group.target_amount)}</span>
                     {ti && <span className="shrink-0">{ti.label}</span>}
                   </div>
                 </>
               ) : ti ? (
                 <div className="mt-2 flex justify-between gap-2 text-xs text-muted">
                   <span>Tenggat <b className="text-ink">{ti.date}</b></span>
                   <span className="shrink-0">{ti.label}</span>
                 </div>
               ) : null}
               <button type="button" onClick={() => setPanel({ type: 'members' })}
                       aria-label={`Anggota tabungan, ${active.length} dari 5`}
                       className="mt-4 flex min-h-11 w-full cursor-pointer items-center gap-2.5 border-t border-line pt-3.5 text-left">
                 <AvatarStack profiles={data.profiles} ids={active.map((m) => m.user_id)} size={28} />
                 <span className="min-w-0 flex-1 text-xs text-muted">
                   Bagianmu <b className="text-[13px] tabular-nums text-ink">{rupiah(myShare)}</b>
                 </span>
                 {group.target_amount && ti && ti.perMonth > 0 && (
                   <span className="shrink-0 text-xs tabular-nums text-muted">± {rupiah(ti.perMonth)}/bln</span>
                 )}
                 <Icon name="chevron-right" size={16} className="shrink-0 text-muted" />
               </button>
             </section>

             <Pending gid={group.id} />

             {/* Tombol: dua aksi + ikon Atur (leader) atau tanpa slot ketiga (non-leader).
                 "Keluar" pindah ke kaki kartu Anggota — bukan sejajar aksi utama. */}
             <div className="my-3.5 flex items-center gap-2">
               <button className={pillBtn + ' flex-1'} onClick={() => setPanel({ type: 'tx', item: null })}>
                 <Icon name="plus" size={16} />Setor
               </button>
               <button className={pillBtn2 + ' flex-1'} onClick={() => setPanel({ type: 'withdraw' })}>
                 <Icon name="flow-out" size={16} />Tarik
               </button>
               {isLeader && (
                 <button type="button" onClick={() => setPanel({ type: 'settings' })}
                         aria-label="Pengaturan tabungan" title="Pengaturan tabungan"
                         className="grid h-12 w-12 shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-[var(--surface)] text-muted hover:text-ink">
                   <Icon name="sliders" size={18} />
                 </button>
               )}
             </div>
        </div>

        <div className={DESK_COL}>
             <div className="grid gap-4">
               <section className={card + ' !py-2'}>
                 {txPending ? (
                   <TxSkeleton />
                 ) : txError ? (
                   <p role="alert" className="py-3 text-center text-sm text-neg">
                     Gagal memuat riwayat. {txError}
                   </p>
                 ) : txs.length === 0 ? (
                   <p className="text-center text-sm text-muted">Belum ada catatan.</p>
                 ) : (
                   <div className="anim-fade">
                     {groupByDay(txs).map((g) => (
                       <Reveal key={g.date} className="mt-2 first:mt-1">
                         <div className="text-[12px] font-bold text-muted">{dayLabel(g.date)}</div>
                         <div className="[&>*:first-child]:border-t-0">
                           {g.rows.map((t) => (
                             <GroupTxRow key={t.id} t={t} who={data.profiles[t.user_id]} cat={catOf(t.category)}
                                         onOpen={t.kind !== 'penarikan' && (t.user_id === userId || isLeader)
                                           ? (x) => setPanel({ type: 'tx', item: x }) : undefined} />
                           ))}
                         </div>
                       </Reveal>
                     ))}
                   </div>
                 )}
               </section>
             </div>
        </div>
        </div>

        {sheet.data && (
          <Modal closing={sheet.closing} onClose={close}>
            {sheet.data.type === 'tx' && (
              <GroupTxForm wallets={wallets} categories={stdCats} onDelete={sheet.data.item ? () => removeTx(sheet.data.item) : undefined} group={group} balance={balance} item={sheet.data.item}
                           onSaved={() => {
                             const item = sheet.data.item
                             close(); reloadAll()
                             done(item ? 'Catatan diperbarui' : 'Catatan ditambahkan')
                           }} onClose={close} />
            )}
                        {sheet.data.type === 'withdraw' && (
              <GroupWithdrawForm group={group} wallets={wallets} share={myShare} balance={balance}
                                 onSaved={() => { close(); reloadAll(); toast.success('Penarikan dicatat', { id: 'saved', duration: 2500 }) }}
                                 onClose={close} />
            )}
            {sheet.data.type === 'members' && (
              <div>
                <div className="flex items-baseline justify-between">
                  <h2 className="m-0 text-[17px] font-bold">Anggota</h2>
                  <span className="text-xs text-muted">{active.length}/5</span>
                </div>
                {[...active].sort((a, b) => {
                  if (a.role === 'leader') return -1
                  if (b.role === 'leader') return 1
                  if (a.user_id === userId) return -1
                  if (b.user_id === userId) return 1
                  return (nameOf(a.user_id) || '').localeCompare(nameOf(b.user_id) || '')
                }).map((m) => (
                  <motion.div key={m.user_id} layout="position" layoutDependency={data.members.length} transition={SPRING_LIST}
                              className="flex items-center justify-between gap-3 border-t border-line py-3 first:border-t-0">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar p={data.profiles[m.user_id]} size={32} />
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-bold">{nameOf(m.user_id)}{m.user_id === userId && ' (kamu)'}</div>
                        {m.role === 'leader' && <span className="rounded-full bg-brand-100 px-1.5 text-[10px] font-bold leading-4 text-brand-600">Leader</span>}
                      </div>
                    </div>
                    <b className="shrink-0 whitespace-nowrap text-[13px] tabular-nums">{rupiah(share(data.stats[group.id]?.[m.user_id]))}</b>
                  </motion.div>
                ))}
                {isLeader ? (
                  <button type="button" className={pillBtn2 + ' mt-3 w-full'} onClick={() => setPanel({ type: 'settings' })}>
                    <Icon name="sliders" size={16} />Atur tabungan dan kode undangan
                  </button>
                ) : (
                  <button type="button" onClick={() => setPanel({ type: 'leave' })}
                          className="flex w-full cursor-pointer items-center justify-center gap-1.5 border-t border-line pt-3 pb-1 text-[13px] font-medium text-neg hover:brightness-105">
                    <Icon name="logout" size={16} />
                    Keluar dari tabungan
                  </button>
                )}
              </div>
            )}
            {sheet.data.type === 'settings' && (
              <GroupSettings group={group} members={active} profiles={data.profiles}
                             invite={data.invites.find((i) => i.group_id === group.id)}
                             balance={balance} userId={userId}
                             reload={reloadAll} onClose={close}
                             onDeleted={() => { close(); setSelected(null); load(); toast.success('Tabungan dihapus', { id: 'saved', duration: 3000 }) }} />
            )}
            {sheet.data.type === 'leave' && (
              <GroupLeave group={group} wallets={wallets}
                          estimate={Math.min(Math.max(myShare, 0), Math.max(balance, 0))}
                          onClose={close}
                          onDone={() => { close(); setSelected(null); load(); toast.success('Kamu sudah keluar dari tabungan', { id: 'saved', duration: 3000 }) }}/>
            )}
          </Modal>
        )}
      </div>
    )
  }

  // ===== Daftar =====
  const mine = data.groups.filter((g) => activeOf(g.id).some((m) => m.user_id === userId))
  const bagianku = mine.reduce((s, g) => s + share(data.stats[g.id]?.[userId]), 0)
  const parts = mine.map((g) => share(data.stats[g.id]?.[userId])).filter((v) => v > 0)
  const segs = parts.length >= 2 ? shareSplit(parts) : []

  /* Dua tombol aksi dipakai di dua tempat: di bawah hero (mengisi lebar baris, `fill`) dan di
     dalam kartu kosong (selebar isinya, di tengah). Ditulis sebagai fungsi biasa, bukan komponen,
     supaya tidak dibuat ulang sebagai komponen saat render. */
  const actions = (fill = false) => (
    <>
      <button className={pillBtn + (fill ? ' flex-1' : '')}
              onClick={() => setPanel({ type: 'create' })}>
        Buat tabungan
      </button>
      <button className={pillBtn2 + (fill ? ' flex-1' : '')} onClick={() => setPanel({ type: 'join' })}>
        Gabung kode
      </button>
    </>
  )

  /* Setor/Tarik cepat dari kartu daftar: grup diambil dari `gid` di panel, bukan `selected`. */
  const quickGroup = sheet.data?.gid ? data.groups.find((g) => g.id === sheet.data.gid) : null
  const quickBalance = quickGroup ? balanceOf(quickGroup.id) : 0
  const quickShare = quickGroup ? share(data.stats[quickGroup.id]?.[userId]) : 0

  return (
    <div className={embed ? 'mt-1' : 'mt-5'}>
      {mine.length === 0 ? (embed ? null : (
        <section className="rounded-card border border-line bg-white px-4 py-8 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-brand-100 text-brand-600">
            <Icon name="users" size={22} />
          </span>
          <h2 className="mt-3 text-[15px] font-bold">Belum ada tabungan bersama</h2>
          <p className="mx-auto mt-1 max-w-[30rem] text-sm text-muted">
            Buat untuk menabung bareng pasangan atau teman, atau gabung lewat kode undangan.
            Maksimal 5 anggota.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">{actions()}</div>
        </section>
      )) : (
        <>
          {embed ? (
            <div className="mb-2 mt-5 flex items-baseline justify-between gap-2 px-2">
              <h2 className="m-0 text-[13px] font-semibold text-muted">Tabungan bersama</h2>
              <span className="text-[13px] tabular-nums text-muted">Bagianmu {rupiah(bagianku)}</span>
            </div>
          ) : (
            <>
                    <section className="rounded-card border border-line bg-white p-5">
            {/* Bagianmu jadi angka utama; tombol + membuka lembar Buat baru / Gabung kode. */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-muted">Bagianmu di {mine.length} tabungan</div>
                <div className="mt-1 text-[clamp(26px,8vw,34px)] font-extrabold leading-tight tracking-tight tabular-nums">
                  {rupiah(bagianku)}
                </div>
              </div>
              <button type="button" onClick={() => setPanel({ type: 'create' })} aria-label="Buat atau gabung tabungan"
                      className="grid h-12 w-12 shrink-0 cursor-pointer place-items-center rounded-full bg-brand-500 text-white hover:bg-brand-600">
                <Icon name="plus" size={22} />
              </button>
            </div>
            {segs.length > 0 && (
              <div aria-hidden="true" className="mt-3.5 flex h-2 gap-[3px] overflow-hidden rounded-full">
                {segs.map((w, i) => (
                  <span key={i} className="rounded-full bg-brand-500"
                        style={{ flexGrow: w, flexBasis: 0, opacity: [1, 0.55, 0.3, 0.2][i % 4], minWidth: 6 }} />
                ))}
              </div>
            )}
          </section>

          <div className="mb-2 mt-5 flex items-baseline justify-between gap-2 px-1">
            <h2 className="m-0 text-[13px] font-bold">Tabunganmu</h2>
            <span className="text-xs text-muted">{mine.length} tabungan</span>
          </div>
            </>
          )}

          {/* grid-cols-1 wajib: tanpa itu kolom mobile memakai lebar `auto` dan bisa melebar
              melewati layar 320 px gara-gara isi kartu yang tidak bisa dipotong. */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {mine.map((g) => {
              const balance = balanceOf(g.id)
              const active = activeOf(g.id)
              const pending = pendingOf(g.id).length
              const pct = g.target_amount ? Math.max(0, Math.round((balance / g.target_amount) * 100)) : 0
              const ti = targetInfo(g, balance)
              return (
                <motion.div key={g.id} layout="position" layoutDependency={data.groups.map((x) => x.id).join()} transition={SPRING_LIST}
                            className="min-w-0 rounded-card border border-line bg-white p-4 transition-colors hover:border-brand-300">
                <button type="button" onClick={() => open(g.id)} className="block w-full min-w-0 cursor-pointer text-left">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-tile bg-brand-100 text-[17px] font-extrabold text-brand-600">
                      {(g.name ?? '').trim()[0]?.toUpperCase() ?? '?'}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-bold">{g.name}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted">
                        {active.length} anggota{g.target_amount ? '' : ' · tanpa target'}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block whitespace-nowrap text-[15px] font-extrabold tabular-nums">{rupiah(balance)}</span>
                      {g.target_amount ? <span className="mt-0.5 block text-xs font-bold tabular-nums text-brand-600">{pct}%</span> : null}
                    </span>
                  </div>

                  {g.target_amount ? (
                    <div className="mt-3">
                      <ProgressBar thin value={pct} />
                      <div className="mt-2 flex justify-between gap-2 text-xs leading-4 text-muted tabular-nums">
                        <span className="min-w-0 truncate">Target {rupiah(g.target_amount)}</span>
                        {ti && <span className="shrink-0">{ti.label}</span>}
                      </div>
                    </div>
                  ) : ti ? (
                    <div className="mt-2 text-xs text-muted tabular-nums">{ti.label}</div>
                  ) : null}

                  {pending > 0 && (
                    /* Warna badge memakai token --warn-bg/--amber lewat style, bukan hex tetap:
                       nilai hex akan gelap di mode gelap. Pola yang sama dipakai App.jsx. */
                    <div className="mt-3 flex w-fit items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-bold"
                         style={{ background: 'var(--warn-bg)', color: 'var(--amber)' }}>
                      <Icon name="alert" size={12} className="shrink-0" />
                      {pending} anggota keluar · data perlu diperbarui
                    </div>
                  )}
                </button>
                <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
                  <span className="min-w-0 truncate text-xs text-muted">
                    Bagianmu <b className="tabular-nums text-ink">{rupiah(share(data.stats[g.id]?.[userId]))}</b>
                  </span>
                  <div className="flex shrink-0 items-center gap-2">
                    <button type="button" onClick={() => openQuick(g.id, { type: 'tx', item: null })} aria-label={`Setor ke ${g.name}`} className={pillBtn2}>
                      Setor
                    </button>
                    <button type="button" onClick={() => openQuick(g.id, { type: 'withdraw' })} aria-label={`Tarik dari ${g.name}`} className={pillBtn2}>
                      Tarik
                    </button>
                  </div>
                </div>
                </motion.div>
              )
            })}
          </div>
        </>
      )}

      {sheet.data && (
        <Modal closing={sheet.closing} onClose={close} smooth>
          {(sheet.data.type === 'create' || sheet.data.type === 'join') && (
            <GroupStart mode={sheet.data.type} onSaved={async (id) => { close(); await load(); open(id) }} onClose={close} />
          )}
          {quickGroup && sheet.data.type === 'tx' && (
            <GroupTxForm wallets={wallets} categories={stdCats} group={quickGroup} balance={quickBalance} item={null}
                         onSaved={() => { close(); load(); done('Catatan ditambahkan') }} onClose={close} />
          )}
          {quickGroup && sheet.data.type === 'withdraw' && (
            <GroupWithdrawForm group={quickGroup} wallets={wallets} share={quickShare} balance={quickBalance}
                               onSaved={() => { close(); load(); toast.success('Penarikan dicatat', { id: 'saved', duration: 2500 }) }}
                               onClose={close} />
          )}
        </Modal>
      )}
    </div>
  )
}