/* Ikon buatan sendiri untuk menu utama dan Cari (kanvas 24 x 24). Sengaja bukan dari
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

export const isCustomIcon = (name, nav) => name === 'search' || Boolean(nav && NAV[name])

export default function CustomIcon({ name, size = 22, className = '', outline = false }) {
  const mask = useId()
  const icon = NAV[name]
  const solid = icon && !outline
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
         strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"
         aria-hidden="true" focusable="false" className={className}
         style={{ verticalAlign: 'baseline' }}>
      {!icon && SEARCH}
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
