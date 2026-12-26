import DesktopSearch from './DesktopSearch'

/* Kepala halaman desktop (lg ke atas): judul menu besar dan kolom cari selebar kolom utama; mulai xl
   ada kolom kanan 380 px, sama untuk semua menu. `side` = isi kolom kanan (hanya Ringkasan: judul
   "Widget" dan tombol atur). Kepala ini statis (tidak menempel); Ringkasan yang membuatnya menempel. */
export default function DesktopHeader({ title, search, side = null }) {
  return (
    <header className="relative z-30 hidden items-center gap-x-5 pb-5 lg:grid lg:grid-cols-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex min-w-0 items-center gap-8">
        <h1 className="m-0 shrink-0 text-[32px] font-extrabold leading-tight tracking-tight text-ink">{title}</h1>
        <div className="min-w-0 flex-1"><DesktopSearch {...search} /></div>
      </div>
      <div className="hidden items-center justify-between gap-3 xl:flex">{side}</div>
    </header>
  )
}
