/* Tulis/baca grup kategori (`category_groups`, `category_group_map`). Logika murninya di
   `lib/finance/kategoriGrup.js`. `user_id` diisi database. Tabel opsional: klien tetap jalan (tanpa grup) bila
   migrasinya belum dijalankan. */
import { supabase } from './supabase'

export const fetchGroups = () =>
  supabase.from('category_groups').select('id, kind, name, position, created_at').order('position').order('created_at')
export const fetchGroupMap = () => supabase.from('category_group_map').select('category_id, group_id')

export const insertGroup = ({ kind, name, position = 0 }) =>
  supabase.from('category_groups').insert({ kind, name, position }).select('id').single()
export const renameGroup = (id, name) => supabase.from('category_groups').update({ name }).eq('id', id)
export const deleteGroup = (id) => supabase.from('category_groups').delete().eq('id', id)

/* groupId kosong = "Tanpa grup" (baris petanya dihapus). */
export const setCategoryGroup = (categoryId, groupId) =>
  groupId == null
    ? supabase.from('category_group_map').delete().eq('category_id', categoryId)
    : supabase.from('category_group_map').upsert({ category_id: categoryId, group_id: groupId }, { onConflict: 'user_id,category_id' })

export const grupTabelHilang = (error) =>
  error?.code === 'PGRST205' || error?.code === '42P01' || /category_group/i.test(String(error?.message ?? ''))

export const grupError = (error) => {
  if (error?.code === '23505') return 'Sudah ada grup dengan nama ini'
  if (grupTabelHilang(error)) return 'Fitur ini butuh pembaruan database. Jalankan migrasi terbaru di Supabase dulu.'
  return String(error?.message ?? 'Gagal menyimpan')
}

/* Pengisian pertama dari `rencanaBenih`: buat grup awal lalu tempatkan kategori bawaan. */
export async function benihGrup(rencana) {
  const made = await supabase.from('category_groups').insert(rencana.groups).select('id, name')
  if (made.error) return { error: made.error }
  const idOf = new Map((made.data ?? []).map((g) => [g.name, g.id]))
  const rows = rencana.assign.filter((a) => idOf.has(a.groupName)).map((a) => ({ category_id: a.categoryId, group_id: idOf.get(a.groupName) }))
  if (!rows.length) return { error: null }
  return supabase.from('category_group_map').upsert(rows, { onConflict: 'user_id,category_id' })
}
