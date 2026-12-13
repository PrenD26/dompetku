/* Hiasan latar kartu wallet menurut desain. Dipakai sisi depan (WalletCard), sisi grafik (WalletTrend),
   kartu mini (WalletCardMini), dan pratinjau di lembar desain (WalletSheets) supaya wajahnya sama.
   `small` mengecilkan bentuk untuk kartu mini/pratinjau. Semua bentuk memakai persentase atau `inset`,
   jadi tidak pernah keluar dari kartu (induknya `overflow-hidden`). */

export default function WalletDecor({ desain = 'klasik', gaya = 'bank', small = false }) {
  if (desain === 'blu') {
    /* Pita gelap di atas dengan tepi bergelombang, meniru kartu debit blu: chip dan nama di pita,
       saldo di bagian berwarna di bawahnya. */
    return (
      <>
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"
             className={'pointer-events-none absolute inset-x-0 top-0 w-full ' + (small ? 'h-[56%]' : 'h-[54%]')}>
          <path d="M0 0 H100 V72 C82 92 66 62 48 74 C32 85 14 78 0 68 Z" fill="rgba(0,0,0,.82)" />
          <path d="M0 68 C14 78 32 85 48 74 C66 62 82 92 100 72" fill="none"
                stroke="rgba(255,255,255,.4)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>
        {!small && (
          <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-white/[.06]" />
        )}
      </>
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
