/* Ilustrasi status Saran: tunas (Sehat), pengukur berjarum (Waspada), segitiga peringatan (Boros).
   Dipakai kartu Saran di Ringkasan dan halaman Saran (kelas tint: lib/view/saranTone.js). Latar bulat mengikuti --surface, jadi ikut mode gelap. */
const LABEL = { sehat: 'Sehat', waspada: 'Waspada', boros: 'Boros' }

const ART = {
  sehat: (
    <>
      <path d="M22 50h20" stroke="#1F7A44" strokeWidth="3" strokeLinecap="round" />
      <path d="M32 50V30" stroke="#1F7A44" strokeWidth="4" strokeLinecap="round" />
      <path d="M32 36C32 26 24 22 15 23c0 9 7 14 17 13Z" fill="#2E9E5B" />
      <path d="M32 31c0-9 7-14 17-13 0 9-7 14-17 13Z" fill="#1F7A44" />
    </>
  ),
  waspada: (
    <>
      <path d="M13 44a19 19 0 0 1 38 0" fill="none" stroke="#F2C879" strokeWidth="8" strokeLinecap="round" />
      <path d="M13 44a19 19 0 0 1 11-17" fill="none" stroke="#B7791F" strokeWidth="8" strokeLinecap="round" />
      <path d="M32 44 43 31" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" />
      <circle cx="32" cy="44" r="4.5" fill="var(--ink)" />
    </>
  ),
  boros: (
    <>
      <path d="M32 13 53 50H11Z" fill="#C62F2F" stroke="#C62F2F" strokeWidth="6" strokeLinejoin="round" />
      <path d="M32 27v12" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <circle cx="32" cy="45" r="2.6" fill="#fff" />
    </>
  ),
}

export default function SaranArt({ tone = 'sehat', size = 64 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={`Ilustrasi status ${LABEL[tone] ?? 'Sehat'}`} className="wgt-art anim-wgt-float shrink-0">
      <circle cx="32" cy="32" r="32" fill="var(--surface)" />
      {ART[tone] ?? ART.sehat}
    </svg>
  )
}
