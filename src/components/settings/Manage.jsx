import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { useToastFrom, done } from '../../lib/view/toast'
import AddWallet from '../wallet/AddWallet'
import WalletBalance from '../wallet/WalletBalance'
import WalletList, { ArchivedWallets } from '../wallet/WalletList'
import WalletCards from '../wallet/WalletCards'
import { AddKantong, PilihWallet } from '../wallet/KantongSheets'
import { ArchiveWallet, BottomSheet, DesainSheet, JenisSheet, KartuSheet, RenameSheet, TagihanSheet, WalletOptions, WarnaSheet, countWalletUse } from '../wallet/WalletSheets'
import AddCategory from '../category/AddCategory'
import CategoryList, { ArchivedCategories } from '../category/CategoryList'
import { AturanDipelajari, AturanKategori, RuleForm } from '../category/RuleScreens'
import { GrupKelola, GroupForm, GroupPick } from '../category/GroupScreens'
import { rencanaBenih } from '../../lib/finance/kategoriGrup'
import { benihGrup, fetchGroupMap, fetchGroups, grupError, setCategoryGroup } from '../../lib/data/kategoriGrupDb'
import { aturanDipelajari } from '../../lib/finance/kategoriAturan'
import { aturanError, aturanTabelHilang, fetchRules } from '../../lib/data/kategoriAturanDb'
import { ArchiveCategory, CategoryOptions, MergeCategory, RemoveCategory, countCategoryUse } from '../category/CategorySheets'
import { savePref, prefError } from '../../lib/data/kategoriPrefDb'
import IconPicker from '../ui/IconPicker'
import {
  archiveTargets, bisaArsip, indukCandidates, isTetap, kantongInfo, kantongRenamed, kantongShort, kelompokMap, planRenameInduk,
} from '../../lib/finance/walletInduk'
import { withTrades } from '../../lib/finance/walletFlow'
import SegTabs from '../ui/SegTabs'
import KelolaHead from '../layout/KelolaHead'
import { useIsDesktop } from '../layout/OneHeader'
import { DESK_MAIN, DESK_SEG } from '../layout/Desktop'
import { toast } from '../../lib/view/toast'
import { rupiah, WALLET_KIND } from '../../lib/util/format'
import { useViewLayer } from '../../lib/view/history'
import { useHeldPanel } from '../../lib/view/panel'
import { navTransition } from '../../lib/view/vt'

/* Judul aksesibel tiap lembar dari bawah (BottomSheet). */
const sheetLabel = (s) => ({
  options: `Opsi ${s.item?.name}`,
  adjust: 'Sesuaikan saldo',
  rename: 'Ganti nama wallet',
  kartu: '4 digit terakhir',
  warna: 'Warna kartu',
  desain: 'Desain kartu',
  jenis: 'Jenis wallet',
  tagihan: 'Tagihan dan limit',
  'add-wallet': 'Tambah wallet',
  archived: 'Wallet diarsipkan',
  'add-kantong': 'Tambah kantong',
  'to-kantong': 'Jadikan kantong',
  'add-cat': 'Tambah kategori',
  'cat-options': `Opsi ${s.item?.name}`,
  'cat-icon': 'Pilih ikon',
  'cat-rename': 'Ganti nama kategori',
  'cat-merge': 'Gabungkan kategori',
  'cat-archive': `Arsipkan ${s.item?.name}`,
  'rule-form': s.rule ? 'Ubah aturan kategori' : 'Tambah aturan kategori',
  'group-pick': 'Grup kategori',
  'group-form': s.group ? 'Ubah grup' : 'Grup baru',
})[s.type]

/* Lembar induk: lembar yang dibuka DARI lembar lain punya induk, dan back (gestur,
   tombol sistem, Batal di dialog) mundur satu langkah ke induknya, bukan menutup
   semuanya. Ganti nama dari lembar Diarsipkan kembali ke lembar itu. */
