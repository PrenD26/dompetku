/* Ikon buatan sendiri untuk menu utama, Cari, dan tombol aksi (kanvas 24 x 24). Ini identitas Avara. Menu: garis saat diam, padat saat aktif.
   Detail pada ikon padat dilubangi dengan mask, jadi cocok di latar dan tema apa pun. */
import { useId } from 'react'

const WALLET_FLAP = 'M6 6.5l8.5-3a2 2 0 0 1 2.7 1.9v1.1'

const NAV = {
  home: {
    shape: <path d="M4 10.4 10.7 4.6a2 2 0 0 1 2.6 0L20 10.4V17a3.5 3.5 0 0 1-3.5 3.5h-9A3.5 3.5 0 0 1 4 17Z" />,
    line: 'M9.5 16.5h5', cut: <path data-a="door" d="M9.5 16.5h5" />, all: 'hop',
  },
  receipt: {
    shape: <path d="M5 6.5A3.5 3.5 0 0 1 8.5 3h7A3.5 3.5 0 0 1 19 6.5v14l-2.3-1.4-2.35 1.4L12 19.1l-2.35 1.4-2.35-1.4L5 20.5Z" />,
    line: 'M9 8.5h6M9 12.5h4', cut: <><path data-a="w1" d="M9 8.5h6" /><path data-a="w2" d="M9 12.5h4" /></>, all: 'lift',
  },
  plan: {
    shape: <circle cx="12" cy="12" r="9" />,
    line: 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 1 0 0-9M12 12h0',
    cut: <><circle data-a="ring" cx="12" cy="12" r="4.5" /><path data-a="dot" d="M12 12h0" /></>,
  },
  wallet: {
    shape: <rect data-a="squash" x="3" y="6.5" width="18" height="14" rx="4.5" />,
    line: `${WALLET_FLAP}M21 11.5h-4a2 2 0 0 0 0 4h4`, cut: <path data-a="squash" d="M17 13.5h.5M6.5 10h6" />,
    extra: <path data-a="flap" d={WALLET_FLAP} />,
  },
  invest: {
    shape: (
      <>
        <rect data-a="b1" x="3.5" y="13" width="3.6" height="7.5" rx="1.8" />
        <rect data-a="b2" x="10.2" y="8.5" width="3.6" height="12" rx="1.8" />
        <rect data-a="b3" x="16.9" y="3.5" width="3.6" height="17" rx="1.8" />
      </>
    ),
  },
  keuangan: {
    shape: <rect data-a="sway" x="2.5" y="6.5" width="19" height="11" rx="3.5" />,
    line: 'M12 9.4a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2M5.5 12h.01M18.5 12h.01',
    cut: <g data-a="sway"><circle cx="12" cy="12" r="2.6" /><path d="M5.5 12h.1M18.5 12h.1" /></g>,
  },
  aset: {
    shape: <path data-a="spark" d="M7.2 4h9.6l4 5.2L12 20.5 3.2 9.2Z" />,
    line: 'M3.2 9.2h17.6M9 4 7.5 9.2 12 20.5l4.5-11.3L15 4',
    cut: <g data-a="spark"><path d="M3.2 9.2h17.6M9 4 7.5 9.2 12 20.5l4.5-11.3L15 4" /></g>,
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
  check: line('M5 12.5l4.5 4.5L19 7', 3),
  'chevron-down': line('M6.5 9.5 12 15l5.5-5.5', 3),
  'chevron-up': line('M6.5 14.5 12 9l5.5 5.5', 3),
  trash: {
    solid: <path d="M5.5 8.5h13l-.9 10a3 3 0 0 1-3 2.7H9.4a3 3 0 0 1-3-2.7Z" />,
    cut: <path d="M10 12v5.5M14 12v5.5" />,
    line: <path d="M4 6h16M9.5 3h5" strokeWidth="2.4" />,
  },
  alert: {
    solid: <path d="M10.3 4.2a2 2 0 0 1 3.4 0l7.5 12.8a2 2 0 0 1-1.7 3H4.5a2 2 0 0 1-1.7-3Z" />,
    cut: <path d="M12 9v4.5M12 16.8v.1" />,
  },
  'copy': {
    solid: <><rect x="8.5" y="8.5" width="12" height="12" rx="3.5" /></>,
    cut: null,
    line: <><path d="M15.5 5.5A2.5 2.5 0 0 0 13 3.5H7A3.5 3.5 0 0 0 3.5 7v6a2.5 2.5 0 0 0 2 2.5" strokeWidth="2.2" /></>,
  },
  archive: {
    solid: <><rect x="3" y="4" width="18" height="5" rx="2" /><path d="M4.5 11h15v6a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3Z" /></>,
    cut: <path d="M9.5 14.5h5" />,
  },
  rotate: {
    solid: <path d="M19.8 3.5v6h-6Z" />,
    line: <path d="M19 12a7 7 0 1 1-2.2-5.1" strokeWidth="2.8" />,
  },
  download: {
    solid: <path d="M7.5 10.5 12 15.5l4.5-5Z" />,
    line: <path d="M4 15v2.5a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V15M12 3.5V13" strokeWidth="2.8" />,
  },
  upload: {
    solid: <path d="M7.5 8.5 12 3.5l4.5 5Z" />,
    line: <path d="M4 15v2.5a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V15M12 15V7" strokeWidth="2.8" />,
  },
  merge: {
    solid: <path d="M7.5 8.5 12 3.5l4.5 5Z" />,
    line: <path d="M6 20v-2c0-5 6-5 6-9V8M18 20v-2c0-5-6-5-6-9" strokeWidth="2.8" />,
  },
  logout: {
    solid: <path d="M4 6.5a3 3 0 0 1 3-3h5v17H7a3 3 0 0 1-3-3Z" />,
    cut: <path d="M10.5 12h5" />,
    line: <path d="M10.5 12H20M16.5 8.5 20 12l-3.5 3.5" strokeWidth="2.6" />,
  },
  ban: { solid: <circle cx="12" cy="12" r="9" />, cut: <path d="M8 8l8 8" /> },
  'chart': {
    solid: <><rect x="3" y="3" width="18" height="18" rx="5" /></>,
    cut: <><path d="M7 15.5l3.5-4 3 2.5 3.5-5" /></>,
    line: null,
  },
  info: { solid: <circle cx="12" cy="12" r="9" />, cut: <path d="M12 11v5.5M12 7.5v.1" /> },
  lock: {
    solid: <rect x="4.5" y="10" width="15" height="11" rx="4" />,
    cut: <path d="M12 14.5v2" />,
    line: <path d="M8 10V8a4 4 0 0 1 8 0v2" strokeWidth="2.6" />,
  },
  eye: { solid: <path d="M2.5 12C4.5 7.5 8 5.5 12 5.5s7.5 2 9.5 6.5c-2 4.5-5.5 6.5-9.5 6.5s-7.5-2-9.5-6.5Z" />, cut: <circle cx="12" cy="12" r="3" /> },
  'eye-off': {
    solid: <path d="M2.5 12C4.5 7.5 8 5.5 12 5.5s7.5 2 9.5 6.5c-2 4.5-5.5 6.5-9.5 6.5s-7.5-2-9.5-6.5Z" />,
    cut: <path d="M6.8 3.4l14 16" />,
    line: <path d="M5 4l14 16" strokeWidth="2.4" />,
  },
  fingerprint: line('M5 9.5a8 8 0 0 1 14 0M4.5 14v-1a7.5 7.5 0 0 1 15 0v2M8 19.5c-.7-1.5-1-3-1-5.5a5 5 0 0 1 10 0c0 3 .3 4 1 5M12 13v2c0 2.5.5 4 1.5 6', 2.2),
  clock: { solid: <circle cx="12" cy="12" r="9" />, cut: <path d="M12 7.5V12l3.2 2" /> },
  ai: { solid: <path d="M10 4c.8 5 2.5 6.7 7.5 7.5-5 .8-6.7 2.5-7.5 7.5-.8-5-2.5-6.7-7.5-7.5C7.5 10.7 9.2 9 10 4ZM18 2.5c.3 2 1 2.7 3 3-2 .3-2.7 1-3 3-.3-2-1-2.7-3-3 2-.3 2.7-1 3-3Z" /> },
  'flow-in': { solid: <path d="M5.5 11.5h13L12 19.5Z" />, line: <path d="M12 4v9" strokeWidth="4" /> },
  'flow-out': { solid: <path d="M5.5 12.5h13L12 4.5Z" />, line: <path d="M12 20v-9" strokeWidth="4" /> },
  trend: { solid: <path d="M15 6.5h5.5V12Z" />, line: <path d="M3.5 17 9.5 11l4 4 6-6.5" strokeWidth="2.8" /> },
  'trend-up': { solid: <path d="M15 6.5h5.5V12Z" />, line: <path d="M3.5 17 9.5 11l4 4 6-6.5" strokeWidth="2.8" /> },
  'trend-down': { solid: <path d="M15 17.5h5.5V12Z" />, line: <path d="M3.5 7 9.5 13l4-4 6 6.5" strokeWidth="2.8" /> },
  users: { solid: <><circle cx="9" cy="8" r="3.8" /><path d="M2.5 19.5c0-3.8 2.9-6 6.5-6s6.5 2.2 6.5 6Z" /><circle cx="17" cy="9" r="2.8" /><path d="M17 13.8c2.8 0 4.8 1.8 4.8 4.7h-4c0-1.8-.5-3.3-1.6-4.5Z" /></> },
  font: { line: <><path d="M3.5 19 9 5l5.5 14M5.5 14.5h7" strokeWidth="2.6" /><path d="M21 12.5V19M21 15.5a3 3 0 1 0 0 .5" strokeWidth="2.2" /></>, solid: <g /> },
  'text-size': { line: <><path d="M3 6.5V5h11v1.5M8.5 5v14" strokeWidth="2.6" /><path d="M14 12.5v-1h7v1M17.5 11.5V19" strokeWidth="2.2" /></>, solid: <g /> },
  'text-bold': line('M7 5h6a3.5 3.5 0 0 1 0 7H7ZM7 12h7a3.5 3.5 0 0 1 0 7H7Z', 3.2),
  mail: { solid: <rect x="3" y="5" width="18" height="14" rx="4" />, cut: <path d="M4 8l8 5.5L20 8" /> },
  moon: { solid: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" /> },
  'swap-v': { solid: <path d="M4 9 8 4l4 5ZM12 15l4 5 4-5Z" />, line: <path d="M8 19V7M16 5v12" strokeWidth="2.6" /> },
  file: {
    solid: <path d="M13.5 3H8a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8.5Z" />,
    cut: <path d="M13.5 3v4a1.5 1.5 0 0 0 1.5 1.5h4M9 13h6M9 16.5h4" />,
  },
  home: {
    solid: <path d="M4 10.4 10.7 4.6a2 2 0 0 1 2.6 0L20 10.4V17a3.5 3.5 0 0 1-3.5 3.5h-9A3.5 3.5 0 0 1 4 17Z" />,
    cut: <path d="M9.5 16.5h5" />,
  },
  reset: line('M5 12a7 7 0 1 0 2.2-5.1M6.5 2.8v4.4h4.4', 2.2),
  plus: line('M12 5v14M5 12h14', 2.4),
  x: line('M6.5 6.5l11 11M17.5 6.5l-11 11', 2.8),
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
  'aset-properti': {
    solid: <><path d="M3.5 11.2 12 4l8.5 7.2V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19Z" /></>,
    cut: <path d="M9.5 20.5v-5h5v5" />,
    line: null,
  },
  'aset-kendaraan': {
    solid: <><path d="M4 11.5 5.7 7a2.2 2.2 0 0 1 2-1.3h8.6a2.2 2.2 0 0 1 2 1.3L20 11.5v4.7a1.3 1.3 0 0 1-1.3 1.3h-1.2a2.2 2.2 0 0 1-4.2 0H10.7a2.2 2.2 0 0 1-4.2 0H5.3A1.3 1.3 0 0 1 4 16.2Z" /></>,
    cut: <><circle cx="8.6" cy="17" r="1.1" /><circle cx="15.4" cy="17" r="1.1" /><path d="M6.5 11.5h11" /></>,
    line: null,
  },
  'aset-barang': {
    solid: <><path d="M7.2 4h9.6l4 5.2L12 20.5 3.2 9.2Z" /></>,
    cut: <><path d="M3.2 9.2h17.6M9 4 7.5 9.2 12 20.5l4.5-11.3L15 4" /></>,
    line: null,
  },
}

/* `camera`, `bolt`, dan kawan-kawan juga dipakai sebagai ikon kategori, jadi versi
   buatan sendiri hanya untuk tombol (`<Icon ui />`). */
const UI = {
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
  'headphones': {
    solid: <><path d="M3.5 13.5H7a1.5 1.5 0 0 1 1.5 1.5v4A1.5 1.5 0 0 1 7 20.5H6A2.5 2.5 0 0 1 3.5 18ZM20.5 13.5H17a1.5 1.5 0 0 0-1.5 1.5v4a1.5 1.5 0 0 0 1.5 1.5h1a2.5 2.5 0 0 0 2.5-2.5Z" /></>,
    cut: null,
    line: <><path d="M4 14v-2a8 8 0 0 1 16 0v2" strokeWidth="2.4" /></>,
  },
}

/* Ikon layar Catat dan lembar wallet. Nama berawalan `av-` supaya ikon kategori pilihan
   pengguna (palette, repeat, headphones, dll.) tidak ikut berubah. */
const PM = 'M7 9h4M9 7v4M16 8l-8 8M13.5 15.5h4'
const POCKET = <path d="M4 6a2.5 2.5 0 0 1 2.5-2.5h11A2.5 2.5 0 0 1 20 6v6.5a8 8 0 0 1-16 0Z" />
const dots = [2.5, 9.8, 17.1].map((x) => <rect key={x} x={x} y="9.8" width="4.4" height="4.4" rx="1.8" />)

const AV = {
  'av-invest': {
    solid: <><rect data-a="b1" x="3.5" y="13" width="3.6" height="7.5" rx="1.8" /><rect data-a="b2" x="10.2" y="8.5" width="3.6" height="12" rx="1.8" /><rect data-a="b3" x="16.9" y="3.5" width="3.6" height="17" rx="1.8" /></>,
  },
  'av-start': { solid: <path d="M10 7.5 19 12l-9 4.5Z" />, line: <path d="M5 5v14" strokeWidth="2.6" /> },
  'av-coins': { solid: <circle cx="15" cy="9" r="6.5" />, line: <path d="M5.2 9.5a6.5 6.5 0 1 0 9.3 9.3" strokeWidth="2.4" /> },
  'av-verified': {
    solid: <path d="M12 2.8 19.5 5.6v6c0 4.6-3 7.9-7.5 9.6-4.5-1.7-7.5-5-7.5-9.6v-6Z" />,
    cut: <path d="m8.5 11.8 2.5 2.5 4.5-4.8" />,
  },
  'av-open': { line: <path d="M7 17 17 7M9 7h8v8" strokeWidth="2.8" />, solid: <g /> },
  'av-loan': {
    solid: <><circle cx="13.5" cy="6.5" r="4.5" /><rect x="2.5" y="13" width="3.5" height="8" rx="1.2" /><path d="M7.5 14.6c1.6-1.3 3.4-1.4 5-.5l1 .5h2a1.6 1.6 0 0 1 0 3.2H12l4 .1 3.3-2.3c1.5-1 3 .9 1.7 2.1l-4.4 3.5c-.6.5-1.3.7-2.1.7H7.5Z" /></>,
  },
  'av-nav': {
    solid: <rect x="5" y="2.5" width="14" height="19" rx="4" />,
    cut: <><path d="M10 6h4" /><path d="M8 17.5h.1M12 17.5h.1M16 17.5h.1" strokeWidth="2.4" /></>,
  },
  'av-phone': { solid: <rect x="6" y="2.5" width="12" height="19" rx="3.5" />, cut: <path d="M10.5 18h3" /> },
  'av-question': {
    solid: <circle cx="12" cy="12" r="9" />,
    cut: <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 16.8v.1" />,
  },
  'av-lightbulb': {
    solid: <path d="M12 3a6.5 6.5 0 0 0-3.8 11.8c.5.4.8 1 .8 1.7v.5h6v-.5c0-.7.3-1.3.8-1.7A6.5 6.5 0 0 0 12 3Z" />,
    line: <path d="M10 20.5h4" strokeWidth="2.4" />,
  },
  'av-piggy': {
    solid: <path d="M5 9.5C6.5 7 9 6 12 6c1.2 0 2.3.2 3.3.6L18.5 5v3.8c.7.7 1.2 1.4 1.5 2.2h1.5v4h-2c-1.5 2.3-4.2 3.5-7.5 3.5-4.7 0-8.5-2.7-8.5-6.5 0-1 .5-1.8 1.5-2.5Z" />,
    cut: <><path d="M10 9.5h4" /><circle cx="16.5" cy="11.5" r="1.1" fill="#000" stroke="none" /></>,
    line: <path d="M7 17v3M16 17v3" strokeWidth="2.8" />,
  },
  'av-receipt': {
    solid: <path d="M5 6.5A3.5 3.5 0 0 1 8.5 3h7A3.5 3.5 0 0 1 19 6.5v14l-2.3-1.4-2.35 1.4L12 19.1l-2.35 1.4-2.35-1.4L5 20.5Z" />,
    cut: <path d="M9 8.5h6M9 12.5h4" />,
  },
  'av-scan': {
    solid: <path d="M8 8.5A1.5 1.5 0 0 1 9.5 7h5A1.5 1.5 0 0 1 16 8.5V17l-2-1-2 1-2-1-2 1Z" />,
    cut: <path d="M5 12h14" />,
    line: <path d="M3 8V6a3 3 0 0 1 3-3h2M16 3h2a3 3 0 0 1 3 3v2M21 16v2a3 3 0 0 1-3 3h-2M8 21H6a3 3 0 0 1-3-3v-2M4.5 12h15" strokeWidth="1.9" />,
  },
  'av-tag': {
    solid: <path d="M3.5 5.5a2 2 0 0 1 2-2h5.7a2 2 0 0 1 1.4.6l7.6 7.6a2 2 0 0 1 0 2.8l-5.7 5.7a2 2 0 0 1-2.8 0l-7.6-7.6a2 2 0 0 1-.6-1.4Z" />,
    cut: <circle cx="8.3" cy="8.3" r="1.6" fill="#000" stroke="none" />,
  },
  'av-check-circle': { solid: <circle cx="12" cy="12" r="9" />, cut: <path d="M8 12.3l2.8 2.8 5.2-5.6" /> },
  'av-transfer': {
    solid: <path d="M15 4.5 20 8l-5 3.5ZM9 12.5 4 16l5 3.5Z" />,
    line: <path d="M5 8h11M19 16H8" strokeWidth="2.4" />,
  },
  'av-tune': {
    solid: <><circle cx="15" cy="6" r="2.6" /><circle cx="8" cy="12" r="2.6" /><circle cx="14" cy="18" r="2.6" /></>,
    line: <path d="M4 6h16M4 12h16M4 18h16" strokeWidth="2" />,
  },
  'av-more': { solid: dots },
  'av-palette': {
    solid: <path d="M12 3a9 9 0 1 0 0 18c1.5 0 2.2-.9 2.2-2 0-1.3-1-1.6-1-2.6s.8-1.7 2-1.7H18a3 3 0 0 0 3-3C21 6.9 17 3 12 3Z" />,
    cut: <><circle cx="7.3" cy="11.5" r="1.35" fill="#000" stroke="none" /><circle cx="10.8" cy="7.5" r="1.35" fill="#000" stroke="none" /><circle cx="15.8" cy="8.3" r="1.35" fill="#000" stroke="none" /></>,
  },
  'av-card': {
    solid: <rect x="3" y="5" width="18" height="14" rx="4" />,
    cut: <><path d="M5 15.5c3-4 5 1 8-1.5s3-4 6-4" /><circle cx="8" cy="9" r="1.5" fill="#000" stroke="none" /></>,
  },
  'av-pocket-add': { solid: POCKET, cut: <path d="M12 8v7M8.5 11.5h7" /> },
  'av-pocket-into': { solid: POCKET, cut: <path d="M12 7.5v8M8.8 12.5l3.2 3 3.2-3" /> },
  'av-cash': {
    solid: <rect x="2.5" y="7" width="19" height="13" rx="3.5" />,
    cut: <circle cx="12" cy="13.5" r="3" fill="#000" stroke="none" />,
    line: <path d="M6 4h12" strokeWidth="2" />,
  },
  'av-repeat': {
    solid: <path d="M15.5 3.8 19.5 7l-4 3.2ZM8.5 13.8 4.5 17l4 3.2Z" />,
    line: <path d="M5 11v-1a3 3 0 0 1 3-3h9M19 13v1a3 3 0 0 1-3 3H7" strokeWidth="2.4" />,
  },
  'av-calendar': {
    solid: <rect x="3.5" y="5" width="17" height="16" rx="4.5" />,
    cut: <><path d="M3 10h18" /><circle cx="8.3" cy="15" r="1.3" fill="#000" stroke="none" /></>,
    line: <path d="M8 3v3M16 3v3" strokeWidth="2.4" />,
  },
  'av-wallet': {
    solid: <rect x="3" y="7" width="18" height="13" rx="4" />,
    cut: <path d="M14 13.5h7" />,
    line: <path d="M5.5 7.5 15 4.2a1.5 1.5 0 0 1 2 1.4V7" />,
  },
  'av-shapes': {
    solid: <><rect x="3.5" y="3.5" width="7" height="7" rx="2.2" /><circle cx="17" cy="7" r="3.7" /><path d="M7 13.5 10.8 20H3.2Z" /><rect x="13.5" y="13.5" width="7" height="7" rx="3.5" /></>,
  },
  'av-apps': {
    solid: <><rect x="3.5" y="3.5" width="7" height="7" rx="2.2" /><rect x="13.5" y="3.5" width="7" height="7" rx="2.2" /><rect x="3.5" y="13.5" width="7" height="7" rx="2.2" /><rect x="13.5" y="13.5" width="7" height="7" rx="2.2" /></>,
  },
  'av-pencil': {
    solid: <path d="M4 16 15.5 4.5a2.1 2.1 0 0 1 3 0l1 1a2.1 2.1 0 0 1 0 3L8 20l-4.5.8Z" />,
    cut: <path d="M13.5 6.5l4 4" />,
  },
  'av-backspace': {
    solid: <path d="M9 5h9a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H9a2 2 0 0 1-1.5-.7L2.8 13a1.5 1.5 0 0 1 0-2l4.7-5.3A2 2 0 0 1 9 5Z" />,
    cut: <path d="m11 9 6 6M17 9l-6 6" />,
  },
  /* Tombol kalkulator bisa aktif/nonaktif: `off` saat mati, padat saat aktif. */
  'av-calc': {
    solid: <rect x="3" y="3" width="18" height="18" rx="6" />,
    cut: <path d={PM} />,
    off: <><rect x="3" y="3" width="18" height="18" rx="6" /><path d={PM} /></>,
  },
  /* Operator kalkulator panel Catat. */
  'av-op-tambah': line('M12 5.5v13M5.5 12h13', 2.6),
  'av-op-kurang': line('M5.5 12h13', 2.6),
  'av-op-kali': line('m7 7 10 10M17 7 7 17', 2.6),
  'av-op-bagi': <>{line('M5.5 12h13', 2.6)}<g fill="currentColor" stroke="none"><circle cx="12" cy="6" r="1.8" /><circle cx="12" cy="18" r="1.8" /></g></>,
  'av-op-sama': line('M6 9h12M6 15h12', 2.6),
}

AV['av-headphones'] = UI.headphones
AV['av-bolt'] = UI.bolt

export const isCustomIcon = (name, { nav, ui } = {}) => Boolean(ACTION[name] || AV[name] || (nav && NAV[name]) || (ui && (UI[name] || NAV[name])))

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
  const action = ACTION[name] || AV[name] || UI[name]
  const solid = icon && !outline
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
         strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"
         aria-hidden="true" focusable="false" className={className}
         style={{ overflow: 'visible', verticalAlign: 'baseline' }}>
      {!icon && action && !action.solid && action}
      {!icon && action?.solid && (outline && action.off ? action.off : <Solid mask={mask} {...action} />)}
      {icon && !solid && <>{icon.shape}{icon.line && <path d={icon.line} />}</>}
      {solid && <g data-a={icon.all}><Solid mask={mask} solid={icon.shape} cut={icon.cut} line={icon.extra} /></g>}
    </svg>
  )
}
