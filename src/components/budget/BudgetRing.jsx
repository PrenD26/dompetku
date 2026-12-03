/* Cincin persentase terpakai, dipakai halaman Anggaran dan kartu Anggaran di
   Ringkasan. Warna lewat kelas `ring-*` di index.css (aksen, kuning mulai 80%,
   merah mulai 100%), jadi ikut mode terang, gelap navy, dan AMOLED. */
export default function Ring({ pct, size = 92 }) {
  const C = 2 * Math.PI * 40
  const cls = pct >= 100 ? 'ring-bad' : pct >= 80 ? 'ring-warn' : 'ring-ok'
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`Terpakai ${Math.round(pct)} persen`} className="shrink-0">
      <circle cx="50" cy="50" r="40" fill="none" strokeWidth="10" className="ring-track" />
      <circle cx="50" cy="50" r="40" fill="none" strokeWidth="10" strokeLinecap="round" className={cls}
              strokeDasharray={`${(C * Math.min(100, pct)) / 100} ${C}`} transform="rotate(-90 50 50)"
              style={{ transition: 'stroke-dasharray .5s cubic-bezier(.2,.8,.2,1)' }} />
      <text x="50" y="56" textAnchor="middle" fontSize="20" fontWeight="800" style={{ fill: 'var(--ink)' }}>{Math.round(pct)}%</text>
    </svg>
  )
}
