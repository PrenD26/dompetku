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

const line = (d, w = 1.9) => <path d={d} strokeWidth={w} />

/* Ikon aksi tidak punya status aktif, jadi selalu padat (`solid`). `cut` = bagian
   yang dilubangi, `line` = garis pelengkap. Tanda tunggal (+, x, panah, centang)
   hanya berupa garis tebal. */
const ACTION = {
  'bell': {
    solid: <><path d="M5 17.5c1-1 1.5-2.2 1.5-4V10a5.5 5.5 0 0 1 11 0v3.5c0 1.8.5 3 1.5 4Z" /></>,
    cut: null,
    line: <><path d="M10 20.5a2.2 2.2 0 0 0 4 0M12 2.5v2" /></>,
  },
  'cloud': {
    solid: <><path d="M7 19a4.5 4.5 0 0 1-.6-8.96 5.8 5.8 0 0 1 11.2.3A4.35 4.35 0 0 1 17 19Z" /></>,
    cut: null,
    line: null,
  },
  'set-pref': {
    solid: <><path d="M20.3 3.7a2 2 0 0 0-2.8 0L10 11.2 12.8 14l7.5-7.5a2 2 0 0 0 0-2.8ZM8.5 13c-2.3 0-3.5 1.6-3.5 3.6 0 1.4-.8 2.5-2 3 1 1 2.6 1.4 4.2 1.4 2.8 0 4.8-1.7 4.8-4.2Z" /></>,
    cut: null,
    line: null,
  },
  'set-shield': {
    solid: <><path d="M12 2.8 19.5 5.6v6c0 4.6-3 7.9-7.5 9.6-4.5-1.7-7.5-5-7.5-9.6v-6Z" /></>,
    cut: <><circle cx="12" cy="10.5" r="1.3" /><path d="M12 11.5V15" /></>,
    line: null,
  },
  'set-guide': {
    solid: <><path d="M12 6.5C10 4.8 7 4.5 3.5 5v13.5c3.5-.5 6.5-.2 8.5 1.5 2-1.7 5-2 8.5-1.5V5C17 4.5 14 4.8 12 6.5Z" /></>,
    cut: <><path d="M12 6.5V20" /></>,
    line: null,
  },
  'set-update': {
    solid: <><circle cx="12" cy="12" r="9.5" /></>,
    cut: <><path d="M16.5 11a4.6 4.6 0 0 0-8.3-1.7M7.5 13a4.6 4.6 0 0 0 8.3 1.7M8 6.8v2.8h2.8M16 17.2v-2.8h-2.8" /></>,
    line: null,
  },
  'widget': {
    solid: <><rect x="3.5" y="3.5" width="7.5" height="9" rx="2.5" /><rect x="13" y="3.5" width="7.5" height="6" rx="2.5" /><rect x="3.5" y="15" width="7.5" height="5.5" rx="2.5" /><rect x="13" y="12" width="7.5" height="8.5" rx="2.5" /></>,
    cut: null,
    line: null,
  },
  reset: line('M5 12a7 7 0 1 0 2.2-5.1M6.5 2.8v4.4h4.4', 2.2),
  plus: line('M12 5v14M5 12h14', 2.4),
  x: line('M6.5 6.5l11 11M17.5 6.5l-11 11', 2.2),
  'chevron-left': line('M14.5 5.5 8 12l6.5 6.5', 2.2),
  'chevron-right': line('M9.5 5.5 16 12l-6.5 6.5', 2.2),
  'search': {
    solid: <><circle cx="10.5" cy="10.5" r="6.5" /></>,
    cut: <><path d="M7.5 10a3 3 0 0 1 2.5-2.6" /></>,
    line: <><path d="M15.5 15.5 20 20" strokeWidth="3" /></>,
  },
  'image': {
    solid: <><rect x="3.5" y="3.5" width="17" height="17" rx="5" /></>,
    cut: <><circle cx="9" cy="9" r="0.8" /><path d="M5.5 18l4.5-4.5a2 2 0 0 1 2.8 0l1.7 1.7 1.5-1.5a2 2 0 0 1 2.8 0l1.2 1.2" /></>,
    line: null,
  },
  'mic': {
    solid: <><rect x="8.5" y="3" width="7" height="12" rx="3.5" /></>,
    cut: null,
    line: <><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" strokeWidth="2.2" /></>,
  },
  'send': {
    solid: <><path d="M4.3 4.2 20 11.1a1 1 0 0 1 0 1.8L4.3 19.8c-.8.3-1.5-.4-1.2-1.2L5.5 12 3.1 5.4c-.3-.8.4-1.5 1.2-1.2Z" /></>,
    cut: <><path d="M5.5 12H11" /></>,
    line: null,
  },
  'report': {
    solid: <><path d="M13.5 3H8a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8.5Z" /></>,
    cut: <><path d="M13.5 3v4a1.5 1.5 0 0 0 1.5 1.5h4M12 11.5V17M9.5 14.7l2.5 2.5 2.5-2.5" /></>,
    line: null,
  },
  'aset-saham': {
    solid: <><rect x="4" y="7" width="6" height="8" rx="2" /><rect x="14" y="8" width="6" height="9" rx="2" /></>,
    cut: null,
    line: <><path d="M7 3.5V7M7 15v4M17 5v3M17 17v3.5" /></>,
  },
  'aset-emas': {
    solid: <><path d="M8.5 6.5h7l2 5h-11ZM4.5 13.5h6l2 5h-10ZM13.5 13.5h6l2 5h-10Z" /></>,
    cut: null,
    line: null,
  },
  'aset-crypto': {
    solid: <><path d="M12 2.8 20 7.4v9.2L12 21.2 4 16.6V7.4Z" /></>,
    cut: <><path d="M12 8l4 4-4 4-4-4Z" /></>,
    line: null,
  },
  'aset-deposito': {
    solid: <><rect x="3" y="4" width="18" height="14.5" rx="3.5" /></>,
    cut: <><circle cx="12" cy="11.2" r="3.2" /><path d="M12 8v1.5M12 13v1.5" /></>,
    line: <><path d="M7 18.5V21M17 18.5V21" /></>,
  },
  'aset-reksadana': {
    solid: <><path d="M11 4.5a8.5 8.5 0 1 0 8.5 8.5H11ZM14.5 3a7 7 0 0 1 6.5 6.5h-6.5Z" /></>,
    cut: null,
    line: null,
  },
}

