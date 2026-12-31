-- Isi struk: daftar barang hasil Pindai Struk disimpan di transaksinya.
--
-- Satu struk tetap satu transaksi dengan satu kategori. Kolom ini hanya menyimpan
-- rinciannya (nama, jumlah, harga satuan, jumlah baris) supaya bisa dilihat dan dicari,
-- bukan lagi dilebur ke keterangan. Tanpa fungsi baru, jadi tidak ada `grant`.
-- Klien tetap jalan bila belum dijalankan: simpan struk jatuh ke keterangan panjang.
alter table public.transactions
  add column if not exists isi_struk jsonb;

alter table public.transactions
  drop constraint if exists transactions_isi_struk_array;
alter table public.transactions
  add constraint transactions_isi_struk_array
  check (isi_struk is null or (jsonb_typeof(isi_struk) = 'array' and jsonb_array_length(isi_struk) <= 80));
