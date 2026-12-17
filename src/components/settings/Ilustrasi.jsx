import { useGerak } from '../../lib/view/smooth'

/* Ilustrasi Catatan perubahan, modal pembaruan, dan Kebijakan privasi. Warnanya ikut aksen.
   Gerak diatur di styles/index.css (.art-*); Preferensi → Animasi "mati" menghentikannya. */
const Kilau = ({ x, y, fill }) => <path className="art-kedip" d={`M${x} ${y - 7}l2 5 5 2-5 2-2 5-2-5-5-2 5-2z`} fill={fill} />

function Kanvas({ w, h, className = '', children }) {
  const diam = useGerak() === 'mati'
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${w} ${h}`} className={(diam ? 'art-diam ' : '') + className}>{children}</svg>
  )
}

export function Roket() {
  return (
    <Kanvas w={120} h={120} className="h-[104px] w-[104px] shrink-0">
      <circle cx="60" cy="60" r="52" fill="#fff" opacity=".14" />
      <g className="art-apung">
        <path d="M60 16c18 14 22 36 14 58H46c-8-22-4-44 14-58z" fill="#fff" />
        <circle cx="60" cy="46" r="9" fill="var(--a600)" />
        <path d="M46 60l-14 20 16-4zM74 60l14 20-16-4z" fill="#FFC857" />
        <path className="art-kedip" d="M52 78h16l-8 24z" fill="#FF8A5B" />
      </g>
      <Kilau x={18} y={30} fill="#FFC857" /><Kilau x={102} y={90} fill="#fff" />
    </Kanvas>
  )
}

export function Paket() {
  return (
    <Kanvas w={300} h={170} className="mx-auto block h-[140px] w-full">
      <ellipse cx="150" cy="152" rx="70" ry="9" fill="var(--a200)" />
      <g className="art-apung">
        <path d="M100 72l50-20 50 20v52l-50 22-50-22z" fill="var(--a500)" />
        <path d="M100 72l50 20 50-20-50-20z" fill="var(--a400)" />
        <path d="M150 92v54l50-22V72z" fill="var(--a600)" />
        <path d="M122 63l50 20v18l-10 4V87l-50-20z" fill="#FFC857" />
      </g>
      <g className="art-apung art-lambat">
        <circle cx="150" cy="28" r="22" fill="#FFC857" />
        <path d="M150 39V18m-9 9l9-9 9 9" fill="none" stroke="#1B2A4A" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <g className="art-apung art-lambat">
        <circle cx="55" cy="72" r="15" fill="#fff" />
        <text x="55" y="78" textAnchor="middle" fontSize="16" fontWeight="800" fill="var(--a600)">Rp</text>
      </g>
      <Kilau x={246} y={48} fill="var(--a500)" /><Kilau x={230} y={118} fill="#FFC857" /><Kilau x={72} y={128} fill="var(--a500)" />
    </Kanvas>
  )
}

export function Perisai() {
  return (
    <Kanvas w={130} h={130} className="mx-auto block h-[120px] w-[120px]">
      <circle cx="65" cy="65" r="56" fill="#fff" opacity=".4" />
      <g className="art-apung">
        <path d="M65 18l38 14v30c0 26-18 42-38 50-20-8-38-24-38-50V32z" fill="#168A57" />
        <rect x="49" y="60" width="32" height="26" rx="7" fill="#fff" />
        <path d="M55 60v-7a10 10 0 0120 0v7" fill="none" stroke="#fff" strokeWidth="6" />
        <circle cx="65" cy="73" r="4" fill="#168A57" />
      </g>
      <Kilau x={18} y={34} fill="#168A57" /><Kilau x={114} y={96} fill="#FFC857" />
    </Kanvas>
  )
}

const WARNA = { biasa: 'var(--a600)', salah: '#C4453C', buat: '#6B4FD0', buka: '#168A57' }

/* Maskot layar kunci. suasana: biasa | salah | buat | buka. */
export function Gembok({ suasana = 'biasa' }) {
  const buka = suasana === 'buka' || suasana === 'buat'
  return (
    <Kanvas w={300} h={190} className="mx-auto block h-[clamp(96px,21vh,170px)] w-full">
      <ellipse cx="150" cy="176" rx="62" ry="8" fill="var(--a200)" />
      <g className={suasana === 'salah' ? 'art-geleng' : 'art-apung'}>
        <path d="M118 82V60a32 32 0 0164 0v22" fill="none" stroke="#8A9AC0" strokeWidth="13" strokeLinecap="round"
              className="art-kait" style={{ transform: buka ? 'translateY(-16px)' : 'none' }} />
        <rect x="92" y="76" width="116" height="92" rx="30" fill={WARNA[suasana]} />
        <ellipse className="art-mata" cx="128" cy="112" rx="7" ry="9" fill="#fff" />
        <ellipse className="art-mata" cx="172" cy="112" rx="7" ry="9" fill="#fff" />
        <path d={suasana === 'salah' ? 'M134 143q16-13 32 0' : 'M134 136q16 14 32 0'} fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      </g>
      {suasana === 'buat' ? (
        <g className="art-apung art-lambat">
          <g className="art-putar" fill="none" stroke="#FFC857" strokeWidth="9" strokeLinecap="round">
            <circle cx="246" cy="88" r="17" /><path d="M246 106v40m0-6h14m-14-16h10" />
          </g>
        </g>
      ) : (
        [[52, 70, 'art-apung art-lambat'], [250, 108, 'art-apung']].map(([x, y, c]) => (
          <g key={x} className={c}>
            <circle cx={x} cy={y} r="17" fill="#FFC857" />
            <text x={x} y={y + 5} textAnchor="middle" fontSize="13" fontWeight="800" fill="#1B2A4A">Rp</text>
          </g>
        ))
      )}
      <Kilau x={238} y={38} fill={WARNA[suasana]} /><Kilau x={70} y={138} fill="#FFC857" />
    </Kanvas>
  )
}

const LATAR = { pikir: 'var(--a600)', total: '#C4453C', banding: '#168A57', daftar: '#D99A00', tanya: '#6B4FD0' }
const Koin = ({ x, y, c }) => (
  <g className={c}>
    <circle cx={x} cy={y} r="14" fill="#FFC857" />
    <text x={x} y={y + 4} textAnchor="middle" fontSize="11" fontWeight="800" fill="#1B2A4A">Rp</text>
  </g>
)

/* Wajah Avara AI beserta adegan sesuai jenis jawaban: pikir | total | banding | daftar | tanya.
   Digambar di perangkat, tidak memakai AI. */
export function AvaraAdegan({ jenis = 'total' }) {
  const pikir = jenis === 'pikir'
  const x = pikir ? 160 : 74
  return (
    <div className="rounded-[22px]" style={{ background: `color-mix(in srgb, ${LATAR[jenis]} 13%, transparent)` }}>
      <Kanvas w={320} h={128} className="mx-auto block h-[clamp(88px,15vh,128px)] w-full">
        <g className="art-apung">
          <circle cx={x} cy="66" r="34" fill="var(--a600)" />
          <ellipse className="art-mata" cx={x - 11} cy="61" rx="5" ry="7" fill="#fff" />
          <ellipse className="art-mata" cx={x + 11} cy="61" rx="5" ry="7" fill="#fff" />
          <path d={`M${x - 11} 76${pikir ? 'q11 6 22 0' : 'q11 11 22 0'}`} fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        </g>
        {jenis === 'total' && (
          <>
            <g className="art-apung art-lambat">
              <rect x="190" y="48" width="86" height="58" rx="14" fill="#C4453C" />
              <rect x="236" y="66" width="46" height="24" rx="10" fill="#8F2F28" />
              <circle cx="250" cy="78" r="4" fill="#fff" />
            </g>
            <Koin x={152} y={40} c="art-apung art-lambat" /><Koin x={164} y={94} c="art-apung" />
          </>
        )}
        {jenis === 'banding' && (
          <g className="art-apung art-lambat">
            <path d="M210 40v66M180 106h60M170 52l80-14" fill="none" stroke="#8A9AC0" strokeWidth="6" strokeLinecap="round" />
            <path d="M152 54h38a19 14 0 01-38 0z" fill="#FFC857" /><path d="M230 40h38a19 14 0 01-38 0z" fill="#168A57" />
          </g>
        )}
        {jenis === 'daftar' && (
          <>
            <g className="art-apung art-lambat">
              <path d="M196 20h70v90l-9-7-9 7-9-7-9 7-9-7-9 7-9-7-7 7z" fill="#fff" />
              <path d="M208 40h46M208 54h34M208 68h46" stroke="#8A9AC0" strokeWidth="5" strokeLinecap="round" />
            </g>
            <g className="art-apung" fill="none" stroke="#8A9AC0" strokeLinecap="round">
              <circle cx="160" cy="64" r="20" strokeWidth="7" /><path d="M146 79l-14 16" strokeWidth="9" />
            </g>
          </>
        )}
        {jenis === 'tanya' && (
          <g className="art-apung art-lambat">
            <path d="M186 28h84a16 16 0 0116 16v32a16 16 0 01-16 16h-52l-22 18 4-18h-14a16 16 0 01-16-16V44a16 16 0 0116-16z" fill="#6B4FD0" />
            <text x="228" y="74" textAnchor="middle" fontSize="38" fontWeight="800" fill="#fff">?</text>
          </g>
        )}
        <Kilau x={296} y={28} fill="var(--a500)" /><Kilau x={pikir ? 70 : 28} y={28} fill="#FFC857" />
      </Kanvas>
      {pikir && (
        <div aria-hidden="true" className="flex h-10 items-center justify-center gap-1.5">
          {[14, 24, 36, 22, 32, 16, 26].map((h, i) => (
            <span key={i} className="art-gelombang w-1.5 rounded-full bg-brand-500" style={{ height: h, animationDelay: `${i * 0.1}s` }} />
          ))}
        </div>
      )}
    </div>
  )
}
