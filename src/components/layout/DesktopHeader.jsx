import DesktopSearch from './DesktopSearch'

/* Kepala halaman desktop (lg ke atas): judul menu besar di kiri dan kolom cari di tengah ruang konten.
   Grid tiga kolom: kolom kiri selebar judulnya (minimal), kolom tengah maksimal 520 px dan boleh
   menyusut, kolom kanan menyerap sisa. Di lebar sempit judul tidak pernah terpotong; kolom cari
   mengalah dulu. Kepala ini statis (tidak menempel), seperti sebelumnya. */
export default function DesktopHeader({ title, search, side }) {
  /* Ringkasan: judul + Cari selebar konten utama; mulai xl judul kolom widget duduk di kanan atas. */
  if (side) {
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
  return (
    <header className="relative z-30 hidden items-center gap-x-6 pb-6 lg:grid lg:grid-cols-[minmax(max-content,1fr)_minmax(0,520px)_minmax(0,1fr)]">
      <h1 className="m-0 min-w-0 truncate text-[32px] font-extrabold leading-tight tracking-tight text-ink">{title}</h1>
      <DesktopSearch {...search} />
      <span aria-hidden="true" />
    </header>
  )
}
