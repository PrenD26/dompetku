/* Ikon buatan sendiri untuk menu utama, Cari, dan tombol aksi (kanvas 24 x 24). Sengaja bukan dari
   Material Symbols: ini identitas Avara. Menu: garis saat diam, padat saat aktif.
   Detail pada ikon padat dilubangi dengan mask, jadi cocok di latar dan tema apa pun. */
import { useId } from 'react'

const WALLET_FLAP = 'M6 6.5l8.5-3a2 2 0 0 1 2.7 1.9v1.1'

const NAV = {
  home: {
    shape: <path d="M4 10.4 10.7 4.6a2 2 0 0 1 2.6 0L20 10.4V17a3.5 3.5 0 0 1-3.5 3.5h-9A3.5 3.5 0 0 1 4 17Z" />,
    line: 'M9.5 16.5h5', cut: 'M9.5 16.5h5',
  },
  receipt: {
    shape: <path d="M5 6.5A3.5 3.5 0 0 1 8.5 3h7A3.5 3.5 0 0 1 19 6.5v14l-2.3-1.4-2.35 1.4L12 19.1l-2.35 1.4-2.35-1.4L5 20.5Z" />,
    line: 'M9 8.5h6M9 12.5h4', cut: 'M9 8.5h6M9 12.5h4',
  },
  plan: {
    shape: <circle cx="12" cy="12" r="9" />,
    line: 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 1 0 0-9M12 12h0',
    cut: 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 1 0 0-9M12 12h0',
  },
  wallet: {
    shape: <rect x="3" y="6.5" width="18" height="14" rx="4.5" />,
    line: `${WALLET_FLAP}M21 11.5h-4a2 2 0 0 0 0 4h4`, cut: 'M17 13.5h.5M6.5 10h6', extra: WALLET_FLAP,
  },
  invest: {
    shape: (
      <>
        <rect x="3.5" y="13" width="3.6" height="7.5" rx="1.8" />
        <rect x="10.2" y="8.5" width="3.6" height="12" rx="1.8" />
        <rect x="16.9" y="3.5" width="3.6" height="17" rx="1.8" />
      </>
    ),
  },
}

const SEARCH = (
  <>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M15.5 15.5 20 20" strokeWidth="2.6" />
  </>
)

const line = (d, w = 1.9) => <path d={d} strokeWidth={w} />

/* Ikon aksi: selalu dipakai untuk nama-nama ini, di mana pun. */
const ACTION = {
  search: SEARCH,
  plus: line('M12 5v14M5 12h14', 2.4),
  x: line('M6.5 6.5l11 11M17.5 6.5l-11 11', 2.2),
  'chevron-left': line('M14.5 5.5 8 12l6.5 6.5', 2.2),
  'chevron-right': line('M9.5 5.5 16 12l-6.5 6.5', 2.2),
  image: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="9" cy="9" r="1.6" />
      {line('M5 18.5l5-5a2 2 0 0 1 2.8 0l1.7 1.7 1.5-1.5a2 2 0 0 1 2.8 0l1.7 1.7')}
    </>
  ),
  mic: (
    <>
      <rect x="8.5" y="3" width="7" height="12" rx="3.5" />
      {line('M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3')}
    </>
  ),
  send: line('M4.3 4.2 20 11.1a1 1 0 0 1 0 1.8L4.3 19.8c-.8.3-1.5-.4-1.2-1.2L5.5 12 3.1 5.4c-.3-.8.4-1.5 1.2-1.2ZM5.5 12H11'),
}

