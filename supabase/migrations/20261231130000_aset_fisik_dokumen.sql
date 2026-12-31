-- Foto, dokumen, tanggal pajak, dan tautan cicilan untuk aset fisik.
--
-- Semua kolom baru boleh kosong; aset lama dan aplikasi yang belum menjalankan
-- migrasi ini tetap bekerja. `asset_photo` menyimpan PATH berkas di bucket
-- Storage `aset-fisik` (bukan URL penuh) supaya gampang dihapus/diganti.
-- `asset_debt_id` sengaja tanpa FOREIGN KEY: pemulihan cadangan memasukkan
-- `investments` sebelum `debts`, jadi rujukan silang akan ditolak di tengah
-- proses. Klien mengabaikan tautan yang baris hutangnya sudah tidak ada.
--
-- Bucket `aset-fisik` publik (seperti `avatars`) dengan folder per pengguna;
-- berkas hanya bisa diubah oleh pemilik folder `auth.uid()`.
begin;

alter table public.investments
  add column if not exists asset_photo text,
  add column if not exists asset_plate text,
  add column if not exists asset_doc text,
  add column if not exists asset_tax_due date,
  add column if not exists asset_debt_id uuid;

insert into storage.buckets (id, name, public)
values ('aset-fisik', 'aset-fisik', true)
on conflict (id) do nothing;

drop policy if exists "aset fisik: lihat sendiri" on storage.objects;
create policy "aset fisik: lihat sendiri" on storage.objects
  for select to authenticated
  using (bucket_id = 'aset-fisik' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "aset fisik: unggah sendiri" on storage.objects;
create policy "aset fisik: unggah sendiri" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'aset-fisik' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "aset fisik: ganti sendiri" on storage.objects;
create policy "aset fisik: ganti sendiri" on storage.objects
  for update to authenticated
  using (bucket_id = 'aset-fisik' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'aset-fisik' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "aset fisik: hapus sendiri" on storage.objects;
create policy "aset fisik: hapus sendiri" on storage.objects
  for delete to authenticated
  using (bucket_id = 'aset-fisik' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;
