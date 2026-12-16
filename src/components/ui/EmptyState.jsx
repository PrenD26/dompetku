/* Tampilan kosong berilustrasi (dari mockup): gambar, judul, satu kalimat, dan isi tambahan (tombol). */
const ART = {
  tujuan: <><ellipse cx="110" cy="84" rx="100" ry="70" fill="#D7F1F6" className="dark:opacity-20" /><ellipse cx="110" cy="138" rx="78" ry="10" fill="var(--ink)" opacity=".08"/><path d="M68 138V26" stroke="#8A5A36" strokeWidth="6" strokeLinecap="round"/><path d="M72 30h72l-16 22 16 22H72z" fill="#F0705A"/><path d="M80 138q30-48 62-20t36 20z" fill="#4FB582"/><circle cx="162" cy="44" r="14" fill="#FFC94D" stroke="#E69A12" strokeWidth="3"/></>,
  hutang: <><ellipse cx="110" cy="84" rx="100" ry="70" fill="#FFF0D9" className="dark:opacity-20" /><ellipse cx="110" cy="138" rx="78" ry="10" fill="var(--ink)" opacity=".08"/><circle cx="76" cy="82" r="30" fill="#4FB582"/><circle cx="144" cy="96" r="30" fill="#F0705A"/><path d="M62 82h28m-10-10 10 10-10 10M158 96h-28m10-10-10 10 10 10" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/><path d="M84 40q34-28 62 18" fill="none" stroke="#8A5A36" strokeWidth="4" strokeLinecap="round" strokeDasharray="2 10"/></>,
  investasi: <><ellipse cx="110" cy="84" rx="100" ry="70" fill="#D5F2E0" className="dark:opacity-20" /><ellipse cx="110" cy="138" rx="78" ry="10" fill="var(--ink)" opacity=".08"/><path d="M110 106V56" stroke="#2E9466" strokeWidth="6" strokeLinecap="round"/><path d="M110 76q-38 4-40-32 37-2 40 32zM111 64q4-36 42-32-4 36-42 32z" fill="#4FB582"/><path d="M82 106h56l-9 34H91z" fill="#E8805A"/><rect x="76" y="100" width="68" height="14" rx="7" fill="#F0946C"/><circle cx="164" cy="92" r="13" fill="#FFC94D" stroke="#E69A12" strokeWidth="3"/></>,
  cari: <><ellipse cx="110" cy="84" rx="100" ry="70" fill="#E8DDFF" className="dark:opacity-20" /><ellipse cx="110" cy="138" rx="78" ry="10" fill="var(--ink)" opacity=".08"/><rect x="58" y="30" width="78" height="100" rx="12" fill="#fff"/><path d="M72 52h50M72 70h50M72 88h28" stroke="#CDBBF7" strokeWidth="7" strokeLinecap="round"/><circle cx="130" cy="92" r="28" fill="#fff" fillOpacity=".6" stroke="#7B5FD0" strokeWidth="9"/><path d="M150 112l22 22" stroke="#7B5FD0" strokeWidth="12" strokeLinecap="round"/></>,
  transaksi: <><ellipse cx="110" cy="84" rx="100" ry="70" fill="#E3EAFF" className="dark:opacity-20" /><ellipse cx="110" cy="138" rx="78" ry="10" fill="var(--ink)" opacity=".08"/><path d="M70 24h74v110l-12-9-12 9-13-9-12 9-13-9-12 9z" fill="#fff"/><path d="M84 48h46M84 66h46M84 84h24" stroke="#8FA8E8" strokeWidth="7" strokeLinecap="round"/><circle cx="148" cy="108" r="24" fill="var(--wgt-bar-on)"/><path d="M148 96v24m-12-12h24" stroke="#fff" strokeWidth="6" strokeLinecap="round"/></>,
  anggaran: <><ellipse cx="110" cy="84" rx="100" ry="70" fill="#FFE0D6" className="dark:opacity-20" /><ellipse cx="110" cy="138" rx="78" ry="10" fill="var(--ink)" opacity=".08"/><path d="M52 92c0-26 24-42 54-42s52 19 52 44c0 12-6 22-15 29v17h-18v-9H95v9H77v-17c-15-7-25-18-25-31z" fill="#FF9DB0"/><circle cx="128" cy="84" r="5" fill="#1B2A4A"/><ellipse cx="154" cy="100" rx="10" ry="13" fill="#F2708A"/><path d="M88 62h34" stroke="#A8364F" strokeWidth="6" strokeLinecap="round"/><circle cx="105" cy="30" r="15" fill="#FFC94D" stroke="#E69A12" strokeWidth="3"/></>,
}

export default function EmptyState({ art, title, hint, className = '', children }) {
  return (
    <div className={'flex flex-col items-center px-4 py-6 text-center ' + className}>
      <svg viewBox="0 0 220 160" width="200" height="145" aria-hidden="true" className="max-w-full">{ART[art]}</svg>
      <p className="mb-0 mt-2 text-[17px] font-extrabold">{title}</p>
      {hint && <p className="mb-0 mt-1 max-w-[280px] text-[13.5px] leading-snug text-muted">{hint}</p>}
      {children}
    </div>
  )
}
