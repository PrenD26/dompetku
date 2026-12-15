/* Ilustrasi Guide: SVG 160 × 100, memakai warna aksen dan token tema, jadi ikut tema, mode gelap,
   dan warna aksen pilihan pengguna. Satu gambar = satu ide yang bisa dipahami tanpa membaca.
   Gerak kecil (`gd-*` di index.css) mati sendiri di Preferensi → Animasi "mati" dan reduce-motion. */
const A1 = 'var(--a100)'
const A2 = 'var(--a200)'
const A3 = 'var(--a300)'
const A5 = 'var(--a500)'
const A6 = 'var(--a600)'
const SURF = 'var(--surface)'
const INK = 'var(--ink)'
const POS = 'var(--pos)'
const NEG = 'var(--neg)'
const GOLD = '#F2B544'

const Spark = ({ x: X, y: Y, s: S = 6, fill = GOLD }) => {
  const [x, y, s] = [Number(X), Number(Y), Number(S)]
  return <path d={`M${x} ${y - s}L${x + s * 0.3} ${y - s * 0.3}L${x + s} ${y}L${x + s * 0.3} ${y + s * 0.3}L${x} ${y + s}L${x - s * 0.3} ${y + s * 0.3}L${x - s} ${y}L${x - s * 0.3} ${y - s * 0.3}Z`} fill={fill} />
}
const Row = ({ y: Y, w: W = 28, tone = A3, amt = NEG }) => {
  const [y, w] = [Number(Y), Number(W)]
  return (
  <g>
    <rect x="14" y={y} width="80" height="16" rx="8" fill={SURF} />
    <circle cx="23" cy={y + 8} r="4.5" fill={tone} />
    <rect x="33" y={y + 5} width={w} height="3.5" rx="1.75" fill={A2} />
    <rect x="33" y={y + 10.5} width={w * 0.6} height="2.5" rx="1.25" fill={A1} />
    <rect x="72" y={y + 6.5} width="16" height="4" rx="2" fill={amt} opacity=".85" />
  </g>
  )
}
const Person = ({ cx: X, cy: Y, fill }) => {
  const [cx, cy] = [Number(X), Number(Y)]
  return (
  <g>
    <circle cx={cx} cy={cy} r="17" fill={fill} />
    <circle cx={cx} cy={cy - 4} r="5.5" fill={SURF} />
    <path d={`M${cx - 9} ${cy + 12}a9 8 0 0 1 18 0z`} fill={SURF} />
  </g>
  )
}

