/* Ilustrasi layar pembuka: koin jatuh menumpuk, tunas tumbuh di atasnya, batang tabungan naik.
   Satu putaran 4,2 dtk selama data dimuat. Murni hiasan, jadi aria-hidden. Warna mengikuti aksen
   lewat --a*; koin emas tetap. Gerak ada di index.css (kelas `bt-*`) dan hanya jalan di tingkat
   Penuh: di tingkat lain gambar diam dan tampil utuh. Posisi bintang ada di <g> luar karena
   animasi CSS di elemen dalam menimpa atribut transform. */
const Disc = ({ y }) => (
  <>
    <ellipse cx="150" cy={y + 5} rx="34" ry="9" fill="#D99A1E" />
    <ellipse cx="150" cy={y} rx="34" ry="9" fill="#F6C945" />
    <ellipse cx="150" cy={y} rx="23" ry="5.5" fill="none" stroke="#E0A82E" strokeWidth="2" />
  </>
)
const Coin = ({ cx, cy, r, delay = 0 }) => (
  <g className="bt-bob" style={{ animationDelay: `${delay}s` }}>
    <circle cx={cx} cy={cy} r={r} fill="#F6C945" />
    <circle cx={cx} cy={cy} r={r * 0.6} fill="none" stroke="#E0A82E" strokeWidth="2" />
  </g>
)
const Star = ({ x, y, s = 1, fill, delay = 0 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path className="bt-twinkle" style={{ animationDelay: `${delay}s` }} fill={fill}
          d="M0 -9 L2.4 -2.4 L9 0 L2.4 2.4 L0 9 L-2.4 2.4 L-9 0 L-2.4 -2.4 Z" />
  </g>
)

export default function BootArt({ className = '' }) {
  return (
    <svg viewBox="26 16 248 180" aria-hidden="true" focusable="false" className={className} style={{ overflow: 'visible' }}>
      <ellipse cx="150" cy="182" rx="104" ry="9" fill="var(--a500)" opacity=".16" />
      <rect className="bt-bar" x="46" y="138" width="16" height="30" rx="6" fill="var(--a300)" />
      <rect className="bt-bar" style={{ animationDelay: '.15s' }} x="68" y="118" width="16" height="50" rx="6" fill="var(--a400)" />
      <rect className="bt-bar" style={{ animationDelay: '.3s' }} x="90" y="94" width="16" height="74" rx="6" fill="var(--a500)" />
      <g className="bt-c1"><Disc y={168} /></g>
      <g className="bt-c2"><Disc y={158} /></g>
      <g className="bt-c3"><Disc y={148} /></g>
      <g className="bt-sprout">
        <g className="bt-sway">
          <path d="M150 150 C150 134 150 122 150 104" fill="none" stroke="#1F8A5F" strokeWidth="4" strokeLinecap="round" />
          <path d="M150 124 C132 124 122 112 120 98 C136 98 148 106 150 124 Z" fill="#34A875" />
          <path d="M150 110 C168 110 178 96 180 82 C164 82 152 92 150 110 Z" fill="#1F8A5F" />
        </g>
      </g>
      <Coin cx={216} cy={72} r={11} />
      <Coin cx={242} cy={118} r={8.5} delay={-2} />
      <Coin cx={208} cy={138} r={9.5} delay={-1} />
      <Star x={96} y={52} fill="var(--a500)" />
      <Star x={204} y={30} s={0.8} fill="var(--a400)" delay={-1.2} />
      <Star x={236} y={160} s={0.7} fill="var(--a300)" delay={-0.6} />
    </svg>
  )
}
