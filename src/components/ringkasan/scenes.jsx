/* Adegan SVG widget gaya Ilustrasi (dari mockup). Hiasan saja. */

const jatah = () => (
  <svg className="pointer-events-none absolute bottom-0 right-0" width="190" height="140" viewBox="0 0 190 140" aria-hidden="true">
    <circle cx="140" cy="34" r="22" fill="#FFC94D"/><g fill="#fff"><ellipse cx="86" cy="40" rx="24" ry="10"/><circle cx="90" cy="33" r="11"/></g><path d="M0 140C30 88 74 84 112 108C134 72 168 68 190 82V140Z" fill="#8FD3A8"/><path d="M40 140C80 104 140 100 190 122V140Z" fill="#4FB582"/><path d="M150 108V82" stroke="#7A5134" strokeWidth="5"/><circle cx="150" cy="74" r="17" fill="#2E9466"/><circle cx="162" cy="86" r="11" fill="#38A876"/><path d="M84 122V104l15-13 15 13v18z" fill="#fff"/><path d="M80 106l19-18 19 18" fill="none" stroke="#F0705A" strokeWidth="7" strokeLinejoin="round"/><rect x="94" y="108" width="10" height="14" fill="var(--wgt-bar-on)"/>
  </svg>
)

const tagihan = ({ day }) => (
  <svg className="pointer-events-none absolute bottom-0 right-0" width="130" height="100" viewBox="0 0 130 100" aria-hidden="true">
    <circle cx="90" cy="80" r="58" fill="#FFC9B8"/><g transform="rotate(-8 80 60)"><rect x="46" y="24" width="66" height="66" rx="12" fill="#fff"/><path d="M46 44V36a12 12 0 0 1 12-12h42a12 12 0 0 1 12 12v8z" fill="#F0705A"/><path d="M62 18v14M96 18v14" stroke="#7A2F22" strokeWidth="6" strokeLinecap="round"/><text x="79" y="77" textAnchor="middle" fontSize="28" fontWeight="800" fill="#1B2A4A">{day}</text></g><circle cx="36" cy="76" r="17" fill="#FFC94D"/><path d="M39 65l-9 13h7l-4 10 10-14h-7z" fill="#fff"/>
  </svg>
)

const kategori = () => (
  <svg className="pointer-events-none absolute bottom-0 right-0" width="140" height="102" viewBox="0 0 140 102" aria-hidden="true">
    <ellipse cx="86" cy="92" rx="66" ry="20" fill="#CDBBF7"/><path d="M36 54h92c-2 26-20 40-46 40S38 80 36 54z" fill="#7B5FD0"/><ellipse cx="82" cy="54" rx="46" ry="12" fill="#FFF3D6"/><circle cx="66" cy="50" r="11" fill="#fff"/><circle cx="66" cy="50" r="5" fill="#FFB02E"/><path d="M84 50q8-14 20 0z" fill="#4FB582"/><circle cx="106" cy="54" r="7" fill="#F0705A"/><path d="M96 46L130 12M106 48l30-27" stroke="#8A5A36" strokeWidth="4" strokeLinecap="round"/><path d="M62 34q-6-8 0-16M80 34q-6-8 0-16" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round"/>
  </svg>
)

const minggu = ({ bars, days }) => (
  <svg className="pointer-events-none absolute bottom-0 right-0" width="180" height="100" viewBox="0 0 180 100" aria-hidden="true">
    <g fill="#FFE9A8"><circle cx="24" cy="18" r="2"/><circle cx="152" cy="8" r="2.5"/><circle cx="100" cy="14" r="1.5"/></g>{bars.map((h, i) => (
        <rect key={days[i].date} x={10 + i * 24} y={100 - h} width="18" height={h} rx="4"
              fill={days[i].today ? '#FFC94D' : days[i].future ? '#38477A' : 'var(--wgt-bar-on)'} />
      ))}
  </svg>
)

const portofolio = () => (
  <svg className="pointer-events-none absolute bottom-0 right-0" width="150" height="102" viewBox="0 0 150 102" aria-hidden="true">
    <ellipse cx="90" cy="102" rx="78" ry="22" fill="#AEE3C2"/><path d="M52 92V66M94 92V46M128 92V34" stroke="#2E9466" strokeWidth="5" strokeLinecap="round"/><g fill="#4FB582"><path d="M52 70q-20 2-21-16 19-1 21 16zM52 72q3-17 20-15-2 17-20 15z"/><path d="M94 54q-23 3-25-19 22-1 25 19zM94 60q3-20 23-18-2 20-23 18z"/></g><circle cx="128" cy="28" r="18" fill="#FFC94D"/><circle cx="128" cy="28" r="11" fill="none" stroke="#E69A12" strokeWidth="3"/><path d="M38 90h28l-4 12H42zM80 90h28l-4 12H84zM114 90h28l-4 12h-20z" fill="#E8805A"/>
  </svg>
)

const bulanan = () => (
  <svg className="pointer-events-none absolute bottom-0 right-0" width="180" height="130" viewBox="0 0 180 130" aria-hidden="true">
    <circle cx="112" cy="96" r="76" fill="#E6EEFF"/><rect x="62" y="30" width="70" height="42" rx="8" fill="#4FB582" transform="rotate(-10 97 51)"/><rect x="48" y="50" width="108" height="72" rx="18" fill="var(--wgt-bar-on)"/><rect x="112" y="72" width="52" height="30" rx="14" fill="#8FA8E8"/><circle cx="127" cy="87" r="6" fill="#1B2A4A"/><g fill="#FFC94D" stroke="#E69A12" strokeWidth="3"><circle cx="38" cy="108" r="14"/><circle cx="158" cy="34" r="11"/></g>
  </svg>
)

const tujuan = () => (
  <svg className="pointer-events-none absolute bottom-0 right-0" width="180" height="102" viewBox="0 0 180 102" aria-hidden="true">
    <circle cx="138" cy="24" r="17" fill="#FFC94D"/><path d="M0 74q30-14 60 0t60 0 60 0v28H0z" fill="#56BCD6"/><ellipse cx="112" cy="90" rx="58" ry="18" fill="#FFDD9B"/><path d="M112 88q-6-26 6-48" fill="none" stroke="#8A5A36" strokeWidth="6" strokeLinecap="round"/><path d="M118 40q-24-12-36 8 20-8 36-8zM118 40q2-24 30-20-18 4-30 20zM118 40q28-6 34 18-14-16-34-18z" fill="#2E9466" stroke="#2E9466" strokeWidth="4" strokeLinejoin="round"/>
  </svg>
)

const catat = () => (
  <svg className="pointer-events-none absolute bottom-0 right-0" width="130" height="106" viewBox="0 0 130 106" aria-hidden="true">
    <circle cx="78" cy="78" r="56" fill="#FFD978"/><path d="M76 8c4 22 32 32 32 62a32 32 0 0 1-64 0c0-13 6-22 14-28 0 9 3 13 8 13 10-10 2-29 10-47z" fill="#FF8A3D"/><path d="M76 52c2 12 18 17 18 30a18 18 0 0 1-36 0c0-14 14-17 18-30z" fill="#FFD23F"/><g fill="#5A2A0C"><circle cx="69" cy="80" r="3"/><circle cx="84" cy="80" r="3"/></g><path d="M70 88q6 6 13 0" fill="none" stroke="#5A2A0C" strokeWidth="3" strokeLinecap="round"/>
  </svg>
)

export const SCENES = { jatah, tagihan, kategori, minggu, portofolio, bulanan, tujuan, catat }
