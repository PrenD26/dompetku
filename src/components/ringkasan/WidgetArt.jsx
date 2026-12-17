/* Ilustrasi kecil widget Ringkasan. Semua warna dari token tema, jadi ikut warna aksen, mode gelap, dan AMOLED.
   Hanya hiasan (aria-hidden) dan tidak menangkap ketukan; posisi diatur pemanggil lewat `className`.
   Gerak pelan dan reaksi saat kartu disentuh diatur kelas .wgt-art / .anim-wgt-* di index.css. */
const A = 'var(--wgt-bar-on)'
const B = 'var(--wgt-bar)'
const S = 'var(--surface)'
const Y = 'var(--amber)'
const G = 'var(--pos)'
const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' }

const ART = {
  tagihan: <>
    <rect x="12" y="14" width="40" height="40" rx="9" fill={B} />
    <path d="M12 27v-4a9 9 0 0 1 9-9h22a9 9 0 0 1 9 9v4z" fill={A} />
    <path d="M22 9v10M42 9v10" stroke={A} strokeWidth="5" {...line} />
    <path d="M23 40l6 6 12-13" stroke={A} strokeWidth="5" {...line} />
  </>,
  investasi: <>
    <path d="M32 40V18" stroke={G} strokeWidth="4" {...line} />
    <path d="M32 27C21 28 15 22 15 13c11-1 17 5 17 14zM32 21C32 11 39 6 50 7c0 10-7 16-18 14z" fill={G} />
    <path d="M18 39h28l-4 19H22z" fill={Y} />
    <rect x="15" y="36" width="34" height="7" rx="3.5" fill={Y} />
  </>,
  langganan: <>
    <rect x="9" y="17" width="46" height="34" rx="9" fill={B} />
    <rect x="9" y="24" width="46" height="7" fill={A} />
    <circle cx="45" cy="45" r="13" fill={A} />
    <path d="M39 45a6 6 0 1 1 2 5M39 52v-3h3" stroke={S} strokeWidth="2.5" {...line} />
  </>,
  hutang: <>
    <circle cx="24" cy="26" r="15" fill={G} />
    <circle cx="40" cy="40" r="15" fill={Y} />
    <path d="M19 26h10m-4-4l4 4-4 4M45 40H35m4-4l-4 4 4 4" stroke={S} strokeWidth="3" {...line} />
  </>,
  bersama: <>
    <path d="M10 37c0-12 10-20 23-20s21 8 21 19c0 6-3 11-8 14v7h-8v-4H28v4h-8v-7c-6-3-10-8-10-13z" fill={B} />
    <circle cx="33" cy="11" r="8" fill={Y} />
    <path d="M27 24h12" stroke={A} strokeWidth="4" {...line} />
    <circle cx="43" cy="33" r="3" fill={A} />
  </>,
  dompet: <>
    <rect x="14" y="10" width="32" height="20" rx="5" fill={G} />
    <rect x="7" y="19" width="48" height="36" rx="10" fill={A} />
    <rect x="37" y="30" width="21" height="14" rx="7" fill={B} />
    <circle cx="45" cy="37" r="3" fill={A} />
  </>,
  struk: <>
    <path d="M14 8h30v46l-5-4-5 4-5-4-5 4-5-4-5 4z" fill={B} />
    <path d="M21 19h16M21 28h16M21 37h9" stroke={A} strokeWidth="4" {...line} />
    <circle cx="46" cy="44" r="12" fill={Y} />
  </>,
  api: <>
    <circle cx="32" cy="36" r="27" fill={Y} opacity=".16" />
    <path d="M31 6c2 10 18 15 18 32a17 17 0 0 1-34 0c0-7 3-12 8-16 0 5 2 7 5 7 5-5 0-14 3-23z" fill={Y} />
    <path d="M32 33c1 6 9 8 9 15a9 9 0 0 1-18 0c0-7 7-9 9-15z" fill={S} opacity=".75" />
  </>,
}

export default function WidgetArt({ name, size = 52, className = '' }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false"
         className={`wgt-art ${name === 'api' ? 'anim-wgt-flicker' : 'anim-wgt-float'} pointer-events-none shrink-0 ${className}`}>
      {ART[name]}
    </svg>
  )
}
