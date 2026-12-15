/* Aksi atas transaksi dari Dashboard: hapus (dengan urungkan), hapus/kategori massal,
   duplikat, ubah, lewati jadwal, dan keluar akun. Dipindah dari `Dashboard.jsx`
   tanpa mengubah perilaku; semua state dan navigasi tetap milik Dashboard dan
   masuk lewat parameter. */
import { supabase } from '../../lib/data/supabase'
import { clearQueue, removeItem, deleteTransaction, syncQueue, queueSize } from '../../lib/data/offline'
import { ask } from '../../lib/view/confirm'
import { toast } from '../../lib/view/toast'
import { isGuest } from '../../lib/auth/guest'
import { deleteEffects } from '../../lib/finance/riwayat'

/* Permintaan massal dipecah per 50 id supaya URL tidak terlalu panjang. */
const CHUNK = 50
const chunks = (list) => Array.from({ length: Math.ceil(list.length / CHUNK) }, (_, i) => list.slice(i * CHUNK, (i + 1) * CHUNK))

export function useTxActions({
  userId, session, everyWallet, archived, queue, load, close,
  setError, setEditTx, setPanel, setScanPrefill, fromSearch,
}) {
  const balanceOf = (id) => Number(everyWallet.find((a) => a.id === id)?.balance ?? 0)
  const usesArchived = (t) => archived.some((w) => w.id === t.account_id || w.id === t.to_account_id)

  /* Transaksi yang masih di antrean (belum pernah terkirim) cukup dibuang dari antrean; yang sudah di server dihapus
     langsung bila online, atau masuk antrean hapus bila offline (fase 6). */
  const remove = async (t) => {
    if (t.pending && queue.some((x) => x.id === t.id && x.type === 'tx')) {
      await deleteTransaction(userId, t)
      close()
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
    const res = await deleteTransaction(userId, t)
    if (res.error) return setError(res.error.message)
    close()
    if (res.queued) {
      toast('Dihapus, akan dikirim saat online', {
        id: `hapus:${t.id}`,
        duration: 6000,
        action: { label: 'Urungkan', run: () => removeItem(userId, res.itemId) },
      })
      return
    }
    load()
    toast('Transaksi dihapus', {
      id: `hapus:${t.id}`,
      duration: 6000,
      action: { label: 'Urungkan', run: () => undoRemove(t) },
    })
  }

  /* Urungkan hapus: baris yang sama disisipkan lagi lewat jalur insert biasa.
     `id` dan `created_at` dipertahankan supaya urutan daftar dan tautan yang
     menunjuk baris ini tidak berubah. Kalau gagal, pesannya ditampilkan — data
     memang sudah terhapus, jadi tidak ada status "setengah" yang menyamar. */
  const undoRemove = async (t) => {
    const payload = {
      id: t.id,
      kind: t.kind,
      account_id: t.account_id,
      to_account_id: t.to_account_id ?? null,
      category_id: t.category_id ?? null,
      amount: t.amount,
      note: t.note ?? null,
      occurred_on: t.occurred_on,
      occurred_time: t.occurred_time ?? null,
    }
    if (t.created_at) payload.created_at = t.created_at
    const { error } = await supabase.from('transactions').insert(payload)
    if (error) setError(`Gagal mengurungkan: ${error.message}`)
    load()
  }

  /* Aksi massal dari mode pilih di Riwayat. Aturannya sama dengan `remove()`
     satu baris: butuh internet, wallet arsip ditolak, dan saldo tidak boleh
     jadi minus (dihitung per wallet atas SELURUH pilihan sekaligus). Hasilnya
     `true` bila berhasil, `false` bila ditolak/gagal — Riwayat memakainya untuk
     menutup mode pilih. */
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
    for (const ids of chunks(rows.map((t) => t.id))) {
      const { error } = await supabase.from('transactions').delete().in('id', ids)
      if (error) { setError(error.message); load(); return false }
    }
    load()
    toast(`${rows.length} transaksi dihapus`, {
      id: 'hapus:massal',
      duration: 6000,
      action: { label: 'Urungkan', run: () => undoRemoveMany(rows) },
    })
    return true
  }

  /* Urungkan hapus massal: baris disisipkan lagi dengan id & created_at yang
     sama (urutan lama), persis seperti `undoRemove` untuk satu baris. */
  const undoRemoveMany = async (rows) => {
    const payloads = [...rows]
      .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
      .map((t) => {
        const payload = {
          id: t.id,
          kind: t.kind,
          account_id: t.account_id,
          to_account_id: t.to_account_id ?? null,
          category_id: t.category_id ?? null,
          amount: t.amount,
          note: t.note ?? null,
          occurred_on: t.occurred_on,
          occurred_time: t.occurred_time ?? null,
        }
        if (t.created_at) payload.created_at = t.created_at
        return payload
      })
    for (const part of chunks(payloads)) {
      const { error } = await supabase.from('transactions').insert(part)
      if (error) { setError(`Gagal mengurungkan: ${error.message}`); break }
    }
    load()
  }

  /* Ganti kategori sekumpulan transaksi sekaligus. Tidak menyentuh saldo, jadi
     tidak ada pemeriksaan saldo/arsip. Urungkan mengembalikan kategori lama per
     kelompok (kategori lama bisa berbeda-beda antar baris). */
  const bulkCategory = async (rows, categoryId) => {
    if (!rows.length) return false
    if (!navigator.onLine) { setError('Mengubah transaksi butuh internet.'); return false }
    const next = categoryId || null
    const update = async (ids, value) => {
      for (const part of chunks(ids)) {
        const { error } = await supabase.from('transactions')
          .update({ category_id: value, updated_at: new Date().toISOString() }).in('id', part)
        if (error) return error
      }
      return null
    }
    const err = await update(rows.map((t) => t.id), next)
    if (err) { setError(err.message); load(); return false }
    load()
    const before = new Map()
    for (const t of rows) {
      const k = t.category_id ?? ''
      before.set(k, [...(before.get(k) ?? []), t.id])
    }
    toast(`Kategori ${rows.length} transaksi diubah`, {
      id: 'kategori:massal',
      duration: 6000,
      action: {
        label: 'Urungkan',
        run: async () => {
          for (const [k, ids] of before) {
            const e = await update(ids, k || null)
            if (e) { setError(`Gagal mengurungkan: ${e.message}`); break }
          }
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
    else load()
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
        ? 'Kamu masuk sebagai tamu. Keluar akan menghapus semua datamu secara permanen dan tidak bisa dikembalikan. Kalau datamu penting, tautkan akun Google atau simpan cadangan dulu.'
        : left > 0
          ? `Masih ada ${left} catatan yang belum terkirim${navigator.onLine ? '' : ' (HP sedang offline)'}. Keluar akan menghapusnya dari HP ini.`
          : 'Kamu akan keluar dari akun di perangkat ini. Datamu tetap tersimpan di akunmu.',
      guest
        ? { title: 'Hapus data tamu?', confirm: 'Hapus & keluar', danger: true }
        : { title: 'Keluar?', confirm: 'Keluar', danger: true }
    )
    if (!ok) return
    /* Tamu tidak bisa kembali ke datanya: hapus dari server sebelum keluar. */
    if (guest) await supabase.rpc('wipe_my_data', { p_all: true })
    if (left > 0 || queue.length > 0) clearQueue(userId)
    await supabase.auth.signOut()
  }

  return { remove, bulkDelete, bulkCategory, duplicateTx, duplicateFromSearch, onEdit, skipDue, signOut }
}
