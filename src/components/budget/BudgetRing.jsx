/* Cincin persentase terpakai, dipakai halaman Anggaran dan kartu Anggaran di
   Ringkasan. Warna lewat kelas `ring-*` di index.css (aksen, kuning mulai 80%,
   merah mulai 100%), jadi ikut mode terang, gelap navy, dan AMOLED.
   `caption` = tulisan kecil di bawah persen (mis. "terpakai"); `className` menambah kelas pada svg
   (mis. untuk mengecilkan cincin di layar sempit). `thick` = gaya widget Ringkasan: garis 13, trek
   mengikuti --surface (terbaca di atas kartu tint), persen 24 px tanpa keterangan. Bawaannya tidak
   berubah, karena halaman Anggaran dan Rencana memakai cincin ini juga. */
export default function Ring({ pct, size = 92, caption = '', className = '', thick = false }) {
  const C = 2 * Math.PI * 40
  const cls = pct >= 100 ? 'ring-bad' : pct >= 80 ? 'ring-warn' : 'ring-ok'
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`Terpakai ${Math.round(pct)} persen`} className={'shrink-0' + (thick ? ' anim-wgt-breathe' : '') + (className ? ' ' + className : '')}>
      <circle cx="50" cy="50" r="40" fill="none" strokeWidth={thick ? 13 : 10} className={thick ? 'ring-track-wgt' : 'ring-track'} />
      <circle cx="50" cy="50" r="40" fill="none" strokeWidth={thick ? 13 : 10} strokeLinecap="round" className={cls + (thick ? ' anim-wgt-ring' : '')}
              strokeDasharray={`${(C * Math.min(100, pct)) / 100} ${C}`} transform="rotate(-90 50 50)"
              style={{ transition: 'stroke-dasharray .5s cubic-bezier(.2,.8,.2,1)' }} />
      <text x="50" y={thick ? 58 : caption ? 52 : 56} textAnchor="middle" fontSize={thick ? 24 : caption ? 22 : 20} fontWeight="800" style={{ fill: 'var(--ink)' }}>{Math.round(pct)}%</text>
      {caption && !thick && <text x="50" y="67" textAnchor="middle" fontSize="10.5" style={{ fill: 'var(--muted)' }}>{caption}</text>}
    </svg>
  )
}