const parentOf = (s) => {
  if (!s) return null
  /* Sesuaikan saldo yang dibuka langsung dari rincian kartu (`direct`) tidak lewat Opsi, jadi tidak punya induk. */
  if (s.type === 'adjust' && s.direct) return null
  if (s.type === 'adjust' || s.type === 'archive' || s.type === 'add-kantong' || s.type === 'to-kantong' || s.type === 'kartu' || s.type === 'warna' || s.type === 'desain' || s.type === 'jenis' || s.type === 'tagihan') return { type: 'options', item: s.item }
  if (s.type === 'rename') return s.from === 'archived' ? { type: 'archived' } : { type: 'options', item: s.item }
  /* Ganti nama kategori dari daftar Diarsipkan tanpa lewat Opsi tidak punya induk. */
  if (s.type === 'cat-rename' && s.from === 'archived') return null
  if (s.type === 'cat-icon' || s.type === 'cat-rename' || s.type === 'cat-remove' || s.type === 'cat-merge' || s.type === 'cat-archive') return { type: 'cat-options', item: s.item }
  /* Memilih grup dibuka dari Opsi kategori; membuat grup dari lembar memilih grup kembali ke sana. */
  if (s.type === 'group-pick') return { type: 'cat-options', item: s.item }
  if (s.type === 'group-form' && s.assign) return { type: 'group-pick', item: s.assign }
  return null
}
const isDialog = (s) => s?.type === 'archive' || s?.type === 'cat-archive' || s?.type === 'cat-remove'
const WALLET_T = ['options', 'adjust', 'rename', 'archive', 'add-kantong', 'to-kantong', 'kartu', 'warna', 'desain', 'jenis', 'tagihan']
const CAT_T = ['cat-options', 'cat-icon', 'cat-rename', 'cat-merge', 'cat-remove', 'cat-archive']

/* `tab`/`onTab` (opsional): bila diisi, pilihan Wallet | Kategori dipegang pemanggil (menu Kekayaan menaruh
   segmennya di atas, bersama kartu total) dan segmen di sini disembunyikan (`hideTabs`). `cardsCtx` = bahan
   rincian kartu wallet (nama kategori, ikon, pembuka transaksi, dst.; lihat WalletFocus). */