/* `camera`, `bolt`, dan kawan-kawan juga dipakai sebagai ikon kategori, jadi versi
   buatan sendiri hanya untuk tombol (`<Icon ui />`). */
const UI = {
  check: line('M5 12.5 10 17.5 19 7', 2.4),
  'camera': {
    solid: <><path d="M3 10a3.5 3.5 0 0 1 3.5-3.5H8l1.2-1.8a1.6 1.6 0 0 1 1.3-.7h3a1.6 1.6 0 0 1 1.3.7L16 6.5h1.5A3.5 3.5 0 0 1 21 10v6.5a3.5 3.5 0 0 1-3.5 3.5h-11A3.5 3.5 0 0 1 3 16.5Z" /></>,
    cut: <><circle cx="12" cy="13" r="3.5" /></>,
    line: null,
  },
  'bolt': {
    solid: <><path d="M13.5 2.8 5.8 12.6a.8.8 0 0 0 .6 1.3H11l-.9 7a.4.4 0 0 0 .7.3l7.6-9.9a.8.8 0 0 0-.6-1.3h-4.6l1-6.9a.4.4 0 0 0-.7-.3Z" /></>,
    cut: null,
    line: null,
  },
  'chart': {
    solid: <><rect x="3" y="3" width="18" height="18" rx="5" /></>,
    cut: <><path d="M7 15.5l3.5-4 3 2.5 3.5-5" /></>,
    line: null,
  },
  'copy': {
    solid: <><rect x="8.5" y="8.5" width="12" height="12" rx="3.5" /></>,
    cut: null,
    line: <><path d="M15.5 5.5A2.5 2.5 0 0 0 13 3.5H7A3.5 3.5 0 0 0 3.5 7v6a2.5 2.5 0 0 0 2 2.5" strokeWidth="2.2" /></>,
  },
  'headphones': {
    solid: <><rect x="3.5" y="13" width="5" height="7.5" rx="2.4" /><rect x="15.5" y="13" width="5" height="7.5" rx="2.4" /></>,
    cut: null,
    line: <><path d="M4 15v-3a8 8 0 0 1 16 0v3" strokeWidth="2.2" /></>,
  },
}

export const isCustomIcon = (name, { nav, ui } = {}) => Boolean(ACTION[name] || (nav && NAV[name]) || (ui && (UI[name] || NAV[name])))

function Solid({ mask, solid, cut, line: extra }) {
  return (
    <>
      {cut && (
        <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
          <rect width="24" height="24" fill="#fff" stroke="none" />
          <g fill="none" stroke="#000" strokeWidth="2">{cut}</g>
        </mask>
      )}
      <g fill="currentColor" mask={cut ? `url(#${mask})` : undefined}>{solid}</g>
      {extra}
    </>
  )
}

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
      {!icon && action && !action.solid && action}
      {!icon && action?.solid && <Solid mask={mask} {...action} />}
      {icon && !solid && <>{icon.shape}{icon.line && <path d={icon.line} />}</>}
      {solid && <Solid mask={mask} solid={icon.shape} cut={icon.cut && <path d={icon.cut} />}
                       line={icon.extra && <path d={icon.extra} />} />}
    </svg>
  )
}
