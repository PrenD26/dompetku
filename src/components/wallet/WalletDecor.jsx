/* Hiasan latar kartu wallet menurut desain. Dipakai sisi depan (WalletCard), sisi grafik (WalletTrend),
   kartu mini (WalletCardMini), dan pratinjau di lembar desain (WalletSheets) supaya wajahnya sama.
   `small` mengecilkan bentuk untuk kartu mini/pratinjau. */

export default function WalletDecor({ desain = 'klasik', gaya = 'bank', small = false }) {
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