export default function Manage({ accounts, archived, categories, userId, reload, onClose, txs = [], trades = [], online = true, initialTab = 'wallet', cards = false, cardsExtra = null, cardsCtx = null, tab: tabProp, onTab, hideTabs = false, onOpenTransactions }) {
  const [tabOwn, setTabOwn] = useState(initialTab)
  const tab = tabProp ?? tabOwn
  const setTab = onTab ?? setTabOwn
  const isDesktop = useIsDesktop()
  /* Di desktop, panel Kelola mandiri memakai tampilan kartu wallet yang sama dengan menu Kekayaan. */
  const cardsOn = cards || isDesktop
  /* Kartu wallet menggambar riwayat saldo dari transaksi; trade investasi ikut mengubah saldo, jadi digabung dulu. */
  const walletTxs = useMemo(() => withTrades(txs, trades), [txs, trades])
  const [view, setView] = useState(null)
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  /* Lembar dari bawah di atas daftar (opsi, sesuaikan saldo, ganti nama, ikon,
     tambah) dan dialog arsip/hapus. Bentuknya { type, item }. Punya entri riwayat
     (lihat `useViewLayer` di bawah): back sistem menutup lembarnya, bukan seluruh
     Kelola. Ditahan `useHeldPanel` selama animasi turunnya. */
  const [sheet, setSheet] = useState(null)
  const held = useHeldPanel(sheet)
  const hs = held.data
  /* true selama geseran ke/dari layar kedua sedang berjalan. Menahan entri
     riwayat tetap aktif di sela-sela lembar ditutup dan layar kedua terpasang
     (transisi menunda `setView` satu frame); tanpa ini entri dilepas lalu
     didorong lagi dan back bisa memakan entri yang salah. */
  const [swapping, setSwapping] = useState(false)
  /* Layar kedua (Diarsipkan, Kategori bawaan) memakai geseran horizontal yang
     sama dengan sub-halaman Profil: masuk = `push`, kembali ke daftar = `back`.
     Panel Kelola penuh layar, jadi dock tidak ikut bergeser. */
  const swap = (next) => {
    setSwapping(true)
    navTransition(next ? 'push' : 'back', () => { setView(next); setSwapping(false) })
  }
  const back = () => swap(null)
  const closeSheet = () => setSheet(null)
  /* Satu langkah mundur: ke lembar induk bila ada, kalau tidak, tutup. */
  const stepBack = () => setSheet((s) => parentOf(s))
  /* Pesan mengikuti aksinya; pemanggil yang tidak memberi teks (atau memberi id baris baru) mendapat "Tersimpan". */
  const sheetDone = async (msg) => { await reload(); setSheet(null); done(typeof msg === 'string' && msg ? msg : 'Tersimpan') }
  /* Aturan kategori buatan sendiri: daftar dimuat saat layarnya dibuka dan sehabis tiap perubahan. Sehabis
     disimpan, data Dashboard dimuat ulang juga supaya saran di form Catat langsung memakai aturan barunya. */
  const [rules, setRules] = useState(null)
  /* Grup kategori: dimuat sendiri (tabel opsional) dan diisi otomatis SEKALI untuk kategori bawaan pengeluaran
     (Kebutuhan, Keinginan, Tabungan & investasi) bila pengguna belum punya grup. Penanda sekali-isi disimpan di
     perangkat supaya grup yang sengaja dihapus semua tidak muncul lagi. */
  const [grup, setGrup] = useState({ groups: [], map: [], ok: false })
  const loadGrup = async () => {
    const [g, m] = await Promise.all([fetchGroups(), fetchGroupMap()])
    if (g.error || m.error) { setGrup({ groups: [], map: [], ok: false }); return null }
    const next = { groups: g.data ?? [], map: m.data ?? [], ok: true }
    setGrup(next)
    return next
  }
  const adaKategori = categories.length > 0
  useEffect(() => {
    let batal = false
    ;(async () => {
      const cur = await loadGrup()
      if (batal || !cur || cur.groups.length > 0 || !adaKategori) return
      const kunci = `avara:grup-benih:${userId}`
      try { if (localStorage.getItem(kunci)) return; localStorage.setItem(kunci, '1') } catch { /* penyimpanan dibatasi: lanjut */ }
      const res = await benihGrup(rencanaBenih(categories))
      if (!res.error && !batal) { await loadGrup(); await reload() }
    })()
    return () => { batal = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- sekali per pengguna; `categories` hanya dibaca saat pengisian
  }, [userId, adaKategori])
  const grupDone = async (msg) => { await loadGrup(); await reload(); setSheet(null); done(typeof msg === 'string' && msg ? msg : 'Tersimpan') }
  const pilihGrup = async (item, groupId) => {
    const { error: err } = await setCategoryGroup(item.id, groupId)
    if (err) return setError(grupError(err))
    await grupDone(groupId ? 'Grup kategori diubah' : 'Kategori dikeluarkan dari grup')
  }
  const loadRules = async () => {
    const { data, error: err } = await fetchRules()
    if (err) {
      setRules([])
      if (!aturanTabelHilang(err)) setError(aturanError(err))
      return
    }
    setRules(data ?? [])
  }
  const openRules = () => { setRules(null); loadRules(); swap({ type: 'rules' }) }
  /* Yang dipelajari Avara dari riwayat (dasar saran di Catat), tanpa yang sudah diganti aturan buatan sendiri. */
  const dipelajari = useMemo(() => aturanDipelajari(txs, rules ?? [], categories), [txs, rules, categories])
  const ruleDone = async (info) => {
    await loadRules(); await reload(); setSheet(null)
    if (info?.gagal) return toast.error(`Aturan tersimpan, tapi transaksi lama gagal diubah: ${info.gagal}`)
    if (!info?.count) return done(info?.pesan ?? 'Tersimpan')
    toast(`Aturan tersimpan. Kategori ${info.count} transaksi diubah`, {
      id: 'kategori:aturan',
      duration: 6000,
      action: {
        label: 'Urungkan',
        run: async () => {
          const e = await info.undo()
          await reload()
          if (e) toast.error(`Gagal mengurungkan: ${e.message}`)
          else done('Kategori dikembalikan')
        },
      },
    })
  }
  /* Ubah ikon kategori langsung dari lembar pemilih; tak ada perubahan = tutup saja. */
  const saveIcon = async (cat, icon) => {
    if ((icon ?? null) === (cat.icon ?? null)) return closeSheet()
    /* Bawaan: ikon pengganti per pengguna (tabel preferensi). Buatan sendiri: kolom `icon` langsung. */
    const { error } = cat.user_id
      ? await supabase.from('categories').update({ icon }).eq('id', cat.id)
      : await savePref(cat.id, { icon })
    if (error) return setError(prefError(error))
    await sheetDone('Ikon kategori diubah')
  }
  /* Kategori bawaan: sembunyikan, dan kembalikan ikon asli. Keduanya lewat tabel preferensi. */
  const hideBuiltin = async (cat) => {
    const { error } = await savePref(cat.id, { hidden: true })
    if (error) return setError(prefError(error))
    await sheetDone('Kategori disembunyikan')
  }
  const resetIcon = async (cat) => {
    const { error } = await savePref(cat.id, { icon: null })
    if (error) return setError(prefError(error))
    await sheetDone('Ikon asli dikembalikan')
  }

  /* Back sistem/gestur mundur SATU langkah di dalam Kelola, bukan menutup panel:
     - lembar terbuka → lembar ditutup (kembali ke daftar);
     - layar kedua (kategori Diarsipkan, aturan, grup) → kembali ke daftar.
     Lembar dan layar kedua boleh terbuka bersamaan hanya untuk Ganti nama di
     daftar kategori Diarsipkan; keduanya berbagi satu entri riwayat (kunci `view`) dan
     lembar ditutup lebih dulu. */
  const layerBack = () => { if (sheet) setSheet(null); else if (view?.type === 'rules-learned') swap({ type: 'rules' }); else swap(null) }
  useViewLayer(!!view || !!sheet || swapping, layerBack)
  /* Lembar yang punya induk (Sesuaikan saldo/Ganti nama/Arsipkan dari Opsi wallet,
     Ubah ikon/Ganti nama/Hapus dari Opsi kategori) dapat entri sendiri (kunci
     `sheet`): back pertama kembali ke lembar Opsi, back kedua baru menutup. */
  useViewLayer(!!parentOf(sheet), stepBack, 'sheet')

  /* Jumlah transaksi + total bulan berjalan untuk wallet/kategori yang sedang
     dibuka, dimuat begitu lembar Opsi tampil. Dialog arsip/hapus butuh angka ini
     untuk menentukan teks dan ukurannya; memuatnya DI DALAM dialog membuat
     dialog berubah bentuk sepersekian detik. Kuncinya tetap selama lembar
     bertingkat terbuka, jadi tidak dimuat ulang tiap pindah lembar dan baru
     dimuat lagi setelah lembar ditutup. */
  const [usage, setUsage] = useState(null)
  const useKey = !sheet?.item || sheet.from === 'archived' || isTetap(sheet.item, accounts) ? null
    : WALLET_T.includes(sheet.type) ? `w:${sheet.item.id}`
      : CAT_T.includes(sheet.type) ? `c:${sheet.item.id}` : null
  useEffect(() => {
    if (!useKey) { setUsage(null); return undefined }
    let alive = true
    const id = useKey.slice(2)
    const load = useKey[0] === 'w'
      ? countWalletUse(id).then((count) => ({ count }))
      : countCategoryUse(id)
    load
      .then((r) => { if (alive) setUsage({ key: useKey, count: r.count, monthTotal: r.monthTotal }) })
      .catch((e) => { if (alive) setError(e.message) })
    return () => { alive = false }
  }, [useKey])
  const count = usage && usage.key === useKey ? usage.count : null
  const monthTotal = usage && usage.key === useKey ? usage.monthTotal : null

  const restore = async (w) => {
    if (accounts.some((a) => a.name.toLowerCase() === w.name.toLowerCase()))
      return setError(`Sudah ada wallet aktif bernama ${w.name}. Ganti nama salah satunya dulu.`)
    const { error } = await supabase.from('accounts').update({ archived_at: null }).eq('id', w.id)
    if (error) return setError(error.message)
    setError('')
    await reload()
    done(`Wallet ${w.name} dipulihkan`, { act: 'restore' })
    if (archived.length <= 1) closeSheet()
  }

  const liveWallet = (it) => accounts.find((a) => a.id === it.id) ?? archived.find((a) => a.id === it.id) ?? it
  const liveCat = (it) => categories.find((c) => c.id === it.id) ?? it
  const archivedCats = categories.filter((c) => c.archived_at && !c.sistem)

  /* Pulihkan kategori arsip. Dinamai ulang dulu bila aktif sejenis sudah memakai
     namanya (langkah dua via lembar Rename, `renamed` memuat ulang). */
  const restoreCat = async (c) => {
    if (categories.some((x) => !x.archived_at && !x.sistem && x.kind === c.kind && x.name.toLowerCase() === c.name.toLowerCase()))
      return setError(`Sudah ada kategori aktif ${c.kind === 'pemasukan' ? 'pemasukan' : 'pengeluaran'} bernama ${c.name}. Ganti nama salah satunya dulu.`)
    const { error } = c.user_id
      ? await supabase.from('categories').update({ archived_at: null }).eq('id', c.id)
      : await savePref(c.id, { hidden: false })
    if (error) return setError(prefError(error))
    setError('')
    await reload()
    done(`Kategori ${c.name} dipulihkan`, { act: 'restore' })
  }

  /* Kantong (docs/kantong.md, fase 4). Hanya wallet aktif yang dihitung sebagai anggota kelompok. */
  const everyWallet = [...accounts, ...archived]
  /* Bahan rincian kartu wallet (WalletFocus/TxRow). Menu Kekayaan mengirim `cardsCtx` lengkap;
     panel Kelola mandiri menyusun nama wallet/kategori sendiri. Tanpa tombol Catat/Transfer. */
  const cardsCtxSafe = cardsCtx ?? {
    accName: Object.fromEntries(everyWallet.map((a) => [a.id, a.name])),
    catName: Object.fromEntries(categories.map((c) => [c.id, c.name])),
    catIcon: Object.fromEntries(categories.map((c) => [c.id, c.icon])),
    invName: {},
    kelompok: kelompokMap(everyWallet),
  }
  const infoOf = (w) => kantongInfo(w, accounts)
  const release = async (w) => {
    const { error } = await supabase.from('accounts').update({ induk_id: null }).eq('id', w.id)
    if (error) return setError(error.message)
    await sheetDone('Kantong dilepas jadi wallet biasa')
  }
  const makeKantong = async (w, indukId) => {
    const { error } = await supabase.from('accounts').update({ induk_id: indukId }).eq('id', w.id)
    if (error) return error.message
    await sheetDone('Wallet dijadikan kantong')
    return ''
  }
  const CHANGED = { rename: 'Nama wallet diubah', 'cat-rename': 'Nama kategori diubah', kartu: 'Angka kartu diperbarui', warna: 'Warna kartu diubah', desain: 'Desain kartu diubah', jenis: 'Jenis wallet diubah', tagihan: 'Tagihan dan limit disimpan' }
  const renamed = async (changed) => {
    /* Ganti nama dari lembar Diarsipkan kembali ke daftar arsip, bukan menutup semuanya. */
    if (sheet?.type === 'rename' && sheet.from === 'archived') {
      if (changed) { await reload(); done(CHANGED.rename) }
      return stepBack()
    }
    return changed ? sheetDone(CHANGED[sheet?.type]) : closeSheet()
  }

  /* Dialog arsip/hapus tampil DI ATAS lembar induknya (Opsi), jadi lembar tidak
     lenyap di belakang dialog dan Batal kembali ke Opsi tanpa animasi naik ulang. */
  const dialog = isDialog(hs)
  const shown = dialog ? parentOf(hs) : hs

  let screen
  if (view?.type === 'groups') {
    screen = (
      <GrupKelola groups={grup.groups} map={grup.map} onBack={back}
                  onAdd={() => setSheet({ type: 'group-form', group: null, kind: 'pengeluaran' })}
                  onOpen={(g) => setSheet({ type: 'group-form', group: g, kind: g.kind })} />
    )
  } else if (view?.type === 'rules') {
    screen = (
      <AturanKategori rules={rules} categories={categories} onBack={back} nDipelajari={dipelajari.length}
                      onAdd={() => setSheet({ type: 'rule-form', rule: null })}
                      onOpen={(r) => setSheet({ type: 'rule-form', rule: r })}
                      onOpenLearned={() => swap({ type: 'rules-learned' })} />
    )
  } else if (view?.type === 'rules-learned') {
    screen = (
      <AturanDipelajari learned={dipelajari} categories={categories} onBack={() => swap({ type: 'rules' })}
                        onOpen={(r) => setSheet({ type: 'rule-form', rule: null, initial: { kind: r.kind, keyword: r.key, categoryId: r.categoryId } })} />
    )
  } else if (view?.type === 'archived-cats') {
    screen = (
      <ArchivedCategories archived={archivedCats} onBack={back}
                          onRename={(c) => setSheet({ type: 'cat-rename', item: c, from: 'archived' })}
                          onRestore={restoreCat} />
    )
  } else {
    screen = (
      <div>
        <KelolaHead title="Wallet dan kategori" onBack={onClose}
                    onAdd={tab === 'kategori' || cards || (isDesktop && accounts.length > 0)
                      ? undefined : () => setSheet({ type: 'add-wallet' })}
                    addLabel={tab === 'wallet' ? 'Tambah wallet' : 'Tambah kategori'} />

        {!hideTabs && (
          <SegTabs className={'my-4 ' + DESK_SEG} label="Bagian Kelola"
                   items={[{ key: 'wallet', label: 'Wallet' }, { key: 'kategori', label: 'Kategori' }]}
                   value={tab} onChange={(k) => { setTab(k); setError('') }} itemClass="min-h-11 text-[13px]" />
        )}

        {tab === 'wallet' && (cardsOn ? (
          <WalletCards accounts={accounts} archived={archived} txs={walletTxs} ctx={cardsCtxSafe}
                       onOpen={(a) => setSheet({ type: 'options', item: a })}
                       onAdjust={(a) => setSheet({ type: 'adjust', item: a, direct: true })}
                       onOpenArchived={() => setSheet({ type: 'archived' })}
                       onAdd={() => setSheet({ type: 'add-wallet' })}>
            {cardsExtra}
          </WalletCards>
        ) : (
          <WalletList accounts={accounts} archived={archived}
                      onOpen={(a) => setSheet({ type: 'options', item: a })}
                      onOpenArchived={() => setSheet({ type: 'archived' })} />
        ))}

        {tab === 'kategori' && (
          <CategoryList categories={categories} txs={txs} grup={grup}
                        onOpenGroups={() => swap({ type: 'groups' })}
                        onOpen={(c) => setSheet({ type: 'cat-options', item: c })}
                        onAdd={(k) => setSheet({ type: 'add-cat', kind: k })}
                        onOpenArchived={() => swap({ type: 'archived-cats' })}
                        onOpenRules={openRules} />
        )}
      </div>
    )
  }

  return (
    <div>
      {/* Layar kedua (arsip, aturan, grup) satu kolom: di desktop selebar kolom utama. */}
      <div className={view ? DESK_MAIN : undefined}>{screen}</div>

      {shown && (
        <BottomSheet onClose={closeSheet} closing={held.closing} label={sheetLabel(shown)}
                     contentKey={shown.type} depth={parentOf(shown) ? 1 : 0}>
          {shown.type === 'options' && (() => {
            const w = liveWallet(shown.item)
            const info = infoOf(w)
            return (
              <WalletOptions wallet={w} count={count} info={info} fixed={isTetap(w, accounts)}
                             arsip={bisaArsip(w, accounts, rupiah)} canMakeKantong={indukCandidates(w, accounts).length > 0}
                             onAdjust={() => setSheet({ type: 'adjust', item: shown.item })}
                             onRename={() => setSheet({ type: 'rename', item: shown.item })}
                             onKartu={() => setSheet({ type: 'kartu', item: shown.item })}
                             onWarna={() => setSheet({ type: 'warna', item: shown.item })}
                             onDesain={() => setSheet({ type: 'desain', item: shown.item })}
                             onJenis={() => setSheet({ type: 'jenis', item: shown.item })}
                             onTagihan={() => setSheet({ type: 'tagihan', item: shown.item })}
                             onArchive={() => setSheet({ type: 'archive', item: shown.item, count })}
                             onAddKantong={() => setSheet({ type: 'add-kantong', item: shown.item })}
                             onMakeKantong={() => setSheet({ type: 'to-kantong', item: shown.item })}
                             onRelease={() => release(w)} />
            )
          })()}
          {shown.type === 'adjust' && (
            <WalletBalance account={liveWallet(shown.item)}
                           userId={userId} categories={categories}
                           txs={txs} trades={trades} online={online}
                           onSaved={async () => { await reload(); setSheet(null) }} />
          )}
          {shown.type === 'rename' && (() => {
            const w = liveWallet(shown.item)
            const info = shown.from === 'archived' ? { role: 'biasa', parent: null } : infoOf(w)
            const isKid = info.role === 'kantong'
            return (
              <RenameSheet current={isKid ? kantongShort(w, info.parent) : w.name} currentStored={w.name}
                           compose={isKid ? (n) => kantongRenamed(info.parent, n) : null}
                           cascade={info.role === 'induk' ? (n) => planRenameInduk(w, n, accounts) : null}
                           table="accounts" id={w.id}
                           taken={everyWallet.map((a) => a.name)} onDone={renamed} />
            )
          })()}
          {shown.type === 'kartu' && <KartuSheet wallet={liveWallet(shown.item)} onDone={renamed} />}
          {shown.type === 'warna' && <WarnaSheet wallet={liveWallet(shown.item)} onDone={renamed} />}
          {shown.type === 'desain' && <DesainSheet wallet={liveWallet(shown.item)} onDone={renamed} />}
          {shown.type === 'jenis' && <JenisSheet wallet={liveWallet(shown.item)} onDone={renamed} />}
          {shown.type === 'tagihan' && <TagihanSheet wallet={liveWallet(shown.item)} onDone={renamed} />}
          {shown.type === 'add-kantong' && (
            <AddKantong induk={liveWallet(shown.item)} accounts={everyWallet} onDone={() => sheetDone('Kantong ditambahkan')} />
          )}
          {shown.type === 'to-kantong' && (
            <PilihWallet title="Jadikan kantong dari…" confirmLabel="Jadikan kantong"
                         desc={`${liveWallet(shown.item).name} akan tampil sebagai kantong wallet pilihanmu. Saldonya tetap sama.`}
                         options={indukCandidates(liveWallet(shown.item), accounts)
                           .map((a) => ({ id: a.id, name: a.name, kind: a.kind, sub: `${WALLET_KIND[a.kind]} · ${rupiah(a.balance)}` }))}
                         onConfirm={(id) => makeKantong(liveWallet(shown.item), id)} />
          )}
          {shown.type === 'archived' && (
            <ArchivedWallets archived={archived} onClose={closeSheet}
                             onRename={(w) => setSheet({ type: 'rename', item: w, from: 'archived' })} onRestore={restore} />
          )}
          {shown.type === 'add-wallet' && (
            <AddWallet accounts={[...accounts, ...archived]} onSaved={(id, ids) => sheetDone(ids?.length > 1 ? `${ids.length} wallet ditambahkan` : 'Wallet ditambahkan')} onClose={closeSheet} />
          )}
          {shown.type === 'add-cat' && (
            <AddCategory categories={categories} defaultKind={shown.kind ?? 'pengeluaran'} lockKind={!!shown.kind} onSaved={() => sheetDone('Kategori ditambahkan')} onClose={closeSheet} />
          )}
          {shown.type === 'group-pick' && (
            <GroupPick category={liveCat(shown.item)} groups={grup.groups} map={grup.map}
                       onPick={(gid) => pilihGrup(shown.item, gid)}
                       onNew={() => setSheet({ type: 'group-form', group: null, kind: shown.item.kind, assign: shown.item })} />
          )}
          {shown.type === 'group-form' && (
            <GroupForm group={shown.group} kind={shown.kind} groups={grup.groups} assign={shown.assign ?? null}
                       count={shown.group ? grup.map.filter((m) => String(m.group_id) === String(shown.group.id)).length : 0}
                       onSaved={grupDone} />
          )}
          {shown.type === 'rule-form' && (
            <RuleForm rule={shown.rule} initial={shown.initial} rules={rules ?? []} categories={categories} txs={txs} onSaved={ruleDone} />
          )}
          {shown.type === 'cat-options' && (
            <CategoryOptions category={liveCat(shown.item)} count={count} monthTotal={monthTotal}
                             {...(grup.ok && grup.groups.some((g) => g.kind === shown.item.kind) ? {
                               grupNama: grup.groups.find((g) => String(g.id) === String(grup.map.find((m) => String(m.category_id) === String(shown.item.id))?.group_id))?.name,
                               onGrup: () => setSheet({ type: 'group-pick', item: shown.item }),
                             } : {})}
                             onIcon={() => setSheet({ type: 'cat-icon', item: shown.item })}
                             onRename={() => setSheet({ type: 'cat-rename', item: shown.item })}
                             onMerge={() => setSheet({ type: 'cat-merge', item: shown.item })}
                             onRemove={() => setSheet({ type: 'cat-remove', item: shown.item, count })}
                             onArchive={() => setSheet({ type: 'cat-archive', item: shown.item })}
                             onHide={() => hideBuiltin(shown.item)}
                             onResetIcon={() => resetIcon(shown.item)}
                             onOpenTransactions={() => onOpenTransactions?.(shown.item)} />
          )}
          {shown.type === 'cat-merge' && (
            <MergeCategory category={liveCat(shown.item)} categories={categories} count={count} onDone={() => sheetDone('Kategori digabungkan')} />
          )}
          {shown.type === 'cat-icon' && (
            <IconPicker value={liveCat(shown.item).icon ?? null}
                        confirmLabel="Simpan ikon" onConfirm={(icon) => saveIcon(shown.item, icon)} />
          )}
          {shown.type === 'cat-rename' && (
            <RenameSheet title="Ganti nama" current={shown.item.name} table="categories" id={shown.item.id}
                         taken={categories.filter((c) => !c.archived_at && !c.sistem && c.kind === shown.item.kind).map((c) => c.name)}
                         onDone={renamed} />
          )}
        </BottomSheet>
      )}
      {dialog && hs.type === 'cat-remove' && (
        <RemoveCategory category={liveCat(hs.item)} categories={categories} count={hs.count ?? 0}
                        closing={held.closing} onDone={() => sheetDone('Kategori dihapus')} onClose={stepBack} />
      )}
      {dialog && hs.type === 'cat-archive' && (
        <ArchiveCategory category={liveCat(hs.item)} closing={held.closing} onDone={() => sheetDone('Kategori diarsipkan')} onClose={stepBack} />
      )}
      {dialog && hs.type === 'archive' && (
        <ArchiveWallet wallet={liveWallet(hs.item)} count={hs.count ?? 0}
                       others={archiveTargets(liveWallet(hs.item), accounts)}
                       closing={held.closing} onDone={(msg) => sheetDone(msg)} onClose={stepBack} />
      )}
    </div>
  )
}