const ART = {
  catat: (
    <>
      <Row y="16" w="30" tone={A3} />
      <Row y="38" w="22" tone={GOLD} amt={POS} />
      <Row y="60" w="34" tone={A5} />
      <rect x="104" y="12" width="46" height="15" rx="7.5" fill={SURF} />
      <text x="127" y="22.5" textAnchor="middle" fontSize="8.5" fontWeight="700" fill={INK}>Scan</text>
      <rect x="104" y="31" width="46" height="15" rx="7.5" fill={SURF} />
      <text x="127" y="41.5" textAnchor="middle" fontSize="8.5" fontWeight="700" fill={INK}>Transfer</text>
      <circle className="gd-ping" cx="127" cy="72" r="16" fill="none" stroke={A5} strokeWidth="2" />
      <circle cx="127" cy="72" r="16" fill={A5} />
      <path d="M127 64v16M119 72h16" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" />
    </>
  ),
  suara: (
    <>
      {/* Kiri: ucapan menjadi catatan. Kanan: mikrofon dengan gelombang yang simetris di kedua sisi. */}
      <rect x="6" y="14" width="88" height="24" rx="12" fill={SURF} />
      <path d="M72 37l12 8-2-9z" fill={SURF} />
      <text x="50" y="29.5" textAnchor="middle" fontSize="9" fontWeight="700" fill={INK}>beli kopi 25 rb</text>
      <path d="M50 46v11m-4.5-4.5L50 57l4.5-4.5" stroke={A5} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="11" y="66" width="78" height="22" rx="11" fill={A2} />
      <circle cx="23" cy="77" r="5" fill={GOLD} />
      <text x="56" y="80.3" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={A6}>Rp 25.000</text>
      <circle className="gd-ping" cx="126" cy="55" r="17" fill="none" stroke={A5} strokeWidth="2" />
      <circle cx="126" cy="55" r="17" fill={A5} />
      <rect x="121.5" y="44" width="9" height="15" rx="4.5" fill="#fff" />
      <path d="M117 55a9 9 0 0 0 18 0M126 64v4" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      {[[99, 8], [104, 15], [145.4, 15], [150.4, 8]].map(([x, h], i) => (
        <rect key={x} className="gd-bar gd-wave" style={{ animationDelay: `${i * 0.18}s`, transformOrigin: 'center' }} x={x} y={55 - h / 2} width="2.6" height={h} rx="1.3" fill={A5} opacity=".55" />
      ))}
      <Spark x="142" y="22" s="6" />
    </>
  ),
  ringkasan: (
    <>
      <rect x="12" y="8" width="136" height="42" rx="12" fill={SURF} />
      <rect x="22" y="17" width="44" height="11" rx="5.5" fill={A6} />
      <rect x="22" y="33" width="30" height="5" rx="2.5" fill={A3} />
      {[10, 16, 8, 20, 14, 24, 12, 18].map((h, i) => <rect key={i} className="gd-bar" style={{ animationDelay: `${i * 0.1}s` }} x={84 + i * 7} y={40 - h} width="4.5" height={h} rx="2.2" fill={i === 5 ? A5 : A2} />)}
      <rect x="12" y="56" width="66" height="36" rx="12" fill={A1} stroke={A2} strokeWidth="1" />
      <circle cx="35" cy="74" r="11" fill="none" stroke={SURF} strokeWidth="6" />
      <circle cx="35" cy="74" r="11" fill="none" stroke={A5} strokeWidth="6" strokeLinecap="round" strokeDasharray="46 70" transform="rotate(-90 35 74)" />
      <rect x="52" y="68" width="18" height="4" rx="2" fill={A5} />
      <rect x="52" y="76" width="12" height="3" rx="1.5" fill={A3} />
      <rect x="82" y="56" width="66" height="36" rx="12" fill={SURF} />
      <rect x="92" y="65" width="22" height="6" rx="3" fill={POS} />
      <rect x="120" y="65" width="20" height="6" rx="3" fill={NEG} />
      <rect x="92" y="78" width="48" height="7" rx="3.5" fill={NEG} />
      <rect x="92" y="78" width="28" height="7" rx="3.5" fill={POS} />
    </>
  ),
  rencana: (
    <>
      <circle cx="50" cy="50" r="28" fill="none" stroke={SURF} strokeWidth="12" />
      <circle cx="50" cy="50" r="28" fill="none" stroke={A5} strokeWidth="12" strokeLinecap="round" strokeDasharray="127 176" transform="rotate(-90 50 50)" />
      <text x="50" y="55.5" textAnchor="middle" fontSize="15" fontWeight="800" fill={INK}>72%</text>
      {[[26, 44, A5], [48, 26, GOLD], [70, 50, NEG]].map(([y, w, c]) => (
        <g key={y}>
          <rect x="96" y={y - 9} width="30" height="4" rx="2" fill={A3} />
          <rect x="96" y={y} width="54" height="8" rx="4" fill={SURF} />
          <rect x="96" y={y} width={w} height="8" rx="4" fill={c} />
        </g>
      ))}
    </>
  ),
  tabungan: (
    <>
      {[62, 52, 42].map((y, i) => (
        <g key={y}>
          <ellipse cx="62" cy={y + 6} rx="24" ry="8" fill="#C98E1F" />
          <ellipse cx="62" cy={y} rx="24" ry="8" fill={GOLD} />
          <ellipse cx="62" cy={y} rx="17" ry="4.6" fill="none" stroke="#C98E1F" strokeWidth="1.6" opacity={i === 2 ? 1 : 0} />
        </g>
      ))}
      <Spark x="30" y="24" s="6" />
      <Spark x="98" y="30" s="4.5" fill={A5} />
      <rect x="104" y="40" width="44" height="46" rx="12" fill={SURF} />
      <rect x="112" y="50" width="28" height="5" rx="2.5" fill={A3} />
      <rect x="112" y="62" width="28" height="8" rx="4" fill={A1} />
      <rect x="112" y="62" width="19" height="8" rx="4" fill={POS} />
      <rect x="112" y="75" width="20" height="4" rx="2" fill={A2} />
    </>
  ),
  hutang: (
    <>
      <Person cx="32" cy="38" fill={A3} />
      <Person cx="128" cy="38" fill={A5} />
      <path d="M56 32h42m0 0l-6-5m6 5l-6 5" stroke={POS} strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M104 46H62m0 0l6-5m-6 5l6 5" stroke={NEG} strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <text x="77" y="25" textAnchor="middle" fontSize="8" fontWeight="700" fill={INK}>dipinjamkan</text>
      <text x="83" y="63" textAnchor="middle" fontSize="8" fontWeight="700" fill={INK}>dipinjam</text>
      <rect x="22" y="74" width="116" height="12" rx="6" fill={NEG} />
      <rect x="22" y="74" width="68" height="12" rx="6" fill={POS} />
    </>
  ),
  investasi: (
    <>
      {[26, 48, 70].map((y) => <path key={y} d={`M12 ${y}H148`} stroke={A2} strokeWidth="1" strokeDasharray="3 4" />)}
      <path d="M14 80L40 68L62 74L88 50L112 56L146 22V90H14Z" fill={A2} opacity=".6" />
      <path className="gd-draw" pathLength="100" d="M14 80L40 68L62 74L88 50L112 56L146 22" fill="none" stroke={A5} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="146" cy="22" r="5.5" fill={A5} stroke={SURF} strokeWidth="2.4" />
      <rect x="96" y="6" width="42" height="17" rx="8.5" fill={SURF} />
      <text x="117" y="18" textAnchor="middle" fontSize="9" fontWeight="800" fill={POS}>+8,2%</text>
    </>
  ),
  kekayaan: (
    <>
      <rect x="32" y="8" width="96" height="40" rx="11" fill={A2} />
      <rect x="25" y="20" width="110" height="44" rx="12" fill={A3} />
      <rect x="18" y="36" width="124" height="54" rx="13" fill={A5} />
      <rect x="29" y="47" width="18" height="13" rx="3.5" fill={GOLD} />
      <rect x="29" y="70" width="52" height="5.5" rx="2.75" fill="#fff" opacity=".92" />
      <rect x="29" y="79" width="30" height="4" rx="2" fill="#fff" opacity=".6" />
      <circle cx="122" cy="52" r="6" fill="#fff" opacity=".85" />
      <circle cx="113" cy="52" r="6" fill="#fff" opacity=".5" />
    </>
  ),
  riwayat: (
    <>
      <rect x="14" y="8" width="132" height="15" rx="7.5" fill={SURF} />
      <circle cx="25" cy="15.5" r="3.6" fill="none" stroke={A5} strokeWidth="1.8" />
      <path d="M28 18.5l3 3" stroke={A5} strokeWidth="1.8" strokeLinecap="round" />
      <rect x="36" y="13.5" width="40" height="4" rx="2" fill={A2} />
      <rect x="14" y="29" width="26" height="4" rx="2" fill={A3} />
      <Row y="37" w="30" tone={A3} />
      <Row y="57" w="22" tone={GOLD} amt={POS} />
      <Row y="77" w="34" tone={A5} />
      <rect x="100" y="37" width="46" height="56" rx="12" fill={A1} stroke={A2} strokeWidth="1" />
      <rect x="108" y="46" width="30" height="5" rx="2.5" fill={A5} />
      <rect x="108" y="57" width="22" height="4" rx="2" fill={A3} />
      <rect x="108" y="66" width="26" height="4" rx="2" fill={A3} />
    </>
  ),
  profil: (
    <>
      <circle cx="38" cy="38" r="21" fill={A5} />
      <text x="38" y="46" textAnchor="middle" fontSize="22" fontWeight="800" fill="#fff">A</text>
      <rect x="20" y="68" width="36" height="6" rx="3" fill={A3} />
      <rect x="26" y="78" width="24" height="4" rx="2" fill={A2} />
      <rect x="70" y="10" width="80" height="80" rx="14" fill={SURF} />
      {[[22, GOLD], [46, A5], [70, POS]].map(([y, c]) => (
        <g key={y}>
          <rect x="78" y={y} width="16" height="16" rx="5" fill={c} />
          <rect x="100" y={y + 3} width="40" height="4.5" rx="2.2" fill={A3} />
          <rect x="100" y={y + 10} width="26" height="3.2" rx="1.6" fill={A2} />
        </g>
      ))}
    </>
  ),
  tanya: (
    <>
      <rect x="62" y="10" width="86" height="24" rx="12" fill={A5} />
      <text x="105" y="26" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#fff">Sisa bulan ini?</text>
      <rect x="12" y="44" width="92" height="46" rx="14" fill={SURF} />
      <text x="24" y="62" fontSize="12" fontWeight="800" fill={INK}>Rp 1,2 jt</text>
      <rect x="24" y="70" width="68" height="7" rx="3.5" fill={A1} />
      <rect x="24" y="70" width="44" height="7" rx="3.5" fill={A5} />
      <Spark x="124" y="64" s="9" />
      <Spark x="140" y="82" s="5" fill={A5} />
    </>
  ),
  jenis: (
    <>
      <rect x="12" y="12" width="136" height="26" rx="13" fill={SURF} />
      <rect x="14" y="14" width="42" height="22" rx="11" fill={A5} />
      <text x="35" y="29" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#fff">Keluar</text>
      <text x="80" y="29" textAnchor="middle" fontSize="8.5" fontWeight="700" fill={INK}>Masuk</text>
      <text x="124" y="29" textAnchor="middle" fontSize="8.5" fontWeight="700" fill={INK}>Transfer</text>
      {[[35, NEG], [80, POS], [125, A5]].map(([x, c]) => <circle key={x} cx={x} cy="68" r="19" fill={SURF} />)}
      <path d="M35 77V59m-7 7l7-7 7 7" stroke={NEG} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M80 59v18m-7-7l7 7 7-7" stroke={POS} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M115 63h20m-5-5l5 5-5 5M135 73h-20m5-5l-5 5 5 5" stroke={A5} strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  nominal: (
    <>
      <rect x="12" y="8" width="136" height="36" rx="12" fill={SURF} />
      <text x="24" y="33" fontSize="10" fontWeight="600" fill={A3}>Rp</text>
      <text x="40" y="34" fontSize="20" fontWeight="800" fill={INK}>25.000</text>
      {[['1', 12, 49], ['2', 60, 49], ['3', 108, 49], ['4', 12, 69], ['5', 60, 69], ['000', 108, 69]].map(([k, x, y]) => (
        <g key={k}>
          <rect x={x} y={y} width="40" height="17" rx="8.5" fill={k === '5' ? A5 : SURF} />
          <text x={x + 20} y={y + 12} textAnchor="middle" fontSize="9.5" fontWeight="800" fill={k === '5' ? '#fff' : INK}>{k}</text>
        </g>
      ))}
    </>
  ),
  kategori: (
    <>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => {
        const x = 30 + (n % 4) * 34
        const y = n < 4 ? 28 : 68
        const on = n === 1
        return (
          <g key={n}>
            <circle cx={x} cy={y} r="12" fill={on ? A5 : SURF} />
            {on ? <path d={`M${x - 5} ${y}l3.5 3.5 6.5-7`} stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /> : <circle cx={x} cy={y} r="4" fill={n % 3 === 0 ? GOLD : A3} />}
            <rect x={x - 9} y={y + 16} width="18" height="3.5" rx="1.75" fill={on ? A5 : A3} />
          </g>
        )
      })}
    </>
  ),
  tanggal: (
    <>
      <rect x="14" y="10" width="64" height="80" rx="12" fill={SURF} />
      <path d="M14 22a12 12 0 0 1 12-12h40a12 12 0 0 1 12 12v8H14z" fill={A5} />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => <circle key={n} cx={30 + (n % 3) * 18} cy={44 + Math.floor(n / 3) * 15} r="4.6" fill={n === 4 ? A5 : A2} />)}
      <rect x="88" y="22" width="62" height="56" rx="12" fill={SURF} />
      <rect x="97" y="33" width="44" height="4.5" rx="2.25" fill={A3} />
      <rect x="97" y="44" width="34" height="4" rx="2" fill={A2} />
      <rect x="97" y="54" width="40" height="4" rx="2" fill={A2} />
      <path d="M128 76l16-16 4 4-16 16-6 2z" fill={GOLD} />
    </>
  ),
  simpan: (
    <>
      <rect x="34" y="22" width="92" height="30" rx="15" fill={A5} />
      <path d="M52 37l5 5 9-10" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <text x="96" y="41" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff">Simpan</text>
      <rect x="44" y="62" width="72" height="20" rx="10" fill={A2} />
      <text x="80" y="75.5" textAnchor="middle" fontSize="9" fontWeight="800" fill={A6}>Simpan cepat</text>
      <Spark x="22" y="26" s="6" />
      <Spark x="140" y="70" s="5" fill={A5} />
    </>
  ),
  walletbaru: (
    <>
      <rect x="18" y="26" width="92" height="56" rx="14" fill={A2} />
      <rect x="24" y="18" width="92" height="56" rx="14" fill={A3} />
      <rect x="40" y="14" width="106" height="68" rx="15" fill={SURF} stroke={A5} strokeWidth="2.4" strokeDasharray="6 5" />
      <circle className="gd-ping" cx="93" cy="48" r="14" fill="none" stroke={A5} strokeWidth="2" />
      <circle cx="93" cy="48" r="14" fill={A5} />
      <path d="M93 41v14M86 48h14" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <rect x="62" y="68" width="62" height="4" rx="2" fill={A3} />
    </>
  ),
  ikon: (
    <>
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
        const x = 14 + (n % 5) * 27
        const y = n < 5 ? 16 : 52
        const on = n === 2
        return (
          <g key={n}>
            <rect x={x} y={y} width="23" height="30" rx="9" fill={on ? A5 : SURF} />
            <circle cx={x + 11.5} cy={y + 15} r="5.5" fill={on ? '#fff' : n % 4 === 1 ? GOLD : A3} />
          </g>
        )
      })}
    </>
  ),
  saldo: (
    <>
      <rect x="14" y="20" width="132" height="60" rx="16" fill={SURF} />
      <rect x="28" y="32" width="48" height="5" rx="2.5" fill={A3} />
      <text x="28" y="65" fontSize="16" fontWeight="800" fill={INK}>Rp 2.500.000</text>
      <circle cx="128" cy="38" r="9" fill={GOLD} />
      <circle cx="128" cy="38" r="5" fill="none" stroke="#C98E1F" strokeWidth="1.6" />
      <rect x="28" y="72" width="100" height="1.5" rx=".75" fill={A5} />
    </>
  ),
  hero: (
    <>
      <rect x="46" y="8" width="68" height="84" rx="15" fill={SURF} />
      <circle cx="80" cy="34" r="13" fill={A5} />
      <path d="M73 34l5 5 9-10" stroke="#fff" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="58" y="55" width="44" height="5.5" rx="2.75" fill={A2} />
      <rect x="58" y="66" width="30" height="5" rx="2.5" fill={A3} />
      <rect x="58" y="76" width="38" height="5" rx="2.5" fill={A1} />
      <Spark x="24" y="26" s="8" />
      <Spark x="136" y="66" s="6" fill="#fff" />
      <Spark x="132" y="20" s="5" fill={A3} />
      <circle cx="26" cy="70" r="4" fill={A3} />
      <circle cx="18" cy="52" r="2.6" fill={POS} />
      <circle cx="140" cy="44" r="3" fill={NEG} />
    </>
  ),
}

/** `name` = kunci langkah/topik. Mengisi kotak induknya; beri tinggi lewat className. */
export default function GuideArt({ name, className = 'h-full w-full' }) {
  return (
    <svg viewBox="0 0 160 100" className={className} fill="none" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid meet">
      {ART[name] ?? ART.hero}
    </svg>
  )
}
