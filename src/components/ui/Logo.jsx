import { useId } from 'react'

/* Logo Avara: tile kaca + huruf A. Glow 28px dari file sumber dibuang karena
   tidak terlihat di ukuran 40-84px dan memaksa offscreen layer.
   `shine` (hanya layar pembuka): kilau diagonal lewat sekali di tile dan bintang berkedip pelan;
   geraknya didefinisikan di index.css (.boot-sweep, .boot-star). */
export default function Logo({ size = 40, className = '', shine = false }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const g = (k) => `avara-${k}-${uid}`
  const u = (k) => `url(#${g(k)})`

  return (
    <svg viewBox="0 0 1254 1254" width={size} height={size} className={className}
         aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={g('tile')} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.55" stopColor="#EAF2FF" />
          <stop offset="1" stopColor="#BBD3FB" />
        </linearGradient>
        <linearGradient id={g('up')} x1="0.3" y1="0.05" x2="0.55" y2="1">
          <stop offset="0" stopColor="#4FD1FF" />
          <stop offset="0.45" stopColor="#2F94FF" />
          <stop offset="1" stopColor="#8CC8FF" />
        </linearGradient>
        <linearGradient id={g('low')} x1="0.15" y1="1" x2="0.85" y2="0.1">
          <stop offset="0" stopColor="#2BB0FF" />
          <stop offset="0.35" stopColor="#1E6BF0" />
          <stop offset="0.7" stopColor="#1B4FE0" />
          <stop offset="1" stopColor="#4A8DFF" />
        </linearGradient>
        <linearGradient id={g('star')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2F94FF" />
          <stop offset="1" stopColor="#1F6BF2" />
        </linearGradient>
        <linearGradient id={g('shine')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.9" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        {shine && (
          <>
            <linearGradient id={g('sweep')} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.85" />
              <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>
            <clipPath id={g('clip')}><rect x="102" y="100" width="1050" height="1050" rx="280" /></clipPath>
          </>
        )}
      </defs>

      <rect x="102" y="100" width="1050" height="1050" rx="280" fill={u('tile')} />
      <rect x="106" y="104" width="1042" height="1042" rx="276" fill="none"
            stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth="8" />
      <path d="M130 420 C 260 330 330 250 380 140 C 250 130 150 250 130 420 Z" fill={u('shine')} opacity="0.5" />

      <path fill={u('up')} d="M525 358 C545 322 582 300 620 300 C662 300 697 323 712 355 L828 580 C770 575 715 595 665 612 L617 520 L527 690 C430 760 330 850 265 940 C245 912 244 880 260 852 Z" />
      <path fill={u('low')} d="M280 960 C340 870 480 750 620 675 C700 635 780 625 830 640 C865 650 888 670 902 693 L985 860 C1005 900 990 950 950 975 C905 998 850 975 825 935 C805 900 790 870 768 832 C740 785 690 750 620 750 C570 750 520 770 488 795 C460 840 430 890 405 935 C380 970 330 988 295 972 Z" />
      <path className={shine ? 'boot-star' : undefined} fill={u('star')} d="M930 430 C940 480 960 500 1008 512 C960 525 940 545 925 597 C915 550 895 525 847 515 C895 505 918 480 930 430 Z" />
      {shine && (
        <g clipPath={u('clip')}>
          <g className="boot-sweep"><rect x="150" y="-200" width="260" height="1700" fill={u('sweep')} transform="skewX(-18)" /></g>
        </g>
      )}
    </svg>
  )
}
