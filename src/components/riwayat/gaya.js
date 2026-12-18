export const RANGES = [['6', '6 bln'], ['12', '12 bln'], ['all', 'Semua']]
export const KINDS = [['semua', 'Semua jenis'], ['pemasukan', 'Pemasukan'], ['pengeluaran', 'Pengeluaran'], ['transfer', 'Transfer'], ['investasi', 'Investasi']]
export const KIND_LABEL = Object.fromEntries(KINDS)
export const FILTER_TITLE = { jenis: 'Jenis transaksi', kat: 'Kategori', wallet: 'Wallet', tgl: 'Tanggal', nom: 'Nominal' }
/* Pilihan cepat Nominal: [teks, minimal, maksimal]. */
export const NOM_PRESETS = [['Di bawah Rp50 rb', '', '50000'], ['Rp50 rb – Rp500 rb', '50000', '500000'], ['Di atas Rp500 rb', '500000', '']]
/* Segmen kontrol: permukaan `.dock-seg` (token --dock-*, lihat index.css) +
   pil aktif aksen tipis seperti `.dock-indicator`. Bukan aksen solid. */
export const segBtn = 'grid h-10 w-10 cursor-pointer place-items-center rounded-full bg-[var(--chip2)] text-brand-600 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40'
/* Gaya One UI 9: kontrol berbentuk kapsul, kartu bulat, lembar bawah dengan
   judul besar. Warna hanya dari token aksen (`--chip`, `brand-*`); font tetap. */
export const roundBtn = 'grid h-[50px] w-[50px] shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-white text-brand-600'
export const sheetRow = 'flex w-full cursor-pointer items-center gap-3.5 border-t border-line py-3.5 text-left first:border-t-0 disabled:cursor-not-allowed disabled:opacity-50'
export const sheetIcon = 'grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--chip)] text-brand-600'
