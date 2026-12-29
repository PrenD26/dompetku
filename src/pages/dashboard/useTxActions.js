/* Aksi atas transaksi dari Dashboard: hapus (dengan urungkan), hapus/kategori massal,
   duplikat, ubah, lewati jadwal, dan keluar akun. Dipindah dari `Dashboard.jsx`
   tanpa mengubah perilaku; semua state dan navigasi tetap milik Dashboard dan
   masuk lewat parameter. */
import { supabase } from '../../lib/data/supabase'
import { clearQueue, removeItem, deleteTransaction, syncQueue, queueSize } from '../../lib/data/offline'
import { ask } from '../../lib/view/confirm'
import { toast, done } from '../../lib/view/toast'
import { isGuest } from '../../lib/auth/guest'
import { deleteEffects } from '../../lib/finance/riwayat'
import { anakBiaya, buatMassal } from '../../lib/data/txMassal'
import { feeId } from '../../lib/data/antreanTransfer'
import { hapusWidget } from '../../lib/view/widgetAndroid'

/* Aksi massal berjalan lewat fungsi database (satu transaksi: semua berhasil atau tidak satu pun). */
const massal = buatMassal(supabase)

export function useTxActions({
  userId, session, everyWallet, archived, queue, load, close,
  setError, setEditTx, setPanel, setScanPrefill, fromSearch, txs = [],
}) {
  const balanceOf = (id) => Number(everyWallet.find((a) => a.id === id)?.balance ?? 0)
  const usesArchived = (t) => archived.some((w) => w.id === t.account_id || w.id === t.to_account_id)

  /* Transaksi yang masih di antrean (belum pernah terkirim) cukup dibuang dari antrean; yang sudah di server dihapus
     langsung bila online, atau masuk antrean hapus bila offline (fase 6). */
  const remove = async (t) => {
    if (t.pending && queue.some((x) => (x.id === t.id && (x.type === 'tx' || x.type === 'transfer_fee')) || (x.type === 'transfer_fee' && feeId(x.id) === t.id))) {
      await deleteTransaction(userId, t)
      close()
      done('Catatan yang belum terkirim dihapus')
      return
    }
    if (usesArchived(t))
      return setError('Transaksi ini memakai wallet yang diarsipkan. Pulihkan wallet dulu sebelum menghapusnya.')
    if (t.kind === 'pemasukan' && balanceOf(t.account_id) < t.amount)
      return setError('Tidak bisa menghapus: saldo wallet akan menjadi minus.')
    if (t.kind === 'transfer' && balanceOf(t.to_account_id) < t.amount)
      return setError('Tidak bisa menghapus: saldo wallet tujuan akan menjadi minus.')
    /* Hapus tanpa dialog, lalu tawarkan undo. Dialog konfirmasi untuk satu baris
       yang bisa dikembalikan hanya menambah gesekan; yang tidak bisa diurungkan
       (hapus semua data, keluar grup, arsip wallet) tetap memakai `ask()`. */
    const anak = anakBiaya(txs, [t])
    const res = await deleteTransaction(userId, t)
    if (res.error) return setError(res.error.message)
    close()
    if (res.queued) {
      toast('Dihapus, akan dikirim saat online', {
        id: `hapus:${t.id}`,
        duration: 6000,
        action: { label: 'Urungkan', run: async () => { await removeItem(userId, res.itemId); done('Penghapusan dibatalkan') } },
      })
      return
    }
    load()
    toast('Transaksi dihapus', {
      id: `hapus:${t.id}`,
      duration: 6000,
      action: { label: 'Urungkan', run: () => undoRemove([t, ...anak]) },
    })
  }

  /* Urungkan hapus: baris yang sama disisipkan lagi dalam satu transaksi database, berurutan menurut `created_at`.
     `id` dan `created_at` dipertahankan supaya urutan daftar dan tautan yang menunjuk baris ini tidak berubah.
     Biaya admin yang ikut terhapus bersama transfernya (cascade) ikut dipulihkan, beserta kurs asingnya.
     Kalau gagal, pesannya ditampilkan — data memang sudah terhapus, jadi tidak ada status "setengah". */
  const undoRemove = async (rows) => {
    const { error } = await massal.pulihkan(rows)
    if (error) setError(`Gagal mengurungkan: ${error.message}`)
    else done('Transaksi dikembalikan')
    load()
  }

  /* Aksi massal dari mode pilih di Riwayat. Aturannya sama dengan `remove()`
     satu baris: butuh internet, wallet arsip ditolak, dan saldo tidak boleh
     jadi minus (dihitung per wallet atas SELURUH pilihan sekaligus). Hapus,
     urungkan, dan ganti kategori masing-masing satu transaksi database, jadi
     tidak pernah berhenti di tengah. Hasilnya `true` bila berhasil, `false`
     bila ditolak/gagal — Riwayat memakainya untuk menutup mode pilih. */
  const bulkDelete = async (rows) => {
    if (!rows.length) return false
    if (!navigator.onLine) { setError('Menghapus transaksi butuh internet.'); return false }
    if (rows.some(usesArchived)) {
      setError('Ada transaksi yang memakai wallet yang diarsipkan. Pulihkan wallet dulu sebelum menghapusnya.')
      return false
    }
    for (const [id, d] of Object.entries(deleteEffects(rows))) {
      if (d < 0 && balanceOf(id) + d < 0) {
        setError('Tidak bisa menghapus: saldo wallet akan menjadi minus.')
        return false
      }
    }
    const anak = anakBiaya(txs, rows)
    const { error, hilang = 0 } = await massal.hapus(rows.map((t) => t.id))
    if (error) { setError(error.message); load(); return false }
    load()
    toast(`${rows.length - hilang} transaksi dihapus${hilang ? `, ${hilang} sudah tidak ada` : ''}`, {
      id: 'hapus:massal',
      duration: 6000,
      action: { label: 'Urungkan', run: () => undoRemoveMany([...rows, ...anak]) },
    })
    return true
  }

  /* Urungkan hapus massal: baris disisipkan lagi dengan id & created_at yang
     sama (urutan lama), semuanya dalam satu transaksi database. */
  const undoRemoveMany = async (rows) => {
    const { error } = await massal.pulihkan(rows)
    if (error) setError(`Gagal mengurungkan: ${error.message}`)
    else done(`${rows.length} transaksi dikembalikan`)
    load()
  }

  /* Ganti kategori sekumpulan transaksi sekaligus. Tidak menyentuh saldo, jadi
     tidak ada pemeriksaan saldo/arsip. Urungkan mengembalikan kategori lama
     tiap baris (bisa berbeda-beda) dalam satu transaksi database. */
  const bulkCategory = async (rows, categoryId) => {
    if (!rows.length) return false
    if (!navigator.onLine) { setError('Mengubah transaksi butuh internet.'); return false }
    const next = categoryId || null
    const { error: err, hilang = 0 } = await massal.kategori(rows.map((t) => ({ id: t.id, category_id: next })))
    if (err) { setError(err.message); load(); return false }
    load()
    toast(`Kategori ${rows.length - hilang} transaksi diubah${hilang ? `, ${hilang} sudah tidak ada` : ''}`, {
      id: 'kategori:massal',
      duration: 6000,
      action: {
        label: 'Urungkan',
        run: async () => {
          const { error: e } = await massal.kategori(rows.map((t) => ({ id: t.id, category_id: t.category_id ?? null })))
          if (e) setError(`Gagal mengurungkan: ${e.message}`)
          else done('Kategori dikembalikan')
          load()
        },
      },
    })
    return true
  }

  /* Duplikat: membuka form Catat dengan isi yang sama (tanggal hari ini), lewat
     jalur `prefill` yang sudah ada. Pengguna memeriksa lalu menyimpan sendiri. */
  const duplicateTx = (t) => {
    if (usesArchived(t)) return setError('Transaksi ini memakai wallet yang diarsipkan. Pulihkan wallet dulu sebelum menduplikatnya.')
    setScanPrefill({
      kind: t.kind,
      accountId: t.account_id,
      toId: t.to_account_id ?? '',
      categoryId: t.category_id ?? '',
      amount: t.amount,
      note: t.note ?? '',
      hint: 'Salinan transaksi. Periksa nominal dan tanggal sebelum menyimpan.',
    })
    setPanel('transaksi')
  }

  /* Duplikat dari panel Cari: back dari form kembali ke Cari. */
  const duplicateFromSearch = (t) => {
    if (!usesArchived(t)) fromSearch.current = true
    duplicateTx(t)
  }

  const onEdit = (t) => {
    if (usesArchived(t))
      return setError('Transaksi ini memakai wallet yang diarsipkan. Pulihkan wallet dulu sebelum mengubahnya.')
    setEditTx(t)
    setPanel('edit')
  }

  const skipDue = async (r) => {
    if (!navigator.onLine) return setError('Fitur ini butuh internet.')
    if (!await ask('Lewati jadwal ini? Tidak ada transaksi yang dicatat.')) return
    const { error } = await supabase.rpc('skip_recurring', { p_id: r.id })
    if (error) setError(error.message)
    else { load(); done('Jadwal dilewati') }
  }

  const signOut = async () => {
    const guest = isGuest(session.user)
    /* Ada catatan yang belum terkirim: tawarkan kirim dulu sebelum membuangnya (fase 6). Hanya yang menunggu
       yang dikirim; yang ditolak server tetap dihitung di peringatan berikutnya. */
    let left = queue.length
    if (!guest && left > 0 && navigator.onLine) {
      const send = await ask(
        `Ada ${left} catatan yang belum terkirim. Kirim dulu sebelum keluar?`,
        { title: 'Kirim dulu?', confirm: 'Kirim dulu', cancel: 'Lewati', danger: false }
      )
      if (send) {
        await syncQueue(userId)
        left = queueSize(userId)
        load()
      }
    }
    const ok = await ask(
      guest
        ? 'Kamu masuk sebagai tamu. Keluar akan menghapus semua datamu permanen dan tidak bisa dikembalikan. Tautkan akun Google atau simpan cadangan dulu kalau datamu penting.'
        : left > 0
          ? `Masih ada ${left} catatan yang belum terkirim${navigator.onLine ? '' : ' (HP sedang offline)'}. Kalau keluar, catatan itu terhapus dari HP ini.`
          : 'Kamu akan keluar dari akun di HP ini. Datamu tetap aman di akunmu.',
      guest
        ? { title: 'Hapus data tamu?', confirm: 'Hapus & keluar', danger: true }
        : { title: 'Keluar?', confirm: 'Keluar', danger: true }
    )
    if (!ok) return
    /* Tamu tidak bisa kembali ke datanya: hapus dari server sebelum keluar. */
    if (guest) await supabase.rpc('wipe_my_data', { p_all: true })
    if (left > 0 || queue.length > 0) clearQueue(userId)
    await supabase.auth.signOut()
    /* Widget beranda tidak boleh tertinggal menampilkan angka akun yang sudah keluar. */
    await hapusWidget()
  }

  return { remove, bulkDelete, bulkCategory, duplicateTx, duplicateFromSearch, onEdit, skipDue, signOut }
}
