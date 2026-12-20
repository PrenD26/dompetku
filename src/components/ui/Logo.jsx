import { useId } from 'react'

/* Logo Avara (desain "Lapis"): tile gelap dengan dua chevron bertumpuk yang membentuk huruf A.
   Tile selalu gelap (terbaca di mode terang maupun gelap); hanya chevron dan cahaya di atas tile
   yang mengikuti aksen pengguna: `--a500` di bawah → `--a300` di atas.
   Seni digambar di kotak 512 lalu diskalakan ke sistem koordinat 1254 lama (tile di 102,100 ukuran 1050),
   jadi ukuran, cincin boot, dan gerak kilau tidak berubah.
   `shine` (hanya layar pembuka): kilau diagonal lewat sekali di tile; geraknya didefinisikan di
   index.css (.boot-sweep). */
export default function Logo({ size = 40, className = '', shine = false }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const g = (k) => `avara-${k}-${uid}`
  const u = (k) => `url(#${g(k)})`

  return (
    <svg viewBox="0 0 1254 1254" width={size} height={size} className={className}
         aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={g('tile')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1B2542" />
          <stop offset="1" stopColor="#0A0F20" />
        </linearGradient>
        <linearGradient id={g('glyph')} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="var(--a500)" />
          <stop offset="1" stopColor="var(--a300)" />
        </linearGradient>
        <radialGradient id={g('glow')} cx="0.5" cy="0.25" r="0.7">
          <stop offset="0" stopColor="var(--a500)" stopOpacity="0.38" />
          <stop offset="1" stopColor="var(--a500)" stopOpacity="0" />
        </radialGradient>
        {shine && (
          <>
            <linearGradient id={g('sweep')} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.5" />
              <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>
            <clipPath id={g('clip')}><rect x="102" y="100" width="1050" height="1050" rx="246" /></clipPath>
          </>
        )}
      </defs>

      <g transform="translate(102 100) scale(2.05078)">
        <rect width="512" height="512" rx="120" fill={u('tile')} />
        <rect width="512" height="512" rx="120" fill={u('glow')} />
        <rect x="3" y="3" width="506" height="506" rx="117" fill="none"
              stroke="#FFFFFF" strokeOpacity="0.1" strokeWidth="3" />
        <g fill="none" stroke={u('glyph')} strokeWidth="46" strokeLinecap="round" strokeLinejoin="round">
          <path d="M120 386L256 146L392 386" />
          <path d="M196 390L256 288L316 390" opacity="0.75" />
        </g>
      </g>
      {shine && (
        <g clipPath={u('clip')}>
          <g className="boot-sweep"><rect x="150" y="-200" width="260" height="1700" fill={u('sweep')} transform="skewX(-18)" /></g>
        </g>
      )}
    </svg>
  )
}
