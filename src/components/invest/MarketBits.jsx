/* Potongan kecil yang dipakai bersama tab Pasar dan halaman detailnya. */

const nf2 = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/* Indeks dinyatakan dalam poin, bukan rupiah. */
export const poin = (n) => nf2.format(n ?? 0)

/* Persen dua desimal (+1,23%) seperti aplikasi bursa pada umumnya; PriceLine
   hanya memakai satu desimal karena rentangnya panjang. */
export const pct2 = (n) => `${n > 0 ? '+' : n < 0 ? '-' : ''}${nf2.format(Math.abs(n))}%`

/* Chip perubahan: hijau naik, merah turun, netral kalau datar. Memakai token
   yang sama dengan kartu harga yang sudah ada. */
export function Chg({ pct, className = '' }) {
  const tone = pct > 0 ? 'bg-[var(--ok-bg)] text-pos' : pct < 0 ? 'bg-[var(--alert-bg)] text-neg' : 'bg-brand-100 text-muted'
  return (
    <span className={'inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-bold tabular-nums ' + tone + ' ' + className}>
      {pct2(pct)}
    </span>
  )
}

/* Perubahan untuk baris daftar: teks berwarna tanpa latar (pil hanya dipakai di
   halaman detail), supaya dua puluh baris tidak terlihat seperti dua puluh tombol. */
export function Pct({ pct, className = '' }) {
  const tone = pct > 0 ? 'text-pos' : pct < 0 ? 'text-neg' : 'text-muted'
  return <span className={'text-[11.5px] font-bold tabular-nums ' + tone + ' ' + className}>{pct2(pct)}</span>
}

/* Garis mini untuk baris daftar. Warna mengikuti arah (naik hijau, turun merah);
   skalanya sendiri-sendiri, jadi hanya dibaca sebagai bentuk, bukan angka. */
export function Spark({ values = [], className = '' }) {
  const n = values.length
  if (n < 2) return null
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const pts = values.map((v, i) =>
    `${((i / (n - 1)) * 60).toFixed(1)},${(max === min ? 12 : 22 - ((v - min) / span) * 20).toFixed(1)}`).join(' ')
  const up = values[n - 1] >= values[0]
  return (
    <svg viewBox="0 0 60 24" preserveAspectRatio="none" aria-hidden="true" className={'block ' + className}>
      <polyline points={pts} fill="none" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                style={{ stroke: max === min ? 'var(--muted)' : up ? 'var(--pos)' : 'var(--neg)' }} />
    </svg>
  )
}

/* Bintang pantauan. Font Awesome set yang dipakai app tidak punya bintang, jadi
   digambar sebagai SVG. */
export function Star({ on, size = 18 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"
         fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2"
         strokeLinejoin="round" strokeLinecap="round">
      <path d="M12 3.2l2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17.1 6.6 20l1-6.1L3.2 9.6l6.1-.9z" />
    </svg>
  )
}
