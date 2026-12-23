/* Pratinjau gambar untuk OptionCards: bilah navigasi (Dock, Klasik) dan tingkat animasi (Mati, Halus,
   Penuh). Digambar dari token tema (`--base`, `--surface`, `--chip`, `--a500`), jadi ikut mode gelap,
   AMOLED, dan warna aksen. Sengaja statis: animasi aslinya ikut tingkat Animasi yang sedang aktif,
   sedangkan pratinjau harus tetap menunjukkan perbedaan ketiganya. */
const LINE = 'block rounded-full '
const CHIP = { backgroundColor: 'var(--chip)' }

/* Isi halaman tiruan di belakang bilah / lembar: garis judul + dua kartu kecil. */
function Page() {
  return (
    <span className="absolute inset-x-2 top-2 flex flex-col gap-1.5">
      <span className={LINE + 'h-[4px] w-1/3 bg-muted opacity-50'} />
      <span className="block h-[18px] rounded-md bg-[var(--surface)] ring-1 ring-line" />
      <span className="block h-[18px] rounded-md bg-[var(--surface)] ring-1 ring-line" />
    </span>
  )
}

/* Lima menu bilah. `cap` = tab aktif berupa kapsul lebar (Dock); selain itu pil (Klasik). */
function Items({ cap }) {
  return [0, 1, 2, 3, 4].map((i) => (
    <span key={i} className="flex flex-1 items-center justify-center">
      {i === 0 ? (
        <span className={'grid place-items-center ' + (cap ? 'h-[14px] w-[26px] rounded-full' : 'h-[13px] w-[24px] rounded-full')}
              style={CHIP}>
          <span className="block h-[6px] w-[6px] rounded-full bg-brand-500" />
        </span>
      ) : (
        <span className="block h-[6px] w-[6px] rounded-full bg-muted opacity-50" />
      )}
    </span>
  ))
}

export function NavDockPreview() {
  return (
    <span className="relative block h-full w-full bg-[var(--base)]">
      <Page />
      {/* Tombol AI dan Catat bulat, melayang di atas kapsul. */}
      <span className="absolute bottom-[34px] right-[34px] block h-4 w-4 rounded-full" style={CHIP} />
      <span className="absolute bottom-[32px] right-2.5 block h-5 w-5 rounded-full bg-brand-500" />
      {/* Kapsul melayang: ada celah di kiri, kanan, dan bawah. */}
      <span className="absolute inset-x-2 bottom-2 flex h-[22px] items-center rounded-full bg-[var(--surface)] px-1 ring-1 ring-line"
            style={{ boxShadow: '0 4px 10px -4px rgba(15,23,42,.25)' }}>
        <Items cap />
      </span>
    </span>
  )
}

export function NavClassicPreview() {
  return (
    <span className="relative block h-full w-full bg-[var(--base)]">
      <Page />
      {/* Tombol Catat persegi membulat, menempel di atas bilah. */}
      <span className="absolute bottom-[38px] right-[34px] block h-4 w-4 rounded-full" style={CHIP} />
      <span className="absolute bottom-[36px] right-2.5 block h-5 w-5 rounded-[7px] bg-brand-500" />
      {/* Bilah penuh sampai tepi layar, tanpa celah. */}
      <span className="absolute inset-x-0 bottom-0 flex h-[30px] items-center px-1 pb-1"
            style={{ backgroundColor: 'color-mix(in srgb, var(--a500) 8%, var(--surface))', boxShadow: '0 -1px 0 var(--dock-edge)' }}>
        <Items />
      </span>
    </span>
  )
}

/* Lembar naik dari bawah. Tanda tiap tingkat:
   - Mati : lembar diam di tempatnya, latar semi gelap, tanpa jejak.
   - Halus: jejak lembar singkat (gerak lebih cepat), latar dikaburkan (blur).
   - Penuh: jejak panjang (gerak penuh), latar dikaburkan (blur), bar durasi penuh. */
const TRAIL = { mati: [], halus: [60], penuh: [56, 70] }
const DURATION = { mati: 0, halus: 75, penuh: 100 }

function GerakPreview({ level }) {
  const blur = level !== 'mati'
  return (
    <span className="relative block h-full w-full overflow-hidden bg-[var(--base)]">
      <span className="absolute inset-0" style={blur ? { filter: 'blur(1.4px)' } : undefined}>
        <Page />
      </span>
      <span className="absolute inset-0 bg-black" style={{ opacity: blur ? 0.14 : 0.24 }} />
      {/* Lembar di posisi akhirnya. */}
      <span className="absolute inset-x-2.5 bottom-0 top-[30%] rounded-t-xl bg-[var(--surface)] ring-1 ring-line">
        <span className={LINE + 'mx-auto mt-1.5 block h-[3px] w-6 bg-muted opacity-40'} />
        <span className={LINE + 'ml-2 mt-2 block h-[4px] w-1/2 bg-muted opacity-50'} />
      </span>
      {/* Jejak gerak: garis putus-putus bekas posisi lembar saat naik. */}
      {TRAIL[level].map((top, i) => (
        <span key={top} className="absolute inset-x-2.5 bottom-0 rounded-t-xl border border-dashed border-brand-500"
              style={{ top: `${top}%`, opacity: i === 0 ? 0.7 : 0.4 }} />
      ))}
      {/* Bar durasi: makin panjang, makin lama geraknya. */}
      <span className="absolute inset-x-3 bottom-1.5 block h-[3px] rounded-full" style={CHIP}>
        <span className="block h-full rounded-full bg-brand-500" style={{ width: `${DURATION[level]}%` }} />
      </span>
    </span>
  )
}

export const GerakMatiPreview = () => <GerakPreview level="mati" />
export const GerakHalusPreview = () => <GerakPreview level="halus" />
export const GerakPenuhPreview = () => <GerakPreview level="penuh" />
