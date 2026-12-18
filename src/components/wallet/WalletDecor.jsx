/* Hiasan latar kartu wallet menurut desain. Dipakai sisi depan (WalletCard), sisi grafik (WalletTrend),
   kartu mini (WalletCardMini), dan pratinjau di lembar desain (WalletSheets) supaya wajahnya sama.
   `small` mengecilkan bentuk untuk kartu mini/pratinjau. Semua bentuk memakai persentase atau `inset`,
   jadi tidak pernah keluar dari kartu (induknya `overflow-hidden`). */

export default function WalletDecor({ desain = 'klasik', gaya = 'bank', small = false }) {
  if (desain === 'gelombang') {
    /* Dua gelombang: yang belakang tipis dan terang, yang depan pita gelap. Chip dan nama di pita gelap,
       saldo di bagian berwarna di bawahnya. Bentuknya dalam persen, jadi mengikuti ukuran kartu. */
    return (
      <>
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"
             className="pointer-events-none absolute inset-x-0 top-0 h-[70%] w-full">
          <path d="M0 0 H100 V89.4 C88.2 74.8 79.4 97.5 66.5 92.1 C54.7 86.8 48.8 72.1 37.6 81.4 C27 90.1 14.1 97.5 0 82.8 Z"
                fill="rgba(255,255,255,.1)" />
          <path d="M0 0 H100 V70.8 C89.4 57.4 81.2 78.8 68.2 74.8 C56.5 70.8 50 58.7 39.4 66.7 C28.2 75.4 15.3 84.1 0 68.1 Z"
                fill="rgba(0,0,0,.82)" />
          <path d="M0 68.1 C15.3 84.1 28.2 75.4 39.4 66.7 C50 58.7 56.5 70.8 68.2 74.8 C81.2 78.8 89.4 57.4 100 70.8"
                fill="none" stroke="rgba(255,255,255,.4)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>
        {!small && (
          <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-white/[.06]" />
        )}
      </>
    )
  }
  if (desain === 'pesawat') {
    /* Warna wallet digelapkan, lalu tiga garis terbang melengkung ke kanan atas dan satu pesawat di ujung
       garis pertama. Garis memakai persen (`none`); pesawat dipasang terpisah supaya tidak ikut melar. */
    return (
      <>
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-black/50" />
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
          <defs>
            <linearGradient id="pesawat-garis" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#fff" stopOpacity=".1" />
              <stop offset="1" stopColor="#fff" stopOpacity=".9" />
            </linearGradient>
          </defs>
          <path d="M0 82.2 C32.4 79.4 70.6 65.4 100 36.4" fill="none" stroke="url(#pesawat-garis)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          <path d="M0 91.6 C35.3 88.8 73.5 74.8 100 46.7" fill="none" stroke="rgba(255,255,255,.4)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          <path d="M0 100.9 C38.2 98.1 76.5 84.1 100 57.9" fill="none" stroke="rgba(255,255,255,.25)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>
        <svg aria-hidden="true" viewBox="0 0 24 26" fill="rgba(255,255,255,.92)"
             className={'pointer-events-none absolute ' + (small ? 'h-[13px] w-3' : 'h-[26px] w-6')}
             style={{ left: `calc(73.5% - ${small ? 6 : 12}px)`, top: `calc(57.5% - ${small ? 6.5 : 13}px)`, transform: 'rotate(60deg)' }}>
          <path d="M12 0L14.5 9L24 14V16.5L14.5 14L13.5 21L17 23.5V25H12H7V23.5L10.5 21L9.5 14L0 16.5V14L9.5 9Z" />
        </svg>
      </>
    )
  }
  if (desain === 'monogram') {
    /* Huruf K besar dua nada: bayangan gelap di belakang, huruf terang di depan, terpotong tepi kartu.
       `slice` menjaga bentuk huruf tetap utuh berapa pun rasio kartunya. */
    return (
      <svg aria-hidden="true" viewBox="0 0 340 214" preserveAspectRatio="xMaxYMid slice" className="pointer-events-none absolute inset-0 h-full w-full">
        <text x="150" y="262" fontSize="330" fontWeight="900" fontFamily="Inter, system-ui, sans-serif" fill="rgba(20,10,60,.16)">K</text>
        <text x="138" y="254" fontSize="330" fontWeight="900" fontFamily="Inter, system-ui, sans-serif" fill="rgba(255,255,255,.14)">K</text>
      </svg>
    )
  }
  if (desain === 'pita') {
    return (
      <>
        <span aria-hidden="true" className={'pointer-events-none absolute -top-1/2 -left-1/4 rotate-[24deg] bg-white/[.13] ' + (small ? 'h-[180%] w-[46%]' : 'h-[190%] w-[44%]')} />
        <span aria-hidden="true" className={'pointer-events-none absolute -top-1/2 rotate-[24deg] bg-white/[.07] ' + (small ? '-left-1 h-[180%] w-[10%]' : '-left-2 h-[190%] w-[9%]')} />
      </>
    )
  }
  if (desain === 'kaca') {
    return (
      <>
        <span aria-hidden="true" className={'pointer-events-none absolute border border-white/25 bg-white/[.08] ' + (small ? 'inset-1.5 rounded-[12px]' : 'inset-4 rounded-[20px]')} />
        {!small && (
          <span aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-white/10" />
        )}
        <span aria-hidden="true" className={'pointer-events-none absolute rotate-45 bg-white/[.08] ' + (small ? '-top-6 right-4 h-16 w-4' : '-top-8 right-10 h-28 w-6')} />
      </>
    )
  }
  if (desain === 'mewah') {
    return (
      <>
        <span aria-hidden="true" className={'pointer-events-none absolute border border-white/25 ' + (small ? 'inset-1 rounded-[16px]' : 'inset-2 rounded-[22px]')} />
        {!small && <span aria-hidden="true" className="pointer-events-none absolute inset-3.5 rounded-[12px] border border-white/10" />}
      </>
    )
  }
  if (desain === 'dompet' || (desain === 'klasik' && gaya === 'tunai')) {
    return (
      <span aria-hidden="true" className={'pointer-events-none absolute ' + (small ? '-inset-3' : '-inset-5')}
            style={{ background: `repeating-linear-gradient(135deg, rgba(255,255,255,.07) 0 2px, transparent 2px ${small ? '10px' : '14px'})` }} />
    )
  }
  if (desain === 'geometris') {
    return (
      <>
        <span aria-hidden="true" className={'pointer-events-none absolute rounded-full bg-white/10 ' + (small ? '-bottom-12 -left-10 h-28 w-28' : '-bottom-28 -left-20 h-64 w-64')} />
        <span aria-hidden="true" className={'pointer-events-none absolute rotate-12 border border-white/20 bg-white/[.06] ' + (small ? '-right-3 top-2 h-12 w-12 rounded-xl' : '-right-6 top-5 h-24 w-24 rounded-[22px]')} />
      </>
    )
  }
  if (desain === 'minimalis') {
    return <span aria-hidden="true" className={'pointer-events-none absolute rounded-full bg-white/10 ' + (small ? '-right-6 -top-8 h-24 w-24' : '-right-12 -top-16 h-48 w-48')} />
  }
  return (
    <>
      <span aria-hidden="true" className={'pointer-events-none absolute rounded-full bg-white/10 ' + (small ? '-right-8 -top-10 h-28 w-28' : '-right-16 -top-24 h-64 w-64')} />
      <span aria-hidden="true" className={'pointer-events-none absolute rounded-full bg-white/[.07] ' + (small ? '-bottom-14 -right-3 h-28 w-28' : '-bottom-32 -right-6 h-60 w-60')} />
    </>
  )
}
