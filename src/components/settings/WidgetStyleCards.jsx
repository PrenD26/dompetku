import { SCENES } from '../ringkasan/scenes'

/* Pratinjau gaya widget Ringkasan (Bersih dan Ilustrasi), dipakai kartu di lembar Gaya widget
   (`ChoiceSheet` + `OptionCards`): dua widget kecil di tiap pratinjau. Pratinjau memakai warna dan adegan widget asli (`.wgt`, `.scene-*`, `SCENES`), jadi
   ikut mode gelap, AMOLED, dan warna aksen; teksnya digambar sebagai garis supaya tetap terbaca
   walau sangat kecil.

   Perbedaannya yang ingin ditunjukkan: Bersih = kartu polos berisi rincian (judul, angka, bilah,
   keterangan, daftar); Ilustrasi = kartu berwarna dengan gambar, isinya lebih ringkas. */
const LINE = 'block rounded-full '

function Clean() {
  return (
    <>
      {/* Jatah harian: judul, angka besar, bilah, dua keterangan. */}
      <span className="wgt flex flex-1 flex-col gap-[5px] rounded-[14px]! p-2!">
        <span className={LINE + 'h-[4px] w-8 bg-muted opacity-60'} />
        <span className={LINE + 'h-[8px] w-11 bg-[var(--ink)]'} />
        <span className="block h-[5px] overflow-hidden rounded-full bg-[var(--wgt-bar)]">
          <span className="block h-full w-2/3 rounded-full bg-[var(--wgt-bar-on)]" />
        </span>
        <span className={LINE + 'h-[3px] w-full bg-muted opacity-40'} />
        <span className={LINE + 'h-[3px] w-3/4 bg-muted opacity-40'} />
      </span>
      {/* Tagihan: judul lalu daftar baris. */}
      <span className="wgt flex flex-1 flex-col gap-[5px] rounded-[14px]! p-2!">
        <span className={LINE + 'h-[4px] w-10 bg-muted opacity-60'} />
        {[0, 1, 2].map((i) => (
          <span key={i} className="flex items-center gap-1">
            <span className="block h-[9px] w-[9px] shrink-0 rounded-[3px] bg-[var(--wgt-bar)]" />
            <span className={LINE + 'h-[4px] flex-1 bg-[var(--ink)] opacity-70'} />
          </span>
        ))}
        <span className={LINE + 'mt-auto h-[3px] w-3/4 bg-muted opacity-40'} />
      </span>
    </>
  )
}

/* Adegan asli diperkecil: pembungkusnya tanpa ukuran dan menempel di pojok kanan bawah,
   jadi SVG-nya (absolute bottom-0 right-0) tumbuh ke kiri-atas dan diskalakan dari pojoknya. */
function Scene({ name, scale, ...props }) {
  const Art = SCENES[name]
  return (
    <span aria-hidden="true" className="art-diam pointer-events-none absolute bottom-0 right-0 h-0 w-0 origin-bottom-right"
          style={{ transform: `scale(${scale})` }}>
      <Art {...props} />
    </span>
  )
}

function Illustrated() {
  return (
    <>
      <span className="wgt scene scene-jatah relative flex flex-1 flex-col gap-[5px] overflow-hidden rounded-[14px]! p-2!">
        <Scene name="jatah" scale={0.3} />
        <span className={LINE + 'relative h-[4px] w-8 bg-current opacity-60'} />
        <span className={LINE + 'relative h-[9px] w-10 bg-current'} />
        <span className={LINE + 'relative mt-auto h-[3px] w-7 bg-current opacity-50'} />
      </span>
      <span className="wgt scene scene-tagihan relative flex flex-1 flex-col gap-[5px] overflow-hidden rounded-[14px]! p-2!">
        <Scene name="tagihan" scale={0.36} day="25" />
        <span className={LINE + 'relative h-[4px] w-9 bg-current opacity-60'} />
        <span className={LINE + 'relative h-[9px] w-9 bg-current'} />
        <span className={LINE + 'relative mt-auto h-[3px] w-8 bg-current opacity-50'} />
      </span>
    </>
  )
}

/* Dua widget bersisian di atas dasar halaman; `h-full` mengisi kotak pratinjau OptionCards. */
export const WidgetBersihPreview = () => (
  <span className="flex h-full gap-1.5 bg-[var(--base)] p-2"><Clean /></span>
)
export const WidgetIlustrasiPreview = () => (
  <span className="flex h-full gap-1.5 bg-[var(--base)] p-2"><Illustrated /></span>
)