/* Unduh laporan dan lima jenis aset investasi (nama khusus, tidak bentrok dengan kategori). */
Object.assign(ACTION, {
  report: line('M13.5 3H8a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8.5ZM13.5 3v4a1.5 1.5 0 0 0 1.5 1.5h4M12 11.5V17M9.5 14.7l2.5 2.5 2.5-2.5'),
  'aset-saham': (
    <>
      {line('M7 3.5V7M7 15v4M17 5v3M17 17v3.5')}
      <rect x="4" y="7" width="6" height="8" rx="2" />
      <rect x="14" y="8" width="6" height="9" rx="2" />
    </>
  ),
  'aset-emas': line('M8.5 6.5h7l2 5h-11ZM4.5 13.5h6l2 5h-10ZM13.5 13.5h6l2 5h-10Z'),
  'aset-crypto': line('M12 2.8 20 7.4v9.2L12 21.2 4 16.6V7.4ZM12 8l4 4-4 4-4-4Z'),
  'aset-deposito': (
    <>
      <rect x="3" y="4" width="18" height="14.5" rx="3.5" />
      <circle cx="12" cy="11.2" r="3.2" />
      {line('M12 8v1.5M12 13v1.5M7 18.5V21M17 18.5V21')}
    </>
  ),
  'aset-reksadana': line('M11 4.5a8.5 8.5 0 1 0 8.5 8.5H11ZM14.5 3a7 7 0 0 1 6.5 6.5h-6.5Z'),
})

/* `camera` dan `bolt` juga dipakai sebagai ikon kategori, jadi versi buatan sendiri
   hanya untuk tombol (`<Icon ui />`); kategori tetap memakai Material Symbols. */
const UI = {
  chart: line('M4 4v13a3 3 0 0 0 3 3h13M8 14.5l3.5-4 3 2.5 4.500-5.500'),
  check: line('M5 12.5 10 17.5 19 7', 2.2),
  copy: (
    <>
      <rect x="8.500" y="8.500" width="12" height="12" rx="3.500" />
      {line('M15.5 5.500A2.500 2.500 0 0 0 13 3.500H7A3.500 3.500 0 0 0 3.500 7v6a2.500 2.500 0 0 0 2 2.500')}
    </>
  ),
  headphones: (
    <>
      {line('M4 15v-3a8 8 0 0 1 16 0v3')}
      <rect x="3.500" y="13.500" width="4.500" height="7" rx="2.200" />
      <rect x="16" y="13.500" width="4.500" height="7" rx="2.200" />
    </>
  ),
  camera: (
    <>
      {line('M3 10a3.5 3.5 0 0 1 3.5-3.5H8l1.2-1.8a1.6 1.6 0 0 1 1.3-.7h3a1.6 1.6 0 0 1 1.3.7L16 6.5h1.5A3.5 3.5 0 0 1 21 10v6.5a3.5 3.5 0 0 1-3.5 3.5h-11A3.5 3.5 0 0 1 3 16.5Z')}
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  bolt: line('M13.5 2.8 5.8 12.6a.8.8 0 0 0 .6 1.3H11l-.9 7a.4.4 0 0 0 .7.3l7.6-9.9a.8.8 0 0 0-.6-1.3h-4.6l1-6.9a.4.4 0 0 0-.7-.3Z'),
}

export const isCustomIcon = (name, { nav, ui } = {}) => Boolean(ACTION[name] || (nav && NAV[name]) || (ui && (UI[name] || NAV[name])))

export default function CustomIcon({ name, size = 22, className = '', outline = false }) {
  const mask = useId()
  const icon = NAV[name]
  const action = ACTION[name] || UI[name]
  const solid = icon && !outline
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
         strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"
         aria-hidden="true" focusable="false" className={className}
         style={{ verticalAlign: 'baseline' }}>
      {!icon && action}
      {icon && !solid && <>{icon.shape}{icon.line && <path d={icon.line} />}</>}
      {solid && (
        <>
          {icon.cut && (
            <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
              <rect width="24" height="24" fill="#fff" stroke="none" />
              <path d={icon.cut} stroke="#000" strokeWidth="2" />
            </mask>
          )}
          <g fill="currentColor" mask={icon.cut ? `url(#${mask})` : undefined}>{icon.shape}</g>
          {icon.extra && <path d={icon.extra} />}
        </>
      )}
    </svg>
  )
}
