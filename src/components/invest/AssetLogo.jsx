import { useEffect, useState } from 'react'

/* Logo aset di daftar Pasar dan kepala detail.

   Sumber data aplikasi (Yahoo Finance `v8/finance/chart` dan berkas grafik
   GoldPedia) hanya mengirim harga dan riwayat, TIDAK ada logo. Karena itu logo
   disimpan lokal di `src/assets/logos/<jenis>/<KODE>.<png|jpg|webp|svg>`:
     saham/BBCA.png, emas/Antam.png
   `import.meta.glob` hanya memuat berkas yang benar-benar ada, jadi tidak ada
   permintaan 404 untuk 800+ emiten yang belum punya logo. Tanpa berkas (atau
   bila gambarnya gagal dimuat) tampil monogram bulat berwarna token tema. */

const FILES = import.meta.glob('../../assets/logos/*/*.{png,jpg,jpeg,webp,svg}', {
  eager: true, query: '?url', import: 'default',
})

const LOGOS = new Map()
for (const [path, url] of Object.entries(FILES)) {
  const m = path.match(/logos\/([^/]+)\/([^/]+)\.[a-z]+$/i)
  if (m) LOGOS.set(`${m[1].toLowerCase()}/${m[2].toUpperCase()}`, url)
}

export const hasLogo = (kind, id) => LOGOS.has(`${kind}/${String(id).toUpperCase()}`)

const TONE = {
  emas: 'bg-[var(--warn-bg)] text-[var(--amber)]',
  default: 'bg-brand-100 text-brand-600',
}

export default function AssetLogo({ kind, id, badge, size = 40, className = '' }) {
  const src = LOGOS.get(`${kind}/${String(id).toUpperCase()}`)
  const [bad, setBad] = useState(false)
  useEffect(() => { setBad(false) }, [src])
  const box = { width: size, height: size }

  if (src && !bad) {
    return (
      <img src={src} alt="" loading="lazy" decoding="async" onError={() => setBad(true)}
           className={'shrink-0 rounded-full bg-white object-contain p-1 ring-1 ring-[var(--line)] ' + className}
           style={box} />
    )
  }
  const text = String(badge ?? id)
  return (
    <span aria-hidden="true"
          className={'grid shrink-0 place-items-center rounded-full font-extrabold tracking-wide '
            + (TONE[kind] ?? TONE.default) + ' ' + className}
          style={{ ...box, fontSize: text.length > 3 ? Math.round(size * 0.25) : Math.round(size * 0.3) }}>
      {text}
    </span>
  )
}
