/* Aksi massal atas transaksi lewat fungsi database (satu transaksi: semua berhasil atau tidak satu pun).

   `db` disuntikkan (klien Supabase) supaya modul ini bisa diuji di Node: `npm run test:atomik`. Bila fungsinya belum ada
   (migrasi `transaksi_atomik` belum dijalankan), jatuh ke cara lama per potongan 50 baris, yang tidak atomik. */

const CHUNK = 50
const chunks = (list) => Array.from({ length: Math.ceil(list.length / CHUNK) }, (_, i) => list.slice(i * CHUNK, (i + 1) * CHUNK))

const hilang = (e) =>
  e?.code === 'PGRST202' || e?.code === '42883'
  || (/tx_bulk_|tx_set_category/.test(e?.message || '') && /could not find|does not exist/i.test(e?.message || ''))

/* Fungsi database mengembalikan jumlah baris yang benar-benar diubah. Bila kurang dari yang diminta, sebagian
   baris sudah tidak ada (mis. dihapus dari perangkat lain). `hilang` memberi tahu pengguna, bukan melapor "berhasil" begitu saja. */
const hitung = (data, total) => (typeof data === 'number' ? { count: data, hilang: Math.max(0, total - data) } : {})

/** Biaya admin yang ikut terhapus (cascade) bersama transfer terpilih, tetapi tidak ikut terpilih sendiri. Perlu
    disimpan sebelum hapus supaya Urungkan memulihkannya juga. Baris yang masih menunggu kirim tidak ada di server. */
export const anakBiaya = (txs, rows) => {
  const ids = new Set(rows.map((t) => t.id))
  return (txs ?? []).filter((x) => x.fee_of && ids.has(x.fee_of) && !ids.has(x.id) && !x.pending)
}

const byCreated = (a, b) => String(a.created_at).localeCompare(String(b.created_at))

/** Baris transaksi → payload sisip ulang. id dan created_at dipertahankan supaya urutan dan tautan tidak berubah. */
export const snapTx = (t) => ({
  id: t.id,
  kind: t.kind,
  account_id: t.account_id,
  to_account_id: t.to_account_id ?? null,
  category_id: t.category_id ?? null,
  amount: t.amount,
  note: t.note ?? null,
  occurred_on: t.occurred_on,
  occurred_time: t.occurred_time ?? null,
  ...(t.created_at ? { created_at: t.created_at } : {}),
  ...(t.fee_of ? { fee_of: t.fee_of } : {}),
  ...(t.fx_currency ? { fx_currency: t.fx_currency, fx_amount: t.fx_amount, fx_rate: t.fx_rate } : {}),
})

export function buatMassal(db) {
  const hapus = async (ids) => {
    const { data, error } = await db.rpc('tx_bulk_delete', { p_ids: ids })
    if (!error) return hitung(data, ids.length)
    if (!hilang(error)) return { error }
    for (const part of chunks(ids)) {
      const { error: e } = await db.from('transactions').delete().in('id', part)
      if (e) return { error: e }
    }
    return {}
  }

  const pulihkan = async (rows) => {
    const payloads = [...rows].sort(byCreated).map(snapTx)
    const { error } = await db.rpc('tx_bulk_restore', { p_rows: payloads })
    if (!error) return {}
    if (!hilang(error)) return { error }
    for (const part of chunks(payloads)) {
      const { error: e } = await db.from('transactions').insert(part)
      if (e) return { error: e }
    }
    return {}
  }

  /* pairs: [{ id, category_id }] (category_id null = tanpa kategori). */
  const kategori = async (pairs) => {
    const { data, error } = await db.rpc('tx_set_category', { p_rows: pairs })
    if (!error) return hitung(data, pairs.length)
    if (!hilang(error)) return { error }
    const byCat = new Map()
    for (const p of pairs) byCat.set(p.category_id ?? '', [...(byCat.get(p.category_id ?? '') ?? []), p.id])
    for (const [cat, ids] of byCat) {
      for (const part of chunks(ids)) {
        const { error: e } = await db.from('transactions')
          .update({ category_id: cat || null, updated_at: new Date().toISOString() }).in('id', part)
        if (e) return { error: e }
      }
    }
    return {}
  }

  return { hapus, pulihkan, kategori }
}
