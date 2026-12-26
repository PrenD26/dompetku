/* Patokan tata letak desktop (lg ≥ 64rem = 1024px), dipakai menu-menu supaya
   jarak dan proporsi kolomnya sama di semua halaman. Layar di bawah lg tetap
   memakai tata letak HP: kelas tanpa awalan `lg:` tidak pernah berubah.

   - `DESK_SPLIT` : grid dua kolom mulai lg; di bawah lg tetap satu kolom.
                    Mulai xl sama persis dengan Ringkasan (`HomeTab`): kolom
                    utama mengisi sisa lebar, kolom kanan 380 px.
   - `DESK_MAIN`  : halaman satu kolom berhenti di batas kolom utama (mulai
                    xl), tidak melebar sampai ke kolom kanan.
   - `DESK_COL`   : kolom grid yang boleh menyusut dan tidak memberi jarak atas
                    pada anak pertamanya, supaya puncak kolom kiri dan kanan rata.
   - `DESK_SEG`   : batas lebar segmen pilihan (SegTabs) di desktop, tidak lagi
                    melebar penuh mengikuti konten.

   Bila urutan kartu di desktop berbeda dari HP (bukan sekadar lebar), susun
   dua versi di komponennya dan pilih lewat `useIsDesktop()` (OneHeader.jsx). */
export const DESK_SPLIT = 'lg:grid lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:items-start lg:gap-5 xl:grid-cols-[minmax(0,1fr)_380px]'
export const DESK_MAIN = 'xl:max-w-[calc(100%-400px)]'
export const DESK_COL = 'min-w-0 lg:[&>*:first-child]:mt-0'
export const DESK_SEG = 'lg:max-w-xs'
