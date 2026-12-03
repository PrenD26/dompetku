import { useEffect, useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { useToastFrom } from '../../lib/view/toast'
import AddWallet from '../wallet/AddWallet'
import WalletBalance from '../wallet/WalletBalance'
import WalletList, { ArchivedWallets } from '../wallet/WalletList'
import { ArchiveWallet, BottomSheet, RenameSheet, WalletOptions, countWalletUse } from '../wallet/WalletSheets'
import AddCategory from '../category/AddCategory'
import CategoryList, { DefaultCategories } from '../category/CategoryList'
import { CategoryOptions, RemoveCategory, countCategoryUse } from '../category/CategorySheets'
import IconPicker from '../ui/IconPicker'
import SegTabs from '../ui/SegTabs'
import KelolaHead from '../layout/KelolaHead'
import { toast } from '../../lib/view/toast'
import { useViewLayer } from '../../lib/view/history'
import { useHeldPanel } from '../../lib/view/panel'
import { navTransition } from '../../lib/view/vt'

/* Judul aksesibel tiap lembar dari bawah (BottomSheet). */
const sheetLabel = (s) => ({
  options: `Opsi ${s.item?.name}`,
  adjust: 'Sesuaikan saldo',
  rename: 'Ganti nama wallet',
  'add-wallet': 'Tambah wallet',
  'add-cat': 'Tambah kategori',
  'cat-options': `Opsi ${s.item?.name}`,
  'cat-icon': 'Pilih ikon',
  'cat-rename': 'Ganti nama kategori',
})[s.type]

/* Lembar induk: lembar yang dibuka DARI lembar lain punya induk, dan back (gestur,
   tombol sistem, Batal di dialog) mundur satu langkah ke induknya, bukan menutup
   semuanya. Ganti nama dari daftar Diarsipkan tidak punya induk (tidak lewat Opsi). */
const parentOf = (s) => {
  if (!s) return null
  if (s.type === 'adjust' || s.type === 'archive') return { type: 'options', item: s.item }
  if (s.type === 'rename') return s.from === 'archived' ? null : { type: 'options', item: s.item }
  if (s.type === 'cat-icon' || s.type === 'cat-rename' || s.type === 'cat-remove') return { type: 'cat-options', item: s.item }
  return null
}
const isDialog = (s) => s?.type === 'archive' || s?.type === 'cat-remove'
const WALLET_T = ['options', 'adjust', 'rename', 'archive']
const CAT_T = ['cat-options', 'cat-icon', 'cat-rename', 'cat-remove']

export default function Manage({ accounts, archived, categories, reload, onClose, txs = [], trades = [], online = true, initialTab = 'wallet' }) {
  const [tab, setTab] = useState(initialTab)
  /* Jenis yang sedang ditampilkan di tab Kategori. Disimpan di sini (bukan di
     CategoryList) supaya tetap sama saat kembali dari layar Kategori bawaan. */
  const [kind, setKind] = useState('pengeluaran')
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
  const sheetDone = async () => { await reload(); setSheet(null); toast.success('Tersimpan', { id: 'saved', duration: 2500 }) }
  /* Ubah ikon kategori langsung dari lembar pemilih; tak ada perubahan = tutup saja. */
  const saveIcon = async (cat, icon) => {
    if ((icon ?? null) === (cat.icon ?? null)) return closeSheet()
    const { error } = await supabase.from('categories').update({ icon }).eq('id', cat.id)
    if (error) return setError(error.message)
    await sheetDone()
  }

  /* Back sistem/gestur mundur SATU langkah di dalam Kelola, bukan menutup panel:
     - lembar terbuka → lembar ditutup (kembali ke daftar);
     - layar kedua (Diarsipkan, bawaan) → kembali ke daftar.
     Lembar dan layar kedua boleh terbuka bersamaan hanya untuk Ganti nama di
     daftar Diarsipkan; keduanya berbagi satu entri riwayat (kunci `view`) dan
     lembar ditutup lebih dulu. */
  const layerBack = () => { if (sheet) setSheet(null); else swap(null) }
  useViewLayer(!!view || !!sheet || swapping, layerBack)
  /* Lembar yang punya induk (Sesuaikan saldo/Ganti nama/Arsipkan dari Opsi wallet,
     Ubah ikon/Ganti nama/Hapus dari Opsi kategori) dapat entri sendiri (kunci
     `sheet`): back pertama kembali ke lembar Opsi, back kedua baru menutup. */
  useViewLayer(!!parentOf(sheet), stepBack, 'sheet')

  /* Jumlah transaksi wallet/kategori yang sedang dibuka, dimuat begitu lembar
     Opsi tampil. Dialog arsip/hapus butuh angka ini untuk menentukan teks dan
     ukurannya; memuatnya DI DALAM dialog membuat dialog berubah bentuk sepersekian
     detik. Kuncinya tetap selama lembar bertingkat terbuka, jadi tidak dimuat ulang
     tiap pindah lembar dan baru dimuat lagi setelah lembar ditutup. */
  const [usage, setUsage] = useState(null)
  const useKey = !sheet?.item || sheet.from === 'archived' || sheet.item.kind === 'tunai' ? null
    : WALLET_T.includes(sheet.type) ? `w:${sheet.item.id}`
      : CAT_T.includes(sheet.type) ? `c:${sheet.item.id}` : null
  useEffect(() => {
    if (!useKey) { setUsage(null); return undefined }
    let alive = true
    const id = useKey.slice(2)
    ;(useKey[0] === 'w' ? countWalletUse(id) : countCategoryUse(id))
      .then((count) => { if (alive) setUsage({ key: useKey, count }) })
      .catch((e) => { if (alive) setError(e.message) })
    return () => { alive = false }
  }, [useKey])
  const count = usage && usage.key === useKey ? usage.count : null

  const restore = async (w) => {
    if (accounts.some((a) => a.name.toLowerCase() === w.name.toLowerCase()))
      return setError(`Sudah ada wallet aktif bernama ${w.name}. Ganti nama salah satunya dulu.`)
    const { error } = await supabase.from('accounts').update({ archived_at: null }).eq('id', w.id)
    if (error) return setError(error.message)
    setError('')
    await reload()
  }

  const liveWallet = (it) => accounts.find((a) => a.id === it.id) ?? archived.find((a) => a.id === it.id) ?? it
  const liveCat = (it) => categories.find((c) => c.id === it.id) ?? it
  const renamed = (changed) => (changed ? sheetDone() : closeSheet())

  /* Dialog arsip/hapus tampil DI ATAS lembar induknya (Opsi), jadi lembar tidak
     lenyap di belakang dialog dan Batal kembali ke Opsi tanpa animasi naik ulang. */
  const dialog = isDialog(hs)
  const shown = dialog ? parentOf(hs) : hs

  let screen
  if (view?.type === 'archived') {
    screen = (
      <ArchivedWallets archived={archived} onBack={back}
                       onRename={(w) => setSheet({ type: 'rename', item: w, from: 'archived' })} onRestore={restore} />
    )
  } else if (view?.type === 'default-cats') {
    screen = <DefaultCategories categories={categories} kind={kind} onBack={back} />
  } else {
    screen = (
      <div>
        <KelolaHead title="Wallet & kategori" onBack={onClose}
                    onAdd={() => setSheet({ type: tab === 'wallet' ? 'add-wallet' : 'add-cat' })}
                    addLabel={tab === 'wallet' ? 'Tambah wallet' : 'Tambah kategori'} addTone="chip" />

        <SegTabs className="my-4" label="Bagian Kelola"
                 items={[{ key: 'wallet', label: 'Wallet' }, { key: 'kategori', label: 'Kategori' }]}
                 value={tab} onChange={(k) => { setTab(k); setError('') }} itemClass="min-h-11 text-[13px]" />

        {tab === 'wallet' && (
          <WalletList accounts={accounts} archived={archived}
                      onOpen={(a) => setSheet({ type: 'options', item: a })}
                      onOpenArchived={() => swap({ type: 'archived' })} />
        )}

        {tab === 'kategori' && (
          <CategoryList categories={categories} kind={kind} onKind={setKind}
                        onOpen={(c) => setSheet({ type: 'cat-options', item: c })}
                        onOpenDefaults={() => swap({ type: 'default-cats' })}
                        onAdd={() => setSheet({ type: 'add-cat' })} />
        )}
      </div>
    )
  }

  return (
    <div>
      {screen}

      {shown && (
        <BottomSheet onClose={closeSheet} closing={held.closing} label={sheetLabel(shown)}
                     contentKey={shown.type} depth={parentOf(shown) ? 1 : 0}>
          {shown.type === 'options' && (
            <WalletOptions wallet={liveWallet(shown.item)} count={count}
                           onAdjust={() => setSheet({ type: 'adjust', item: shown.item })}
                           onRename={() => setSheet({ type: 'rename', item: shown.item })}
                           onArchive={() => setSheet({ type: 'archive', item: shown.item, count })} />
          )}
          {shown.type === 'adjust' && (
            <WalletBalance account={liveWallet(shown.item)}
                           txs={txs} trades={trades} online={online}
                           onSaved={async () => { await reload(); setSheet(null) }} />
          )}
          {shown.type === 'rename' && (
            <RenameSheet current={shown.item.name} table="accounts" id={shown.item.id}
                         taken={[...accounts, ...archived].map((a) => a.name)} onDone={renamed} />
          )}
          {shown.type === 'add-wallet' && (
            <AddWallet accounts={[...accounts, ...archived]} onSaved={sheetDone} onClose={closeSheet} />
          )}
          {shown.type === 'add-cat' && (
            <AddCategory categories={categories} defaultKind={kind} onSaved={sheetDone} onClose={closeSheet} />
          )}
          {shown.type === 'cat-options' && (
            <CategoryOptions category={liveCat(shown.item)} count={count}
                             onIcon={() => setSheet({ type: 'cat-icon', item: shown.item })}
                             onRename={() => setSheet({ type: 'cat-rename', item: shown.item })}
                             onRemove={() => setSheet({ type: 'cat-remove', item: shown.item, count })} />
          )}
          {shown.type === 'cat-icon' && (
            <IconPicker value={liveCat(shown.item).icon ?? null}
                        confirmLabel="Simpan ikon" onConfirm={(icon) => saveIcon(shown.item, icon)} />
          )}
          {shown.type === 'cat-rename' && (
            <RenameSheet title="Ganti nama" current={shown.item.name} table="categories" id={shown.item.id}
                         taken={categories.filter((c) => c.kind === shown.item.kind).map((c) => c.name)}
                         onDone={renamed} />
          )}
        </BottomSheet>
      )}
      {dialog && hs.type === 'cat-remove' && (
        <RemoveCategory category={liveCat(hs.item)} categories={categories} count={hs.count ?? 0}
                        closing={held.closing} onDone={sheetDone} onClose={stepBack} />
      )}
      {dialog && hs.type === 'archive' && (
        <ArchiveWallet wallet={liveWallet(hs.item)} count={hs.count ?? 0}
                       others={accounts.filter((a) => a.id !== hs.item.id)}
                       closing={held.closing} onDone={sheetDone} onClose={stepBack} />
      )}
    </div>
  )
}
