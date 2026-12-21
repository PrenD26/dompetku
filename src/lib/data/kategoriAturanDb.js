/* Tulis/baca aturan kategori buatan pengguna (`category_rules`). Logika murninya ada di
   `lib/finance/kategoriAturan.js`. `user_id` diisi database (auth.uid()). Tabel opsional: klien tetap jalan
   (tanpa aturan buatan sendiri) bila migrasinya belum dijalankan. */
import { supabase } from './supabase'

const COLS = 'id, kind, keyword, category_id, created_at'

export const fetchRules = () => supabase.from('category_rules').select(COLS).order('created_at', { ascending: false })

export const insertRule = ({ kind, keyword, categoryId }) =>
  supabase.from('category_rules').insert({ kind, keyword, category_id: categoryId })

export const updateRule = (id, { keyword, categoryId }) =>
  supabase.from('category_rules').update({ keyword, category_id: categoryId }).eq('id', id)

export const deleteRule = (id) => supabase.from('category_rules').delete().eq('id', id)

/* Tabel belum ada (migrasi belum dijalankan)? */
export const aturanTabelHilang = (error) =>
  error?.code === 'PGRST205' || error?.code === '42P01' || /category_rules/i.test(String(error?.message ?? ''))

export const aturanError = (error) => {
  if (error?.code === '23505') return 'Sudah ada aturan untuk kata ini'
  if (aturanTabelHilang(error)) return 'Fitur ini butuh pembaruan database. Jalankan migrasi terbaru di Supabase dulu.'
  return String(error?.message ?? 'Gagal menyimpan')
}

/* Pasang kategori ke sekumpulan transaksi lama (aturan "terapkan ke transaksi lama"). Jalur yang sama dengan
   ubah kategori massal di Riwayat. Hasil: { error } atau { count, undo }; `undo()` mengembalikan kategori lama
   per kelompok (kategori lamanya bisa berbeda-beda) dan memberi galat atau null. */
export async function terapkanKategori(rows, categoryId) {
  const ubah = async (ids, value) => {
    for (let i = 0; i < ids.length; i += 200) {
      const { error } = await supabase.from('transactions')
        .update({ category_id: value, updated_at: new Date().toISOString() }).in('id', ids.slice(i, i + 200))
      if (error) return error
    }
    return null
  }
  const before = new Map()
  for (const t of rows) {
    const k = t.category_id ?? ''
    before.set(k, [...(before.get(k) ?? []), t.id])
  }
  const error = await ubah(rows.map((t) => t.id), categoryId)
  if (error) return { error }
  const undo = async () => {
    for (const [k, ids] of before) {
      const e = await ubah(ids, k === '' ? null : k)
      if (e) return e
    }
    return null
  }
  return { count: rows.length, undo }
}

/* Saat kategori digabung/dihapus dengan pengganti, aturannya ikut pindah ke kategori tujuan (kalau tidak, ikut
   terhapus bersama kategori asal). Mengembalikan fungsi pembatal untuk dipanggil bila penghapusan gagal. */
export async function pindahAturan(dari, ke) {
  const noop = async () => {}
  if (ke == null) return noop
  const { data, error } = await supabase.from('category_rules').select('id').eq('category_id', dari)
  if (error || !data?.length) return noop
  const ids = data.map((r) => r.id)
  const up = await supabase.from('category_rules').update({ category_id: ke }).in('id', ids)
  if (up.error) return noop
  return async () => { await supabase.from('category_rules').update({ category_id: dari }).in('id', ids) }
}
