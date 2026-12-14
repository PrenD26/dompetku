import { useId } from 'react'

/* Ilustrasi layar masuk: kartu kekayaan melayang, tumpukan koin dengan tunas, koin dan kilau.
   Murni hiasan (angka contoh, bukan data pengguna), jadi aria-hidden. Warna mengikuti aksen
   lewat --a*; koin emas tetap. Gerak ada di index.css (kelas `lg-*`) dan ikut tingkat animasi
   pengguna: hanya jalan di Penuh, di tingkat lain gambar diam dan tampil utuh. */
export default function LoginArt({ className = '' }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const card = `lg-card-${uid}`
  const sheen = `lg-sheen-${uid}`
  /* Posisi di <g> luar: animasi CSS di <path> menimpa atribut transform, jadi tidak boleh
     bertumpuk di elemen yang sama (bintang akan loncat ke pojok kiri atas dan terpotong). */
  const Star = ({ x, y, s = 1, fill, delay = 0 }) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path className="lg-twinkle" style={{ animationDelay: `${delay}s` }} fill={fill}
            d="M0 -9 L2.4 -2.4 L9 0 L2.4 2.4 L0 9 L-2.4 2.4 L-9 0 L-2.4 -2.4 Z" />
    </g>
  )
  const Coin = ({ cx, cy, r, delay = 0 }) => (
    <g className="lg-bob" style={{ animationDelay: `${delay}s` }}>
      <circle cx={cx} cy={cy} r={r} fill="#F6C945" />
      <circle cx={cx} cy={cy} r={r * 0.62} fill="none" stroke="#E0A82E" strokeWidth="2" />
    </g>
  )
  const Disc = ({ y }) => (
    <>
      <ellipse cx="274" cy={y + 5} rx="34" ry="9" fill="#D99A1E" />
      <ellipse cx="274" cy={y} rx="34" ry="9" fill="#F6C945" />
      <ellipse cx="274" cy={y} rx="23" ry="5.5" fill="none" stroke="#E0A82E" strokeWidth="2" />
    </>
  )

  return (
    <svg viewBox="0 0 342 236" aria-hidden="true" focusable="false" className={className} style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id={card} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--a400)" />
          <stop offset="1" stopColor="var(--a600)" />
        </linearGradient>
        <linearGradient id={sheen} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity=".35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <ellipse cx="171" cy="218" rx="140" ry="12" fill="var(--a500)" opacity=".16" />

      <g transform="translate(24 44) rotate(-6 100 62)">
        <g className="lg-float">
          <rect width="204" height="126" rx="22" fill={`url(#${card})`} />
          <path d="M0 40 Q60 10 204 30 L204 22 Q204 0 182 0 L22 0 Q0 0 0 22 Z" fill={`url(#${sheen})`} />
          <rect x="18" y="18" width="28" height="20" rx="6" fill="#fff" opacity=".85" />
          <text x="18" y="62" fontSize="10" fontWeight="700" fill="#fff" opacity=".9" letterSpacing=".6">TOTAL KEKAYAAN</text>
          <text x="18" y="84" fontSize="20" fontWeight="800" fill="#fff">Rp 5.551.315</text>
          <path className="lg-draw" pathLength="1" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round"
                d="M18 112 C40 108 50 112 70 102 S104 106 122 92 S158 96 186 78" />
        </g>
      </g>
      <g transform="translate(200 6)">
        <g className="lg-pop">
          <rect width="68" height="28" rx="14" fill="var(--surface)" />
          <rect width="68" height="28" rx="14" fill="var(--ok-bg)" />
          <text x="34" y="18.5" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="var(--pos)">+12,4%</text>
        </g>
      </g>

      <Disc y={195} />
      <Disc y={185} />
      <Disc y={175} />
      <g className="lg-grow">
        <path d="M274 174 C274 158 274 146 274 128" fill="none" stroke="#1F8A5F" strokeWidth="4" strokeLinecap="round" />
        <path d="M274 148 C256 148 246 136 244 122 C260 122 272 130 274 148 Z" fill="#34A875" />
        <path d="M274 134 C292 134 302 120 304 106 C288 106 276 116 274 134 Z" fill="#1F8A5F" />
      </g>

      <Coin cx={40} cy={30} r={12} />
      <Coin cx={318} cy={62} r={10} delay={-1.5} />
      <Coin cx={118} cy={26} r={8} delay={-2.5} />
      <Star x={258} y={74} fill="var(--a500)" />
      <Star x={30} y={197} s={0.85} fill="var(--a400)" delay={-1.2} />
      <Star x={326} y={146} s={0.7} fill="var(--a300)" delay={-0.6} />
    </svg>
  )
}
