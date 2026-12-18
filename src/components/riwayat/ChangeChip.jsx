import Icon from '../ui/Icon'

/* Penanda perubahan satu kategori terhadap bulan lalu. Warna mengikuti makna
   (pengeluaran naik = merah, pemasukan naik = hijau) dan selalu disertai teks
   + panah, jadi tidak bergantung pada warna saja. 'same'/null tidak digambar. */
export default function ChangeChip({ change, k }) {
  if (!change || change.type === 'same' || change.type === null) return null
  if (change.type === 'new') {
    return <span className="shrink-0 rounded-full bg-[var(--chip)] px-2 py-[1px] text-[11.5px] font-bold text-brand-600">Baru</span>
  }
  const up = change.type === 'up'
  const good = k === 'pengeluaran' ? !up : up
  return (
    <span className={'inline-flex shrink-0 items-center gap-0.5 text-[12px] font-bold tabular-nums ' + (good ? 'text-pos' : 'text-neg')}>
      <Icon name={up ? 'trend-up' : 'trend-down'} size={11} />
      {change.pct}%
      <span className="sr-only">{up ? ' naik' : ' turun'} dari bulan lalu</span>
    </span>
  )
}
